export type SumoPhase = 'waiting' | 'countdown' | 'fight' | 'over' | 'results' | 'paused';
export interface SumoBody {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  h: number; falling: boolean; dashT: number; dashCd: number; stun: number;
}
export interface SumoInput {
  inputEpoch?: number;
  matchId: string; round: number; seq: number; mx: number; mz: number; dash: boolean;
}
export interface SumoPlayerView {
  id: string; name: string; color: string; connected: boolean; score: number;
  out: boolean; lastSeq: number; body: SumoBody;
}
export interface SumoSnapshot {
  inputEpoch?: number;
  room: string; matchId: string; tick: number; timeMs: number;
  phase: SumoPhase; round: number; seed: number; startsAt: number; endsAt: number;
  controllerId: string | null; activeIds: string[]; players: SumoPlayerView[];
  roundWinner: string | null; winner: string | null;
  qualifyingSlots: number; qualifiedIds: string[];
}
export interface SumoBump {
  a: string; b: string; nx: number; nz: number; ua: number; ub: number;
  x: number; z: number; p: number;
}
export interface SumoEvent {
  id: number; matchId: string; round: number; tick: number;
  type: 'bump' | 'out' | 'qualified' | 'round-end' | 'match-end';
  playerId?: string; bump?: SumoBump; winner?: string | null;
}
export type SumoJoinReply = { ok: true; playerId: string; token: string; snapshot: SumoSnapshot }
  | { ok: false; error: string };
