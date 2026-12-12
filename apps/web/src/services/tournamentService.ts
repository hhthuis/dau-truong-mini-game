import { RemoteTournamentService } from './remoteTournamentService';
import type { TournamentView } from '@game/protocol';
import {
  ERROR_MESSAGES_VI,
  type AttemptArchiveRecord,
  type AttemptSnapshot,
  type ConnectionStatus,
  type ErrorCode,
  type GameAckResult,
  type GameBoardView,
  type GameMovePayload,
  type HostEventLog,
  type HostParticipantRow,
  type JoinRoomPayload,
  type JoinRoomResult,
  type LeaderboardEntry,
  type LeaderboardUpdate,
  type PaginatedResultsResponse,
  type PlayerAttemptResult,
  type PlayerEligibility,
  type PlayerPrivateSnapshot,
  type PlayerRoundHistoryItem,
  type ProtocolResponse,
  type ResumeRoomPayload,
  type RoomSnapshot,
  type RoundConfig,
  type TournamentEndReason,
  type TournamentStatus,
} from '@game/protocol';
import {
  applyM4Move,
  applyPreviewStageStep,
  buildFiveRoundTemplate,
  buildTwoRoundTemplate,
  createM4Board,
  createPreviewStageBoard,
  getAlternateLevelForRetry,
  getGameInfo,
  isM4Won,
  m4Progress,
  publicM4Board,
  resetM4Board,
  supportsSeededRetry,
  validateTournamentConfig,
} from '@game/game-rules';

export type DevScenarioId =
  | '1-landing'
  | '2-lobby'
  | '3-countdown'
  | '4-running'
  | '6-round-result-qualified'
  | '6b-round-result-eliminated'
  | '7-spectator-watch'
  | '8-tournament-champion'
  | '8b-tournament-no-winner'
  | '8c-tournament-early-end'
  | '9-host-config'
  | '10-host-live'
  | '10b-host-interrupted'
  | '11-host-history';

const SESSION_STORAGE_KEY = 'game.arcade.session.v3';
const MOCK_SERVER_STATE_KEY = 'game.arcade.mockServerState.v3';

interface InternalParticipant {
  participantId: string;
  baseName: string;
  displayName: string;
  sessionToken: string;
  isBot: boolean;
  connectionStatus: ConnectionStatus;
  eligibility: PlayerEligibility;
  eliminatedAtRound: number | null;
  eliminationReason: string | null;
  lastAcceptedSeq: number;
  boardRevision: number;
  board: GameBoardView | null;
  finishElapsedMs: number | null;
  finishOrder: number | null;
  roundHistory: PlayerRoundHistoryItem[];
}

interface StoredBrowserSession {
  code: string;
  sessionToken: string;
  participantId: string;
  displayName: string;
}

export type ServiceViewModel = TournamentView;

const VIETNAMESE_BOT_NAMES = [
  'Minh Nguyễn',
  'Lan Anh',
  'Hoàng Hải',
  'Bảo Ngọc',
  'Quốc Tuấn',
  'Thanh Thảo',
  'Đức Khánh',
  'Minh Châu',
  'Gia Huy',
  'Phương Vy',
  'Tiến Đạt',
  'Khánh Linh',
  'Tuấn Kiệt',
  'Ngọc Hân',
  'Nhật Nam',
  'Thu Hà',
  ' Anh Khoa',
  'Hồng Nhung',
];

function cloneBoard(board: GameBoardView | null): GameBoardView | null {
  return board ? structuredClone(board) : null;
}

function getBoardProgressSummary(board: GameBoardView | null): string {
  if (!board) return 'Chưa mở bàn';
  return board.kind === 'preview-stage' ? board.progressLabel : m4Progress(board);
}

function fail<T>(
  code: ErrorCode,
  customMessage?: string,
  fieldErrors?: Record<string, string>,
): ProtocolResponse<T> {
  return {
    ok: false,
    error: {
      code,
      message: customMessage ?? ERROR_MESSAGES_VI[code],
      retryable: code === 'SESSION_IN_USE' || code === 'STORAGE_ERROR',
      fieldErrors,
    },
  };
}

/**
 * Lớp dịch vụ mô phỏng phía client.
 * Giữ rõ ranh giới hợp đồng dữ liệu M0 để thay thế trực tiếp bằng HTTP REST + Socket.IO khi ghép backend.
 */
export class MockTournamentService {
  private listeners = new Set<() => void>();
  private tickTimer: number | null = null;

  private tournamentId = 'tour-2026-arcade';
  private tournamentName = 'Giải Đấu Arcade Mùa Xuân';
  private roomCode = '284619';
  private roomVersion = 1;
  private status: TournamentStatus = 'LOBBY';
  private capacity = 600;
  private rounds: RoundConfig[] = buildFiveRoundTemplate(600);

  private currentAttempt: AttemptSnapshot | null = null;
  private attemptCounter = 0;
  private finishOrderCounter = 0;
  private leaderboardRevision = 1;
  private botProgressTickCounter = 0;
  private usedLevelsByRound = new Map<number, string[]>();

  private participants = new Map<string, InternalParticipant>();
  private joinIdempotency = new Map<string, string>(); // requestId -> participantId
  private commandIdempotency = new Map<string, ProtocolResponse<unknown>>();
  private activePlayerToken: string | null = null;

  private endedReason: TournamentEndReason | null = null;
  private endedNote: string | null = null;
  private champion: LeaderboardEntry | null = null;
  private finalStandings: LeaderboardEntry[] = [];

  private hostEvents: HostEventLog[] = [];
  private archives: AttemptArchiveRecord[] = [];

  constructor() {
    if (!this.restoreMockServerState()) {
      this.seedOpenLobbyDefault();
      this.persistMockServerState();
    }
    this.startClockLoop();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private persistMockServerState(): void {
    if (typeof window === 'undefined') return;
    try {
      const payload = {
        tournamentId: this.tournamentId,
        tournamentName: this.tournamentName,
        roomCode: this.roomCode,
        roomVersion: this.roomVersion,
        status: this.status,
        capacity: this.capacity,
        rounds: this.rounds,
        currentAttempt: this.currentAttempt,
        attemptCounter: this.attemptCounter,
        finishOrderCounter: this.finishOrderCounter,
        leaderboardRevision: this.leaderboardRevision,
        usedLevelsByRound: Array.from(this.usedLevelsByRound.entries()),
        participants: Array.from(this.participants.entries()),
        endedReason: this.endedReason,
        endedNote: this.endedNote,
        champion: this.champion,
        finalStandings: this.finalStandings,
        hostEvents: this.hostEvents,
        archives: this.archives,
      };
      window.sessionStorage.setItem(MOCK_SERVER_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  private restoreMockServerState(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const raw = window.sessionStorage.getItem(MOCK_SERVER_STATE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (typeof data.roomCode !== 'string' || !/^\d{6}$/.test(data.roomCode)) {
        return false;
      }
      this.tournamentId = data.tournamentId;
      this.tournamentName = data.tournamentName;
      this.roomCode = data.roomCode;
      this.roomVersion = data.roomVersion;
      this.status = data.status;
      this.capacity = data.capacity;
      this.rounds = data.rounds;
      this.currentAttempt = data.currentAttempt;
      this.attemptCounter = data.attemptCounter;
      this.finishOrderCounter = data.finishOrderCounter;
      this.leaderboardRevision = data.leaderboardRevision;
      this.usedLevelsByRound = new Map(data.usedLevelsByRound ?? []);
      this.participants = new Map(data.participants ?? []);
      this.endedReason = data.endedReason;
      this.endedNote = data.endedNote;
      this.champion = data.champion;
      this.finalStandings = data.finalStandings ?? [];
      this.hostEvents = data.hostEvents ?? [];
      this.archives = data.archives ?? [];

      const stored = this.readBrowserSession();
      if (stored && stored.code === this.roomCode) {
        for (const p of this.participants.values()) {
          if (p.sessionToken === stored.sessionToken) {
            this.activePlayerToken = stored.sessionToken;
            break;
          }
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  private emit(): void {
    this.persistMockServerState();
    for (const listener of this.listeners) {
      listener();
    }
  }

  private startClockLoop(): void {
    if (typeof window === 'undefined') return;
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
    }
    this.tickTimer = window.setInterval(() => {
      this.onServerTick();
    }, 250);
  }

  private readBrowserSession(): StoredBrowserSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as StoredBrowserSession;
    } catch {
      return null;
    }
  }

  private writeBrowserSession(session: StoredBrowserSession | null): void {
    if (typeof window === 'undefined') return;
    try {
      if (!session) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private recordHostEvent(
    commandId: string,
    eventType: HostEventLog['eventType'],
    summary: string,
    beforeValue: string | null = null,
    afterValue: string | null = null,
  ): void {
    this.roomVersion += 1;
    const entry: HostEventLog = {
      commandId,
      tournamentId: this.tournamentId,
      attemptId: this.currentAttempt?.attemptId ?? null,
      actorId: 'host-main',
      eventType,
      summary,
      beforeValue,
      afterValue,
      roomVersion: this.roomVersion,
      createdAt: Date.now(),
    };
    this.hostEvents = [entry, ...this.hostEvents];
  }

  private allocateDisplayName(rawName: string): { baseName: string; displayName: string } {
    const baseName = rawName.trim();
    const lower = baseName.toLocaleLowerCase('vi');
    let conflictCount = 0;
    for (const p of this.participants.values()) {
      if (p.baseName.toLocaleLowerCase('vi') === lower) {
        conflictCount += 1;
      }
    }
    const displayName = conflictCount === 0 ? baseName : `${baseName} (${conflictCount + 1})`;
    return { baseName, displayName };
  }

  private seedBots(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const nameSeed = VIETNAMESE_BOT_NAMES[i % VIETNAMESE_BOT_NAMES.length].trim();
      const { baseName, displayName } = this.allocateDisplayName(nameSeed);
      const idNum = this.participants.size + 1;
      const participantId = `P${String(idNum).padStart(4, '0')}`;
      const disconnected = i > 10 && i % 9 === 0;
      this.participants.set(participantId, {
        participantId,
        baseName,
        displayName,
        sessionToken: `bot-token-${participantId}`,
        isBot: true,
        connectionStatus: disconnected ? 'DISCONNECTED' : 'CONNECTED',
        eligibility: 'WAITING',
        eliminatedAtRound: null,
        eliminationReason: null,
        lastAcceptedSeq: 0,
        boardRevision: 0,
        board: null,
        finishElapsedMs: null,
        finishOrder: null,
        roundHistory: [],
      });
    }
  }

  /**
   * Khởi tạo mặc định một phòng chờ đang mở để người chơi có thể nhập mã GA2026 tham gia ngay từ Trang đầu!
   */
  private seedOpenLobbyDefault(): void {
    this.participants.clear();
    this.joinIdempotency.clear();
    this.commandIdempotency.clear();
    this.usedLevelsByRound.clear();
    this.archives = [];
    this.hostEvents = [];
    this.attemptCounter = 0;
    this.finishOrderCounter = 0;
    this.activePlayerToken = null;
    this.writeBrowserSession(null);

    this.tournamentId = 'tour-2026-arcade';
    this.tournamentName = 'Đấu Trường GAME Mùa Xuân';
    this.roomCode = '284619';
    this.roomVersion = 1;
    this.status = 'LOBBY';
    this.capacity = 3000;
    this.rounds = buildFiveRoundTemplate(3000);
    this.currentAttempt = null;
    this.endedReason = null;
    this.endedNote = null;
    this.champion = null;
    this.finalStandings = [];

    this.seedBots(18);
    this.recordHostEvent(
      'cmd-init-open',
      'OPEN_LOBBY',
      'Đã khóa cấu hình 5 vòng và mở phòng chờ 284619.',
      'DRAFT',
      'LOBBY',
    );
  }

  private createFreshBoardForRound(round: RoundConfig): GameBoardView {
    if (['memory-match', 'water-sort', 'jigsaw', 'sliding-block', 'mahjong', 'tangram', 'flow-connect', 'schulte', 'unspool', 'flappy-bird', 'twenty-four', 'mental-math'].includes(round.gameKey)) {
      const seed = (Date.now() + Math.imul(this.attemptCounter, 0x9e3779b9)) >>> 0;
      return createM4Board(round.gameKey, round.difficulty, round.levelRef, seed, round.schulteOptions, round.flappyBirdOptions);
    }
    return createPreviewStageBoard(round.gameKey, round.difficulty, round.levelRef);
  }

  private computeSortedFinishers(): LeaderboardEntry[] {
    const finished: InternalParticipant[] = [];
    for (const p of this.participants.values()) {
      if (p.finishElapsedMs !== null && p.finishOrder !== null) {
        finished.push(p);
      }
    }
    finished.sort((a, b) => {
      const diff = (a.finishElapsedMs ?? 0) - (b.finishElapsedMs ?? 0);
      if (diff !== 0) return diff;
      return (a.finishOrder ?? 0) - (b.finishOrder ?? 0);
    });

    const effectiveSlots = this.currentAttempt?.effectiveSlots ?? 1;
    const isClosed = this.currentAttempt?.status === 'CLOSED';

    return finished.map((p, idx) => ({
      rank: idx + 1,
      participantId: p.participantId,
      displayName: p.displayName,
      elapsedMs: p.finishElapsedMs ?? 0,
      finishOrder: p.finishOrder ?? idx + 1,
      progressPercent: 100,
      progressText: 'Hoàn thành',
      qualified: isClosed ? idx < effectiveSlots : undefined,
    }));
  }

  /**
   * Tính bảng tiến độ trực tiếp (realtime) của Top 10 người dẫn đầu trong lượt hiện tại:
   * - Ưu tiên người đã hoàn thành (sắp theo thời gian nhanh nhất -> thứ tự nhận).
   * - Kế tiếp là những người đang chơi dẫn đầu theo phần trăm tiến độ bàn chơi.
   */
  private computeRealtimeProgressTop10(): LeaderboardEntry[] {
    const attempt = this.currentAttempt;
    if (!attempt) return [];

    const candidates: Array<{
      p: InternalParticipant;
      isDone: boolean;
      pct: number;
      text: string;
      moves: number;
    }> = [];

    for (const p of this.participants.values()) {
      const wasInThisRound =
        p.eliminatedAtRound === null || p.eliminatedAtRound >= attempt.roundNumber;
      if (!wasInThisRound) continue;

      if (p.finishElapsedMs !== null) {
        candidates.push({
          p,
          isDone: true,
          pct: 100,
          text: 'Hoàn thành',
          moves: 0,
        });
        continue;
      }

      let pct = 0;
      let text = '0%';
      let moves = 0;

      if (p.board?.kind === 'preview-stage') {
        pct = Math.round((p.board.progressCurrent / Math.max(1, p.board.progressTotal)) * 100);
        text = `${p.board.progressCurrent}/${p.board.progressTotal} mốc`;
        moves = p.board.moveCount;
      }

      candidates.push({
        p,
        isDone: false,
        pct,
        text,
        moves,
      });
    }

    candidates.sort((a, b) => {
      if (a.isDone && b.isDone) {
        const diff = (a.p.finishElapsedMs ?? 0) - (b.p.finishElapsedMs ?? 0);
        if (diff !== 0) return diff;
        return (a.p.finishOrder ?? 0) - (b.p.finishOrder ?? 0);
      }
      if (a.isDone !== b.isDone) return a.isDone ? -1 : 1;
      if (b.pct !== a.pct) return b.pct - a.pct;
      if (b.moves !== a.moves) return b.moves - a.moves;
      return a.p.participantId.localeCompare(b.p.participantId);
    });

    const isClosed = attempt.status === 'CLOSED';
    return candidates.slice(0, 10).map((item, idx) => ({
      rank: idx + 1,
      participantId: item.p.participantId,
      displayName: item.p.displayName,
      elapsedMs: item.p.finishElapsedMs,
      finishOrder: item.p.finishOrder,
      progressPercent: item.pct,
      progressText: item.text,
      qualified: isClosed && item.isDone ? idx < attempt.effectiveSlots : undefined,
    }));
  }

  private nudgeRealtimeBotProgress(): boolean {
    const attempt = this.currentAttempt;
    if (!attempt || attempt.status !== 'RUNNING') return false;

    const activeBots: InternalParticipant[] = [];
    for (const p of this.participants.values()) {
      if (
        p.isBot &&
        p.connectionStatus === 'CONNECTED' &&
        p.eligibility !== 'ELIMINATED' &&
        p.finishElapsedMs === null &&
        p.board
      ) {
        activeBots.push(p);
      }
    }
    if (activeBots.length === 0) return false;

    const chosen = activeBots[this.botProgressTickCounter % activeBots.length];
    if (chosen.board?.kind === 'preview-stage') {
      const nextStep = chosen.board.tokens.findIndex((v) => v === 0);
      if (nextStep >= 0 && chosen.board.progressCurrent + 1 < chosen.board.progressTotal) {
        chosen.board = applyPreviewStageStep(chosen.board, nextStep);
        this.leaderboardRevision += 1;
        return true;
      }
    }
    return false;
  }

  private onServerTick(): void {
    const attempt = this.currentAttempt;
    if (!attempt || this.status !== 'IN_PROGRESS') return;
    const now = Date.now();

    if (attempt.status === 'COUNTDOWN' && now >= attempt.startsAt) {
      attempt.status = 'RUNNING';
      this.roomVersion += 1;
      this.emit();
      return;
    }

    if (attempt.status === 'RUNNING') {
      if (now >= attempt.endsAt) {
        this.handleAttemptDeadlineReached(now);
        this.emit();
        return;
      }
      this.botProgressTickCounter += 1;
      // Mỗi ~1.25 giây (5 nhịp x 250ms) cập nhật nhẹ tiến độ realtime của bot đang thi
      if (this.botProgressTickCounter % 5 === 0 && this.nudgeRealtimeBotProgress()) {
        this.emit();
      }
    }
  }

  private handleAttemptDeadlineReached(now: number): void {
    const attempt = this.currentAttempt;
    if (!attempt || attempt.status !== 'RUNNING') return;
    this.finalizeCurrentAttempt('DEADLINE_REACHED', now);
  }

  private finalizeCurrentAttempt(reason: string, closedAt: number, commandId?: string): void {
    const attempt = this.currentAttempt;
    if (!attempt) return;

    const isFinalRound = attempt.roundNumber === this.rounds.length;
    const finishers = this.computeSortedFinishers();
    const qualifiedIds = new Set(
      finishers.slice(0, attempt.effectiveSlots).map((entry) => entry.participantId),
    );

    attempt.status = 'CLOSED';
    attempt.finishedCount = finishers.length;
    attempt.closeReason = reason;

    const rankByPlayer = new Map<string, LeaderboardEntry>();
    for (const item of finishers) {
      rankByPlayer.set(item.participantId, item);
    }

    for (const p of this.participants.values()) {
      if (p.eligibility === 'ELIMINATED' && p.eliminatedAtRound !== attempt.roundNumber) {
        continue;
      }
      const ranked = rankByPlayer.get(p.participantId);
      const qualified = qualifiedIds.has(p.participantId);
      const isChamp = isFinalRound && qualified && ranked?.rank === 1;

      p.roundHistory = [
        ...p.roundHistory.filter((h) => h.attemptId !== attempt.attemptId),
        {
          roundNumber: attempt.roundNumber,
          attemptId: attempt.attemptId,
          attemptNo: attempt.attemptNo,
          gameKey: attempt.gameKey,
          difficulty: attempt.difficulty,
          resultStatus: ranked ? 'FINISHED' : 'UNFINISHED',
          elapsedMs: ranked ? ranked.elapsedMs : null,
          rank: ranked ? ranked.rank : null,
          totalParticipants: attempt.eligibleCount,
          qualified,
          isFinalRound,
          isChampion: Boolean(isChamp),
        },
      ];

      if (qualified) {
        p.eligibility = 'FINISHED';
      } else {
        p.eligibility = 'ELIMINATED';
        p.eliminatedAtRound = attempt.roundNumber;
        p.eliminationReason = ranked
          ? `Hoàn thành hạng ${ranked.rank}/${attempt.eligibleCount} (vòng này lấy ${attempt.effectiveSlots} suất nhanh nhất).`
          : 'Chưa hoàn thành bàn thi trước khi vòng đấu khép lại.';
      }
    }

    this.saveOrUpdateArchive(attempt, true);

    if (isFinalRound && finishers.length >= 1) {
      const winner = finishers[0];
      this.status = 'ENDED';
      this.endedReason = 'CHAMPION_CROWNED';
      this.endedNote = `Quán quân hoàn thành vòng chung kết với thời gian ${Math.round(winner.elapsedMs ?? 0)} ms.`;
      this.champion = { ...winner, qualified: true };
      this.finalStandings = finishers.slice(0, 10).map((f, i) => ({
        ...f,
        qualified: i === 0,
      }));
      this.recordHostEvent(
        commandId ?? `sys-end-${attempt.attemptId}`,
        'END_TOURNAMENT',
        `Chung kết hoàn tất! Công bố Quán quân: ${winner.displayName} (#${winner.participantId}).`,
        'IN_PROGRESS',
        'ENDED',
      );
    } else {
      this.recordHostEvent(
        commandId ?? `cmd-close-${attempt.attemptId}-${closedAt}`,
        'CLOSE_ROUND',
        isFinalRound
          ? 'Chung kết đã hết giờ nhưng chưa có người hoàn thành. Chờ host chọn thi lại hoặc kết thúc giải.'
          : `Đã chốt vòng ${attempt.roundNumber}: ${qualifiedIds.size}/${attempt.effectiveSlots} suất đi tiếp.`,
        'RUNNING',
        'CLOSED',
      );
    }
  }

  private buildParticipantRowsForAttempt(attempt: AttemptSnapshot): HostParticipantRow[] {
    const finishers = this.computeSortedFinishers();
    const rankMap = new Map(finishers.map((f) => [f.participantId, f]));
    const rows: HostParticipantRow[] = [];

    for (const p of this.participants.values()) {
      const ranked = rankMap.get(p.participantId);
      const wasInThisRound =
        p.eliminatedAtRound === null || p.eliminatedAtRound >= attempt.roundNumber;

      if (!wasInThisRound) {
        rows.push({
          participantId: p.participantId,
          displayName: p.displayName,
          connectionStatus: p.connectionStatus,
          eligibility: 'ELIMINATED',
          resultStatus: 'SPECTATING',
          elapsedMs: null,
          rank: null,
          qualified: false,
          progressSummary: `Đã dừng từ vòng ${p.eliminatedAtRound}`,
        });
        continue;
      }

      const qualified =
        attempt.status === 'CLOSED'
          ? Boolean(ranked && ranked.rank <= attempt.effectiveSlots)
          : null;

      rows.push({
        participantId: p.participantId,
        displayName: p.displayName,
        connectionStatus: p.connectionStatus,
        eligibility: p.eligibility,
        resultStatus: ranked
          ? 'FINISHED'
          : attempt.status === 'CLOSED'
            ? 'UNFINISHED'
            : 'PLAYING',
        elapsedMs: ranked ? ranked.elapsedMs : null,
        rank: ranked ? ranked.rank : null,
        qualified,
        progressSummary: getBoardProgressSummary(p.board),
      });
    }

    rows.sort((a, b) => {
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
      if (a.rank !== null) return -1;
      if (b.rank !== null) return 1;
      if (a.resultStatus === 'SPECTATING' && b.resultStatus !== 'SPECTATING') return 1;
      if (a.resultStatus !== 'SPECTATING' && b.resultStatus === 'SPECTATING') return -1;
      return a.participantId.localeCompare(b.participantId);
    });

    return rows;
  }

  private saveOrUpdateArchive(attempt: AttemptSnapshot, isFinalized: boolean): void {
    const snapshotCopy: AttemptSnapshot = { ...attempt };
    const results = this.buildParticipantRowsForAttempt(attempt);
    const events = this.hostEvents.filter((e) => e.attemptId === attempt.attemptId);
    const existingIdx = this.archives.findIndex((a) => a.attempt.attemptId === attempt.attemptId);
    const record: AttemptArchiveRecord = {
      attempt: snapshotCopy,
      isFinalized,
      results,
      events,
    };
    if (existingIdx >= 0) {
      const next = [...this.archives];
      next[existingIdx] = record;
      this.archives = next;
    } else {
      this.archives = [record, ...this.archives];
    }
  }

  private findPlayerByActiveSession(): InternalParticipant | null {
    if (!this.activePlayerToken) {
      const stored = this.readBrowserSession();
      if (stored && stored.code === this.roomCode) {
        for (const p of this.participants.values()) {
          if (p.sessionToken === stored.sessionToken) {
            this.activePlayerToken = stored.sessionToken;
            return p;
          }
        }
      }
      return null;
    }
    for (const p of this.participants.values()) {
      if (p.sessionToken === this.activePlayerToken) return p;
    }
    return null;
  }

  private buildPersonalResult(p: InternalParticipant): PlayerAttemptResult | null {
    const attempt = this.currentAttempt;
    if (!attempt) return null;

    const finishers = this.computeSortedFinishers();
    const myEntry = finishers.find((f) => f.participantId === p.participantId);
    const isClosed = attempt.status === 'CLOSED';
    const qualified = isClosed ? Boolean(myEntry && myEntry.rank <= attempt.effectiveSlots) : null;

    let reason: string | null = null;
    if (isClosed && !qualified) {
      reason = myEntry
        ? `Bạn hoàn thành hạng ${myEntry.rank}/${attempt.eligibleCount}, nằm ngoài ${attempt.effectiveSlots} suất đi tiếp.`
        : 'Hết thời gian thi nhưng bàn chơi chưa hoàn thành.';
    }

    return {
      attemptId: attempt.attemptId,
      roundNumber: attempt.roundNumber,
      resultStatus: myEntry ? 'FINISHED' : 'UNFINISHED',
      elapsedMs: myEntry ? myEntry.elapsedMs : null,
      finishOrder: myEntry ? myEntry.finishOrder : null,
      rank: myEntry ? myEntry.rank : null,
      totalParticipants: attempt.eligibleCount,
      effectiveSlots: attempt.effectiveSlots,
      qualified,
      reason,
      progressSummary: getBoardProgressSummary(p.board),
    };
  }

  getViewModel(): ServiceViewModel {
    const now = Date.now();
    let connectedCount = 0;
    let disconnectedCount = 0;
    let competingCount = 0;
    let finishedCount = 0;
    let eliminatedCount = 0;

    for (const p of this.participants.values()) {
      if (p.connectionStatus === 'CONNECTED') connectedCount += 1;
      else disconnectedCount += 1;

      if (p.eligibility === 'ELIMINATED') {
        eliminatedCount += 1;
      } else if (p.finishElapsedMs !== null) {
        finishedCount += 1;
      } else if (this.status === 'IN_PROGRESS') {
        competingCount += 1;
      }
    }

    const finishers = this.currentAttempt ? this.computeSortedFinishers() : [];
    if (this.currentAttempt) {
      this.currentAttempt.finishedCount = finishers.length;
    }

    const snapshot: RoomSnapshot = {
      tournamentId: this.tournamentId,
      tournamentName: this.tournamentName,
      code: this.roomCode,
      roomVersion: this.roomVersion,
      status: this.status,
      capacity: this.capacity,
      registeredCount: this.participants.size,
      connectedCount,
      disconnectedCount,
      rounds: this.rounds.map((r) => ({ ...r })),
      currentAttempt: this.currentAttempt ? { ...this.currentAttempt } : null,
      serverTime: now,
      endedReason: this.endedReason,
      endedNote: this.endedNote,
      champion: this.champion ? { ...this.champion } : null,
      finalStandings: this.finalStandings.map((s) => ({ ...s })),
    };

    const me = this.findPlayerByActiveSession();
    const player: PlayerPrivateSnapshot | null = me
      ? {
          participantId: me.participantId,
          displayName: me.displayName,
          connectionStatus: me.connectionStatus,
          eligibility: me.eligibility,
          eliminatedAtRound: me.eliminatedAtRound,
          eliminationReason: me.eliminationReason,
          lastAcceptedSeq: me.lastAcceptedSeq,
          boardRevision: me.boardRevision,
          board: me.eligibility === 'ELIMINATED' && this.currentAttempt && me.eliminatedAtRound !== this.currentAttempt.roundNumber
            ? null
            : me.board ? publicM4Board(me.board, Date.now()) : null,
          personalResult: this.buildPersonalResult(me),
          roundHistory: [...me.roundHistory],
        }
      : null;

    const leaderboard: LeaderboardUpdate | null = this.currentAttempt
      ? {
          attemptId: this.currentAttempt.attemptId,
          revision: this.leaderboardRevision,
          top10: finishers.slice(0, 10),
          liveTop10: this.computeRealtimeProgressTop10(),
          finishedCount: finishers.length,
        }
      : null;

    const liveArchives: AttemptArchiveRecord[] = [...this.archives];
    if (
      this.currentAttempt &&
      !liveArchives.some((a) => a.attempt.attemptId === this.currentAttempt?.attemptId)
    ) {
      liveArchives.unshift({
        attempt: { ...this.currentAttempt },
        isFinalized: this.currentAttempt.status === 'CLOSED',
        results: this.buildParticipantRowsForAttempt(this.currentAttempt),
        events: this.hostEvents.filter((e) => e.attemptId === this.currentAttempt?.attemptId),
      });
    }

    return {
      snapshot,
      player,
      hasJoinedSession: Boolean(player),
      storedSessionHint: this.readBrowserSession(),
      leaderboard,
      hostOverview: {
        registeredCount: this.participants.size,
        connectedCount,
        disconnectedCount,
        competingCount,
        finishedCount: finishers.length,
        eliminatedCount,
      },
      hostEvents: [...this.hostEvents],
      archives: liveArchives,
    };
  }

  // ==================== PLAYER OPERATIONS (M0 Contract) ====================

  joinRoom(payload: JoinRoomPayload): ProtocolResponse<JoinRoomResult> {
    const normalizedCode = payload.code.trim();
    const trimmedName = payload.name.trim();
    const fieldErrors: Record<string, string> = {};

    if (!/^\d{6}$/.test(normalizedCode)) {
      fieldErrors['code'] = 'Mã phòng gồm đúng 6 chữ số.';
    }
    if (trimmedName.length < 1 || trimmedName.length > 32) {
      fieldErrors['name'] = ERROR_MESSAGES_VI.INVALID_NAME;
    }
    if (Object.keys(fieldErrors).length > 0) {
      return fail(!/^\d{6}$/.test(normalizedCode) ? 'INVALID_ROOM' : 'INVALID_NAME', undefined, fieldErrors);
    }

    if (normalizedCode !== this.roomCode || this.status === 'DRAFT') {
      return fail('INVALID_ROOM', undefined, { code: ERROR_MESSAGES_VI.INVALID_ROOM });
    }

    // Idempotency theo requestId hoặc phiên trình duyệt đã có sẵn trong phòng này
    const existingByReq = this.joinIdempotency.get(payload.requestId);
    if (existingByReq && this.participants.has(existingByReq)) {
      const p = this.participants.get(existingByReq)!;
      this.activePlayerToken = p.sessionToken;
      const vm = this.getViewModel();
      return {
        ok: true,
        data: {
          participantId: p.participantId,
          sessionToken: p.sessionToken,
          snapshot: vm.snapshot,
          player: vm.player!,
          leaderboard: vm.leaderboard,
        },
      };
    }

    const existingMe = this.findPlayerByActiveSession();
    if (existingMe) {
      const vm = this.getViewModel();
      return {
        ok: true,
        data: {
          participantId: existingMe.participantId,
          sessionToken: existingMe.sessionToken,
          snapshot: vm.snapshot,
          player: vm.player!,
          leaderboard: vm.leaderboard,
        },
      };
    }

    if (this.status !== 'LOBBY') {
      return fail('ROOM_LOCKED', undefined, { code: ERROR_MESSAGES_VI.ROOM_LOCKED });
    }

    if (this.participants.size >= this.capacity) {
      return fail('ROOM_FULL', undefined, { code: ERROR_MESSAGES_VI.ROOM_FULL });
    }

    const { baseName, displayName } = this.allocateDisplayName(trimmedName);
    const idNum = this.participants.size + 1;
    const participantId = `P${String(idNum).padStart(4, '0')}`;
    const sessionToken = `sess-${participantId}-${Math.random().toString(36).slice(2, 10)}`;

    const participant: InternalParticipant = {
      participantId,
      baseName,
      displayName,
      sessionToken,
      isBot: false,
      connectionStatus: 'CONNECTED',
      eligibility: 'WAITING',
      eliminatedAtRound: null,
      eliminationReason: null,
      lastAcceptedSeq: 0,
      boardRevision: 0,
      board: null,
      finishElapsedMs: null,
      finishOrder: null,
      roundHistory: [],
    };

    this.participants.set(participantId, participant);
    this.joinIdempotency.set(payload.requestId, participantId);
    this.activePlayerToken = sessionToken;
    this.writeBrowserSession({
      code: this.roomCode,
      sessionToken,
      participantId,
      displayName,
    });

    this.roomVersion += 1;
    this.emit();

    const vm = this.getViewModel();
    return {
      ok: true,
      data: {
        participantId,
        sessionToken,
        snapshot: vm.snapshot,
        player: vm.player!,
        leaderboard: vm.leaderboard,
      },
    };
  }

  resumeRoom(payload: ResumeRoomPayload): ProtocolResponse<JoinRoomResult> {
    const normalizedCode = payload.code.trim().toUpperCase();
    if (normalizedCode !== this.roomCode) {
      return fail('INVALID_ROOM');
    }

    for (const p of this.participants.values()) {
      if (p.sessionToken === payload.sessionToken) {
        p.connectionStatus = 'CONNECTED';
        this.activePlayerToken = p.sessionToken;
        this.emit();
        const vm = this.getViewModel();
        return {
          ok: true,
          data: {
            participantId: p.participantId,
            sessionToken: p.sessionToken,
            snapshot: vm.snapshot,
            player: vm.player!,
            leaderboard: vm.leaderboard,
          },
        };
      }
    }

    return fail('SESSION_INVALID');
  }

  leaveLocalView(): void {
    this.activePlayerToken = null;
    this.writeBrowserSession(null);
    this.emit();
  }

  submitMove(payload: GameMovePayload): ProtocolResponse<GameAckResult> {
    const me = this.findPlayerByActiveSession();
    if (!me) return fail('SESSION_INVALID');
    if (me.connectionStatus !== 'CONNECTED') {
      return fail('INVALID_STATE', 'Đang mất kết nối mạng. Vui lòng chờ kết nối lại trước khi thao tác.');
    }
    if (me.eligibility === 'ELIMINATED') {
      return fail('DISQUALIFIED');
    }

    const attempt = this.currentAttempt;
    if (!attempt || attempt.attemptId !== payload.attemptId) {
      return fail('STALE_ROUND');
    }
    if (attempt.inputEpoch !== payload.inputEpoch) {
      return fail('STALE_INPUT');
    }
    if (attempt.status === 'AWAITING_EXTENSION') {
      return fail('ROUND_PAUSED');
    }
    if (attempt.status === 'INTERRUPTED') {
      return fail('ROUND_INTERRUPTED');
    }
    if (attempt.status !== 'RUNNING') {
      return fail('INVALID_STATE');
    }

    const now = Date.now();
    if (now < attempt.startsAt || now >= attempt.endsAt) {
      this.onServerTick();
      return fail('OUT_OF_TIME');
    }

    if (me.finishElapsedMs !== null) {
      return {
        ok: true,
        data: {
          attemptId: attempt.attemptId,
          seq: me.lastAcceptedSeq,
          boardRevision: me.boardRevision,
          board: publicM4Board(me.board!, Date.now()),
          personalResult: this.buildPersonalResult(me)!,
          justFinished: false,
        },
      };
    }

    if (payload.seq !== me.lastAcceptedSeq + 1) {
      return fail('SEQ_CONFLICT');
    }
    if (!me.board) {
      return fail('INVALID_STATE');
    }

    let solved = false;
    if (me.board.kind === 'preview-stage' && payload.action.type === 'preview.step') {
      me.board = applyPreviewStageStep(me.board, payload.action.index);
      solved = me.board.progressCurrent >= me.board.progressTotal;
    } else if (['memory-match', 'water-sort', 'jigsaw', 'sliding-block', 'mahjong', 'tangram', 'flow-connect', 'schulte', 'unspool', 'flappy-bird', 'twenty-four', 'mental-math'].includes(me.board.kind)) {
      const next = applyM4Move(me.board, payload.action, now);
      if (!next) return fail('INVALID_MOVE');
      me.board = next;
      solved = isM4Won(next);
    } else {
      return fail('INVALID_MOVE');
    }

    me.lastAcceptedSeq = payload.seq;
    me.boardRevision += 1;

    if (solved && me.finishElapsedMs === null) {
      const elapsed = Math.max(120, now - attempt.startsAt - attempt.totalPausedMs);
      this.finishOrderCounter += 1;
      me.finishElapsedMs = elapsed;
      me.finishOrder = this.finishOrderCounter;
      me.eligibility = 'FINISHED';
      this.leaderboardRevision += 1;
    }

    this.emit();

    return {
      ok: true,
      data: {
        attemptId: attempt.attemptId,
        seq: me.lastAcceptedSeq,
        boardRevision: me.boardRevision,
        board: publicM4Board(me.board, Date.now()),
        personalResult: this.buildPersonalResult(me)!,
        justFinished: solved,
      },
    };
  }

  restartBoard(attemptId: string, inputEpoch: number, seq: number): ProtocolResponse<GameAckResult> {
    const me = this.findPlayerByActiveSession();
    if (!me) return fail('SESSION_INVALID');
    if (me.connectionStatus !== 'CONNECTED') {
      return fail('INVALID_STATE', 'Đang mất kết nối mạng.');
    }

    const attempt = this.currentAttempt;
    if (!attempt || attempt.attemptId !== attemptId) return fail('STALE_ROUND');
    if (attempt.inputEpoch !== inputEpoch) return fail('STALE_INPUT');
    if (attempt.status !== 'RUNNING') return fail('INVALID_STATE');
    if (!attempt.restartAllowed) {
      return fail('FORBIDDEN', 'Vòng thi này không cho phép đặt lại bàn chơi.');
    }
    if (me.finishElapsedMs !== null) {
      return fail('INVALID_STATE', 'Bạn đã hoàn thành bàn chơi nên không thể đặt lại.');
    }
    if (seq !== me.lastAcceptedSeq + 1 || !me.board) {
      return fail('SEQ_CONFLICT');
    }

    const roundCfg = this.rounds[attempt.roundNumber - 1];
    if (me.board.kind !== 'preview-stage') {
      me.board = resetM4Board(me.board);
    } else {
      me.board = createPreviewStageBoard(roundCfg.gameKey, roundCfg.difficulty, roundCfg.levelRef);
    }

    me.lastAcceptedSeq = seq;
    me.boardRevision += 1;
    this.emit();

    return {
      ok: true,
      data: {
        attemptId: attempt.attemptId,
        seq: me.lastAcceptedSeq,
        boardRevision: me.boardRevision,
        board: publicM4Board(me.board, Date.now()),
        personalResult: this.buildPersonalResult(me)!,
        justFinished: false,
      },
    };
  }

  // ==================== HOST OPERATIONS (M0 Contract) ====================

  createNewDraft(template: '2-rounds' | '5-rounds' | '7-rounds' = '5-rounds'): void {
    this.participants.clear();
    this.joinIdempotency.clear();
    this.commandIdempotency.clear();
    this.usedLevelsByRound.clear();
    this.archives = [];
    this.hostEvents = [];
    this.activePlayerToken = null;
    this.writeBrowserSession(null);

    this.tournamentId = `tour-${Date.now().toString(36)}`;
    this.tournamentName =
      template === '2-rounds'
        ? 'Giải Thử Nghiệm 2 Vòng'
        : template === '7-rounds'
          ? 'Đại Chiến Arcade 7 Vòng'
          : 'Đấu Trường GAME 5 Vòng';
    this.roomCode = this.generateReadableRoomCode();
    this.status = 'DRAFT';
    this.capacity = template === '2-rounds' ? 12 : 3000;
    this.rounds =
      template === '2-rounds'
        ? buildTwoRoundTemplate(12)
        : buildFiveRoundTemplate(this.capacity);
    this.currentAttempt = null;
    this.endedReason = null;
    this.endedNote = null;
    this.champion = null;
    this.finalStandings = [];
    this.roomVersion = 1;

    this.recordHostEvent(
      `cmd-draft-${Date.now()}`,
      'CREATE_DRAFT',
      `Khởi tạo bản nháp "${this.tournamentName}" với mã dự kiến ${this.roomCode}.`,
      null,
      'DRAFT',
    );
    this.emit();
  }

  private generateReadableRoomCode(): string {
    const first = String(Math.floor(Math.random() * 9) + 1);
    let rest = '';
    for (let i = 0; i < 5; i += 1) {
      rest += String(Math.floor(Math.random() * 10));
    }
    return first + rest;
  }

  saveDraftConfig(input: {
    commandId: string;
    expectedVersion: number;
    name: string;
    capacity: number;
    rounds: RoundConfig[];
  }): ProtocolResponse<{ roomVersion: number }> {
    if (this.status !== 'DRAFT') {
      return fail('INVALID_STATE', 'Cấu hình giải đã khóa sau khi mở phòng.');
    }

    const normalizedRounds = input.rounds.map((r, idx) => ({
      ...r,
      roundNumber: idx + 1,
    }));

    const validation = validateTournamentConfig({
      name: input.name,
      capacity: input.capacity,
      rounds: normalizedRounds,
    });
    if (!validation.valid) {
      return fail('INVALID_CONFIG', undefined, validation.fieldErrors);
    }

    this.tournamentName = input.name.trim();
    this.capacity = input.capacity;
    this.rounds = normalizedRounds;
    this.recordHostEvent(
      input.commandId,
      'SAVE_CONFIG',
      `Lưu nháp cấu hình (${normalizedRounds.length} vòng · sức chứa ${input.capacity}).`,
    );
    this.emit();

    return { ok: true, data: { roomVersion: this.roomVersion }, roomVersion: this.roomVersion };
  }

  openLobby(input: {
    commandId: string;
    expectedVersion: number;
    name: string;
    capacity: number;
    rounds: RoundConfig[];
    seedSamplePlayers?: boolean;
  }): ProtocolResponse<RoomSnapshot> {
    if (this.status !== 'DRAFT') {
      return fail('INVALID_STATE', 'Phòng đã được mở trước đó.');
    }

    const saveRes = this.saveDraftConfig(input);
    if (!saveRes.ok) return saveRes;

    this.status = 'LOBBY';
    if (input.seedSamplePlayers !== false && this.participants.size === 0) {
      this.seedBots(Math.min(input.capacity - 1, 8));
    }

    this.recordHostEvent(
      input.commandId,
      'OPEN_LOBBY',
      `Mở phòng chờ ${this.roomCode} và khóa toàn bộ cấu hình ${this.rounds.length} vòng.`,
      'DRAFT',
      'LOBBY',
    );
    this.emit();
    return { ok: true, data: this.getViewModel().snapshot, roomVersion: this.roomVersion };
  }

  startFirstRound(commandId: string, countdownMs = 5_000): ProtocolResponse<RoomSnapshot> {
    if (this.status !== 'LOBBY') {
      return fail('INVALID_STATE');
    }
    if (this.participants.size < 2) {
      return fail('NOT_ENOUGH_PLAYERS');
    }

    this.status = 'IN_PROGRESS';
    const launch = this.launchRoundAttempt(1, 1, this.rounds[0].levelRef, countdownMs);
    if (!launch.ok) return launch;

    this.recordHostEvent(
      commandId,
      'START_ROUND',
      `Khóa đăng ký mới (${this.participants.size} người) và bắt đầu đếm ngược Vòng 1 (${getGameInfo(this.rounds[0].gameKey).name}).`,
      'LOBBY',
      'COUNTDOWN',
    );
    this.emit();
    return { ok: true, data: this.getViewModel().snapshot, roomVersion: this.roomVersion };
  }

  private launchRoundAttempt(
    roundNumber: number,
    attemptNo: number,
    levelRef: string,
    countdownMs: number,
  ): ProtocolResponse<AttemptSnapshot> {
    const roundCfg = this.rounds[roundNumber - 1];
    if (!roundCfg) return fail('INVALID_STATE');

    const isFinalRound = roundNumber === this.rounds.length;
    const eligiblePlayers: InternalParticipant[] = [];
    for (const p of this.participants.values()) {
      if (p.eligibility !== 'ELIMINATED') {
        eligiblePlayers.push(p);
      }
    }

    if (!isFinalRound && eligiblePlayers.length < 2) {
      return fail(
        'NOT_ENOUGH_PLAYERS',
        `Chỉ còn ${eligiblePlayers.length} người đủ điều kiện — không đủ tối thiểu 2 người để mở vòng loại.`,
      );
    }
    if (isFinalRound && eligiblePlayers.length < 1) {
      return fail('NOT_ENOUGH_PLAYERS', 'Không còn người chơi đủ điều kiện cho vòng chung kết.');
    }

    const now = Date.now();
    this.attemptCounter += 1;
    this.finishOrderCounter = 0;
    this.leaderboardRevision += 1;

    const effectiveSlots = isFinalRound
      ? 1
      : Math.min(roundCfg.qualifyingSlots, eligiblePlayers.length);

    const sharedBoardTemplate = this.createFreshBoardForRound({
      ...roundCfg,
      levelRef,
    });

    const used = this.usedLevelsByRound.get(roundNumber) ?? [];
    if (!used.includes(levelRef)) {
      this.usedLevelsByRound.set(roundNumber, [...used, levelRef]);
    }

    for (const p of eligiblePlayers) {
      p.eligibility = 'ELIGIBLE';
      p.lastAcceptedSeq = 0;
      p.boardRevision += 1;
      p.board = cloneBoard(sharedBoardTemplate);
      p.finishElapsedMs = null;
      p.finishOrder = null;

      // Tạo mức tiến độ khởi đầu đa dạng nhưng hợp lệ cho các bot để bảng Top 10 sinh động ngay khi mở bàn
    }

    const startsAt = now + countdownMs;
    const endsAt = startsAt + roundCfg.durationMs;
    const attempt: AttemptSnapshot = {
      attemptId: `r${roundNumber}-a${attemptNo}-${this.attemptCounter}`,
      attemptNo,
      roundNumber,
      gameKey: roundCfg.gameKey,
      difficulty: roundCfg.difficulty,
      levelRef,
      restartAllowed: roundCfg.restartAllowed,
      status: countdownMs > 0 ? 'COUNTDOWN' : 'RUNNING',
      startsAt,
      endsAt,
      pausedAt: null,
      totalPausedMs: 0,
      inputEpoch: 1,
      configuredSlots: roundCfg.qualifyingSlots,
      eligibleCount: eligiblePlayers.length,
      effectiveSlots,
      finishedCount: 0,
      closeReason: null,
    };

    this.currentAttempt = attempt;
    return { ok: true, data: attempt };
  }

  adjustRoundTime(input: {
    commandId: string;
    attemptId: string;
    deltaMs: number;
  }): ProtocolResponse<AttemptSnapshot> {
    const attempt = this.currentAttempt;
    if (!attempt || attempt.attemptId !== input.attemptId) {
      return fail('STALE_ROUND');
    }

    const now = Date.now();

    if (attempt.status === 'AWAITING_EXTENSION') {
      if (input.deltaMs <= 0) {
        return fail('INVALID_DEADLINE', 'Khi gia hạn cần cộng thêm thời gian dương.');
      }
      const pausedDuration = attempt.pausedAt ? Math.max(0, now - attempt.pausedAt) : 0;
      const beforeText = '00:00 (Chờ gia hạn)';
      attempt.totalPausedMs += pausedDuration;
      attempt.pausedAt = null;
      attempt.endsAt = now + input.deltaMs;
      attempt.inputEpoch += 1;
      attempt.status = 'RUNNING';

      this.recordHostEvent(
        input.commandId,
        'EXTEND_ROUND',
        `Gia hạn lượt ${attempt.attemptId} thêm ${Math.round(input.deltaMs / 1000)} giây (inputEpoch=${attempt.inputEpoch}). Giữ nguyên bàn hiện tại.`,
        beforeText,
        `+${Math.round(input.deltaMs / 1000)}s`,
      );
      this.emit();
      return { ok: true, data: { ...attempt }, roomVersion: this.roomVersion };
    }

    if (attempt.status !== 'RUNNING') {
      return fail('INVALID_STATE', 'Chỉ điều chỉnh thời gian khi lượt thi đang mở hoặc chờ gia hạn.');
    }

    if (now >= attempt.endsAt) {
      this.onServerTick();
      return fail('OUT_OF_TIME');
    }

    const newEndsAt = attempt.endsAt + input.deltaMs;
    if (newEndsAt <= now + 1_000) {
      return fail(
        'INVALID_DEADLINE',
        'Không thể giảm thời gian về mốc đã qua (cần còn tối thiểu hơn 1 giây).',
      );
    }

    const beforeRemSec = Math.max(0, Math.round((attempt.endsAt - now) / 1000));
    const afterRemSec = Math.max(0, Math.round((newEndsAt - now) / 1000));
    attempt.endsAt = newEndsAt;

    this.recordHostEvent(
      input.commandId,
      'ADJUST_TIME',
      `${input.deltaMs >= 0 ? 'Cộng' : 'Giảm'} ${Math.abs(Math.round(input.deltaMs / 1000))} giây cho Vòng ${attempt.roundNumber}.`,
      `Còn ${beforeRemSec}s`,
      `Còn ${afterRemSec}s`,
    );
    this.emit();
    return { ok: true, data: { ...attempt }, roomVersion: this.roomVersion };
  }

  closeCurrentRound(commandId: string, attemptId: string): ProtocolResponse<AttemptSnapshot> {
    const attempt = this.currentAttempt;
    if (!attempt || attempt.attemptId !== attemptId) return fail('STALE_ROUND');
    if (attempt.status !== 'RUNNING') {
      return fail('INVALID_STATE', 'Chỉ có thể chốt khi vòng thi đang mở.');
    }

    const isFinalRound = attempt.roundNumber === this.rounds.length;
    const finishers = this.computeSortedFinishers();
    if (!isFinalRound && finishers.length < 2) {
      return fail('NOT_ENOUGH_FINISHERS');
    }

    this.finalizeCurrentAttempt('HOST_CLOSED', Date.now(), commandId);
    this.emit();
    return { ok: true, data: { ...this.currentAttempt! }, roomVersion: this.roomVersion };
  }

  openNextRound(commandId: string, countdownMs = 5_000): ProtocolResponse<AttemptSnapshot> {
    const prev = this.currentAttempt;
    if (!prev || prev.status !== 'CLOSED' || this.status !== 'IN_PROGRESS') {
      return fail('INVALID_STATE');
    }

    const nextRoundNumber = prev.roundNumber + 1;
    if (nextRoundNumber > this.rounds.length) {
      return fail('INVALID_STATE', 'Đã ở vòng cuối cùng của giải.');
    }

    const nextCfg = this.rounds[nextRoundNumber - 1];
    const launch = this.launchRoundAttempt(nextRoundNumber, 1, nextCfg.levelRef, countdownMs);
    if (!launch.ok) return launch;

    this.recordHostEvent(
      commandId,
      'NEXT_ROUND',
      `Mở Vòng ${nextRoundNumber}/${this.rounds.length} (${getGameInfo(nextCfg.gameKey).name} · ${launch.data.eligibleCount} người đủ điều kiện).`,
      `Vòng ${prev.roundNumber} CLOSED`,
      `Vòng ${nextRoundNumber} COUNTDOWN`,
    );
    this.emit();
    return { ok: true, data: { ...launch.data }, roomVersion: this.roomVersion };
  }

  retryCurrentRoundWithNewLevel(commandId: string, countdownMs = 5_000): ProtocolResponse<AttemptSnapshot> {
    const cur = this.currentAttempt;
    if (!cur || this.status !== 'IN_PROGRESS') return fail('INVALID_STATE');

    const isFinalZeroWinner =
      cur.roundNumber === this.rounds.length && cur.status === 'CLOSED' && cur.finishedCount === 0;
    const isInterrupted = cur.status === 'INTERRUPTED';

    if (!isFinalZeroWinner && !isInterrupted) {
      return fail(
        'INVALID_STATE',
        'Chỉ mở lượt thi lại khi lượt đang gián đoạn hệ thống hoặc chung kết đóng với 0 người hoàn thành.',
      );
    }

    const used = this.usedLevelsByRound.get(cur.roundNumber) ?? [cur.levelRef];
    const altLevel = supportsSeededRetry(cur.gameKey)
      ? { levelRef: cur.levelRef, label: 'đề mới cùng mức' }
      : getAlternateLevelForRetry(cur.gameKey, cur.difficulty, used);
    if (!altLevel) {
      return fail('LEVEL_UNAVAILABLE');
    }

    // Nếu chung kết 0 người thắng đã đánh dấu loại tạm thời, khôi phục danh sách đầu lượt cũ
    if (isFinalZeroWinner) {
      for (const p of this.participants.values()) {
        if (p.eliminatedAtRound === cur.roundNumber) {
          p.eligibility = 'ELIGIBLE';
          p.eliminatedAtRound = null;
          p.eliminationReason = null;
        }
      }
    }

    const oldAttemptId = cur.attemptId;
    if (isInterrupted) {
      cur.status = 'VOIDED';
      cur.closeReason = 'VOIDED_AFTER_INTERRUPTION';
      this.saveOrUpdateArchive(cur, false);
    }

    const nextAttemptNo = cur.attemptNo + 1;
    const launch = this.launchRoundAttempt(cur.roundNumber, nextAttemptNo, altLevel.levelRef, countdownMs);
    if (!launch.ok) return launch;

    this.recordHostEvent(
      commandId,
      'RETRY_ROUND',
      `Tạo lượt thi lại #${nextAttemptNo} cho Vòng ${cur.roundNumber} với màn mới "${altLevel.label}".`,
      oldAttemptId,
      launch.data.attemptId,
    );
    this.emit();
    return { ok: true, data: { ...launch.data }, roomVersion: this.roomVersion };
  }

  endTournament(input: {
    commandId: string;
    confirm: boolean;
    reason: string;
  }): ProtocolResponse<RoomSnapshot> {
    if (!input.confirm) {
      return fail('CONFIRMATION_REQUIRED');
    }
    if (this.status === 'ENDED') {
      return fail('INVALID_STATE', 'Giải đấu đã kết thúc trước đó.');
    }

    const prevStatus = this.status;
    const cur = this.currentAttempt;
    const isFinalZeroClosed =
      cur && cur.roundNumber === this.rounds.length && cur.status === 'CLOSED' && cur.finishedCount === 0;

    if (cur && cur.status !== 'CLOSED' && cur.status !== 'VOIDED') {
      cur.status = 'VOIDED';
      cur.closeReason = 'TOURNAMENT_EARLY_ENDED';
      this.saveOrUpdateArchive(cur, false);
    }

    this.status = 'ENDED';
    this.champion = null;
    this.endedReason = isFinalZeroClosed ? 'FINAL_NO_WINNER' : 'EARLY_TERMINATED';
    this.endedNote =
      input.reason.trim() ||
      (isFinalZeroClosed
        ? 'Chung kết không có người hoàn thành hợp lệ.'
        : 'Kết thúc sớm theo quyết định điều hành của Host.');
    this.finalStandings = cur ? this.computeSortedFinishers().slice(0, 10) : [];

    this.recordHostEvent(
      input.commandId,
      'END_TOURNAMENT',
      isFinalZeroClosed
        ? 'Kết thúc giải không có Quán quân (0 người hoàn thành chung kết).'
        : `Kết thúc giải sớm: ${this.endedNote}`,
      prevStatus,
      'ENDED',
    );
    this.emit();
    return { ok: true, data: this.getViewModel().snapshot, roomVersion: this.roomVersion };
  }

  queryHostParticipants(params: {
    attemptId?: string;
    search?: string;
    filter?: 'ALL' | 'PLAYING' | 'FINISHED' | 'DISCONNECTED' | 'QUALIFIED';
    page?: number;
    pageSize?: number;
  }): PaginatedResultsResponse {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.max(1, params.pageSize ?? 8);
    const q = (params.search ?? '').trim().toLocaleLowerCase('vi');

    let sourceRows: HostParticipantRow[] = [];
    let isFinalized = false;

    if (params.attemptId) {
      const archive = this.getViewModel().archives.find((a) => a.attempt.attemptId === params.attemptId);
      if (archive) {
        sourceRows = archive.results;
        isFinalized = archive.isFinalized;
      }
    } else if (this.currentAttempt) {
      sourceRows = this.buildParticipantRowsForAttempt(this.currentAttempt);
      isFinalized = this.currentAttempt.status === 'CLOSED';
    } else {
      for (const p of this.participants.values()) {
        sourceRows.push({
          participantId: p.participantId,
          displayName: p.displayName,
          connectionStatus: p.connectionStatus,
          eligibility: p.eligibility,
          resultStatus: 'WAITING',
          elapsedMs: null,
          rank: null,
          qualified: null,
          progressSummary: 'Đang chờ ở phòng chờ',
        });
      }
    }

    const filtered = sourceRows.filter((row) => {
      if (q) {
        const hit =
          row.displayName.toLocaleLowerCase('vi').includes(q) ||
          row.participantId.toLocaleLowerCase('vi').includes(q);
        if (!hit) return false;
      }
      if (params.filter === 'PLAYING') return row.resultStatus === 'PLAYING';
      if (params.filter === 'FINISHED') return row.resultStatus === 'FINISHED';
      if (params.filter === 'DISCONNECTED') return row.connectionStatus === 'DISCONNECTED';
      if (params.filter === 'QUALIFIED') return row.qualified === true;
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;

    return {
      items: filtered.slice(startIdx, startIdx + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
      isFinalized,
    };
  }

  // ==================== DEV PREVIEW SIMULATION CONTROLS ====================

  simulateTogglePlayerConnection(): void {
    const me = this.findPlayerByActiveSession();
    if (!me) return;
    me.connectionStatus = me.connectionStatus === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED';
    this.emit();
  }

  simulateBotFinishes(count = 1): void {
    const attempt = this.currentAttempt;
    if (!attempt || (attempt.status !== 'RUNNING' && attempt.status !== 'AWAITING_EXTENSION')) return;

    const now = Date.now();
    const baseElapsed = Math.max(8_400, now - attempt.startsAt - attempt.totalPausedMs);
    let added = 0;

    for (const p of this.participants.values()) {
      if (added >= count) break;
      if (p.isBot && p.eligibility !== 'ELIMINATED' && p.finishElapsedMs === null) {
        this.finishOrderCounter += 1;
        p.finishElapsedMs = baseElapsed + added * 1_370;
        p.finishOrder = this.finishOrderCounter;
        p.eligibility = 'FINISHED';
        added += 1;
      }
    }

    if (added > 0) {
      this.leaderboardRevision += 1;
      this.emit();
    }
  }

  simulateExpireTimerNow(): void {
    const attempt = this.currentAttempt;
    if (!attempt) return;
    const now = Date.now();
    if (attempt.status === 'COUNTDOWN') {
      attempt.startsAt = now - 50;
      attempt.status = 'RUNNING';
      this.roomVersion += 1;
      this.emit();
      return;
    }
    if (attempt.status === 'RUNNING') {
      attempt.endsAt = now - 10;
      this.handleAttemptDeadlineReached(now);
      this.emit();
    }
  }

  simulateSystemInterruption(): void {
    const attempt = this.currentAttempt;
    if (!attempt || (attempt.status !== 'RUNNING' && attempt.status !== 'AWAITING_EXTENSION')) return;
    const prev = attempt.status;
    attempt.status = 'INTERRUPTED';
    attempt.closeReason = 'SYSTEM_STATE_LOST';
    this.saveOrUpdateArchive(attempt, false);
    this.recordHostEvent(
      `sys-int-${Date.now()}`,
      'INTERRUPT_ROUND',
      `Sự cố gián đoạn lượt ${attempt.attemptId}. Giữ nguyên kết quả các vòng trước, chờ host mở lượt thi lại với màn khác.`,
      prev,
      'INTERRUPTED',
    );
    this.emit();
  }

  private ensureDemoHumanJoined(name = 'Minh Arcade'): InternalParticipant {
    const existing = this.findPlayerByActiveSession();
    if (existing) return existing;
    const res = this.joinRoom({
      code: this.roomCode,
      name,
      requestId: `dev-join-${Date.now()}`,
    });
    if (res.ok) {
      return this.participants.get(res.data.participantId)!;
    }
    // Fallback lấy người chơi đầu tiên
    const first = Array.from(this.participants.values())[0];
    this.activePlayerToken = first.sessionToken;
    return first;
  }

  /**
   * Bộ chuyển kịch bản nhanh dành riêng cho khu vực Preview phát triển
   * để kiểm tra trực tiếp toàn bộ 11 màn hình và các nhánh ngoại lệ M0.
   */
  applyDevScenario(scenario: DevScenarioId): 'player' | 'host' {
    switch (scenario) {
      case '1-landing': {
        this.seedOpenLobbyDefault();
        this.emit();
        return 'player';
      }
      case '2-lobby': {
        this.seedOpenLobbyDefault();
        this.ensureDemoHumanJoined('Minh Arcade');
        return 'player';
      }
      case '3-countdown': {
        this.seedOpenLobbyDefault();
        this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-start-countdown', 12_000);
        return 'player';
      }
      case '4-running': {
        this.seedOpenLobbyDefault();
        this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-start-run', 0);
        this.simulateBotFinishes(2);
        return 'player';
      }
      case '6-round-result-qualified': {
        this.seedOpenLobbyDefault();
        const me = this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-start-q', 0);
        this.simulateBotFinishes(1);
        // Cho người chơi hoàn thành hạng 2
        this.finishOrderCounter += 1;
        me.finishElapsedMs = 24_180;
        me.finishOrder = this.finishOrderCounter;
        me.eligibility = 'FINISHED';
        this.simulateBotFinishes(4);
        this.closeCurrentRound('dev-close-q', this.currentAttempt!.attemptId);
        return 'player';
      }
      case '6b-round-result-eliminated': {
        this.seedOpenLobbyDefault();
        this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-start-elim', 0);
        this.simulateBotFinishes(5);
        // Người chơi chưa xong khi chốt vòng -> bị loại
        this.closeCurrentRound('dev-close-elim', this.currentAttempt!.attemptId);
        return 'player';
      }
      case '7-spectator-watch': {
        this.applyDevScenario('6b-round-result-eliminated');
        this.openNextRound('dev-next-watch', 0);
        this.simulateBotFinishes(3);
        return 'player';
      }
      case '8-tournament-champion': {
        this.createNewDraft('2-rounds');
        this.openLobby({
          commandId: 'dev-open-2r',
          expectedVersion: this.roomVersion,
          name: 'Giải Đấu Chung Kết Rực Lửa',
          capacity: 12,
          rounds: buildTwoRoundTemplate(12),
        });
        const me = this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-r1', 0);
        this.finishOrderCounter += 1;
        me.finishElapsedMs = 19_420;
        me.finishOrder = this.finishOrderCounter;
        me.eligibility = 'FINISHED';
        this.simulateBotFinishes(4);
        this.closeCurrentRound('dev-c1', this.currentAttempt!.attemptId);

        this.openNextRound('dev-r2', 0);
        this.finishOrderCounter += 1;
        me.finishElapsedMs = 31_080;
        me.finishOrder = this.finishOrderCounter;
        me.eligibility = 'FINISHED';
        this.simulateBotFinishes(2);
        this.closeCurrentRound('dev-c2', this.currentAttempt!.attemptId);
        return 'player';
      }
      case '8b-tournament-no-winner': {
        this.createNewDraft('2-rounds');
        this.openLobby({
          commandId: 'dev-open-nw',
          expectedVersion: this.roomVersion,
          name: 'Giải Thử Chung Kết Hết Giờ',
          capacity: 12,
          rounds: buildTwoRoundTemplate(12),
        });
        const me = this.ensureDemoHumanJoined('Minh Arcade');
        this.startFirstRound('dev-nw-r1', 0);
        this.finishOrderCounter += 1;
        me.finishElapsedMs = 22_150;
        me.finishOrder = this.finishOrderCounter;
        me.eligibility = 'FINISHED';
        this.simulateBotFinishes(3);
        this.closeCurrentRound('dev-nw-c1', this.currentAttempt!.attemptId);

        this.openNextRound('dev-nw-r2', 0);
        this.simulateExpireTimerNow();
        this.endTournament({
          commandId: 'dev-nw-end',
          confirm: true,
          reason: 'Hết thời gian chung kết mà không có người chơi nào hoàn thành.',
        });
        return 'player';
      }
      case '8c-tournament-early-end': {
        this.applyDevScenario('4-running');
        this.endTournament({
          commandId: 'dev-early-end',
          confirm: true,
          reason: 'Ban tổ chức kết thúc giải sớm do hết giờ sự kiện hội trường.',
        });
        return 'player';
      }
      case '9-host-config': {
        this.createNewDraft('5-rounds');
        return 'host';
      }
      case '10-host-live': {
        this.applyDevScenario('4-running');
        return 'host';
      }
      case '10b-host-interrupted': {
        this.applyDevScenario('4-running');
        this.simulateSystemInterruption();
        return 'host';
      }
      case '11-host-history': {
        this.applyDevScenario('8-tournament-champion');
        return 'host';
      }
    }
  }
}

export const isPreview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === '1';
export const previewService = isPreview ? new MockTournamentService() : null;
export const remoteService = isPreview ? null : new RemoteTournamentService();
export const tournamentService = previewService || remoteService!;
