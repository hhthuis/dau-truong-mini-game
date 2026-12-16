import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { SumoEvent, SumoInput, SumoPlayerView, SumoSnapshot, SumoPhase } from '../../../../packages/protocol/src/sumo.js';
import { SUMO, collide, createFloor, spawnBody, stepBody } from '../../../../packages/game-rules/src/sumo/physics.js';

interface Player extends SumoPlayerView {
  tokenHash: string; socketId: string | null; disconnectedAt: number;
  receivedSeq: number; queue: SumoInput[]; inputAt: number; mx: number; mz: number;
}
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export class SumoMatch {
  readonly players = new Map<string, Player>();
  matchId: string = randomUUID(); tick = 0; timeMs = Date.now();
  phase: SumoPhase = 'waiting'; round = 0; seed = 0; startsAt = 0; endsAt = 0;
  controllerId: string | null = null; activeIds: string[] = [];
  roundWinner: string | null = null; winner: string | null = null;
  qualifyingSlots = 1;
  qualifiedIds: string[] = [];
  readonly qualificationTimes = new Map<string, number>();
  private floor = createFloor(0);
  private pairs = new Map<string, number>();
  private eventSeq = 0;
  private tournamentMode = false;
  events: SumoEvent[] = [];

  constructor(readonly code: string) {}

  join(socketId: string, name: string, token?: string) {
    if (token) {
      const p = [...this.players.values()].find((p) => p.tokenHash === hash(token));
      if (!p) throw new Error('Phiên Sumo đã hết hạn. Hãy vào phòng lại.');
      if (p.socketId && p.socketId !== socketId) throw new Error('Phiên này đang mở ở một tab khác.');
      p.socketId = socketId; p.connected = true; p.queue = []; p.mx = p.mz = 0;
      p.lastSeq = p.receivedSeq;
      if (!this.controllerId) this.controllerId = p.id;
      return { playerId: p.id, token };
    }
    if (this.players.size >= SUMO.capacity) throw new Error('Phòng đã đủ 30 người.');
    const id = randomUUID(), secret = randomBytes(32).toString('hex');
    const index = this.players.size;
    this.players.set(id, { id, name, color: `hsl(${Math.round(index * 137.508) % 360}, 78%, ${index % 2 ? 64 : 52}%)`,
      connected: true, score: 0, out: true, lastSeq: 0, body: spawnBody(index, SUMO.capacity),
      tokenHash: hash(secret), socketId, disconnectedAt: 0, receivedSeq: 0, queue: [], inputAt: this.timeMs, mx: 0, mz: 0 });
    if (!this.controllerId) this.controllerId = id;
    return { playerId: id, token: secret };
  }

  beginTournament(participants: { id: string; name: string; socketId: string | null }[], matchId: string, seed: number, now: number, startsAt: number, slots: number) {
    if (participants.length < 2 || participants.length > SUMO.capacity) throw new Error('Sumo cần từ 2 đến 30 người.');
    this.tournamentMode = true; this.players.clear(); this.matchId = matchId; this.timeMs = now;
    this.qualifyingSlots = Math.min(slots, participants.length); this.qualifiedIds = []; this.qualificationTimes.clear();
    this.round = 0;
    for (const p of participants) {
      const session = this.join(p.socketId || `disconnected:${p.id}`, p.name);
      const player = this.players.get(session.playerId)!;
      this.players.delete(session.playerId); player.id = p.id; player.socketId = p.socketId;
      player.connected = Boolean(p.socketId); player.disconnectedAt = now;
      this.players.set(p.id, player);
    }
    this.controllerId = null; this.nextRound();
    this.seed = seed; this.floor = createFloor(seed); this.startsAt = startsAt;
  }

  connectParticipant(id: string, socketId: string | null) {
    const p = this.players.get(id);
    if (!p || p.socketId === socketId) return;
    p.socketId = socketId; p.connected = Boolean(socketId); p.disconnectedAt = this.timeMs;
    p.queue = []; p.mx = p.mz = 0; p.lastSeq = p.receivedSeq;
  }

  neutralize() {
    for (const p of this.players.values()) { p.queue = []; p.mx = p.mz = 0; p.lastSeq = p.receivedSeq; }
  }

  disconnect(socketId: string) {
    const p = [...this.players.values()].find((p) => p.socketId === socketId);
    if (!p) return;
    p.connected = false; p.socketId = null; p.disconnectedAt = this.timeMs;
    p.queue = []; p.mx = p.mz = 0;
    if (this.controllerId === p.id) this.controllerId = [...this.players.values()].find((p) => p.connected)?.id ?? null;
  }

  start(playerId: string, replay = false) {
    if (playerId !== this.controllerId) throw new Error('Chỉ chủ phòng có thể bắt đầu trận.');
    if (replay ? this.phase !== 'results' : this.phase !== 'waiting') throw new Error('Trạng thái trận đã thay đổi.');
    if ([...this.players.values()].filter((p) => p.connected).length < 2) throw new Error('Cần ít nhất 2 người để bắt đầu.');
    if (replay) {
      this.matchId = randomUUID(); this.round = 0; this.winner = null;
      this.qualifiedIds = []; this.qualificationTimes.clear();
      for (const p of this.players.values()) p.score = 0;
    }
    this.nextRound();
  }

  private nextRound() {
    this.activeIds = [...this.players.values()].filter((p) => !this.qualifiedIds.includes(p.id) && (this.tournamentMode || p.connected)).map((p) => p.id);
    this.round++; this.seed = randomBytes(4).readUInt32LE(); this.floor = createFloor(this.seed);
    this.startsAt = this.timeMs + SUMO.countdownMs; this.endsAt = 0;
    this.roundWinner = null; this.phase = 'countdown'; this.pairs.clear();
    for (const p of this.players.values()) {
      const index = this.activeIds.indexOf(p.id);
      p.out = index < 0; p.queue = []; p.mx = p.mz = 0; p.lastSeq = p.receivedSeq;
      if (index >= 0) p.body = spawnBody(index, this.activeIds.length);
    }
  }

  input(playerId: string, socketId: string, input: SumoInput): boolean {
    const p = this.players.get(playerId);
    if (!p || p.socketId !== socketId || !input || this.phase !== 'fight' || p.out
      || input.matchId !== this.matchId || input.round !== this.round
      || !Number.isSafeInteger(input.seq) || input.seq <= p.receivedSeq || input.seq > 1e12
      || !Number.isFinite(input.mx) || !Number.isFinite(input.mz)
      || Math.abs(input.mx) > 1 || Math.abs(input.mz) > 1 || typeof input.dash !== 'boolean'
      || p.queue.length >= 10) return false;
    p.receivedSeq = input.seq; p.inputAt = this.timeMs;
    p.queue.push({ matchId: input.matchId, round: input.round, seq: input.seq, mx: input.mx, mz: input.mz, dash: input.dash });
    return true;
  }

  private event(type: SumoEvent['type'], data: Partial<SumoEvent> = {}) {
    this.events.push({ id: ++this.eventSeq, matchId: this.matchId, round: this.round, tick: this.tick, type, ...data });
  }

  advance() {
    this.tick++; this.timeMs += SUMO.step * 1000;
    // Continue the visual fall of eliminated bodies without allowing input or scoring again.
    for (const p of this.players.values()) {
      if (p.out && p.body.falling && p.body.y > -16) {
        stepBody(p.body, 0, 0, false, SUMO.step, (this.timeMs - this.startsAt) / 1000, this.floor);
      }
    }
    if (this.phase === 'countdown') {
      if (this.timeMs >= this.startsAt) this.phase = 'fight';
      return;
    }
    if (this.phase === 'over') {
      if (this.timeMs >= this.endsAt) {
        if (this.tournamentMode || [...this.players.values()].filter((p) => p.connected).length >= 2) this.nextRound();
        else this.phase = 'waiting';
      }
      return;
    }
    if (this.phase !== 'fight') return;
    const time = (this.timeMs - this.startsAt) / 1000;
    for (const id of this.activeIds) {
      const p = this.players.get(id)!;
      if (p.out) continue;
      const input = p.queue.shift();
      if (input) { p.lastSeq = input.seq; p.mx = input.mx; p.mz = input.mz; }
      if (!p.connected || this.timeMs - p.inputAt > SUMO.inputTimeoutMs) {
        p.mx = p.mz = 0; p.queue = []; p.lastSeq = p.receivedSeq;
      }
      stepBody(p.body, p.mx, p.mz, input?.dash === true && p.connected, SUMO.step, time, this.floor);
    }
    const alive = this.activeIds.map((id) => this.players.get(id)!).filter((p) => !p.out);
    for (const hit of collide(alive, this.timeMs, this.pairs)) this.event('bump', { bump: hit });
    for (const p of alive) {
      // Falling is irreversible; recheck after collision displacement too.
      if (!p.body.falling && !this.floor(p.body.x, p.body.z, time)) p.body.falling = true;
      if (p.body.y < SUMO.outY || (!p.connected && this.timeMs - p.disconnectedAt >= SUMO.disconnectMs)) {
        p.out = true; p.queue = []; p.mx = p.mz = 0;
        this.event('out', { playerId: p.id });
      }
    }
    const left = alive.filter((p) => !p.out);
    // Do not award a point to the last body if it is already falling as well.
    if (left.length > 1 || left.some((p) => p.body.falling)) return;
    this.roundWinner = left[0]?.id ?? null;
    if (left[0]) left[0].score++;
    if (left[0] && left[0].score >= SUMO.target && !this.qualifiedIds.includes(left[0].id)) {
      this.qualifiedIds.push(left[0].id); this.qualificationTimes.set(left[0].id, this.timeMs);
      this.event('qualified', { playerId: left[0].id });
    }
    this.winner = this.qualifiedIds.length >= this.qualifyingSlots ? this.qualifiedIds[0] : null;
    this.phase = this.winner ? 'results' : 'over'; this.endsAt = this.timeMs + SUMO.overMs;
    this.event('round-end', { winner: this.roundWinner });
    if (this.winner) this.event('match-end', { winner: this.winner });
  }

  snapshot(): SumoSnapshot {
    return { room: this.code, matchId: this.matchId, tick: this.tick, timeMs: this.timeMs,
      phase: this.phase, round: this.round, seed: this.seed, startsAt: this.startsAt, endsAt: this.endsAt,
      controllerId: this.controllerId, activeIds: [...this.activeIds],
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color,
        connected: p.connected, score: p.score, out: p.out, lastSeq: p.lastSeq, body: { ...p.body } })),
      roundWinner: this.roundWinner, winner: this.winner,
      qualifyingSlots: this.qualifyingSlots, qualifiedIds: [...this.qualifiedIds] };
  }
}
