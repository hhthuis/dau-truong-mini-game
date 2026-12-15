import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import path from 'node:path';
import { Server } from 'socket.io';
import type { HealthData, ProtocolResponse } from '@game/protocol';
import { attachTournament } from './transport.js';
import { PROJECT_ROOT, type ServerConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { migrate } from './db/migrate.js';

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

export function createGameServer(
  config: ServerConfig,
  webDirectory = path.join(PROJECT_ROOT, 'dist'),
  options?: { clock?: () => number; countdownMs?: number },
) {
  const db = openDatabase(config.databasePath);
  try {
    migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }
  const http = createServer((req, res) => {
    void (async () => {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (await tournament.handleHttp(req, res)) return;
      if (pathname === '/api/health') {
        if (req.method !== 'GET') {
          res.setHeader('Allow', 'GET');
          json(res, 405, {
            ok: false,
            error: {
              code: 'METHOD_NOT_ALLOWED',
              message: 'Chỉ hỗ trợ GET.',
              retryable: false,
            },
          });
          return;
        }
        try {
          db.prepare('SELECT 1').get();
          const data: HealthData = {
            service: 'game-server',
            status: 'ok',
            database: 'ok',
            environment: config.environment,
            serverTime: tournament.engine.now(),
          };
          json(res, 200, {
            ok: true,
            data,
          } satisfies ProtocolResponse<HealthData>);
        } catch {
          json(res, 503, {
            ok: false,
            error: {
              code: 'STORAGE_ERROR',
              message: 'Cơ sở dữ liệu chưa sẵn sàng.',
              retryable: true,
            },
          });
        }
        return;
      }
      if (
        pathname.startsWith('/api/') ||
        pathname === '/api' ||
        !['GET', 'HEAD'].includes(req.method || '')
      ) {
        json(res, 404, {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy đường dẫn.',
            retryable: false,
          },
        });
        return;
      }
      // Serve the production SPA on the same origin as HTTP and Socket.IO.
      let decoded: string;
      try {
        decoded = decodeURIComponent(pathname);
      } catch {
        json(res, 400, { ok: false });
        return;
      }
      const root = path.resolve(webDirectory);
      let filename = path.resolve(root, '.' + decoded);
      if (!filename.startsWith(root + path.sep) && filename !== root) {
        json(res, 404, { ok: false });
        return;
      }
      const file = await stat(filename).catch(() => null);
      if (!file?.isFile()) {
        if (
          path.extname(decoded) ||
          !existsSync(path.join(root, 'index.html'))
        ) {
          json(res, 404, {
            ok: false,
            error: {
              code: 'NOT_FOUND',
              message: 'Chạy npm run build để tạo giao diện.',
              retryable: false,
            },
          });
          return;
        }
        filename = path.join(root, 'index.html');
      }
      const ext = path.extname(filename);
      res.writeHead(200, {
        'Content-Type':
          mimeTypes[ext] || 'application/octet-stream',
        ...(ext === '.html' ? { 'Cache-Control': 'no-cache' } : {}),
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = createReadStream(filename);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    })().catch(() => {
      if (!res.headersSent)
        json(res, 500, {
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Lỗi máy chủ.',
            retryable: true,
          },
        });
      else res.destroy();
    });
  });
  const allowedWebOrigins = [config.webOrigin, ...config.additionalWebOrigins];
  const io = new Server(http, {
    cors: { origin: allowedWebOrigins, credentials: true },
    allowRequest: (req, reply) =>
      reply(
        null,
        !req.headers.origin || allowedWebOrigins.includes(req.headers.origin),
      ),
    maxHttpBufferSize: 16 * 1024,
    pingInterval: 5000,
    pingTimeout: 15000,
  });
  const tournament = attachTournament(db, config, io, options);
  io.on('connection', (socket) => {
    socket.emit('server.ready', { serverTime: tournament.engine.now() });
    socket.on('room.clock', (payload, reply) => {
      if (typeof reply !== 'function') return;
      if (
        !payload ||
        !Number.isSafeInteger(payload.clientSentAt) ||
        payload.clientSentAt < 0
      ) {
        reply({
          ok: false,
          error: {
            code: 'INVALID_CONFIG',
            message: 'clientSentAt không hợp lệ.',
            retryable: false,
          },
        });
        return;
      }
      reply({
        ok: true,
        data: { clientSentAt: payload.clientSentAt, serverTime: tournament.engine.now() },
      });
    });
  });
  let closing: Promise<void> | undefined;
  const close = () => {
    if (closing) return closing;
    tournament.stop();
    closing = new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => http.closeAllConnections(), 3000);
      deadline.unref();
      io.close(() => {
        clearTimeout(deadline);
        try {
          db.close();
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
    return closing;
  };
  return {
    http,
    io,
    db,
    close,
    tournament: tournament.engine,
    async listen() {
      await new Promise<void>((resolve, reject) => {
        const onError = (error: Error) => {
          http.off('listening', onListening);
          reject(error);
        };
        const onListening = () => {
          http.off('error', onError);
          resolve();
        };
        http.once('error', onError);
        http.once('listening', onListening);
        http.listen(config.port, config.host);
      });
      const address = http.address();
      if (!address || typeof address === 'string')
        throw new Error('Không lấy được cổng HTTP.');
      return address.port;
    },
  };
}
