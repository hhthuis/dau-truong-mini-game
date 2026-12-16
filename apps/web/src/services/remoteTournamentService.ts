import { io, type Socket } from 'socket.io-client';
import type { SumoInput, SumoSnapshot, SumoEvent } from '../../../../packages/protocol/src/sumo';
import { createRequestId } from '../utils/requestId';
import { buildFiveRoundTemplate, buildSevenRoundTemplate, buildTwoRoundTemplate } from '@game/game-rules';
import {
  ERROR_MESSAGES_VI,
  type BrowserSession,
  type GameAckResult,
  type GameMovePayload,
  type HostCommand,
  type JoinRoomPayload,
  type JoinRoomResult,
  type PaginatedResultsResponse,
  type ProtocolResponse,
  type ResumeRoomPayload,
  type RoomSnapshot,
  type RoundConfig,
  type TournamentView,
} from '@game/protocol';

const SESSION_KEY = 'game.live.session.v1';
const JOIN_KEY = 'game.live.join.v1';
const unavailable = <T>(): ProtocolResponse<T> => ({
  ok: false,
  error: {
    code: 'STORAGE_ERROR',
    message:
      'Chưa kết nối được máy chủ. Hãy thử lại sau khi kết nối được khôi phục.',
    retryable: true,
  },
});

export class RemoteTournamentService {
  private listeners = new Set<() => void>();
  private socket: Socket;
  private pendingMove = false;
  private sumoListeners = new Set<(snapshot: SumoSnapshot | null, event?: SumoEvent) => void>();
  private sumoSnapshot: SumoSnapshot | null = null;
  private asHost = window.location.pathname.startsWith('/host');
  private view: TournamentView;

  constructor() {
    const rounds = buildTwoRoundTemplate(3);
    rounds[0].qualifyingSlots = 2;
    const snapshot: RoomSnapshot = {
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
      serverTime: Date.now(),
      endedReason: null,
      endedNote: null,
      champion: null,
      finalStandings: [],
    };
    this.view = {
      snapshot,
      player: null,
      hasJoinedSession: false,
      storedSessionHint: this.session(),
      leaderboard: null,
      hostOverview: {
        registeredCount: 0,
        connectedCount: 0,
        disconnectedCount: 0,
        competingCount: 0,
        finishedCount: 0,
        eliminatedCount: 0,
      },
      hostEvents: [],
      archives: [],
      hostAuthenticated: false,
      connected: false,
      clockOffsetMs: 0,
    };
    this.socket = io({ autoConnect: false, reconnection: true });
    this.socket.on('sumo.snapshot', (snapshot: SumoSnapshot) => {
      if (snapshot.matchId !== this.view.snapshot.currentAttempt?.attemptId) return;
      if (this.sumoSnapshot?.matchId === snapshot.matchId && this.sumoSnapshot.tick > snapshot.tick) return;
      this.sumoSnapshot = snapshot;
      for (const listener of this.sumoListeners) listener(snapshot);
    });
    this.socket.on('sumo.event', (event: SumoEvent) => {
      for (const listener of this.sumoListeners) listener(this.sumoSnapshot, event);
    });
    this.socket.on('room.snapshot', (view: TournamentView) =>
      this.accept(view),
    );
    this.socket.on('connect', () => {
      void this.restore();
    });
    this.socket.on('disconnect', (reason: string) => {
      this.view = {
        ...this.view,
        connected: false,
        hostAuthenticated:
          reason === 'io server disconnect'
            ? false
            : this.view.hostAuthenticated,
        player: this.view.player
          ? { ...this.view.player, connectionStatus: 'DISCONNECTED' }
          : null,
      };
      this.emit();
    });
    this.socket.on('connect_error', (error: Error) => {
      this.view = {
        ...this.view,
        connected: false,
        connectionError:
          error.message === 'SESSION_IN_USE'
            ? ERROR_MESSAGES_VI.SESSION_IN_USE
            : 'Đang kết nối lại…',
        hostAuthenticated:
          error.message === 'UNAUTHORIZED'
            ? false
            : this.view.hostAuthenticated,
      };
      this.emit();
      if (error.message === 'SESSION_IN_USE')
        window.setTimeout(() => this.socket.connect(), 1000);
    });
    void this.initialize();
  }
  private session(): BrowserSession | null {
    try {
      const value = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return value &&
        typeof value.sessionToken === 'string' &&
        typeof value.code === 'string'
        ? value
        : null;
    } catch {
      return null;
    }
  }
  subscribeSumo(listener: (snapshot: SumoSnapshot | null, event?: SumoEvent) => void) {
    this.sumoListeners.add(listener);
    if (this.sumoSnapshot?.matchId === this.view.snapshot.currentAttempt?.attemptId) listener(this.sumoSnapshot);
    this.socket.emit('sumo.sync');
    return () => { this.sumoListeners.delete(listener); };
  }
  sendSumoInput(input: SumoInput) {
    if (this.socket.connected) this.socket.emit('sumo.input', input);
  }
  private emit() {
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  getViewModel() {
    return this.view;
  }
  private accept(view: TournamentView) {
    if (!view?.snapshot) return;
    if (
      view.snapshot.tournamentId === this.view.snapshot.tournamentId &&
      view.snapshot.roomVersion < this.view.snapshot.roomVersion
    )
      return;
    this.view = {
      ...view,
      storedSessionHint: this.session(),
      hostAuthenticated: Boolean(view.hostAuthenticated),
      connected: this.socket.connected,
      clockOffsetMs: this.view.clockOffsetMs || 0,
      inputPending: this.pendingMove,
    };
    this.emit();
  }
  private async http<T>(
    url: string,
    method = 'GET',
    input?: unknown,
  ): Promise<ProtocolResponse<T>> {
    try {
      const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: input
          ? {
              'Content-Type': 'application/json',
              'X-Game-Controller': this.socket.id || '',
            }
          : undefined,
        body: input ? JSON.stringify(input) : undefined,
      });
      return (await response.json()) as ProtocolResponse<T>;
    } catch {
      return unavailable();
    }
  }
  private async initialize() {
    const initial = await this.http<TournamentView>('/api/room');
    if (initial.ok) this.accept(initial.data);
    await this.setArea(this.asHost ? 'host' : 'player');
  }
  async setArea(area: 'host' | 'player') {
    this.asHost = area === 'host';
    let authenticated = false;
    if (this.asHost) {
      const result = await this.http<{ authenticated: boolean }>(
        '/api/host/session',
      );
      authenticated = result.ok && result.data.authenticated;
    }
    this.view = { ...this.view, hostAuthenticated: authenticated };
    this.emit();
    const nextRole = this.asHost && authenticated;
    if (
      this.socket.connected &&
      this.socket.auth &&
      (this.socket.auth as { asHost?: boolean }).asHost === nextRole
    )
      return;
    this.socket.disconnect();
    this.socket.auth = { asHost: nextRole };
    this.socket.connect();
  }
  async loginHost(secret: string) {
    const result = await this.http<{ authenticated: boolean }>(
      '/api/host/session',
      'POST',
      { secret },
    );
    if (result.ok) await this.setArea('host');
    return result;
  }
  async logoutHost() {
    await this.http('/api/host/session', 'DELETE');
    this.view = { ...this.view, hostAuthenticated: false };
    this.emit();
    await this.setArea('player');
  }
  private async restore() {
    const session = this.session();
    if (session) {
      const result = await this.resumeRoom(session);
      if (!result.ok && result.error.code === 'SESSION_INVALID') {
        localStorage.removeItem(SESSION_KEY);
        this.view = { ...this.view, storedSessionHint: null, player: null };
        this.emit();
      }
      if (!result.ok && result.error.code === 'SESSION_IN_USE') {
        this.view = { ...this.view, connectionError: result.error.message };
        this.emit();
        window.setTimeout(() => {
          if (
            this.socket.connected &&
            this.session()?.sessionToken === session.sessionToken
          )
            void this.restore();
        }, 1000);
      }
    }
    const before = Date.now();
    const clock = await this.send<{ clientSentAt: number; serverTime: number }>(
      'room.clock',
      { clientSentAt: before },
    );
    if (clock.ok) {
      this.view = {
        ...this.view,
        clockOffsetMs: clock.data.serverTime - (before + Date.now()) / 2,
        connected: true,
      };
      this.emit();
    }
  }
  private async send<T>(
    event: string,
    input: unknown,
  ): Promise<ProtocolResponse<T>> {
    if (!this.socket.connected) return unavailable();
    try {
      return await this.socket.timeout(8000).emitWithAck(event, input);
    } catch {
      return unavailable();
    }
  }
  private async sync() {
    const result = await this.send<TournamentView>('room.sync', {});
    if (result.ok) this.accept(result.data);
  }
  async joinRoom(
    input: JoinRoomPayload,
  ): Promise<ProtocolResponse<JoinRoomResult>> {
    let requestId = sessionStorage.getItem(JOIN_KEY);
    if (!requestId) {
      requestId = createRequestId();
      sessionStorage.setItem(JOIN_KEY, requestId);
    }
    const result = await this.send<
      TournamentView & {
        sessionToken: string;
        participantId: string;
        code: string;
      }
    >('room.join', { ...input, requestId });
    if (!result.ok) return result;
    const data = result.data;
    const session = {
      code: data.code,
      sessionToken: data.sessionToken,
      participantId: data.participantId,
      displayName: data.player!.displayName,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.accept(data);
    return {
      ok: true,
      data: {
        participantId: data.participantId,
        sessionToken: data.sessionToken,
        snapshot: data.snapshot,
        player: data.player!,
        leaderboard: data.leaderboard,
      },
    };
  }
  async resumeRoom(
    input: ResumeRoomPayload,
  ): Promise<ProtocolResponse<TournamentView>> {
    const result = await this.send<TournamentView>('room.resume', input);
    if (result.ok) this.accept(result.data);
    return result;
  }
  leaveLocalView() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(JOIN_KEY);
    this.socket.disconnect();
    this.view = { ...this.view, player: null, storedSessionHint: null };
    this.emit();
    this.socket.connect();
  }
  async submitMove(
    input: GameMovePayload,
    restart = false,
  ): Promise<ProtocolResponse<GameAckResult>> {
    if (this.pendingMove)
      return {
        ok: false,
        error: {
          code: 'SEQ_CONFLICT',
          message: 'Đang chờ xác nhận thao tác trước.',
          retryable: true,
        },
      };
    this.pendingMove = true;
    this.view = { ...this.view, inputPending: true };
    this.emit();
    try {
      const result = await this.send<GameAckResult>(
        restart ? 'game.restart' : 'game.move',
        input,
      );
      if (
        result.ok &&
        this.view.player &&
        this.view.snapshot.currentAttempt?.attemptId === result.data.attemptId
      ) {
        this.view = {
          ...this.view,
          player: {
            ...this.view.player,
            board: result.data.board,
            boardRevision: result.data.boardRevision,
            lastAcceptedSeq: result.data.seq,
            personalResult: result.data.personalResult,
            eligibility: result.data.justFinished
              ? 'FINISHED'
              : this.view.player.eligibility,
          },
        };
        this.emit();
      } else if (!result.ok) await this.sync();
      return result;
    } finally {
      this.pendingMove = false;
      this.view = { ...this.view, inputPending: false };
      this.emit();
    }
  }
  restartBoard(attemptId: string, inputEpoch: number, seq: number) {
    return this.submitMove(
      {
        attemptId,
        inputEpoch,
        seq,
        action: { type: 'memory.flip', index: 0 },
      },
      true,
    );
  }
  private async host(event: string, input: Partial<HostCommand> = {}) {
    const payload = {
      commandId: createRequestId(),
      expectedVersion: this.view.snapshot.roomVersion,
      ...input,
    };
    const result = await this.send<RoomSnapshot>(event, payload);
    await this.sync();
    return result;
  }
  async saveDraftConfig(input: {
    commandId: string;
    expectedVersion: number;
    name: string;
    capacity: number;
    rounds: RoundConfig[];
  }) {
    const creating = !this.view.snapshot.tournamentId;
    const result = await this.http<RoomSnapshot>(
      creating
        ? '/api/tournaments'
        : `/api/tournaments/${this.view.snapshot.tournamentId}/rounds`,
      creating ? 'POST' : 'PUT',
      input,
    );
    await this.sync();
    return result;
  }
  async openLobby(input: {
    commandId: string;
    expectedVersion: number;
    name: string;
    capacity: number;
    rounds: RoundConfig[];
  }) {
    const saved = await this.saveDraftConfig(input);
    if (!saved.ok) return saved;
    return this.host('host.openLobby');
  }
  async createNewDraft(
    template: '2-rounds' | '5-rounds' | '7-rounds' = '5-rounds',
  ) {
    const capacity = template === '2-rounds' ? 12 : 3000;
    const name = template === '2-rounds'
      ? 'Giải Thử Nghiệm 2 Vòng'
      : template === '7-rounds' ? 'Đại Chiến Arcade 7 Vòng' : 'Đấu Trường GAME 5 Vòng';
    const rounds = template === '2-rounds'
      ? buildTwoRoundTemplate(capacity)
      : template === '7-rounds'
        ? buildSevenRoundTemplate(capacity)
        : buildFiveRoundTemplate(capacity);
    const result = await this.host('host.create', {
      name,
      capacity,
      rounds,
    });
    return result;
  }
  startFirstRound(commandId: string, _countdownMs = 5000) {
    return this.host('host.startRound', { commandId });
  }
  adjustRoundTime(input: {
    commandId: string;
    attemptId: string;
    deltaMs: number;
  }) {
    const attempt = this.view.snapshot.currentAttempt!;
    const start =
      attempt.status === 'AWAITING_EXTENSION'
        ? Date.now() + (this.view.clockOffsetMs || 0)
        : attempt.endsAt;
    return this.host('host.adjustTime', {
      commandId: input.commandId,
      attemptId: input.attemptId,
      newEndsAt: Math.round(start + input.deltaMs),
    });
  }
  closeCurrentRound(commandId: string, attemptId: string) {
    return this.host('host.closeRound', { commandId, attemptId });
  }
  private async next(event: string, commandId: string) {
    const result = await this.host(event, {
      commandId,
      attemptId: this.view.snapshot.currentAttempt?.attemptId,
      previousAttemptId: this.view.snapshot.currentAttempt?.attemptId,
    });
    return result.ok
      ? { ok: true as const, data: result.data.currentAttempt! }
      : result;
  }
  openNextRound(commandId: string, _countdownMs = 5000) {
    return this.next('host.nextRound', commandId);
  }
  retryCurrentRoundWithNewLevel(commandId: string, _countdownMs = 5000) {
    return this.next('host.retryRound', commandId);
  }
  endTournament(input: {
    commandId: string;
    confirm: boolean;
    reason: string;
  }) {
    return this.host('host.end', input);
  }
  async queryHostParticipants(params: {
    attemptId?: string;
    search?: string;
    filter?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResultsResponse> {
    const query = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    );
    const result = await this.http<PaginatedResultsResponse>(
      `/api/tournaments/${this.view.snapshot.tournamentId}/results?${query}`,
    );
    if (!result.ok) throw new Error(result.error.message);
    return result.data;
  }
}
