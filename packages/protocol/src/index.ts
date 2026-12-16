/**
 * Hợp đồng kiểu dữ liệu và thông điệp chuẩn theo docs/m0.md.
 * Dùng chung cho giao diện (apps/web) và máy chủ thực (apps/server) sau này.
 */

export type TournamentStatus = 'DRAFT' | 'LOBBY' | 'IN_PROGRESS' | 'ENDED';

export interface HealthData {
  service: 'game-server';
  status: 'ok';
  database: 'ok';
  environment: 'demo' | 'test' | 'load' | 'tournament';
  serverTime: number;
}

export interface ClockResponse {
  clientSentAt: number;
  serverTime: number;
}

export interface FoundationClientEvents {
  'room.clock': (payload: { clientSentAt: number }, reply: (result: ProtocolResponse<ClockResponse>) => void) => void;
}

export interface FoundationServerEvents {
  'server.ready': (data: { serverTime: number }) => void;
}

export interface BrowserSession {
  code: string;
  sessionToken: string;
  participantId: string;
  displayName: string;
}

export interface TournamentView {
  snapshot: RoomSnapshot;
  player: PlayerPrivateSnapshot | null;
  hasJoinedSession: boolean;
  storedSessionHint: BrowserSession | null;
  leaderboard: LeaderboardUpdate | null;
  hostOverview: HostOverviewMetrics;
  hostEvents: HostEventLog[];
  archives: AttemptArchiveRecord[];
  hostAuthenticated?: boolean;
  connected?: boolean;
  clockOffsetMs?: number;
  connectionError?: string;
  inputPending?: boolean;
}

export interface HostCommand {
  commandId: string;
  expectedVersion: number;
  attemptId?: string;
  previousAttemptId?: string;
  name?: string;
  capacity?: number;
  rounds?: RoundConfig[];
  newEndsAt?: number;
  confirm?: boolean;
  reason?: string;
}

export type AttemptStatus =
  | 'COUNTDOWN'
  | 'RUNNING'
  | 'AWAITING_EXTENSION'
  | 'CLOSING'
  | 'CLOSED'
  | 'INTERRUPTED'
  | 'VOIDED';

export type ConnectionStatus = 'CONNECTED' | 'DISCONNECTED';

export type PlayerEligibility = 'WAITING' | 'ELIGIBLE' | 'FINISHED' | 'ELIMINATED';

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Dễ',
  medium: 'Vừa',
  hard: 'Khó',
};

export type GameKey =
  | 'memory-match'
  | 'water-sort'
  | 'jigsaw'
  | 'sliding-block'
  | 'mahjong'
  | 'tangram'
  | 'flow-connect'
  | 'game-2048'
  | 'bubble-shooter'
  | 'sudoku'
  | 'schulte'
  | 'unspool'
  | 'flappy-bird'
  | 'mental-math'
  | 'sumo-bumpers'
  | 'twenty-four';

export interface FlappyBirdOptions {
  targetScore: number;
}

export interface RoundConfig {
  roundNumber: number;
  gameKey: GameKey;
  difficulty: Difficulty;
  levelRef: string;
  durationMs: number;
  qualifyingSlots: number;
  restartAllowed: boolean;
  schulteOptions?: SchulteOptions;
  flappyBirdOptions?: FlappyBirdOptions;
}

export interface LeaderboardEntry {
  rank: number;
  participantId: string;
  displayName: string;
  elapsedMs: number | null;
  finishOrder: number | null;
  progressPercent?: number;
  progressText?: string;
  qualified?: boolean;
}

export interface LeaderboardUpdate {
  attemptId: string;
  revision: number;
  top10: LeaderboardEntry[];
  liveTop10: LeaderboardEntry[];
  finishedCount: number;
}

export interface GenericStageBoardView {
  kind: 'preview-stage';
  gameKey: GameKey;
  difficulty: Difficulty;
  levelRef: string;
  progressCurrent: number;
  progressTotal: number;
  progressLabel: string;
  moveCount: number;
  tokens: number[];
}

export interface MemoryBoardView {
  kind: 'memory-match';
  columns: number;
  cards: Array<{ id: number; symbol: string | null; matched: boolean }>;
  revealed: number[];
  hideAt: number | null;
  matchedPairs: number;
  moveCount: number;
}

export interface WaterSortBoardView {
  kind: 'water-sort';
  capacity: number;
  tubes: number[][];
  initialTubes: number[][];
  moveCount: number;
}

export interface JigsawBoardView {
  kind: 'jigsaw';
  rows: number;
  columns: number;
  imageKey: string;
  seed: number;
  groups: number[][];
  sourceState: string | null;
  moveCount: number;
}

export interface SlidingBlockBoardView {
  kind: 'sliding-block';
  blocks: Array<{ x: number; y: number; w: number; h: number; axis: 'x' | 'y' }>;
  initialBlocks: Array<{ x: number; y: number; w: number; h: number; axis: 'x' | 'y' }>;
  walls: number[];
  moveCount: number;
  exited: boolean;
}

export interface MahjongBoardView {
  kind: 'mahjong';
  tiles: Array<{ z: number; x: number; y: number; face: string; group: number; removed: boolean }>;
  history: Array<[number, number]>;
  undoUsed: number;
  shuffleUsed: number;
  moveCount: number;
}

export type IntSqrt2Pair = [number, number];

export interface TangramPointCoord {
  x: IntSqrt2Pair;
  y: IntSqrt2Pair;
}

export interface TangramPieceState {
  tanType: number;
  anchor: TangramPointCoord;
  orientation: number;
}

export interface TangramBoardView {
  kind: 'tangram';
  outline: TangramPointCoord[][];
  pieces: TangramPieceState[];
  snapped: boolean[];
  moveCount: number;
  solved: boolean;
}

export interface FlowConnectBoardView {
  kind: 'flow-connect';
  size: number;
  mark: number;
  levelNumber: number;
  layoutCode: string;
  lines: number[][];
  moveCount: number;
  solved: boolean;
}

export interface SchulteCellView {
  number: number;
  traced: boolean;
  turn: 0 | 90 | 180 | 270;
  spin: -1 | 1;
}

export interface SchulteOptions {
  shuffleNumbers: boolean;
  turnNumbers: boolean;
  spinNumbers: boolean;
  show69Dot: boolean;
}

export interface SchulteBoardView {
  kind: 'schulte';
  size: number;
  seed: number;
  cells: SchulteCellView[];
  nextNumber: number;
  correctClicks: number;
  wrongClicks: number;
  moveCount: number;
  shuffleState: number;
  options: SchulteOptions;
}

export interface UnspoolArrowView {
  id: number;
  cells: number[];
  dir: 0 | 1 | 2 | 3;
  band: number;
  armor: number;
  key: boolean;
  lock: number;
  twin: number;
  bomb: boolean;
}

export interface UnspoolBoardView {
  kind: 'unspool';
  level: number;
  difficulty: Difficulty;
  levelRef: string;
  seed: number;
  width: number;
  height: number;
  mask: number[];
  special: number[];
  portal: number[];
  gems: number[];
  bands: number;
  fog: boolean;
  arrows: UnspoolArrowView[];
  alive: boolean[];
  armor: number[];
  gemState: number[];
  left: number;
  minBand: number;
  gemsLeft: number;
  moveCount: number;
  solved: boolean;
  lastAction?: { id: number; result: 'launch' | 'crack' | 'blocked' | 'locked' | 'band' | 'gone' };
}

export interface FlappyBirdBoardView {
  kind: 'flappy-bird';
  seed: number;
  targetScore: number;
  score: number;
  status: 'playing' | 'game-over' | 'won';
  runCount: number;
  moveCount: number;
}

export type TwentyFourOperator = '+' | '-' | '×' | '÷';

export interface TwentyFourCardView {
  id: number;
  numerator: number;
  denominator: number;
  expression: string;
  simple: boolean;
}

export interface TwentyFourBoardView {
  kind: 'twenty-four';
  seed: number;
  difficulty: Difficulty;
  initialNumbers: number[];
  cards: TwentyFourCardView[];
  history: TwentyFourCardView[][];
  moveCount: number;
}

export type MentalMathMode = 'addSub' | 'mulDiv' | 'mixed';
export type MentalMathOperation = 'add' | 'subtract' | 'multiply' | 'divide';

export interface MentalMathQuestionView {
  display: string;
  answer: number;
  operation: MentalMathOperation;
}

export interface MentalMathBoardView {
  kind: 'mental-math';
  seed: number;
  difficulty: Difficulty;
  mode: MentalMathMode;
  questionText: string;
  questionNumber: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  lastAnswerCorrect: boolean | null;
  questions?: MentalMathQuestionView[];
  status: 'playing' | 'complete';
  moveCount: number;
}

export interface SumoBoardView {
  kind: 'sumo-bumpers'; seed: number; participantId: string;
  score: number; targetScore: 3; round: number; moveCount: number;
  matchComplete: boolean; qualified: boolean | null;
  status: 'playing' | 'won' | 'lost';
}

export type GameBoardView =
  | SumoBoardView
  | MemoryBoardView
  | WaterSortBoardView
  | JigsawBoardView
  | SlidingBlockBoardView
  | MahjongBoardView
  | TangramBoardView
  | FlowConnectBoardView
  | SchulteBoardView
  | UnspoolBoardView
  | FlappyBirdBoardView
  | MentalMathBoardView
  | TwentyFourBoardView
  | GenericStageBoardView;

export type GameMoveAction =
  | { type: 'memory.flip'; index: number }
  | { type: 'water.pour'; from: number; to: number }
  | { type: 'jigsaw.merge'; groups: number[][]; sourceState: string }
  | { type: 'block.slide'; blockId: number; x: number; y: number }
  | { type: 'mahjong.match'; first: number; second: number }
  | { type: 'mahjong.undo' }
  | { type: 'mahjong.shuffle' }
  | { type: 'flow.path'; start: number; path: number[] }
  | { type: 'schulte.select'; index: number }
  | { type: 'unspool.tap'; id: number }
  | { type: 'flappy-bird.game-over'; score: number }
  | { type: 'mental-math.answer'; answer: number }
  | { type: 'twenty-four.combine'; firstId: number; secondId: number; operator: TwentyFourOperator }
  | { type: 'twenty-four.undo' }
  | {
      type: 'tangram.setPiece';
      index: number;
      tanType: number;
      anchor: TangramPointCoord;
      orientation: number;
      snapped: boolean;
    }
  | { type: 'preview.step'; index: number };

export interface PlayerAttemptResult {
  attemptId: string;
  roundNumber: number;
  resultStatus: 'FINISHED' | 'UNFINISHED';
  elapsedMs: number | null;
  finishOrder: number | null;
  rank: number | null;
  totalParticipants: number;
  effectiveSlots: number;
  qualified: boolean | null; // null khi vòng chưa chốt (CLOSED)
  reason: string | null;
  progressSummary: string;
}

export interface PlayerRoundHistoryItem {
  roundNumber: number;
  attemptId: string;
  attemptNo: number;
  gameKey: GameKey;
  difficulty: Difficulty;
  resultStatus: 'FINISHED' | 'UNFINISHED';
  elapsedMs: number | null;
  rank: number | null;
  totalParticipants: number;
  qualified: boolean;
  isFinalRound: boolean;
  isChampion: boolean;
}

export interface AttemptSnapshot {
  attemptId: string;
  attemptNo: number;
  roundNumber: number;
  gameKey: GameKey;
  difficulty: Difficulty;
  levelRef: string;
  restartAllowed: boolean;
  status: AttemptStatus;
  startsAt: number;
  endsAt: number;
  pausedAt: number | null;
  totalPausedMs: number;
  inputEpoch: number;
  configuredSlots: number;
  eligibleCount: number;
  effectiveSlots: number;
  finishedCount: number;
  closeReason: string | null;
}

export interface PlayerPrivateSnapshot {
  participantId: string;
  displayName: string;
  connectionStatus: ConnectionStatus;
  eligibility: PlayerEligibility;
  eliminatedAtRound: number | null;
  eliminationReason: string | null;
  lastAcceptedSeq: number;
  boardRevision: number;
  board: GameBoardView | null;
  personalResult: PlayerAttemptResult | null;
  roundHistory: PlayerRoundHistoryItem[];
}

export type TournamentEndReason =
  | 'CHAMPION_CROWNED'
  | 'FINAL_NO_WINNER'
  | 'EARLY_TERMINATED';

export interface RoomSnapshot {
  tournamentId: string;
  tournamentName: string;
  code: string;
  roomVersion: number;
  status: TournamentStatus;
  capacity: number;
  registeredCount: number;
  connectedCount: number;
  disconnectedCount: number;
  rounds: RoundConfig[];
  currentAttempt: AttemptSnapshot | null;
  serverTime: number;
  endedReason: TournamentEndReason | null;
  endedNote: string | null;
  champion: LeaderboardEntry | null;
  finalStandings: LeaderboardEntry[];
}

export interface HostOverviewMetrics {
  registeredCount: number;
  connectedCount: number;
  disconnectedCount: number;
  competingCount: number;
  finishedCount: number;
  eliminatedCount: number;
}

export interface HostParticipantRow {
  participantId: string;
  displayName: string;
  connectionStatus: ConnectionStatus;
  eligibility: PlayerEligibility;
  resultStatus: 'PLAYING' | 'FINISHED' | 'UNFINISHED' | 'WAITING' | 'SPECTATING';
  elapsedMs: number | null;
  rank: number | null;
  qualified: boolean | null;
  progressSummary: string;
}

export interface HostEventLog {
  commandId: string;
  tournamentId: string;
  attemptId: string | null;
  actorId: string;
  eventType:
    | 'CREATE_DRAFT'
    | 'SAVE_CONFIG'
    | 'OPEN_LOBBY'
    | 'START_ROUND'
    | 'ADJUST_TIME'
    | 'EXTEND_ROUND'
    | 'PAUSE_FOR_EXTENSION'
    | 'CLOSE_ROUND'
    | 'NEXT_ROUND'
    | 'RETRY_ROUND'
    | 'INTERRUPT_ROUND'
    | 'END_TOURNAMENT';
  summary: string;
  beforeValue: string | null;
  afterValue: string | null;
  roomVersion: number;
  createdAt: number;
}

export interface AttemptArchiveRecord {
  attempt: AttemptSnapshot;
  isFinalized: boolean; // true khi CLOSED (đã chốt), false khi dữ liệu tạm hoặc VOIDED/INTERRUPTED
  results: HostParticipantRow[];
  events: HostEventLog[];
}

export interface PaginatedResultsResponse {
  items: HostParticipantRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isFinalized: boolean;
}

export type ErrorCode =
  | 'ACTIVE_TOURNAMENT_EXISTS'
  | 'INVALID_CONFIG'
  | 'VERSION_CONFLICT'
  | 'ROOM_FULL'
  | 'INVALID_NAME'
  | 'INVALID_ROOM'
  | 'NOT_ENOUGH_PLAYERS'
  | 'ROOM_LOCKED'
  | 'SESSION_INVALID'
  | 'SESSION_IN_USE'
  | 'INVALID_MOVE'
  | 'OUT_OF_TIME'
  | 'STALE_ROUND'
  | 'STALE_INPUT'
  | 'DISQUALIFIED'
  | 'INVALID_DEADLINE'
  | 'ROUND_PAUSED'
  | 'NOT_ENOUGH_FINISHERS'
  | 'INVALID_STATE'
  | 'STORAGE_ERROR'
  | 'LEVEL_UNAVAILABLE'
  | 'ROUND_INTERRUPTED'
  | 'CONFIRMATION_REQUIRED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'SEQ_CONFLICT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN';

export interface ProtocolError {
  code: ErrorCode;
  message: string;
  retryable: boolean;
  fieldErrors?: Record<string, string>;
}

export type ProtocolResponse<T> =
  | { ok: true; data: T; roomVersion?: number }
  | { ok: false; error: ProtocolError };

export const ERROR_MESSAGES_VI: Record<ErrorCode, string> = {
  ACTIVE_TOURNAMENT_EXISTS: 'Đang có một giải hoạt động. Hãy kết thúc giải cũ trước khi tạo giải mới.',
  INVALID_CONFIG: 'Cấu hình giải chưa hợp lệ. Vui lòng kiểm tra lại các trường báo lỗi.',
  VERSION_CONFLICT: 'Trạng thái đã thay đổi. Đang tải dữ liệu mới cho host.',
  ROOM_FULL: 'Phòng đã đủ người chơi.',
  INVALID_NAME: 'Tên hiển thị cần từ 1 đến 32 ký tự (không tính khoảng trắng hai đầu).',
  INVALID_ROOM: 'Mã phòng không đúng. Hãy kiểm tra lại mã.',
  NOT_ENOUGH_PLAYERS: 'Cần tối thiểu 2 người đủ điều kiện để bắt đầu vòng loại.',
  ROOM_LOCKED: 'Giải đã bắt đầu. Chỉ người đã tham gia trên trình duyệt này có thể kết nối lại.',
  SESSION_INVALID: 'Không tìm thấy phiên tham gia trên trình duyệt này.',
  SESSION_IN_USE: 'Phiên đang được dùng ở tab khác. Hãy quay lại tab đó hoặc chờ kết nối cũ đóng.',
  INVALID_MOVE: 'Thao tác không hợp lệ theo luật game.',
  OUT_OF_TIME: 'Thao tác đến sau hạn giờ.',
  STALE_ROUND: 'Vòng hoặc cửa sổ chơi đã thay đổi. Đang đồng bộ lại.',
  STALE_INPUT: 'Vòng hoặc cửa sổ chơi đã thay đổi. Đang đồng bộ lại.',
  DISQUALIFIED: 'Bạn đã dừng ở vòng trước. Bạn có thể tiếp tục xem bảng hạng.',
  INVALID_DEADLINE: 'Thời hạn mới phải nằm trong tương lai so với thời điểm hiện tại.',
  ROUND_PAUSED: 'Hết giờ. Đang chờ host gia hạn.',
  NOT_ENOUGH_FINISHERS: 'Vòng loại cần tối thiểu 2 người hoàn thành hợp lệ để chốt vòng.',
  INVALID_STATE: 'Thao tác không phù hợp với trạng thái hiện tại của phòng.',
  STORAGE_ERROR: 'Chưa lưu được kết quả. Host vui lòng thử chốt lại.',
  LEVEL_UNAVAILABLE: 'Không còn màn khác cùng mức độ khó để mở lượt thi lại.',
  ROUND_INTERRUPTED: 'Lượt thi bị gián đoạn do sự cố hệ thống. Chờ host mở lượt thi lại.',
  CONFIRMATION_REQUIRED: 'Thao tác kết thúc giải sớm cần được xác nhận rõ ràng.',
  IDEMPOTENCY_CONFLICT: 'Mã lệnh trùng nhưng dữ liệu gửi lên khác với lệnh trước đó.',
  SEQ_CONFLICT: 'Thứ tự nước đi bị lệch. Đang đồng bộ lại bàn chơi.',
  UNAUTHORIZED: 'Phiên quản trò chưa xác thực hoặc đã hết hạn.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
};

export interface JoinRoomPayload {
  code: string;
  name: string;
  requestId: string;
}

export interface JoinRoomResult {
  participantId: string;
  sessionToken: string;
  snapshot: RoomSnapshot;
  player: PlayerPrivateSnapshot;
  leaderboard: LeaderboardUpdate | null;
}

export interface ResumeRoomPayload {
  code: string;
  sessionToken: string;
}

export interface GameMovePayload {
  attemptId: string;
  inputEpoch: number;
  seq: number;
  action: GameMoveAction;
}

export interface GameAckResult {
  attemptId: string;
  seq: number;
  boardRevision: number;
  board: GameBoardView;
  personalResult: PlayerAttemptResult;
  justFinished: boolean;
}
