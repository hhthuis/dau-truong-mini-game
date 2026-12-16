import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import type { Server } from 'socket.io';
import type {
  HostCommand,
  JoinRoomPayload,
  GameMovePayload,
  ProtocolResponse,
} from '@game/protocol';
import type { ServerConfig } from './config.js';
import { Tournament, GameError, failure, tokenHash } from './tournament.js';

type Reply = (response: ProtocolResponse<unknown>) => void;
function send(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
}
async function body(
  req: IncomingMessage,
): Promise<HostCommand & { secret?: string }> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new GameError('INVALID_CONFIG');
    chunks.push(Buffer.from(chunk));
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error();
    return value as HostCommand & { secret?: string };
  } catch {
    throw new GameError('INVALID_CONFIG');
  }
}

export function attachTournament(
  db: DatabaseSync,
  config: ServerConfig,
  io: Server,
  options?: { clock?: () => number; countdownMs?: number },
) {
  const engine = new Tournament(
    db,
    config.hostSecret,
    options?.clock,
    options?.countdownMs,
  );
  const hostSockets = new Map<string, string>();
  const loginAttempts = new Map<string, { count: number; until: number }>();
  function hostId(req: IncomingMessage): string | null {
    const cookie = req.headers.cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('game_host='))
      ?.slice('game_host='.length);
    if (!cookie || cookie.length > 256) return null;
    const row = db
      .prepare(
        'SELECT id FROM host_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?',
      )
      .get(tokenHash(cookie), Date.now());
    return row ? String(row.id) : null;
  }
  function validHost(id: string) {
    return Boolean(
      db
        .prepare(
          'SELECT id FROM host_sessions WHERE id=? AND revoked_at IS NULL AND expires_at>?',
        )
        .get(id, Date.now()),
    );
  }
  io.use((socket, next) => {
    if (socket.handshake.auth.asHost) {
      const id = hostId(socket.request);
      if (!id) {
        next(new Error('UNAUTHORIZED'));
        return;
      }
      const controller = hostSockets.get(id);
      if (controller && io.sockets.sockets.has(controller)) {
        next(new Error('SESSION_IN_USE'));
        return;
      }
      socket.data.hostId = id;
      hostSockets.set(id, socket.id);
    }
    next();
  });
  let broadcastTimer: ReturnType<typeof setTimeout> | undefined;
  const broadcast = () => {
    broadcastTimer = undefined;
    const publicView = engine.view();
    const hostView = engine.view(undefined, true);
    const members = new Set(engine.current?.members || []);
    for (const socket of io.sockets.sockets.values()) {
      const host = socket.data.hostId && validHost(socket.data.hostId);
      if (socket.data.hostId && !host) {
        socket.disconnect(true);
        continue;
      }
      socket.emit('room.snapshot', engine.viewForBroadcast(
        socket.data.playerId, Boolean(host), publicView, hostView, members,
      ));
    }
  };
  engine.onChange = () => {
    if (broadcastTimer) return;
    broadcastTimer = setTimeout(broadcast, 1000);
    broadcastTimer.unref();
  };
  engine.onSumo = (snapshot, events) => {
    const members = new Set(engine.current?.members || []);
    for (const socket of io.sockets.sockets.values()) {
      const host = Boolean(socket.data.hostId && validHost(socket.data.hostId));
      if (!host && !members.has(socket.data.playerId)) continue;
      socket.emit('sumo.snapshot', snapshot);
      for (const event of events) socket.emit('sumo.event', event);
    }
  };
  io.on('connection', (socket) => {
    socket.emit(
      'room.snapshot',
      engine.view(undefined, Boolean(socket.data.hostId)),
    );
    let rate = { at: Date.now(), count: 0 };
    socket.on('sumo.input', (input) => { engine.sumoInput(socket.data.playerId, socket.id, input); });
    socket.on('sumo.sync', () => {
      const snapshot = engine.sumoSnapshot(socket.data.playerId, Boolean(socket.data.hostId && validHost(socket.data.hostId)));
      if (snapshot) socket.emit('sumo.snapshot', snapshot);
    });
    socket.use((_packet, next) => {
      if (Date.now() - rate.at >= 1000) rate = { at: Date.now(), count: 0 };
      if (++rate.count > 60) {
        socket.disconnect(true);
        return;
      }
      next();
    });
    socket.on('room.join', (payload: JoinRoomPayload, reply?: Reply) => {
      if (typeof reply !== 'function') return;
      try {
        const result = engine.join(payload, socket.id, (id) =>
          io.sockets.sockets.has(id),
        );
        socket.data.playerId = result.playerId;
        const view = engine.view(result.playerId, Boolean(socket.data.hostId));
        reply({
          ok: true,
          data: {
            ...view,
            participantId: result.playerId,
            sessionToken: result.token,
            code: engine.room.code,
          },
        });
      } catch (error) {
        reply(failure(error));
      }
    });
    socket.on(
      'room.resume',
      (payload: { code: string; sessionToken: string }, reply?: Reply) => {
        if (typeof reply !== 'function') return;
        try {
          if (!payload || payload.code !== engine.room.code)
            throw new GameError('SESSION_INVALID');
          const id = engine.resume(payload.sessionToken, socket.id, (s) =>
            io.sockets.sockets.has(s),
          );
          socket.data.playerId = id;
          reply({
            ok: true,
            data: engine.view(id, Boolean(socket.data.hostId)),
          });
        } catch (error) {
          reply(failure(error));
        }
      },
    );
    socket.on('room.sync', (_payload: unknown, reply?: Reply) => {
      if (typeof reply === 'function')
        reply({
          ok: true,
          data: engine.view(
            socket.data.playerId,
            Boolean(socket.data.hostId && validHost(socket.data.hostId)),
          ),
        });
    });
    for (const event of [
      'host.create',
      'host.save',
      'host.openLobby',
      'host.startRound',
      'host.adjustTime',
      'host.closeRound',
      'host.nextRound',
      'host.retryRound',
      'host.end',
    ]) {
      socket.on(event, (payload: HostCommand, reply?: Reply) => {
        if (typeof reply !== 'function') return;
        if (
          !socket.data.hostId ||
          !validHost(socket.data.hostId) ||
          hostSockets.get(socket.data.hostId) !== socket.id
        ) {
          reply(failure(new GameError('UNAUTHORIZED')));
          return;
        }
        reply(engine.command(socket.data.hostId, event, payload));
        // Also send CLOSING after an unsuccessful commit so the UI exposes retry.
        socket.emit('room.snapshot', engine.view(socket.data.playerId, true));
      });
    }
    for (const event of ['game.move', 'game.restart']) {
      socket.on(event, (payload: GameMovePayload, reply?: Reply) => {
        if (typeof reply === 'function')
          reply(
            engine.move(
              socket.data.playerId,
              socket.id,
              payload,
              event === 'game.restart',
            ),
          );
      });
    }
    socket.on('disconnect', () => {
      if (hostSockets.get(socket.data.hostId) === socket.id)
        hostSockets.delete(socket.data.hostId);
      try {
        engine.disconnect(socket.id);
      } catch {
        /* The in-memory socket is already gone; resume checks the live registry. */
      }
    });
  });
  return {
    engine,
    stop: () => {
      if (broadcastTimer) clearTimeout(broadcastTimer);
      engine.stop();
    },
    async handleHttp(
      req: IncomingMessage,
      res: ServerResponse,
    ): Promise<boolean> {
      const url = new URL(req.url || '/', 'http://localhost');
      if (
        !['/api/host/session', '/api/room', '/api/tournaments'].includes(
          url.pathname,
        ) &&
        !/^\/api\/tournaments\/[^/]+\/(rounds|results)$/.test(url.pathname)
      )
        return false;
      try {
        if (req.method === 'GET' && url.pathname === '/api/room') {
          send(res, 200, { ok: true, data: engine.view() });
          return true;
        }
        if (req.method === 'GET' && url.pathname === '/api/host/session') {
          send(res, 200, {
            ok: true,
            data: { authenticated: Boolean(hostId(req)) },
          });
          return true;
        }
        if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method || ''))
          throw new GameError('INVALID_STATE');
        if (
          req.method !== 'GET' &&
          req.headers.origin &&
          ![config.webOrigin, ...config.additionalWebOrigins].includes(req.headers.origin)
        )
          throw new GameError('FORBIDDEN');
        if (url.pathname === '/api/host/session' && req.method === 'POST') {
          const address = req.socket.remoteAddress || 'unknown';
          const now = Date.now();
          for (const [key, value] of loginAttempts)
            if (value.until < now) loginAttempts.delete(key);
          const limits = loginAttempts.get(address) || {
            count: 0,
            until: now + 60_000,
          };
          limits.count++;
          loginAttempts.set(address, limits);
          if (limits.count > 10) {
            send(res, 429, failure(new GameError('FORBIDDEN')));
            return true;
          }
          const input = await body(req);
          const actual = tokenHash(
            typeof input.secret === 'string' ? input.secret : '',
          );
          if (
            !timingSafeEqual(
              Buffer.from(actual),
              Buffer.from(tokenHash(config.hostSecret)),
            )
          )
            throw new GameError('UNAUTHORIZED');
          const token = randomBytes(32).toString('hex');
          const id = randomUUID();
          db.exec('BEGIN IMMEDIATE');
          try {
            db.prepare(
              'UPDATE host_sessions SET revoked_at=? WHERE revoked_at IS NULL',
            ).run(now);
            db.prepare(
              'INSERT INTO host_sessions (id,token_hash,created_at,expires_at) VALUES (?,?,?,?)',
            ).run(id, tokenHash(token), now, now + 8 * 60 * 60 * 1000);
            db.exec('COMMIT');
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }
          res.setHeader(
            'Set-Cookie',
            `game_host=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${req.headers.origin?.startsWith('https:') ? '; Secure' : ''}`,
          );
          engine.onChange();
          send(res, 200, { ok: true, data: { authenticated: true } });
          return true;
        }
        const id = hostId(req);
        if (!id) throw new GameError('UNAUTHORIZED');
        if (url.pathname === '/api/host/session' && req.method === 'DELETE') {
          db.prepare('UPDATE host_sessions SET revoked_at=? WHERE id=?').run(
            Date.now(),
            id,
          );
          res.setHeader(
            'Set-Cookie',
            'game_host=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
          );
          engine.onChange();
          send(res, 200, { ok: true, data: {} });
          return true;
        }
        if (req.method === 'GET' && url.pathname.endsWith('/results')) {
          if (url.pathname.split('/')[3] !== engine.room.tournamentId)
            throw new GameError('INVALID_ROOM');
          send(res, 200, { ok: true, data: engine.query(url.searchParams) });
          return true;
        }
        if (url.pathname === '/api/tournaments' && req.method === 'POST') {
          if (hostSockets.get(id) !== req.headers['x-game-controller'])
            throw new GameError('SESSION_IN_USE');
          const result = engine.command(id, 'host.create', await body(req));
          send(res, result.ok ? 201 : 400, result);
          return true;
        }
        if (url.pathname.endsWith('/rounds') && req.method === 'PUT') {
          if (hostSockets.get(id) !== req.headers['x-game-controller'])
            throw new GameError('SESSION_IN_USE');
          if (url.pathname.split('/')[3] !== engine.room.tournamentId)
            throw new GameError('INVALID_ROOM');
          const result = engine.command(id, 'host.save', await body(req));
          send(res, result.ok ? 200 : 400, result);
          return true;
        }
        throw new GameError('INVALID_STATE');
      } catch (error) {
        const result = failure(error);
        send(
          res,
          error instanceof GameError
            ? error.code === 'UNAUTHORIZED'
              ? 401
              : error.code === 'FORBIDDEN'
                ? 403
                : 400
            : 500,
          result,
        );
        return true;
      }
    },
  };
}
