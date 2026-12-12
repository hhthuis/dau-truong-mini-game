// One play-through of one board, plus "runs" (Endless / Time Attack) that chain boards together.
// DOM-free: the UI feeds taps and clock ticks in and animates the events that come back.

import { tap as engineTap, createState, restoreState, snapshotState } from '../core/engine.js';
import { pickHint } from '../core/solver.js';

export const COMBO_WINDOW_MS = 1600;
export const TA_START_MS = 90000;
export const TA_BONUS_MS = 8000;
export const TA_PENALTY_MS = 4000;
export const ENDLESS_DROPS = 3;
export const ENDLESS_MAX_DROPS = 5;

export class Session {
  /**
   * @param {object} level  result of buildLevel()
   * @param {object} [opts] { drops, timeLimitMs, bumpPenaltyMs, snap, counters }
   */
  constructor(level, opts = {}) {
    this.level = level;
    this.info = level.info;
    this.board = level.board;
    this.zen = this.info.mode === 'zen';
    this.maxDrops = opts.drops ?? level.drops;
    this.drops = this.maxDrops;
    this.timeLimitMs = opts.timeLimitMs ?? level.timeLimit * 1000;
    this.bumpPenaltyMs = opts.bumpPenaltyMs ?? 0;
    this.st = opts.snap ? restoreState(this.board, opts.snap) : createState(this.board);
    this.status = 'playing';       // playing | won | lost
    this.loseReason = '';          // drops | time
    this.mistakes = 0;
    this.hintsUsed = 0;
    this.moves = 0;
    this.cleared = 0;
    this.gems = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.points = 0;
    this.elapsed = 0;              // ms of active play
    this.penaltyMs = 0;
    this.lastLaunchAt = -1e9;
    if (opts.counters) Object.assign(this, opts.counters);
  }

  get arrowsTotal() { return this.board.arrows.length; }
  get arrowsLeft() { return this.st.left; }
  get timeLeftMs() { return this.timeLimitMs > 0 ? Math.max(0, this.timeLimitMs - this.elapsed - this.penaltyMs) : Infinity; }
  get flawless() { return this.mistakes === 0 && this.hintsUsed === 0; }

  /** Advance the play clock (the UI does not call this while paused). */
  tick(dtMs) {
    if (this.status !== 'playing') return;
    this.elapsed += dtMs;
    if (this.timeLimitMs > 0 && this.timeLeftMs <= 0) this.#lose('time');
  }

  #lose(reason) { this.status = 'lost'; this.loseReason = reason; }

  /** Handle one player tap on an arrow. Returns the engine event extended with scoring info, or null. */
  tap(id) {
    if (this.status !== 'playing') return null;
    const ev = engineTap(this.board, this.st, id);
    if (ev.type === 'gone') return null;
    if (ev.type === 'launch') {
      const n = ev.ids.length + ev.popped.length;
      this.moves++;
      this.cleared += n;
      this.gems += ev.gems.length;
      this.combo = this.elapsed - this.lastLaunchAt <= COMBO_WINDOW_MS && this.combo > 0 ? this.combo + 1 : 1;
      this.lastLaunchAt = this.elapsed;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      ev.combo = this.combo;
      ev.points = Math.round(n * 10 * (1 + 0.1 * Math.min(this.combo - 1, 9)));
      this.points += ev.points;
      if (ev.win) this.status = 'won';
    } else if (ev.type === 'blocked') {
      this.mistakes++;
      this.combo = 0;
      if (this.bumpPenaltyMs) this.penaltyMs += this.bumpPenaltyMs;
      if (!this.zen) {
        this.drops--;
        if (this.drops <= 0) this.#lose('drops');
        else if (this.timeLimitMs > 0 && this.timeLeftMs <= 0) this.#lose('time');
      }
      ev.drops = this.drops;
      ev.lost = this.status === 'lost';
    }
    return ev;
  }

  /** Which arrow a hint would point at (no cost, no state change). */
  peekHint() { return this.status === 'playing' ? pickHint(this.board, this.st) : -1; }

  /** Use a hint: returns the arrow id to highlight (or -1) and counts it for star rating. */
  useHint() {
    const id = this.peekHint();
    if (id >= 0) this.hintsUsed++;
    return id;
  }

  /** Give the player another chance after running out of drops (a paid or earned "continue"). */
  extend(extraDrops = 3) {
    if (this.status !== 'lost' || this.loseReason !== 'drops') return false;
    this.drops = extraDrops;
    this.maxDrops += extraDrops;
    this.status = 'playing';
    this.loseReason = '';
    return true;
  }

  /** Give the player more time after a timeout. */
  extendTime(ms = 20000) {
    if (this.status !== 'lost' || this.loseReason !== 'time') return false;
    this.timeLimitMs += this.elapsed + this.penaltyMs - this.timeLimitMs + ms;
    this.status = 'playing';
    this.loseReason = '';
    return true;
  }

  snapshot() {
    return {
      snap: snapshotState(this.board, this.st),
      c: {
        drops: this.drops, maxDrops: this.maxDrops, mistakes: this.mistakes, hintsUsed: this.hintsUsed, moves: this.moves,
        cleared: this.cleared, gems: this.gems, bestCombo: this.bestCombo, points: this.points,
        elapsed: Math.round(this.elapsed), penaltyMs: this.penaltyMs,
      },
    };
  }

  static restore(level, data, opts = {}) {
    const counters = {};
    const c = data && data.c ? data.c : {};
    for (const k of ['drops', 'maxDrops', 'mistakes', 'hintsUsed', 'moves', 'cleared', 'gems', 'bestCombo', 'points', 'elapsed', 'penaltyMs']) {
      if (Number.isFinite(c[k])) counters[k] = c[k];
    }
    return new Session(level, { ...opts, snap: data && data.snap, counters });
  }
}

/* ------------------------------------------------------------------ runs */

/**
 * A chain of boards for Endless (shared pool of 3 drops, score) or Time Attack (one clock, +8 s per board,
 * -4 s per bump). Rounds are built by the caller from the infos this class asks for.
 */
export class Run {
  constructor(mode, seed, init = {}) {
    this.mode = mode;               // 'endless' | 'timeattack'
    this.seed = seed;
    this.round = init.round ?? 1;
    this.score = init.score ?? 0;
    this.drops = init.drops ?? ENDLESS_DROPS;
    this.timeMs = init.timeMs ?? TA_START_MS;
    this.boards = init.boards ?? 0; // boards cleared
    this.arrows = init.arrows ?? 0;
    this.over = false;
  }

  /** Options to hand to `new Session()` for the current round. */
  sessionOpts() {
    if (this.mode === 'endless') return { drops: this.drops, timeLimitMs: 0 };
    return { drops: 99, timeLimitMs: this.timeMs, bumpPenaltyMs: TA_PENALTY_MS };
  }

  /** Fold a finished session into the run. Returns what was awarded. */
  finishRound(s) {
    const out = { board: 0, flawless: 0, regained: false, timeBonus: 0 };
    this.arrows += s.cleared;
    this.score += s.points;
    if (s.status === 'won') {
      this.boards++;
      out.board = 50 + 10 * this.round;
      this.score += out.board;
      if (this.mode === 'endless') {
        this.drops = s.drops;
        if (s.mistakes === 0) {
          out.flawless = 100;
          this.score += 100;
          if (this.drops < ENDLESS_MAX_DROPS) { this.drops++; out.regained = true; }
        }
      } else {
        out.timeBonus = TA_BONUS_MS;
        this.timeMs = Math.max(0, s.timeLeftMs) + TA_BONUS_MS;
      }
      this.round++;
    } else {
      this.over = true;
      if (this.mode === 'endless') this.drops = 0; else this.timeMs = 0;
    }
    return out;
  }

  snapshot() {
    return { mode: this.mode, seed: this.seed, round: this.round, score: this.score, drops: this.drops, timeMs: Math.round(this.timeMs), boards: this.boards, arrows: this.arrows };
  }

  static restore(data) {
    if (!data || (data.mode !== 'endless' && data.mode !== 'timeattack')) return null;
    return new Run(data.mode, String(data.seed), {
      round: Math.max(1, data.round | 0), score: Math.max(0, data.score | 0), drops: Math.max(1, Math.min(ENDLESS_MAX_DROPS, data.drops | 0 || ENDLESS_DROPS)),
      timeMs: Math.max(1000, data.timeMs | 0 || TA_START_MS), boards: Math.max(0, data.boards | 0), arrows: Math.max(0, data.arrows | 0),
    });
  }
}
