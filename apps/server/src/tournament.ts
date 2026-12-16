import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { SumoMatch } from './games/sumoMatch.js';
import { SUMO } from '../../../packages/game-rules/src/sumo/physics.js';
import type { SumoInput, SumoSnapshot, SumoEvent } from '../../../packages/protocol/src/sumo.js';
import type { DatabaseSync } from 'node:sqlite';
import {
  buildTwoRoundTemplate,
  createM4Board,
  applyM4Move,
  resetM4Board,
  isM4Won,
  m4Progress,
  publicM4Board,
  getAlternateLevelForRetry,
  supportsSeededRetry,
  validateTournamentConfig,
  DEFAULT_SCHULTE_OPTIONS,
  isSchulteOptions,
  DEFAULT_FLAPPY_BIRD_OPTIONS,
  isFlappyBirdOptions,
} from '@game/game-rules';
import {
  ERROR_MESSAGES_VI,
  type AttemptSnapshot,
  type ErrorCode,
  type GameAckResult,
  type GameMovePayload,
  type HostCommand,
  type HostEventLog,
  type HostParticipantRow,
  type JoinRoomPayload,
  type LeaderboardEntry,
  type GameBoardView,
  type GameKey,
  type PaginatedResultsResponse,
  type PlayerAttemptResult,
  type PlayerPrivateSnapshot,
  type PlayerRoundHistoryItem,
  type ProtocolResponse,
  type RoomSnapshot,
  type RoundConfig,
  type SchulteOptions,
  type FlappyBirdOptions,
  type TournamentView,
} from '@game/protocol';

export class GameError extends Error {
  constructor(
    public code: ErrorCode,
    public fieldErrors?: Record<string, string>,
  ) {
    super(ERROR_MESSAGES_VI[code]);
  }
}
export const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

function encodeRoundLevelVersion(round: RoundConfig): string {
  if (round.gameKey === 'flappy-bird') {
    const options = isFlappyBirdOptions(round.flappyBirdOptions)
      ? round.flappyBirdOptions
      : DEFAULT_FLAPPY_BIRD_OPTIONS;
    return JSON.stringify({ version: '1', flappyBirdOptions: options });
  }
  if (round.gameKey !== 'schulte') return '1';
  const options = isSchulteOptions(round.schulteOptions)
    ? round.schulteOptions
    : DEFAULT_SCHULTE_OPTIONS;
  return JSON.stringify({ version: '1', schulteOptions: options });
}

function decodeFlappyBirdOptions(value: unknown): FlappyBirdOptions | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const parsed = JSON.parse(value) as { flappyBirdOptions?: unknown };
    return isFlappyBirdOptions(parsed.flappyBirdOptions)
      ? { ...parsed.flappyBirdOptions }
      : undefined;
  } catch {
    return undefined;
  }
}

function decodeSchulteOptions(value: unknown): SchulteOptions | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const parsed = JSON.parse(value) as { schulteOptions?: unknown };
    return isSchulteOptions(parsed.schulteOptions)
      ? { ...parsed.schulteOptions }
      : undefined;
  } catch {
    return undefined;
  }
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
export function failure<T>(error: unknown): ProtocolResponse<T> {
  const known = error instanceof GameError;
  const code = known ? error.code : 'STORAGE_ERROR';
  return {
    ok: false,
    error: {
      code,
      message: ERROR_MESSAGES_VI[code],
      fieldErrors: known ? error.fieldErrors : undefined,
      retryable: [
        'STORAGE_ERROR',
        'SESSION_IN_USE',
        'VERSION_CONFLICT',
      ].includes(code),
    },
  };
}

interface Participant {
  id: string;
  name: string;
  hash: string;
  requestId: string;
  socketId: string | null;
  eligibility: PlayerPrivateSnapshot['eligibility'];
  eliminatedAt: number | null;
  board: GameBoardView | null;
  seq: number;
  revision: number;
  elapsed: number | null;
  finishOrder: number | null;
  finishedAt: number | null;
  acks: Record<number, { fingerprint: string; result: GameAckResult }>;
  history: PlayerRoundHistoryItem[];
}
interface StoredAttempt {
  snapshot: AttemptSnapshot;
  members: string[];
  initial: GameBoardView;
  results: HostParticipantRow[];
}
interface State {
  room: RoomSnapshot;
  players: Record<string, Participant>;
  attempts: StoredAttempt[];
  events: HostEventLog[];
  order: number;
  lockedAt?: number;
  endedAt?: number;
}

export function emptyRoom(now = Date.now()): RoomSnapshot {
  const rounds = buildTwoRoundTemplate(3);
  rounds[0].qualifyingSlots = 2;
  return {
    tournamentId: '',
    tournamentName: 'Giải thử nghiệm hai vòng',
    code: '',
    roomVersion: 0,
    status: 'DRAFT',
    capacity: 3,
    registeredCount: 0,
    connectedCount: 0,
    disconnectedCount: 0,
    rounds,
    currentAttempt: null,
    serverTime: now,
    endedReason: null,
    endedNote: null,
    champion: null,
    finalStandings: [],
  };
}

export class Tournament {
  private state: State;
  private interval: ReturnType<typeof setInterval>;
  private lastBroadcast = 0;
  private sumo: SumoMatch | null = null;
  private sumoTimer: ReturnType<typeof setInterval>;
  private sumoLastAt = 0;
  private sumoAccumulator = 0;
  private sumoPublishedAt = 0;
  onSumo: (snapshot: SumoSnapshot, events: SumoEvent[]) => void = () => {};
  onChange: () => void = () => {};
  readonly now: () => number;

  constructor(
    private db: DatabaseSync,
    private secret: string,
    clock?: () => number,
    private countdownMs = 5000,
  ) {
    const epoch = Date.now() - performance.now();
    this.now = clock || (() => epoch + performance.now());
    this.state = {
      room: emptyRoom(this.now()),
      players: {},
      attempts: [],
      events: [],
      order: 0,
    };
    const saved = db
      .prepare(
        `SELECT c.state_json FROM room_checkpoints c JOIN tournaments t ON t.id=c.tournament_id ORDER BY (t.status != 'ENDED') DESC, t.created_at DESC, t.rowid DESC LIMIT 1`,
      )
      .get();
    if (saved) this.state = JSON.parse(String(saved.state_json)) as State;
    else this.loadSeed();
    this.reconcileParticipants();
    for (const player of Object.values(this.state.players)) {
      player.socketId = null;
      player.board = null;
      player.acks = {};
    }
    const attempt = this.current;
    if (
      attempt &&
      ['COUNTDOWN', 'RUNNING', 'AWAITING_EXTENSION', 'CLOSING'].includes(
        attempt.snapshot.status,
      )
    ) {
      this.atomic(() => {
        attempt.snapshot.status = 'INTERRUPTED';
        attempt.snapshot.closeReason = 'SERVER_RESTART';
        this.room.roomVersion++;
        this.persistAttempt();
        this.checkpoint();
      });
    }
    this.interval = setInterval(() => {
      try {
        this.advance();
        if (this.now() - this.lastBroadcast >= 1000) {
          this.lastBroadcast = this.now();
          this.onChange();
        }
      } catch {
        /* The closing barrier is retained and the host can retry. */
      }
    }, 50);
    this.interval.unref();
    this.sumoTimer = setInterval(() => {
      try { this.advanceSumo(); } catch { /* Qualification persistence is retried on the next tick. */ }
    }, 1000 / 60);
    this.sumoTimer.unref();
  }
  stop() {
    clearInterval(this.interval);
    clearInterval(this.sumoTimer);
  }

  private ensureSumo() {
    const attempt = this.current;
    if (!attempt || attempt.snapshot.gameKey !== 'sumo-bumpers' || this.room.status !== 'IN_PROGRESS'
      || !['COUNTDOWN', 'RUNNING', 'AWAITING_EXTENSION', 'CLOSING'].includes(attempt.snapshot.status)) return null;
    if (this.sumo?.matchId !== attempt.snapshot.attemptId) {
      if (attempt.initial.kind !== 'sumo-bumpers') return null;
      const match = new SumoMatch(this.room.code);
      match.beginTournament(attempt.members.map((id) => ({ id, name: this.state.players[id].name, socketId: this.state.players[id].socketId })),
        attempt.snapshot.attemptId, attempt.initial.seed, attempt.snapshot.startsAt, attempt.snapshot.startsAt, attempt.snapshot.effectiveSlots);
      this.sumo = match; this.sumoLastAt = this.now(); this.sumoAccumulator = 0;
    }
    return this.sumo;
  }

  sumoSnapshot(playerId?: string, host = false): SumoSnapshot | null {
    if (!host && (!playerId || !this.state.players[playerId])) return null;
    const match = this.ensureSumo();
    if (!match) return null;
    const snapshot = match.snapshot();
    snapshot.inputEpoch = this.current!.snapshot.inputEpoch;
    if (['AWAITING_EXTENSION', 'CLOSING'].includes(this.current!.snapshot.status)) snapshot.phase = 'paused';
    return snapshot;
  }

  sumoInput(playerId: string | undefined, socketId: string, input: SumoInput) {
    const p = playerId ? this.state.players[playerId] : null;
    if (!p || p.socketId !== socketId || p.eligibility !== 'ELIGIBLE' || this.current?.snapshot.status !== 'RUNNING'
      || this.now() >= this.current.snapshot.endsAt) return false;
    if (input?.inputEpoch !== this.current.snapshot.inputEpoch) return false;
    return this.ensureSumo()?.input(p.id, socketId, input) ?? false;
  }

  advanceSumo() {
    const match = this.ensureSumo();
    if (!match) { this.sumoLastAt = this.now(); return; }
    const a = this.current!.snapshot;
    const now = this.now();
    for (const id of this.current!.members) match.connectParticipant(id, this.state.players[id].socketId);
    if (a.status !== 'RUNNING' || now >= a.endsAt) {
      this.sumoLastAt = now; this.sumoAccumulator = 0;
      match.neutralize();
      if (now - this.sumoPublishedAt >= 66) { this.sumoPublishedAt = now; this.onSumo(this.sumoSnapshot(undefined, true)!, []); }
      return;
    }
    this.sumoAccumulator += Math.min(250, Math.max(0, now - this.sumoLastAt)); this.sumoLastAt = now;
    while (this.sumoAccumulator >= SUMO.step * 1000) {
      this.sumoAccumulator -= SUMO.step * 1000;
      match.advance();
      for (const id of this.current!.members) {
        const p = this.state.players[id], body = match.players.get(id)!;
        if (p.board?.kind === 'sumo-bumpers') {
          const old = p.board;
          const qualified = match.qualifiedIds.includes(id);
          p.board = { ...old, score: body.score, round: match.round,
            matchComplete: match.phase === 'results', qualified: qualified ? true : match.phase === 'results' ? false : null,
            status: qualified ? 'won' : match.phase === 'results' ? 'lost' : 'playing' };
          if (old.score !== body.score || old.round !== match.round || old.matchComplete !== p.board.matchComplete) p.revision++;
        }
      }
      const newQualifiers = match.qualifiedIds.filter((id) => this.state.players[id].elapsed === null);
      if (newQualifiers.length) {
        this.atomic(() => {
          for (const id of newQualifiers) {
            const p = this.state.players[id];
            p.elapsed = Math.max(0, match.qualificationTimes.get(id)! - a.startsAt);
            p.finishOrder = ++this.state.order; p.finishedAt = Math.floor(now); p.eligibility = 'FINISHED';
            this.db.prepare(`INSERT INTO round_results (attempt_id,participant_id,result_status,elapsed_ms,finish_order,progress_summary,finished_at) VALUES (?,?,'FINISHED',?,?,?,?)`)
              .run(a.attemptId, id, p.elapsed, p.finishOrder, this.progress(p), p.finishedAt);
            this.persistPlayer(p);
          }
          this.checkpoint();
        });
        this.onChange();
      }
      const events = match.events.splice(0);
      if (match.tick % 2 === 0 || events.length) { this.sumoPublishedAt = now; this.onSumo(this.sumoSnapshot(undefined, true)!, events); }
    }
  }
  get room() {
    return this.state.room;
  }
  get current() {
    return this.state.attempts.at(-1);
  }
  private atomic<T>(work: () => T): T {
    const backup = structuredClone(this.state);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const value = work();
      this.db.exec('COMMIT');
      return value;
    } catch (error) {
      this.db.exec('ROLLBACK');
      this.state = backup;
      throw error;
    }
  }
  private checkpoint() {
    this.room.currentAttempt = this.current?.snapshot || null;
    this.db
      .prepare(
        `UPDATE tournaments SET name=?,status=?,capacity=?,room_version=?,locked_at=?,ended_at=?,ended_reason=?,ended_note=?,champion_participant_id=? WHERE id=?`,
      )
      .run(
        this.room.tournamentName,
        this.room.status,
        this.room.capacity,
        this.room.roomVersion,
        this.state.lockedAt ?? null,
        this.state.endedAt ?? null,
        this.room.endedReason,
        this.room.endedNote,
        this.room.champion?.participantId || null,
        this.room.tournamentId,
      );
    const snapshot = structuredClone(this.state);
    for (const p of Object.values(snapshot.players)) {
      p.board = null;
      p.socketId = null;
      p.acks = {};
    }
    this.db
      .prepare(
        `INSERT INTO room_checkpoints VALUES (?,?,?) ON CONFLICT(tournament_id) DO UPDATE SET state_json=excluded.state_json,updated_at=excluded.updated_at`,
      )
      .run(
        this.room.tournamentId,
        JSON.stringify(snapshot),
        Math.floor(this.now()),
      );
  }
  private loadSeed() {
    const row = this.db
      .prepare(`SELECT * FROM tournaments ORDER BY (status != 'ENDED') DESC, created_at DESC, rowid DESC LIMIT 1`)
      .get();
    if (!row) return;
    const room = this.room;
    room.tournamentId = String(row.id);
    room.tournamentName = String(row.name);
    room.code = String(row.room_code);
    room.status = row.status as RoomSnapshot['status'];
    room.roomVersion = Number(row.room_version);
    room.capacity = Number(row.capacity);
    this.state.lockedAt =
      row.locked_at === null ? undefined : Number(row.locked_at);
    this.state.endedAt =
      row.ended_at === null ? undefined : Number(row.ended_at);
    room.rounds = this.db
      .prepare('SELECT * FROM rounds WHERE tournament_id=? ORDER BY ordinal')
      .all(row.id!)
      .map((r) => ({
        roundNumber: Number(r.ordinal),
        gameKey: r.game_key as GameKey,
        difficulty: r.difficulty as 'easy',
        levelRef: String(r.level_ref),
        durationMs: Number(r.duration_ms),
        qualifyingSlots: Number(r.qualifying_slots),
        restartAllowed: Boolean(r.restart_allowed),
        schulteOptions: r.game_key === 'schulte' ? decodeSchulteOptions(r.level_version) : undefined,
        flappyBirdOptions: r.game_key === 'flappy-bird' ? decodeFlappyBirdOptions(r.level_version) : undefined,
      }));
    for (const p of this.db
      .prepare('SELECT * FROM participants WHERE tournament_id=?')
      .all(row.id!)) {
      this.state.players[String(p.id)] = {
        id: String(p.id),
        name: String(p.display_name),
        hash: String(p.session_hash),
        requestId: String(p.join_request_id),
        socketId: null,
        eligibility: p.eligibility as Participant['eligibility'],
        eliminatedAt: null,
        board: null,
        seq: 0,
        revision: 0,
        elapsed: null,
        finishOrder: null,
        finishedAt: null,
        acks: {},
        history: [],
      };
    }
  }
  private reconcileParticipants() {
    if (!this.room.tournamentId) return;
    for (const row of this.db.prepare(
      'SELECT * FROM participants WHERE tournament_id=?',
    ).all(this.room.tournamentId)) {
      const id = String(row.id);
      if (this.state.players[id]) continue;
      this.state.players[id] = {
        id,
        name: String(row.display_name),
        hash: String(row.session_hash),
        requestId: String(row.join_request_id),
        socketId: null,
        eligibility: row.eligibility as Participant['eligibility'],
        eliminatedAt: row.eliminated_at_round === null ? null : Number(row.eliminated_at_round),
        board: null,
        seq: 0,
        revision: 0,
        elapsed: null,
        finishOrder: null,
        finishedAt: null,
        acks: {},
        history: [],
      };
    }
  }
  private persistAttempt() {
    const a = this.current!.snapshot;
    this.db
      .prepare(
        `UPDATE attempts SET status=?,ends_at=?,paused_at=?,total_paused_ms=?,input_epoch=?,version=?,closed_at=?,close_reason=? WHERE id=?`,
      )
      .run(
        a.status,
        Math.floor(a.endsAt),
        a.pausedAt === null ? null : Math.floor(a.pausedAt),
        Math.round(a.totalPausedMs),
        a.inputEpoch,
        this.room.roomVersion,
        a.status === 'CLOSED' ? Math.floor(this.now()) : null,
        a.closeReason,
        a.attemptId,
      );
  }
  private persistPlayer(p: Participant) {
    this.db
      .prepare(
        'UPDATE participants SET eligibility=?,eliminated_at_round=?,disconnected_at=? WHERE id=?',
      )
      .run(
        p.eligibility,
        p.eliminatedAt,
        p.socketId ? null : Math.floor(this.now()),
        p.id,
      );
  }
  private finishers(): Participant[] {
    return (this.current?.members || [])
      .map((id) => this.state.players[id])
      .filter((p) => p.elapsed !== null)
      .sort(
        (a, b) => a.elapsed! - b.elapsed! || a.finishOrder! - b.finishOrder!,
      );
  }
  private standings(): LeaderboardEntry[] {
    return this.finishers().map((p, i) => ({
      rank: i + 1,
      participantId: p.id,
      displayName: p.name,
      elapsedMs: p.elapsed,
      finishOrder: p.finishOrder,
      qualified:
        this.current?.snapshot.status === 'CLOSED'
          ? (this.current.results.find((r) => r.participantId === p.id)
              ?.qualified ?? false)
          : undefined,
    }));
  }
  private liveStandings(): LeaderboardEntry[] {
    const attempt = this.current;
    if (!attempt) return [];

    const percent = (current: number, total: number) =>
      total > 0
        ? Math.max(0, Math.min(100, Math.round((current / total) * 100)))
        : 0;
    const progressPercent = (board: GameBoardView | null) => {
      if (!board) return 0;
      switch (board.kind) {
        case 'preview-stage':
          return percent(board.progressCurrent, board.progressTotal);
        case 'memory-match':
          return percent(board.matchedPairs, board.cards.length / 2);
        case 'water-sort':
          return percent(
            board.tubes.filter(
              (tube) => tube.length === board.capacity && tube.every((color) => color === tube[0]),
            ).length,
            board.tubes.length - 2,
          );
        case 'jigsaw':
          return percent(
            Math.max(0, ...board.groups.map((group) => group.length)) - 1,
            board.rows * board.columns - 1,
          );
        case 'sliding-block':
          return board.exited ? 100 : 0;
        case 'mahjong':
          return percent(board.history.length, board.tiles.length / 2);
        case 'tangram':
          return percent(board.snapped.filter(Boolean).length, board.snapped.length);
        case 'flow-connect':
          return percent(
            board.lines.filter((line) => line.length > 1).length,
            board.lines.length,
          );
        case 'schulte':
          return percent(board.correctClicks, board.size * board.size);
        case 'unspool':
          return percent(board.arrows.length - board.left, board.arrows.length);
        case 'flappy-bird':
          return percent(board.score, board.targetScore);
        case 'twenty-four':
          return percent(board.moveCount, 3);
        case 'mental-math':
          return percent(board.correctCount, board.totalQuestions);
        case 'sumo-bumpers':
          return percent(board.score, 3);
      }
    };

    const entries = attempt.members
      .map((id) => this.state.players[id])
      .filter(Boolean)
      .map((p) => ({
        participant: p,
        elapsedMs: p.elapsed,
        progressPercent: p.elapsed !== null ? 100 : progressPercent(p.board),
        progressText: p.elapsed !== null ? 'Hoàn thành' : this.progress(p),
      }));
    entries.sort((a, b) => {
      if (a.elapsedMs !== null && b.elapsedMs !== null)
        return a.elapsedMs - b.elapsedMs ||
          (a.participant.finishOrder ?? 0) - (b.participant.finishOrder ?? 0);
      if (a.elapsedMs !== null) return -1;
      if (b.elapsedMs !== null) return 1;
      return b.progressPercent - a.progressPercent ||
        b.participant.revision - a.participant.revision ||
        a.participant.name.localeCompare(b.participant.name, 'vi');
    });

    const isClosed = attempt.snapshot.status === 'CLOSED';
    return entries.slice(0, 10).map((entry, index) => ({
      rank: index + 1,
      participantId: entry.participant.id,
      displayName: entry.participant.name,
      elapsedMs: entry.elapsedMs,
      finishOrder: entry.participant.finishOrder,
      progressPercent: entry.progressPercent,
      progressText: entry.progressText,
      qualified: isClosed && entry.elapsedMs !== null
        ? index < attempt.snapshot.effectiveSlots
        : undefined,
    }));
  }
  private progress(p: Participant) {
    if (!p.board) return 'Chưa mở bàn';
    return m4Progress(p.board);
  }
  private result(p: Participant): PlayerAttemptResult {
    const a = this.current!.snapshot;
    const saved = this.current!.results.find((r) => r.participantId === p.id);
    return {
      attemptId: a.attemptId,
      roundNumber: a.roundNumber,
      resultStatus: p.elapsed === null ? 'UNFINISHED' : 'FINISHED',
      elapsedMs: p.elapsed,
      finishOrder: p.finishOrder,
      rank:
        saved?.rank ??
        this.standings().find((r) => r.participantId === p.id)?.rank ??
        null,
      totalParticipants: a.eligibleCount,
      effectiveSlots: a.effectiveSlots,
      qualified: saved?.qualified ?? null,
      reason:
        saved?.qualified === false
          ? p.elapsed === null
            ? 'Chưa hoàn thành'
            : 'Ngoài số suất đi tiếp'
          : null,
      progressSummary: saved?.progressSummary || this.progress(p),
    };
  }
  private rows(attempt = this.current): HostParticipantRow[] {
    if (
      attempt?.snapshot.status === 'CLOSED' ||
      attempt?.snapshot.status === 'VOIDED'
    )
      return structuredClone(attempt.results);
    const ranks = this.standings();
    return Object.values(this.state.players).map((p) => ({
      participantId: p.id,
      displayName: p.name,
      connectionStatus: p.socketId ? 'CONNECTED' : 'DISCONNECTED',
      eligibility: p.eligibility,
      resultStatus:
        p.eligibility === 'ELIMINATED'
          ? 'SPECTATING'
          : !attempt
            ? 'WAITING'
            : p.elapsed !== null
              ? 'FINISHED'
              : 'PLAYING',
      elapsedMs: p.elapsed,
      rank: ranks.find((r) => r.participantId === p.id)?.rank || null,
      qualified: null,
      progressSummary: this.progress(p),
    }));
  }
  view(playerId?: string, host = false): TournamentView {
    const a = this.current;
    const players = Object.values(this.state.players);
    const p = playerId ? this.state.players[playerId] : undefined;
    const finished = this.finishers();
    const snapshot = {
      ...structuredClone(this.room),
      serverTime: this.now(),
      registeredCount: players.length,
      connectedCount: players.filter((p) => p.socketId).length,
      disconnectedCount: players.filter((p) => !p.socketId).length,
      currentAttempt: a
        ? { ...a.snapshot, finishedCount: finished.length }
        : null,
    };
    const competing =
      a?.members.filter((id) => this.state.players[id].elapsed === null)
        .length || 0;
    return {
      snapshot,
      player: p
        ? {
            participantId: p.id,
            displayName: p.name,
            connectionStatus: p.socketId ? 'CONNECTED' : 'DISCONNECTED',
            eligibility: p.eligibility,
            eliminatedAtRound: p.eliminatedAt,
            eliminationReason:
              p.eligibility === 'ELIMINATED'
                ? 'Bạn đã dừng ở vòng trước.'
                : null,
            lastAcceptedSeq: p.seq,
            boardRevision: p.revision,
            board:
              a?.members.includes(p.id) && a.snapshot.status !== 'COUNTDOWN'
                ? p.board && publicM4Board(p.board, this.now())
                : null,
            personalResult: a?.members.includes(p.id) ? this.result(p) : null,
            roundHistory: structuredClone(p.history),
          }
        : null,
      hasJoinedSession: Boolean(p),
      storedSessionHint: null,
      leaderboard: a
        ? {
            attemptId: a.snapshot.attemptId,
            revision: this.state.order + a.members.reduce(
              (total, id) => total + (this.state.players[id]?.revision ?? 0),
              0,
            ),
            top10: this.standings().slice(0, 10),
            liveTop10: this.liveStandings(),
            finishedCount: finished.length,
          }
        : null,
      hostOverview: host
        ? {
            registeredCount: players.length,
            connectedCount: snapshot.connectedCount,
            disconnectedCount: snapshot.disconnectedCount,
            competingCount: competing,
            finishedCount: finished.length,
            eliminatedCount: players.filter(
              (p) => p.eligibility === 'ELIMINATED',
            ).length,
          }
        : {
            registeredCount: 0,
            connectedCount: 0,
            disconnectedCount: 0,
            competingCount: 0,
            finishedCount: 0,
            eliminatedCount: 0,
          },
      hostEvents: host ? structuredClone(this.state.events.slice(-100)) : [],
      archives: host
        ? this.state.attempts
            .slice()
            .reverse()
            .map((item) => ({
              attempt: {
                ...item.snapshot,
                finishedCount:
                  item === a ? finished.length : item.snapshot.finishedCount,
              },
              isFinalized: item.snapshot.status === 'CLOSED',
              results: [],
              events: this.state.events
                .filter((e) => e.attemptId === item.snapshot.attemptId)
                .slice(-100),
            }))
        : [],
      hostAuthenticated: host,
    };
  }
  viewForBroadcast(
    playerId: string | undefined,
    host: boolean,
    publicView: TournamentView,
    hostView: TournamentView,
    members: ReadonlySet<string>,
  ): TournamentView {
    const base = host ? hostView : publicView;
    const p = playerId ? this.state.players[playerId] : undefined;
    if (!p) return base;
    const a = this.current;
    const participating = Boolean(a && members.has(p.id));
    return {
      ...base,
      player: {
        participantId: p.id,
        displayName: p.name,
        connectionStatus: p.socketId ? 'CONNECTED' : 'DISCONNECTED',
        eligibility: p.eligibility,
        eliminatedAtRound: p.eliminatedAt,
        eliminationReason: p.eligibility === 'ELIMINATED'
          ? 'Bạn đã dừng ở vòng trước.' : null,
        lastAcceptedSeq: p.seq,
        boardRevision: p.revision,
        board: participating && a?.snapshot.status !== 'COUNTDOWN'
          ? (p.board && publicM4Board(p.board, this.now())) : null,
        personalResult: participating ? this.result(p) : null,
        roundHistory: structuredClone(p.history),
      },
      hasJoinedSession: true,
    };
  }
  query(params: URLSearchParams): PaginatedResultsResponse {
    const attempt = params.get('attemptId')
      ? this.state.attempts.find(
          (a) => a.snapshot.attemptId === params.get('attemptId'),
        )
      : this.current;
    if (params.get('attemptId') && !attempt) throw new GameError('STALE_ROUND');
    const search = (params.get('search') || '').toLocaleLowerCase('vi');
    const filter = params.get('filter');
    const items = this.rows(attempt).filter(
      (r) =>
        (!search ||
          (r.displayName + ' ' + r.participantId)
            .toLocaleLowerCase('vi')
            .includes(search)) &&
        (!filter ||
          filter === 'ALL' ||
          (filter === 'DISCONNECTED'
            ? r.connectionStatus === filter
            : filter === 'QUALIFIED'
              ? r.qualified
              : r.resultStatus === filter)),
    );
    const pageSize = Math.min(
      100,
      Math.max(1, Number(params.get('pageSize')) || 10),
    );
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const page = Math.min(
      totalPages,
      Math.max(1, Math.floor(Number(params.get('page')) || 1)),
    );
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
      page,
      pageSize,
      totalPages,
      isFinalized: attempt?.snapshot.status === 'CLOSED',
    };
  }
  join(
    input: JoinRoomPayload,
    socketId: string,
    isConnected: (id: string) => boolean,
  ) {
    this.advance();
    if (
      !input ||
      typeof input.code !== 'string' ||
      input.code.toUpperCase() !== this.room.code ||
      !this.room.tournamentId
    )
      throw new GameError('INVALID_ROOM');
    if (
      typeof input.name !== 'string' ||
      !input.name.trim() ||
      Array.from(input.name.trim()).length > 32
    )
      throw new GameError('INVALID_NAME', {
        name: ERROR_MESSAGES_VI.INVALID_NAME,
      });
    if (
      typeof input.requestId !== 'string' ||
      !/^[\w-]{16,100}$/.test(input.requestId)
    )
      throw new GameError('INVALID_CONFIG');
    const token = createHmac('sha256', this.secret)
      .update(`${this.room.tournamentId}:${input.requestId}`)
      .digest('hex');
    const existing = Object.values(this.state.players).find(
      (p) => p.requestId === input.requestId,
    );
    if (existing) {
      this.resume(token, socketId, isConnected);
      return { playerId: existing.id, token };
    }
    if (this.room.status !== 'LOBBY') throw new GameError('ROOM_LOCKED');
    if (Object.keys(this.state.players).length >= this.room.capacity)
      throw new GameError('ROOM_FULL');
    if (Object.values(this.state.players).some((p) => p.socketId === socketId))
      throw new GameError('SESSION_IN_USE');
    const id = randomBytes(6).toString('hex').toUpperCase();
    let name = input.name.trim();
    if (Object.values(this.state.players).some((p) => p.name === name))
      name += ` #${Object.keys(this.state.players).length + 1}`;
    const player: Participant = {
        id,
        name,
        hash: tokenHash(token),
        requestId: input.requestId,
        socketId,
        eligibility: 'WAITING',
        eliminatedAt: null,
        board: null,
        seq: 0,
        revision: 0,
        elapsed: null,
        finishOrder: null,
        finishedAt: null,
        acks: {},
        history: [],
    };
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO participants (id,tournament_id,display_name,session_hash,join_request_id,joined_at,eligibility) VALUES (?,?,?,?,?,?,'WAITING')`,
        )
        .run(
          id,
          this.room.tournamentId,
          name,
          player.hash,
          input.requestId,
          Math.floor(this.now()),
        );
      this.state.players[id] = player;
      // The participant row is durable. Reconcile rows newer than the last
      // checkpoint on restart; write a full room snapshot only periodically.
      if (Object.keys(this.state.players).length % 100 === 0) this.checkpoint();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      delete this.state.players[id];
      throw error;
    }
    this.onChange();
    return { playerId: id, token };
  }
  resume(
    token: string,
    socketId: string,
    isConnected: (id: string) => boolean,
  ): string {
    if (typeof token !== 'string' || token.length > 256)
      throw new GameError('SESSION_INVALID');
    const p = Object.values(this.state.players).find(
      (p) => p.hash === tokenHash(token),
    );
    if (!p) throw new GameError('SESSION_INVALID');
    if (p.socketId && p.socketId !== socketId && isConnected(p.socketId))
      throw new GameError('SESSION_IN_USE');
    if (
      Object.values(this.state.players).some(
        (other) => other.id !== p.id && other.socketId === socketId,
      )
    )
      throw new GameError('SESSION_IN_USE');
    this.atomic(() => {
      p.socketId = socketId;
      this.persistPlayer(p);
      this.checkpoint();
    });
    this.onChange();
    return p.id;
  }
  disconnect(socketId: string) {
    const p = Object.values(this.state.players).find(
      (p) => p.socketId === socketId,
    );
    if (!p) return;
    const priorSocket = p.socketId;
    p.socketId = null;
    try {
      this.persistPlayer(p);
    } catch (error) {
      p.socketId = priorSocket;
      throw error;
    }
    this.onChange();
  }
  command(
    actorId: string,
    event: string,
    input: HostCommand,
  ): ProtocolResponse<RoomSnapshot> {
    const received = this.now();
    try {
      if (
        !input ||
        typeof input.commandId !== 'string' ||
        input.commandId.length < 8 ||
        input.commandId.length > 128
      )
        throw new GameError('INVALID_CONFIG');
      const request = canonical({ event, input });
      const prior = this.db
        .prepare('SELECT * FROM host_events WHERE command_id=?')
        .get(input.commandId);
      if (prior) {
        if (prior.actor_id !== actorId || prior.request_json !== request)
          throw new GameError('IDEMPOTENCY_CONFLICT');
        return JSON.parse(String(prior.response_json));
      }
      this.advance(received);
      if (input.expectedVersion !== this.room.roomVersion)
        throw new GameError('VERSION_CONFLICT');
      if (
        event.startsWith('host.') &&
        ![
          'host.create',
          'host.save',
          'host.openLobby',
          'host.startRound',
          'host.end',
        ].includes(event) &&
        input.attemptId !== this.current?.snapshot.attemptId &&
        input.previousAttemptId !== this.current?.snapshot.attemptId
      )
        throw new GameError('STALE_ROUND');
      const before = this.room.currentAttempt?.endsAt ?? null;
      const result = this.atomic(() => {
        this.applyCommand(actorId, event, input, received);
        this.room.roomVersion++;
        if (this.current) this.persistAttempt();
        const response: ProtocolResponse<RoomSnapshot> = {
          ok: true,
          data: this.view().snapshot,
          roomVersion: this.room.roomVersion,
        };
        const events: Record<string, [HostEventLog['eventType'], string]> = {
          'host.create': ['CREATE_DRAFT', 'Tạo giải'],
          'host.save': ['SAVE_CONFIG', 'Lưu cấu hình'],
          'host.openLobby': ['OPEN_LOBBY', 'Mở phòng'],
          'host.startRound': ['START_ROUND', 'Bắt đầu vòng đầu'],
          'host.adjustTime': ['ADJUST_TIME', 'Điều chỉnh thời gian'],
          'host.closeRound': ['CLOSE_ROUND', 'Chốt vòng'],
          'host.nextRound': ['NEXT_ROUND', 'Mở vòng tiếp theo'],
          'host.retryRound': ['RETRY_ROUND', 'Thi lại vòng'],
          'host.end': ['END_TOURNAMENT', 'Kết thúc giải'],
        };
        const log: HostEventLog = {
          commandId: input.commandId,
          tournamentId: this.room.tournamentId,
          attemptId: this.current?.snapshot.attemptId || null,
          actorId,
          eventType: events[event][0],
          summary: events[event][1],
          beforeValue: before === null ? null : String(before),
          afterValue: String(this.current?.snapshot.endsAt ?? ''),
          roomVersion: this.room.roomVersion,
          createdAt: Math.floor(this.now()),
        };
        this.db
          .prepare(
            `INSERT INTO host_events (command_id,tournament_id,attempt_id,actor_id,event_type,request_json,response_json,before_value,after_value,room_version,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .run(
            log.commandId,
            log.tournamentId,
            log.attemptId,
            actorId,
            log.eventType,
            request,
            JSON.stringify(response),
            log.beforeValue,
            log.afterValue,
            log.roomVersion,
            log.createdAt,
          );
        this.state.events.push(log);
        this.checkpoint();
        return response;
      });
      this.onChange();
      return result;
    } catch (error) {
      if (
        !(error instanceof GameError) &&
        event === 'host.closeRound' &&
        this.current
      )
        this.current.snapshot.status = 'CLOSING';
      return failure(error);
    }
  }
  private validateConfig(input: HostCommand) {
    if (
      typeof input.name !== 'string' ||
      !Array.isArray(input.rounds) ||
      input.rounds.some((r) => !r || typeof r !== 'object')
    )
      throw new GameError('INVALID_CONFIG');
    const result = validateTournamentConfig({
      name: input.name,
      capacity: input.capacity!,
      rounds: input.rounds,
    });
    if (!result.valid)
      throw new GameError('INVALID_CONFIG', result.fieldErrors);
    if (
      input.rounds.some(
        (r, i) =>
          !['memory-match', 'water-sort', 'jigsaw', 'sliding-block', 'mahjong', 'tangram', 'flow-connect', 'schulte', 'unspool', 'flappy-bird', 'twenty-four', 'mental-math', 'sumo-bumpers'].includes(r.gameKey) ||
          r.roundNumber !== i + 1 ||
          typeof r.restartAllowed !== 'boolean',
      )
    )
      throw new GameError('LEVEL_UNAVAILABLE');
  }
  private applyCommand(
    actorId: string,
    event: string,
    input: HostCommand,
    received: number,
  ) {
    const a = this.current?.snapshot;
    if (event === 'host.create' || event === 'host.save') {
      this.validateConfig(input);
      if (event === 'host.create') {
        if (this.room.tournamentId && this.room.status !== 'ENDED')
          throw new GameError('ACTIVE_TOURNAMENT_EXISTS');
        const room = emptyRoom(this.now());
        room.tournamentId = randomUUID();
        room.code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
        this.state = { room, players: {}, attempts: [], events: [], order: 0 };
        this.db
          .prepare(
            `INSERT INTO tournaments (id,name,room_code,status,capacity,host_session_id,created_at) VALUES (?,?,?,'DRAFT',?,?,?)`,
          )
          .run(
            room.tournamentId,
            input.name!,
            room.code,
            input.capacity!,
            actorId,
            Math.floor(this.now()),
          );
      } else if (this.room.status !== 'DRAFT')
        throw new GameError('ROOM_LOCKED');
      this.room.tournamentName = input.name!.trim();
      this.room.capacity = input.capacity!;
      this.room.rounds = structuredClone(input.rounds!).map((round) =>
          round.gameKey === 'schulte'
          ? {
              ...round,
              schulteOptions: isSchulteOptions(round.schulteOptions)
                ? { ...round.schulteOptions }
                : { ...DEFAULT_SCHULTE_OPTIONS },
            }
          : round.gameKey === 'flappy-bird'
            ? {
                ...round,
                difficulty: 'medium',
                flappyBirdOptions: isFlappyBirdOptions(round.flappyBirdOptions)
                  ? { ...round.flappyBirdOptions }
                  : { ...DEFAULT_FLAPPY_BIRD_OPTIONS },
              }
            : round,
      );
      this.db
        .prepare('DELETE FROM rounds WHERE tournament_id=?')
        .run(this.room.tournamentId);
      for (const r of this.room.rounds)
        this.db
          .prepare(`INSERT INTO rounds VALUES (?,?,?,?,?,?,?,?,?,?)`)
          .run(
            `${this.room.tournamentId}-r${r.roundNumber}`,
            this.room.tournamentId,
            r.roundNumber,
            r.gameKey,
            r.difficulty,
            r.levelRef,
            encodeRoundLevelVersion(r),
            r.durationMs,
            r.qualifyingSlots,
            Number(r.restartAllowed),
          );
      return;
    }
    if (event === 'host.openLobby') {
      if (!this.room.tournamentId || this.room.status !== 'DRAFT')
        throw new GameError('INVALID_STATE');
      this.room.status = 'LOBBY';
      return;
    }
    if (event === 'host.startRound') {
      if (this.room.status !== 'LOBBY') throw new GameError('INVALID_STATE');
      this.state.lockedAt = Math.floor(received);
      this.launch(1, Object.keys(this.state.players));
      return;
    }
    if (event === 'host.nextRound') {
      if (
        !a ||
        a.status !== 'CLOSED' ||
        a.roundNumber >= this.room.rounds.length
      )
        throw new GameError('INVALID_STATE');
      this.launch(
        a.roundNumber + 1,
        this.current!.results.filter((r) => r.qualified).map(
          (r) => r.participantId,
        ),
      );
      return;
    }
    if (event === 'host.retryRound') {
      if (
        !a ||
        !(
          a.status === 'INTERRUPTED' ||
          (a.status === 'CLOSED' &&
            a.roundNumber === this.room.rounds.length &&
            !this.finishers().length)
        )
      )
        throw new GameError('INVALID_STATE');
      // Seeded generator games (Water Sort, Mahjong, Tangram) produce a fresh
      // board per attempt from a new seed; levelRef only identifies the family.
      const alternative = supportsSeededRetry(a.gameKey)
        ? { levelRef: a.levelRef }
        : getAlternateLevelForRetry(
          a.gameKey,
          a.difficulty,
          this.state.attempts
            .filter((item) => item.snapshot.roundNumber === a.roundNumber)
            .map((item) => item.snapshot.levelRef),
        );
      if (!alternative) throw new GameError('LEVEL_UNAVAILABLE');
      const members = [...this.current!.members];
      if (a.status === 'INTERRUPTED')
        this.current!.results = this.rows().filter((row) =>
          members.includes(row.participantId),
        );
      a.status = 'VOIDED';
      this.persistAttempt();
      this.launch(a.roundNumber, members, alternative.levelRef);
      return;
    }
    if (event === 'host.adjustTime') {
      if (!a || !['RUNNING', 'AWAITING_EXTENSION'].includes(a.status))
        throw new GameError('INVALID_STATE');
      if (
        !Number.isSafeInteger(input.newEndsAt) ||
        input.newEndsAt! <= received ||
        input.newEndsAt! <= a.startsAt
      )
        throw new GameError('INVALID_DEADLINE');
      if (a.status === 'AWAITING_EXTENSION') {
        a.totalPausedMs += received - a.pausedAt!;
        a.pausedAt = null;
        a.status = 'RUNNING';
        a.inputEpoch++;
      }
      a.endsAt = input.newEndsAt!;
      return;
    }
    if (event === 'host.closeRound') {
      if (!a || !['RUNNING', 'CLOSING'].includes(a.status))
        throw new GameError('INVALID_STATE');
      if (a.gameKey === 'sumo-bumpers' && this.finishers().length < a.effectiveSlots) throw new GameError('NOT_ENOUGH_FINISHERS');
      if (
        a.roundNumber < this.room.rounds.length &&
        this.finishers().length < 2
      )
        throw new GameError('NOT_ENOUGH_FINISHERS');
      this.finalize('HOST_CLOSED');
      return;
    }
    if (event === 'host.end') {
      if (!this.room.tournamentId || this.room.status === 'ENDED')
        throw new GameError('INVALID_STATE');
      if (input.confirm !== true) throw new GameError('CONFIRMATION_REQUIRED');
      if (
        a &&
        [
          'RUNNING',
          'COUNTDOWN',
          'AWAITING_EXTENSION',
          'CLOSING',
          'INTERRUPTED',
        ].includes(a.status)
      ) {
        a.status = 'VOIDED';
        a.closeReason = 'EARLY_END';
      }
      this.room.status = 'ENDED';
      this.room.endedReason =
        a?.status === 'CLOSED' && a.roundNumber === this.room.rounds.length
          ? 'FINAL_NO_WINNER'
          : 'EARLY_TERMINATED';
      this.state.endedAt = Math.floor(received);
      this.room.endedNote =
        typeof input.reason === 'string'
          ? input.reason.slice(0, 500)
          : 'Host kết thúc giải';
      return;
    }
    throw new GameError('INVALID_STATE');
  }
  private launch(roundNumber: number, members: string[], levelRef?: string) {
    if (members.length < 2) throw new GameError('NOT_ENOUGH_PLAYERS');
    const r = this.room.rounds[roundNumber - 1];
    if (r.gameKey === 'sumo-bumpers' && members.length > 30) throw new GameError('INVALID_CONFIG');
    const storedRound = this.db
      .prepare('SELECT id FROM rounds WHERE tournament_id=? AND ordinal=?')
      .get(this.room.tournamentId, roundNumber);
    if (!storedRound) throw new GameError('INVALID_STATE');
    const usedBoards = new Set(
      this.state.attempts
        .filter((item) => item.snapshot.roundNumber === roundNumber)
        .map((item) => JSON.stringify(item.initial)),
    );
    let seed = randomBytes(4).readUInt32LE();
    const makeBoard = (value: number): GameBoardView => {
      return createM4Board(r.gameKey, r.difficulty, levelRef || r.levelRef, value, r.schulteOptions, r.flappyBirdOptions);
    };
    let board = makeBoard(seed);
    for (
      let retry = 0;
      retry < 64 && usedBoards.has(JSON.stringify(board));
      retry++
    ) {
      seed = randomBytes(4).readUInt32LE();
      board = makeBoard(seed);
    }
    if (usedBoards.has(JSON.stringify(board)) && r.gameKey !== 'flow-connect')
      throw new GameError('LEVEL_UNAVAILABLE');
    const attemptNo =
      this.state.attempts.filter((a) => a.snapshot.roundNumber === roundNumber)
        .length + 1;
    const startsAt = Math.floor(this.now()) + this.countdownMs;
    const snapshot: AttemptSnapshot = {
      attemptId: randomUUID(),
      attemptNo,
      roundNumber,
      gameKey: r.gameKey,
      difficulty: r.difficulty,
      levelRef: levelRef || r.levelRef,
      restartAllowed: r.restartAllowed,
      status: 'COUNTDOWN',
      startsAt,
      endsAt: startsAt + r.durationMs,
      pausedAt: null,
      totalPausedMs: 0,
      inputEpoch: 1,
      configuredSlots: r.qualifyingSlots,
      eligibleCount: members.length,
      effectiveSlots: Math.min(members.length, r.qualifyingSlots),
      finishedCount: 0,
      closeReason: null,
    };
    this.db
      .prepare(
        `INSERT INTO attempts (id,tournament_id,round_id,attempt_no,status,seed,level_ref,initial_state_json,starts_at,ends_at,effective_slots) VALUES (?,?,?,?,'COUNTDOWN',?,?,?,?,?,?)`,
      )
      .run(
        snapshot.attemptId,
        this.room.tournamentId,
        String(storedRound.id),
        attemptNo,
        String(seed),
        snapshot.levelRef,
        JSON.stringify(board),
        startsAt,
        snapshot.endsAt,
        snapshot.effectiveSlots,
      );
    this.state.attempts.push({
      snapshot,
      members,
      initial: board,
      results: [],
    });
    this.room.status = 'IN_PROGRESS';
    this.room.currentAttempt = snapshot;
    for (const id of members) {
      const p = this.state.players[id];
      p.board = structuredClone(board);
      if (p.board.kind === 'sumo-bumpers') p.board.participantId = id;
      p.seq = 0;
      p.revision = 0;
      p.elapsed = null;
      p.finishOrder = null;
      p.finishedAt = null;
      p.acks = {};
      p.eligibility = 'ELIGIBLE';
      p.eliminatedAt = null;
      this.persistPlayer(p);
      this.db
        .prepare('INSERT INTO attempt_players VALUES (?,?,?,?,?)')
        .run(
          snapshot.attemptId,
          id,
          this.room.tournamentId,
          'ELIGIBLE',
          snapshot.levelRef,
        );
    }
  }
  advance(at = this.now()) {
    const a = this.current?.snapshot;
    if (!a || this.room.status !== 'IN_PROGRESS') return;
    if (a.status === 'COUNTDOWN' && at >= a.startsAt) {
      this.atomic(() => {
        a.status = 'RUNNING';
        this.room.roomVersion++;
        this.persistAttempt();
        this.checkpoint();
      });
      this.onChange();
    }
    if (a.status !== 'RUNNING' || at < a.endsAt) return;
    const insufficient = a.gameKey === 'sumo-bumpers'
      ? this.finishers().length < a.effectiveSlots
      : a.roundNumber < this.room.rounds.length && this.finishers().length < 2;
    try {
      this.atomic(() => {
        if (insufficient) {
          a.status = 'AWAITING_EXTENSION';
          a.pausedAt = a.endsAt;
        } else this.finalize('TIME_EXPIRED');
        this.room.roomVersion++;
        this.persistAttempt();
        this.checkpoint();
      });
    } catch (error) {
      this.current!.snapshot.status = insufficient
        ? 'AWAITING_EXTENSION'
        : 'CLOSING';
      if (insufficient)
        this.current!.snapshot.pausedAt = this.current!.snapshot.endsAt;
      throw error;
    }
    this.onChange();
  }
  private finalize(reason: string) {
    const current = this.current!;
    const a = current.snapshot;
    const finishers = this.finishers();
    const qualified = new Set(
      finishers.slice(0, a.effectiveSlots).map((p) => p.id),
    );
    current.results = current.members.map((id) => {
      const p = this.state.players[id];
      const rank = finishers.findIndex((f) => f.id === id) + 1 || null;
      p.eligibility = qualified.has(id) ? 'FINISHED' : 'ELIMINATED';
      if (!qualified.has(id)) p.eliminatedAt = a.roundNumber;
      this.persistPlayer(p);
      const row: HostParticipantRow = {
        participantId: id,
        displayName: p.name,
        connectionStatus: p.socketId ? 'CONNECTED' : 'DISCONNECTED',
        eligibility: p.eligibility,
        resultStatus: p.elapsed === null ? 'UNFINISHED' : 'FINISHED',
        elapsedMs: p.elapsed,
        rank,
        qualified: qualified.has(id),
        progressSummary: this.progress(p),
      };
      this.db
        .prepare(
          `INSERT INTO round_results (attempt_id,participant_id,result_status,elapsed_ms,finish_order,rank,qualified,progress_summary,finished_at) VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(attempt_id,participant_id) DO UPDATE SET rank=excluded.rank,qualified=excluded.qualified,progress_summary=excluded.progress_summary`,
        )
        .run(
          a.attemptId,
          id,
          row.resultStatus,
          p.elapsed,
          p.finishOrder,
          rank,
          Number(row.qualified),
          row.progressSummary,
          p.finishedAt,
        );
      p.history.push({
        roundNumber: a.roundNumber,
        attemptId: a.attemptId,
        attemptNo: a.attemptNo,
        gameKey: a.gameKey,
        difficulty: a.difficulty,
        resultStatus: p.elapsed === null ? 'UNFINISHED' : 'FINISHED',
        elapsedMs: p.elapsed,
        rank,
        totalParticipants: a.eligibleCount,
        qualified: Boolean(row.qualified),
        isFinalRound: a.roundNumber === this.room.rounds.length,
        isChampion: a.roundNumber === this.room.rounds.length && rank === 1,
      });
      return row;
    });
    a.status = 'CLOSED';
    a.closeReason = reason;
    a.finishedCount = finishers.length;
    if (a.roundNumber === this.room.rounds.length && finishers.length) {
      this.state.endedAt = Math.floor(this.now());
      this.room.status = 'ENDED';
      this.room.endedReason = 'CHAMPION_CROWNED';
      this.room.finalStandings = this.standings();
      this.room.champion = this.room.finalStandings[0];
    }
  }
  move(
    playerId: string | undefined,
    socketId: string,
    input: GameMovePayload,
    restart = false,
  ): ProtocolResponse<GameAckResult> {
    const received = this.now();
    try {
      this.advance(received);
      const p = playerId ? this.state.players[playerId] : undefined;
      const a = this.current?.snapshot;
      if (!p || p.socketId !== socketId) throw new GameError('SESSION_INVALID');
      if (!input || !a || input.attemptId !== a.attemptId)
        throw new GameError('STALE_ROUND');
      if (!this.current!.members.includes(p.id))
        throw new GameError('DISQUALIFIED');
      const fingerprint = canonical({ input, restart });
      if (p.acks[input.seq]) {
        if (p.acks[input.seq].fingerprint !== fingerprint)
          throw new GameError('SEQ_CONFLICT');
        return { ok: true, data: p.acks[input.seq].result };
      }
      if (p.eligibility === 'ELIMINATED') throw new GameError('DISQUALIFIED');
      if (a.status === 'AWAITING_EXTENSION')
        throw new GameError('ROUND_PAUSED');
      if (
        a.status !== 'RUNNING' ||
        received >= a.endsAt ||
        received < a.startsAt
      )
        throw new GameError('OUT_OF_TIME');
      if (input.inputEpoch !== a.inputEpoch) throw new GameError('STALE_INPUT');
      if (!Number.isSafeInteger(input.seq) || input.seq !== p.seq + 1)
        throw new GameError('SEQ_CONFLICT');
      if (p.elapsed !== null || !p.board) throw new GameError('INVALID_STATE');
      if (restart && !a.restartAllowed) throw new GameError('FORBIDDEN');
      let board: GameBoardView | null;
      if (restart) {
        board = resetM4Board(p.board);
      } else {
        board = input.action ? applyM4Move(p.board, input.action, received) : null;
      }
      if (!board) throw new GameError('INVALID_MOVE');
      const finished = isM4Won(board);
      const apply = () => {
        p.board = board;
        p.seq = input.seq;
        p.revision++;
        if (finished) {
          p.elapsed = received - a.startsAt - a.totalPausedMs;
          p.finishOrder = ++this.state.order;
          p.finishedAt = Math.floor(received);
          p.eligibility = 'FINISHED';
          this.db
            .prepare(
              `INSERT INTO round_results (attempt_id,participant_id,result_status,elapsed_ms,finish_order,progress_summary,finished_at) VALUES (?,?,'FINISHED',?,?,?,?)`,
            )
            .run(
              a.attemptId,
              p.id,
              p.elapsed,
              p.finishOrder,
              this.progress(p),
              p.finishedAt,
            );
          this.persistPlayer(p);
        }
      };
      if (finished) {
        const previous = structuredClone(p);
        const previousOrder = this.state.order;
        this.db.exec('BEGIN IMMEDIATE');
        try {
          apply();
          this.db.exec('COMMIT');
        } catch (error) {
          this.db.exec('ROLLBACK');
          this.state.players[p.id] = previous;
          this.state.order = previousOrder;
          throw error;
        }
      } else apply();
      const data: GameAckResult = {
        attemptId: a.attemptId,
        seq: p.seq,
        boardRevision: p.revision,
        board: publicM4Board(board, received),
        personalResult: this.result(p),
        justFinished: finished,
      };
      p.acks[p.seq] = { fingerprint, result: data };
      return { ok: true, data };
    } catch (error) {
      return failure(error);
    }
  }
}
