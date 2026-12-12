// Canvas 2D renderer: draws the board, slides arrows out like snakes, and owns the camera (fit / zoom / pan).
//
// Coordinates: board units (1 = one cell, cell (x,y) has its centre at (x+0.5, y+0.5)). The camera maps board units to
// CSS pixels with  px = ox + x * s.  Game logic is applied immediately by the session; the renderer only animates the
// consequences (a launched arrow is "flying" even though the state already says it is gone).

import { DX, DY, SPECIAL, HIT } from '../core/constants.js';
import { headOf } from '../core/engine.js';
import { palette } from './themes.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const TAU = Math.PI * 2;
const ease = (t) => 0.3 * t + 0.7 * t * t;

/* ------------------------------------------------------------------ polylines with teleport gaps */

class Path {
  constructor() { this.x = []; this.y = []; this.gap = []; this.cum = []; this.total = 0; }
  push(x, y, gap = false) {
    const n = this.x.length;
    let d = 0;
    if (n && !gap) d = Math.hypot(x - this.x[n - 1], y - this.y[n - 1]);
    this.x.push(x); this.y.push(y); this.gap.push(gap ? 1 : 0);
    this.total += d;
    this.cum.push(this.total);
  }
  /** Visible polylines (flat arrays) between arclengths a and b. */
  sub(a, b) {
    const out = [];
    let cur = null, lastT = -1;
    for (let i = 1; i < this.x.length; i++) {
      if (this.gap[i]) { cur = null; continue; }
      const c0 = this.cum[i - 1], c1 = this.cum[i];
      if (c1 <= a || c0 >= b || c1 === c0) continue;
      const t0 = Math.max(a, c0), t1 = Math.min(b, c1);
      const f0 = (t0 - c0) / (c1 - c0), f1 = (t1 - c0) / (c1 - c0);
      const x0 = this.x[i - 1] + (this.x[i] - this.x[i - 1]) * f0, y0 = this.y[i - 1] + (this.y[i] - this.y[i - 1]) * f0;
      const x1 = this.x[i - 1] + (this.x[i] - this.x[i - 1]) * f1, y1 = this.y[i - 1] + (this.y[i] - this.y[i - 1]) * f1;
      if (!cur || Math.abs(lastT - t0) > 1e-9) { cur = [x0, y0]; out.push(cur); }
      cur.push(x1, y1);
      lastT = t1;
    }
    return out;
  }
  at(d) {
    d = clamp(d, 0, this.total);
    for (let i = 1; i < this.x.length; i++) {
      if (this.gap[i]) continue;
      if (this.cum[i] >= d) {
        const c0 = this.cum[i - 1], c1 = this.cum[i];
        const f = c1 === c0 ? 1 : (d - c0) / (c1 - c0);
        return [this.x[i - 1] + (this.x[i] - this.x[i - 1]) * f, this.y[i - 1] + (this.y[i] - this.y[i - 1]) * f];
      }
    }
    const n = this.x.length - 1;
    return [this.x[n], this.y[n]];
  }
}

function distToSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy;
  const t = l2 ? clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1; this.H = 1; this.dpr = 1;
    this.pal = palette('cream', false);
    this.style = { line: 'thin', head: 'triangle', trail: 'none', bg: 'paper', patterns: false, reduceMotion: false };
    this.board = null; this.st = null; this.geo = [];
    this.cam = { s: 20, ox: 0, oy: 0 };
    this.fitS = 20;
    this.userCam = false;
    this.tween = null;
    this.flying = []; this.fx = []; this.ghosts = []; this.flash = new Map(); this.bumps = new Map();
    this.pressed = -1; this.hover = -1; this.hint = -1; this.hintAt = 0; this.selected = -1;
    this.lit = null; this.star = null; this.glow = 0;
    this.time = 0; this.last = 0; this.raf = 0; this.running = false;
    this.pad = { top: 8, right: 8, bottom: 8, left: 8 };
    this.perf = { frames: 0 };
  }

  /* ------------------------------------------------------------ configuration */

  setTheme(id, dark) { this.pal = palette(id, dark); this.invalidate(); }
  setStyle(patch) { Object.assign(this.style, patch); this.invalidate(); }
  setPadding(p) { Object.assign(this.pad, p); if (this.board && !this.userCam) this.fit(false); }

  resize() {
    const r = this.cv.getBoundingClientRect();
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (W === this.W && H === this.H && dpr === this.dpr && this.cv.width) return;
    const cx = (this.W / 2 - this.cam.ox) / this.cam.s, cy = (this.H / 2 - this.cam.oy) / this.cam.s;
    this.W = W; this.H = H; this.dpr = dpr;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    if (this.board) {
      this.computeFit();
      if (this.userCam) { // keep the same board point in the middle
        this.cam.s = clamp(this.cam.s, this.minScale(), this.maxScale());
        this.cam.ox = W / 2 - cx * this.cam.s; this.cam.oy = H / 2 - cy * this.cam.s;
        this.clampCam();
      } else this.fit(false);
    }
    this.invalidate();
  }

  /* ------------------------------------------------------------ board */

  setBoard(board, st, { fog = false } = {}) {
    this.board = board; this.st = st;
    this.flying = []; this.fx = []; this.ghosts = []; this.flash.clear(); this.bumps.clear();
    this.pressed = this.hover = this.hint = this.selected = -1;
    this.star = null; this.glow = 0;
    this.buildGeo();
    this.lit = null;
    if (fog) this.initFog();
    this.userCam = false;
    this.resize();
    this.computeFit();
    this.fit(false);
    this.invalidate();
  }

  buildGeo() {
    const b = this.board, w = b.w;
    this.geo = b.arrows.map((a) => {
      const cp = [];
      for (const c of a.cells) cp.push((c % w) + 0.5, ((c / w) | 0) + 0.5);
      const pts = cp.slice();
      if (a.cells.length === 1) pts.unshift(cp[0] - DX[a.dir] * 0.34, cp[1] - DY[a.dir] * 0.34); // a one-cell arrow is drawn as a short stub
      return { pts, cp, n: a.cells.length };
    });
    // pair indices for lock/key colouring and portal numbering
    this.pairOf = new Map();
    let k = 0;
    for (const a of b.arrows) if (a.lock >= 0) { this.pairOf.set(a.id, k); this.pairOf.set(a.lock, k); k++; }
    this.portalIdx = new Map();
    let p = 0;
    for (let c = 0; c < b.n; c++) if (b.special[c] === SPECIAL.PORTAL && !this.portalIdx.has(c)) { this.portalIdx.set(c, p); this.portalIdx.set(b.portal[c], p); p++; }
  }

  /* ------------------------------------------------------------ fog of war */

  initFog() {
    const b = this.board;
    this.lit = new Uint8Array(b.n);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const edge = Math.min(x, y, b.w - 1 - x, b.h - 1 - y);
      if (edge < 3) this.lit[y * b.w + x] = 1;
    }
    // light up around holes in the mask too
    for (let c = 0; c < b.n; c++) if (!b.mask[c]) this.revealAround(c, 2);
  }

  revealAround(cell, r) {
    if (!this.lit) return;
    const b = this.board, cx = cell % b.w, cy = (cell / b.w) | 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(b.h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(b.w - 1, cx + r); x++) this.lit[y * b.w + x] = 1;
    this.invalidate();
  }

  isVisible(id) {
    if (!this.lit || id === this.hint || id === this.pressed) return true;
    for (const c of this.board.arrows[id].cells) if (this.lit[c]) return true;
    return false;
  }

  /* ------------------------------------------------------------ camera */

  computeFit() {
    const b = this.board;
    if (!b) return;
    const aw = Math.max(40, this.W - this.pad.left - this.pad.right), ah = Math.max(40, this.H - this.pad.top - this.pad.bottom);
    this.fitS = Math.min(aw / b.w, ah / b.h);
    this.fitO = { x: this.pad.left + (aw - b.w * this.fitS) / 2, y: this.pad.top + (ah - b.h * this.fitS) / 2 };
  }
  minScale() { return this.fitS * 0.8; }
  maxScale() { return Math.max(this.fitS * 14, 64); }
  fit(animate = true) {
    this.computeFit();
    if (!this.board) return;
    const to = { s: this.fitS, ox: this.fitO.x, oy: this.fitO.y };
    this.userCam = false;
    if (animate && !this.style.reduceMotion) this.tween = { from: { ...this.cam }, to, t0: this.time, dur: 0.28 };
    else { this.cam = to; this.tween = null; }
    this.invalidate();
  }
  get zoomed() { return this.board ? this.cam.s > this.fitS * 1.12 || this.cam.s < this.fitS * 0.9 : false; }

  clampCam() {
    const b = this.board;
    if (!b) return;
    const s = this.cam.s, bw = b.w * s, bh = b.h * s;
    const mx = this.W * 0.35, my = this.H * 0.35;
    this.cam.ox = bw + 2 * mx <= this.W ? (this.W - bw) / 2 : clamp(this.cam.ox, this.W - bw - mx, mx);
    this.cam.oy = bh + 2 * my <= this.H ? (this.H - bh) / 2 : clamp(this.cam.oy, this.H - bh - my, my);
  }
  zoomAt(factor, px, py) {
    const s0 = this.cam.s, s1 = clamp(s0 * factor, this.minScale(), this.maxScale());
    if (s1 === s0) return;
    const bx = (px - this.cam.ox) / s0, by = (py - this.cam.oy) / s0;
    this.cam.s = s1; this.cam.ox = px - bx * s1; this.cam.oy = py - by * s1;
    this.tween = null; this.userCam = true;
    this.clampCam(); this.invalidate();
  }
  panBy(dx, dy) {
    this.cam.ox += dx; this.cam.oy += dy;
    this.tween = null; this.userCam = true;
    this.clampCam(); this.invalidate();
  }
  /** Centre the camera on a board point (used by keyboard navigation and hints). */
  focusOn(cell, minScale = 0) {
    const b = this.board;
    if (!b) return;
    const bx = (cell % b.w) + 0.5, by = ((cell / b.w) | 0) + 0.5;
    const s = Math.max(this.cam.s, minScale);
    const to = { s, ox: this.W / 2 - bx * s, oy: this.H / 2 - by * s };
    this.userCam = true;
    const vx = bx * this.cam.s + this.cam.ox, vy = by * this.cam.s + this.cam.oy;
    if (vx > 20 && vx < this.W - 20 && vy > 20 && vy < this.H - 20 && s === this.cam.s) return; // already on screen
    this.tween = { from: { ...this.cam }, to, t0: this.time, dur: 0.25 };
    this.invalidate();
  }
  toBoard(px, py) { return [(px - this.cam.ox) / this.cam.s, (py - this.cam.oy) / this.cam.s]; }
  toScreen(x, y) { return [this.cam.ox + x * this.cam.s, this.cam.oy + y * this.cam.s]; }
  cellCenter(cell) { const w = this.board.w; return [(cell % w) + 0.5, ((cell / w) | 0) + 0.5]; }

  /* ------------------------------------------------------------ hit testing */

  /** Nearest remaining arrow to a screen point, within a generous tolerance. */
  hit(px, py) {
    const b = this.board, st = this.st;
    if (!b) return -1;
    const s = this.cam.s;
    const [bx, by] = this.toBoard(px, py);
    const tol = Math.max(0.55, 18 / s);
    const x0 = Math.floor(bx - tol), x1 = Math.floor(bx + tol), y0 = Math.floor(by - tol), y1 = Math.floor(by + tol);
    const seen = new Set();
    let best = -1, bd = Infinity;
    for (let y = Math.max(0, y0); y <= Math.min(b.h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(b.w - 1, x1); x++) {
        const id = st.occ[y * b.w + x];
        if (id < 0 || seen.has(id)) continue;
        seen.add(id);
        const g = this.geo[id], a = b.arrows[id];
        let d = Infinity;
        for (let i = 2; i < g.pts.length; i += 2) d = Math.min(d, distToSeg(bx, by, g.pts[i - 2], g.pts[i - 1], g.pts[i], g.pts[i + 1]));
        const hx = g.pts[g.pts.length - 2], hy = g.pts[g.pts.length - 1];
        d = Math.min(d, distToSeg(bx, by, hx, hy, hx + DX[a.dir] * 0.32, hy + DY[a.dir] * 0.32));
        if (d < bd) { bd = d; best = id; }
      }
    }
    return bd <= tol ? best : -1;
  }

  setPressed(id) { if (this.pressed !== id) { this.pressed = id; this.invalidate(); } }
  setHover(id) { if (this.hover !== id) { this.hover = id; this.invalidate(); } }
  setHint(id) { this.hint = id; this.hintAt = this.time; this.invalidate(); }
  setSelected(id) { this.selected = id; this.invalidate(); }

  /* ------------------------------------------------------------ animations */

  /** Animate a launch event: the snake slides out along its ray while its body follows the head. */
  animateLaunch(ev) {
    const b = this.board, w = b.w;
    ev.ids.forEach((id, k) => {
      const a = b.arrows[id], ray = ev.rays[k];
      const path = new Path();
      if (a.cells.length === 1) { const c0 = a.cells[0]; path.push((c0 % w) + 0.5 - DX[a.dir] * 0.34, ((c0 / w) | 0) + 0.5 - DY[a.dir] * 0.34); }
      for (let i = 0; i < a.cells.length; i++) { const c = a.cells[i]; path.push((c % w) + 0.5, ((c / w) | 0) + 0.5); }
      const L = path.total;
      const jumpSet = new Set(ray.jumps);
      ray.cells.forEach((c, i) => path.push((c % w) + 0.5, ((c / w) | 0) + 0.5, jumpSet.has(i)));
      // run on beyond the board edge until the tail has left
      const n = path.x.length - 1;
      const hx = path.x[n], hy = path.y[n];
      const ext = L + 3;
      for (let e = 1; e <= Math.ceil(ext); e++) path.push(hx + DX[a.dir] * e, hy + DY[a.dir] * e);
      const travel = path.total - L; // head distance to run (tail finally past the end)
      const dur = clamp(travel / 36, 0.25, 0.8) * (this.style.reduceMotion ? 0.5 : 1);
      this.flying.push({ id, path, L, travel, t0: this.time + k * 0.02, dur, dir: a.dir, trailT: 0, band: a.band, armor: 0 });
    });
    for (const id of ev.popped || []) this.popArrow(id);
    if (this.lit) {
      for (const id of ev.ids) for (const c of b.arrows[id].cells) this.revealAround(c, 2);
    }
    if (ev.popped && ev.popped.length && ev.ids.some((i) => b.arrows[i].bomb)) {
      const [x, y] = this.cellCenter(headOf(b.arrows[ev.ids[0]]));
      this.fx.push({ kind: 'ring', x, y, t0: this.time, dur: 0.5, r0: 0.5, r1: 3.2, color: this.pal.gold });
    }
    for (const c of ev.gems || []) {
      const [x, y] = this.cellCenter(c);
      this.burst(x, y, this.pal.gold, 7, 0.9);
    }
    this.start();
  }

  popArrow(id) {
    const g = this.geo[id], b = this.board;
    this.ghosts.push({ id, t0: this.time, dur: 0.38 });
    for (let i = 0; i < g.pts.length; i += 2) this.burst(g.pts[i], g.pts[i + 1], this.pal.line, 3, 0.7);
    void b;
    this.start();
  }

  burst(x, y, color, n, speed = 1) {
    if (this.style.reduceMotion) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (0.8 + Math.random() * 2.2) * speed;
      this.fx.push({ kind: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: this.time, dur: 0.45 + Math.random() * 0.3, size: 0.07 + Math.random() * 0.08, color });
    }
  }

  /** Arrow bumps into a blocker: nudge forward, shake, flash red, ripple at the contact point. */
  animateBump(ev) {
    const b = this.board, a = b.arrows[ev.id];
    this.bumps.set(ev.id, { t0: this.time, dir: a.dir, dur: this.style.reduceMotion ? 0.01 : 0.42 });
    this.flash.set(ev.id, { t0: this.time, dur: 0.6, color: this.pal.bad });
    if (ev.blocker >= 0) this.flash.set(ev.blocker, { t0: this.time, dur: 0.6, color: this.pal.bad, soft: true });
    const [hx, hy] = this.cellCenter(headOf(a));
    const n = ev.ray && ev.ray.cells ? ev.ray.cells.length : 0;
    let ix = hx + DX[a.dir] * (n + 0.5), iy = hy + DY[a.dir] * (n + 0.5);
    if (ev.ray && n) { const [lx, ly] = this.cellCenter(ev.ray.cells[n - 1]); ix = lx + DX[a.dir] * 0.5; iy = ly + DY[a.dir] * 0.5; }
    this.fx.push({ kind: 'ring', x: ix, y: iy, t0: this.time, dur: 0.4, r0: 0.1, r1: 0.9, color: this.pal.bad });
    this.start();
  }

  animateLocked(ev) {
    const a = this.board.arrows[ev.id];
    this.bumps.set(ev.id, { t0: this.time, dir: a.dir, dur: this.style.reduceMotion ? 0.01 : 0.35, shakeOnly: true });
    this.flash.set(ev.id, { t0: this.time, dur: 0.7, color: this.pal.gold });
    if (a.lock >= 0) this.flash.set(a.lock, { t0: this.time, dur: 0.9, color: this.pal.gold });
    this.start();
  }

  animateBand(ev) {
    const a = this.board.arrows[ev.id];
    this.bumps.set(ev.id, { t0: this.time, dir: a.dir, dur: this.style.reduceMotion ? 0.01 : 0.3, shakeOnly: true });
    this.flash.set(ev.id, { t0: this.time, dur: 0.6, color: this.pal.soft });
    const low = this.st.minBand;
    for (const o of this.board.arrows) if (this.st.alive[o.id] && o.band === low) this.flash.set(o.id, { t0: this.time, dur: 0.8, color: this.pal.bands[o.band % 5], soft: true });
    this.start();
  }

  animateCrack(ev) {
    const [x, y] = this.cellCenter(headOf(this.board.arrows[ev.id]));
    this.flash.set(ev.id, { t0: this.time, dur: 0.35, color: this.pal.steel });
    this.bumps.set(ev.id, { t0: this.time, dir: 0, dur: this.style.reduceMotion ? 0.01 : 0.2, shakeOnly: true });
    this.burst(x, y, this.pal.steel, 6, 0.8);
    this.start();
  }

  /** Golden shooting star across the board. */
  celebrate() {
    if (this.style.reduceMotion) { this.glow = this.time; this.start(); return; }
    this.star = { t0: this.time, dur: 1.5 };
    this.glow = this.time;
    this.start();
  }

  active() {
    return this.flying.length || this.fx.length || this.ghosts.length || this.flash.size || this.bumps.size || this.tween || this.star
      || this.hint >= 0 || this.pressed >= 0 || (this.glow && this.time - this.glow < 1.2) || this.pulse;
  }

  /* ------------------------------------------------------------ frame loop */

  invalidate() { this.start(); }
  start() {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  destroy() { this.destroyed = true; cancelAnimationFrame(this.raf); }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.draw();
    this.perf.frames++;
    if (this.active() || this.needsRedraw) { this.needsRedraw = false; this.raf = requestAnimationFrame((t) => this.frame(t)); } else this.running = false;
  }

  update(dt) {
    const T = this.time;
    if (this.tween) {
      const k = clamp((T - this.tween.t0) / this.tween.dur, 0, 1), e = k * k * (3 - 2 * k);
      const { from, to } = this.tween;
      this.cam.s = from.s + (to.s - from.s) * e; this.cam.ox = from.ox + (to.ox - from.ox) * e; this.cam.oy = from.oy + (to.oy - from.oy) * e;
      if (k >= 1) this.tween = null;
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      const k = clamp((T - f.t0) / f.dur, 0, 1);
      if (k > 0 && this.style.trail !== 'none' && !this.style.reduceMotion) {
        f.trailT += dt;
        if (f.trailT > 0.016) {
          f.trailT = 0;
          const [x, y] = f.path.at(f.L + f.travel * ease(k));
          this.fx.push({ kind: this.style.trail === 'stars' ? 'star' : this.style.trail === 'ribbon' ? 'ribbon' : 'dot', x, y, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, t0: T, dur: this.style.trail === 'ribbon' ? 0.35 : 0.5, size: this.style.trail === 'ribbon' ? 0.16 : 0.09, color: this.pal.gold });
        }
      }
      if (k >= 1) this.flying.splice(i, 1);
    }
    this.fx = this.fx.filter((p) => T - p.t0 < p.dur);
    for (const p of this.fx) if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; }
    this.ghosts = this.ghosts.filter((g) => T - g.t0 < g.dur);
    for (const [id, f] of this.flash) if (T - f.t0 >= f.dur) this.flash.delete(id);
    for (const [id, f] of this.bumps) if (T - f.t0 >= f.dur) this.bumps.delete(id);
    if (this.star && T - this.star.t0 >= this.star.dur) this.star = null;
  }

  /* ------------------------------------------------------------ drawing */

  traceFlat(flat, r) {
    const ctx = this.ctx, { s, ox, oy } = this.cam;
    const n = flat.length / 2;
    ctx.moveTo(ox + flat[0] * s, oy + flat[1] * s);
    for (let i = 1; i < n - 1; i++) {
      ctx.arcTo(ox + flat[i * 2] * s, oy + flat[i * 2 + 1] * s, ox + flat[i * 2 + 2] * s, oy + flat[i * 2 + 3] * s, r);
    }
    if (n > 1) ctx.lineTo(ox + flat[(n - 1) * 2] * s, oy + flat[(n - 1) * 2 + 1] * s);
  }

  lineWidth() {
    const s = this.cam.s;
    const base = clamp(s * 0.1, 1.15, 5);
    const m = { thin: 1, chalk: 1.3, brush: 2.1, neon: 1.3 }[this.style.line] || 1;
    return base * m;
  }

  bandDash(band) {
    const s = this.cam.s;
    if (!(this.style.patterns || this.pal.patterns)) return [];
    const u = Math.max(3, s * 0.35);
    return [[], [u * 1.6, u * 0.8], [u * 0.3, u * 0.8], [u * 2.4, u * 0.6, u * 0.4, u * 0.6], [u * 0.3, u * 0.5, u * 1.4, u * 0.5]][band % 5];
  }

  draw() {
    const ctx = this.ctx, { W, H, dpr, pal } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    this.pulse = false;
    this.drawBackground();
    const b = this.board;
    if (!b) return;
    this.drawBoardBase();
    this.drawStatics();
    this.drawArrows();
    this.drawFlying();
    this.drawFx();
    this.drawStar();
  }

  drawBackground() {
    const ctx = this.ctx, { W, H, pal } = this, kind = this.style.bg;
    if (kind === 'paper') return;
    ctx.save();
    ctx.globalAlpha = pal.dark ? 0.1 : 0.12;
    ctx.strokeStyle = pal.soft; ctx.fillStyle = pal.soft;
    const { s, ox, oy } = this.cam;
    if (kind === 'grid' || kind === 'dots') {
      const step = Math.max(14, s < 14 ? s * 2 : s);
      const x0 = ((ox % step) + step) % step, y0 = ((oy % step) + step) % step;
      if (kind === 'grid') { ctx.lineWidth = 1; ctx.beginPath(); for (let x = x0; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = y0; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); }
      else { ctx.beginPath(); for (let x = x0; x < W; x += step) for (let y = y0; y < H; y += step) { ctx.moveTo(x + 1.4, y); ctx.arc(x, y, 1.4, 0, TAU); } ctx.fill(); }
    } else if (kind === 'waves') {
      ctx.lineWidth = 1.5;
      const t = this.style.reduceMotion ? 0 : this.time * 0.25;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 12) { const y = H * (i + 0.5) / 9 + Math.sin(x / 70 + i * 1.3 + t) * 10; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke();
      }
      if (!this.style.reduceMotion) this.pulse = true;
    } else if (kind === 'stars') {
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      ctx.globalAlpha = pal.dark ? 0.45 : 0.22;
      for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * H, r = 0.6 + rnd() * 1.4; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }

  drawBoardBase() {
    const ctx = this.ctx, b = this.board, { s, ox, oy } = this.cam, pal = this.pal;
    let rect = true;
    for (let i = 0; i < b.n; i++) if (!b.mask[i]) { rect = false; break; }
    ctx.save();
    if (rect) {
      ctx.strokeStyle = pal.soft; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(ox - 1, oy - 1, b.w * s + 2, b.h * s + 2, Math.min(14, s * 0.4));
      ctx.stroke();
    } else {
      ctx.fillStyle = pal.bg2; ctx.globalAlpha = 0.7;
      ctx.beginPath();
      for (let y = 0; y < b.h; y++) {
        let x = 0;
        while (x < b.w) {
          if (!b.mask[y * b.w + x]) { x++; continue; }
          let x2 = x;
          while (x2 < b.w && b.mask[y * b.w + x2]) x2++;
          ctx.rect(ox + x * s, oy + y * s - 0.4, (x2 - x) * s, s + 0.8);
          x = x2;
        }
      }
      ctx.fill();
    }
    ctx.restore();
  }

  drawStatics() {
    const ctx = this.ctx, b = this.board, { s, ox, oy } = this.cam, pal = this.pal;
    const T = this.time;
    const w = b.w;
    for (let c = 0; c < b.n; c++) {
      const sp = b.special[c];
      if (!sp) continue;
      const cx = ox + ((c % w) + 0.5) * s, cy = oy + (((c / w) | 0) + 0.5) * s;
      if (sp === SPECIAL.STONE) {
        const r = s * 0.4;
        ctx.fillStyle = pal.stone;
        ctx.beginPath(); ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.45); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, s * 0.06);
        ctx.beginPath(); ctx.moveTo(cx - r * 0.55, cy - r * 0.2); ctx.lineTo(cx - r * 0.2, cy - r * 0.55); ctx.stroke();
      } else if (sp === SPECIAL.PORTAL) {
        const idx = this.portalIdx.get(c) ?? 0;
        const col = pal.portal[idx % pal.portal.length];
        const r = s * 0.38;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, s * 0.09);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.lineWidth = Math.max(1, s * 0.06);
        ctx.beginPath();
        const rot = this.style.reduceMotion ? 0 : T * 2;
        ctx.arc(cx, cy, r * 0.55, rot, rot + Math.PI * 1.4); ctx.stroke();
        if (s >= 13) { ctx.fillStyle = col; ctx.font = `700 ${Math.round(s * 0.34)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(idx + 1), cx, cy + s * 0.02); }
        if (!this.style.reduceMotion) this.pulse = true;
      }
    }
    // gems
    if (this.st) {
      ctx.fillStyle = pal.gold; ctx.strokeStyle = pal.goldDeep; ctx.lineWidth = Math.max(1, s * 0.05);
      for (let c = 0; c < b.n; c++) {
        if (!this.st.gem[c]) continue;
        const cx = ox + ((c % w) + 0.5) * s, cy = oy + (((c / w) | 0) + 0.5) * s;
        const r = s * (0.2 + (this.style.reduceMotion ? 0 : Math.sin(T * 3 + c) * 0.02));
        ctx.beginPath(); ctx.moveTo(cx, cy - r * 1.2); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r * 1.2); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }

  /** Draw one arrow body + head. `o` = { color, width, alpha, dx, dy, dash, faint }. */
  strokeArrow(flats, dir, headPos, o) {
    const ctx = this.ctx, { s, ox, oy } = this.cam, pal = this.pal;
    const lw = o.width;
    ctx.save();
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (o.dx || o.dy) ctx.translate(o.dx, o.dy);
    const r = s * 0.3;
    const style = this.style.line;
    if (o.under) { // armour casing
      ctx.strokeStyle = o.under; ctx.lineWidth = lw * 2.8;
      ctx.beginPath(); for (const f of flats) this.traceFlat(f, r); ctx.stroke();
    }
    if (style === 'neon' && !o.faint) {
      ctx.strokeStyle = o.color; ctx.globalAlpha = (o.alpha ?? 1) * 0.2; ctx.lineWidth = lw * 3.4;
      ctx.beginPath(); for (const f of flats) this.traceFlat(f, r); ctx.stroke();
      ctx.globalAlpha = o.alpha ?? 1;
    }
    ctx.strokeStyle = o.color; ctx.lineWidth = lw;
    if (o.dash && o.dash.length) ctx.setLineDash(o.dash);
    if (style === 'chalk' && !o.faint) {
      ctx.globalAlpha = (o.alpha ?? 1) * 0.55;
      for (const [jx, jy] of [[0.5, -0.4], [-0.45, 0.35]]) { ctx.beginPath(); ctx.translate(jx, jy); for (const f of flats) this.traceFlat(f, r); ctx.stroke(); ctx.translate(-jx, -jy); }
      ctx.globalAlpha = (o.alpha ?? 1) * 0.9;
    }
    ctx.beginPath(); for (const f of flats) this.traceFlat(f, r); ctx.stroke();
    ctx.setLineDash([]);
    if (style === 'neon' && !o.faint) { ctx.strokeStyle = pal.dark ? '#ffffff' : '#fff7f0'; ctx.globalAlpha = (o.alpha ?? 1) * 0.55; ctx.lineWidth = lw * 0.4; ctx.beginPath(); for (const f of flats) this.traceFlat(f, r); ctx.stroke(); ctx.globalAlpha = o.alpha ?? 1; }
    if (!o.faint && headPos) this.drawHead(headPos[0], headPos[1], dir, o.color, lw);
    ctx.restore();
  }

  drawHead(bx, by, dir, color, lw) {
    const ctx = this.ctx, { s, ox, oy } = this.cam;
    const x = ox + bx * s, y = oy + by * s;
    const hl = clamp(s * 0.46, 4.4, 24) * (this.style.line === 'brush' ? 1.25 : 1), hw = hl * 0.55;
    const ux = DX[dir], uy = DY[dir], vx = -uy, vy = ux;
    const tipx = x + ux * hl * 0.72, tipy = y + uy * hl * 0.72;
    const bx0 = x - ux * hl * 0.28, by0 = y - uy * hl * 0.28;
    ctx.fillStyle = color; ctx.strokeStyle = color;
    switch (this.style.head) {
      case 'chevron':
        ctx.lineWidth = Math.max(lw * 1.1, 1.3);
        ctx.beginPath(); ctx.moveTo(bx0 + vx * hw, by0 + vy * hw); ctx.lineTo(tipx, tipy); ctx.lineTo(bx0 - vx * hw, by0 - vy * hw); ctx.stroke(); break;
      case 'dot':
        ctx.beginPath(); ctx.arc(x + ux * hl * 0.2, y + uy * hl * 0.2, hl * 0.42, 0, TAU); ctx.fill(); break;
      case 'diamond':
        ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(x + vx * hw * 0.9, y + vy * hw * 0.9); ctx.lineTo(bx0, by0); ctx.lineTo(x - vx * hw * 0.9, y - vy * hw * 0.9); ctx.closePath(); ctx.fill(); break;
      case 'leaf':
        ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.quadraticCurveTo(x + vx * hw * 1.5, y + vy * hw * 1.5, tipx, tipy); ctx.quadraticCurveTo(x - vx * hw * 1.5, y - vy * hw * 1.5, bx0, by0); ctx.fill(); break;
      default:
        ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx0 + vx * hw, by0 + vy * hw); ctx.lineTo(bx0 - vx * hw, by0 - vy * hw); ctx.closePath(); ctx.fill();
    }
  }

  arrowColor(a) {
    const pal = this.pal;
    return this.board.bands > 1 ? pal.bands[a.band % pal.bands.length] : pal.line;
  }

  drawArrows() {
    const b = this.board, st = this.st, ctx = this.ctx, pal = this.pal, { s, ox, oy } = this.cam;
    const T = this.time;
    const lw = this.lineWidth();
    const nearHint = this.hint >= 0 ? (0.5 + 0.5 * Math.sin((T - this.hintAt) * 5)) : 0;
    // ghosts of bomb-popped arrows
    for (const g of this.ghosts) {
      const k = (T - g.t0) / g.dur;
      this.strokeArrow([this.geo[g.id].pts], b.arrows[g.id].dir, null, { color: pal.line, width: lw * (1 + k), alpha: 1 - k, faint: true });
    }
    const glyphs = [];
    for (const a of b.arrows) {
      if (!st.alive[a.id]) continue;
      const g = this.geo[a.id];
      const visible = this.isVisible(a.id);
      let color = this.arrowColor(a), width = lw, alpha = 1, dx = 0, dy = 0;
      const dash = this.bandDash(a.band);
      if (!visible) { color = pal.soft; alpha = 0.2; }
      const fl = this.flash.get(a.id);
      if (fl) { const k = (T - fl.t0) / fl.dur, pulse = Math.sin(clamp(k, 0, 1) * Math.PI * (fl.soft ? 1 : 3)); if (pulse > 0.05) { color = fl.color; width = lw * (fl.soft ? 1.4 : 1.9); } }
      const bp = this.bumps.get(a.id);
      if (bp) {
        const k = (T - bp.t0) / bp.dur;
        if (bp.shakeOnly) { const sh = Math.sin(k * Math.PI * 6) * (1 - k) * s * 0.08; dx = (DY[a.dir] !== 0 ? sh : 0); dy = (DX[a.dir] !== 0 ? sh : 0); if (!dx && !dy) dx = sh; }
        else {
          const f = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
          const off = Math.max(0, f) * s * 0.34 * (k < 0.25 ? 1 : Math.cos((k - 0.25) * 14) * (1 - k));
          const sh = Math.sin(k * Math.PI * 9) * (1 - k) * s * 0.06;
          dx = DX[a.dir] * off + DY[a.dir] * sh; dy = DY[a.dir] * off + DX[a.dir] * sh;
        }
      }
      if (a.id === this.hover && a.id !== this.pressed) width = Math.max(width, lw * 1.35);
      if (a.id === this.pressed) { color = pal.dark ? '#ffffff' : this.shade(color, -0.18); width = lw * 2.1; }
      if (a.id === this.hint) {
        color = pal.gold; width = lw * (1.8 + nearHint * 0.8);
        const hx = ox + g.pts[g.pts.length - 2] * s, hy = oy + g.pts[g.pts.length - 1] * s;
        ctx.save(); ctx.globalAlpha = 0.35 * (1 - nearHint); ctx.strokeStyle = pal.gold; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hx, hy, s * (0.5 + nearHint * 0.9), 0, TAU); ctx.stroke(); ctx.restore();
      }
      this.strokeArrow([g.pts], a.dir, [g.pts[g.pts.length - 2], g.pts[g.pts.length - 1]], {
        color, width, alpha, dx, dy, dash, faint: !visible, under: a.armor > 0 && st.armor[a.id] > 0 && visible ? this.shade(pal.steel, pal.dark ? -0.2 : 0.25) : null,
      });
      if (visible) glyphs.push([a, dx, dy]);
      if (a.id === this.selected) {
        ctx.save(); ctx.strokeStyle = pal.text; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        const hx = ox + g.pts[g.pts.length - 2] * s, hy = oy + g.pts[g.pts.length - 1] * s;
        ctx.beginPath(); ctx.arc(hx + dx, hy + dy, Math.max(10, s * 0.75), 0, TAU); ctx.stroke(); ctx.restore();
      }
    }
    if (s >= 9) for (const [a, dx, dy] of glyphs) this.drawGlyphs(a, dx, dy);
    if (this.hint >= 0 || this.flash.size || this.bumps.size) this.needsRedraw = true;
  }

  shade(hex, t) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const n = parseInt(hex.slice(1), 16);
    const f = (sh) => { const c = (n >> sh) & 255; return Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t); };
    return `rgb(${f(16)},${f(8)},${f(0)})`;
  }

  /** Little symbols for mechanics: padlock, key, twin ring, bomb, armour pips, band number. */
  drawGlyphs(a, dx, dy) {
    const ctx = this.ctx, st = this.st, pal = this.pal, { s, ox, oy } = this.cam;
    const g = this.geo[a.id];
    const px = (i) => ox + g.cp[i * 2] * s + dx, py = (i) => oy + g.cp[i * 2 + 1] * s + dy;
    const n = g.n, hi = n - 1;
    const u = s * 0.26;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const pair = this.pairOf.get(a.id);
    if (a.lock >= 0 && st.alive[a.lock]) { // padlock, placed one cell behind the head (or on the tail for 1-cell arrows)
      const i = Math.max(0, hi - 1);
      const x = px(i), y = py(i), col = pal.pair[pair % pal.pair.length];
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, u * 0.32);
      ctx.beginPath(); ctx.roundRect(x - u * 0.9, y - u * 0.35, u * 1.8, u * 1.45, u * 0.3); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - u * 0.35, u * 0.6, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = pal.bg; ctx.beginPath(); ctx.arc(x, y + u * 0.35, u * 0.22, 0, TAU); ctx.fill();
      if (s >= 15) this.dots(x, y - u * 1.7, (pair % 5) + 1, col);
    }
    if (a.key && st.alive[a.id]) { // key at the tail
      const x = px(0), y = py(0), col = pal.pair[(pair ?? 0) % pal.pair.length];
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.4, u * 0.34);
      ctx.beginPath(); ctx.arc(x - u * 0.45, y, u * 0.62, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + u * 0.17, y); ctx.lineTo(x + u * 1.3, y); ctx.moveTo(x + u * 0.9, y); ctx.lineTo(x + u * 0.9, y + u * 0.55); ctx.stroke();
      if (s >= 15) this.dots(x, y - u * 1.4, ((pair ?? 0) % 5) + 1, col);
    }
    if (a.twin >= 0 && st.alive[a.twin]) { // double ring on head + tail, and a faint link to the partner
      const col = pal.twin;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, u * 0.28);
      for (const i of [0, hi]) { const x = px(i), y = py(i); ctx.beginPath(); ctx.arc(x, y, u * 1.2, 0, TAU); ctx.stroke(); if (i === hi) { ctx.beginPath(); ctx.arc(x, y, u * 0.7, 0, TAU); ctx.stroke(); } }
      if (a.id < a.twin && this.cam.s >= 12) {
        const o = this.geo[a.twin];
        const x0 = px(hi), y0 = py(hi), x1 = ox + o.pts[o.pts.length - 2] * s, y1 = oy + o.pts[o.pts.length - 1] * s;
        ctx.globalAlpha = 0.4; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.12, (y0 + y1) / 2 - (x1 - x0) * 0.12, x1, y1); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
    }
    if (a.bomb) { // bomb at the tail with a sparking fuse
      const x = px(0), y = py(0);
      ctx.fillStyle = pal.dark ? '#d8d0c8' : '#3b3330';
      ctx.beginPath(); ctx.arc(x, y, u * 0.95, 0, TAU); ctx.fill();
      ctx.strokeStyle = pal.soft; ctx.lineWidth = Math.max(1, u * 0.22);
      ctx.beginPath(); ctx.moveTo(x + u * 0.5, y - u * 0.7); ctx.quadraticCurveTo(x + u * 1.1, y - u * 1.2, x + u * 1.4, y - u * 1.0); ctx.stroke();
      ctx.fillStyle = pal.gold; ctx.beginPath(); ctx.arc(x + u * 1.5, y - u * 1.0, u * (0.28 + (this.style.reduceMotion ? 0 : 0.08 * Math.sin(this.time * 12))), 0, TAU); ctx.fill();
      if (!this.style.reduceMotion) this.needsRedraw = true;
    }
    if (a.armor > 0 && st.armor[a.id] > 0) { // pips = taps still needed
      const x = px(hi), y = py(hi);
      ctx.fillStyle = pal.steel;
      for (let k = 0; k < st.armor[a.id]; k++) { ctx.beginPath(); ctx.arc(x + (k - (st.armor[a.id] - 1) / 2) * u * 0.9, y - u * 1.3, u * 0.32, 0, TAU); ctx.fill(); }
    }
    if (this.board.bands > 1 && s >= 13) { // band number beside the head — meaning never depends on colour alone
      const x = px(hi) + DY[a.dir] * u * 1.5 - DX[a.dir] * u * 0.6, y = py(hi) - DX[a.dir] * u * 1.5 - DY[a.dir] * u * 0.6;
      ctx.fillStyle = this.arrowColor(a);
      ctx.font = `800 ${Math.round(Math.max(9, s * 0.34))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(a.band + 1), x, y);
    }
    ctx.restore();
  }

  dots(x, y, n, col) {
    const ctx = this.ctx, r = Math.max(1.2, this.cam.s * 0.045);
    ctx.fillStyle = col;
    for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(x + (k - (n - 1) / 2) * r * 3, y, r, 0, TAU); ctx.fill(); }
  }

  drawFlying() {
    const T = this.time, lw = this.lineWidth(), b = this.board;
    for (const f of this.flying) {
      const k = clamp((T - f.t0) / f.dur, 0, 1);
      if (T < f.t0) continue;
      const p = f.travel * ease(k);
      const flats = f.path.sub(p, p + f.L);
      if (!flats.length) continue;
      const head = f.path.at(p + f.L);
      const a = b.arrows[f.id];
      this.strokeArrow(flats, f.dir, head, { color: this.arrowColor(a), width: lw * 1.15, alpha: 1 - Math.max(0, k - 0.8) * 2, dash: this.bandDash(a.band) });
    }
  }

  drawFx() {
    const ctx = this.ctx, T = this.time, { s, ox, oy } = this.cam, pal = this.pal;
    for (const p of this.fx) {
      const k = (T - p.t0) / p.dur;
      const x = ox + p.x * s, y = oy + p.y * s;
      ctx.save();
      if (p.kind === 'ring') {
        ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = p.color; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(x, y, (p.r0 + (p.r1 - p.r0) * k) * s, 0, TAU); ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.globalAlpha = 1 - k; ctx.fillStyle = p.color; this.starPath(x, y, p.size * s * 1.6, k * 3); ctx.fill();
      } else {
        ctx.globalAlpha = (1 - k) * (p.kind === 'ribbon' ? 0.5 : 1); ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, p.size * s * (p.kind === 'ribbon' ? 1 : 1 - k * 0.5)), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    void pal;
  }

  starPath(x, y, r, rot = 0) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r, a = rot + (i * Math.PI) / 5 - Math.PI / 2;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  /** The golden shooting star. */
  drawStar() {
    const ctx = this.ctx, { W, H, pal } = this, T = this.time;
    if (this.glow && T - this.glow < 1.2) { // soft golden wash (also the reduced-motion celebration)
      const k = (T - this.glow) / 1.2;
      ctx.save(); ctx.globalAlpha = 0.28 * Math.sin(k * Math.PI); ctx.fillStyle = pal.gold; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    if (!this.star) return;
    const k = (T - this.star.t0) / this.star.dur, e = k * k * (3 - 2 * k);
    const x0 = -W * 0.1, y0 = H * 0.12, x1 = W * 1.1, y1 = H * 0.72;
    const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    ctx.save();
    const len = Math.min(W, H) * 0.7;
    const grad = ctx.createLinearGradient(x, y, x - Math.cos(ang) * len, y - Math.sin(ang) * len);
    grad.addColorStop(0, 'rgba(255,214,90,.95)'); grad.addColorStop(0.4, 'rgba(255,190,60,.45)'); grad.addColorStop(1, 'rgba(255,190,60,0)');
    ctx.strokeStyle = grad; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(6, Math.min(W, H) * 0.035);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len); ctx.stroke();
    ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.012); ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5); ctx.stroke();
    ctx.fillStyle = '#ffd24a'; ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 18;
    this.starPath(x, y, Math.max(12, Math.min(W, H) * 0.045), T * 4); ctx.fill();
    // sparkles along the path
    ctx.shadowBlur = 0; ctx.fillStyle = '#ffe9a0';
    for (let i = 1; i <= 14; i++) {
      const d = (i / 14) * len * 0.9, jx = Math.sin(i * 12.9898 + k * 9) * 14, jy = Math.cos(i * 78.233 + k * 7) * 14;
      ctx.globalAlpha = (1 - i / 15) * 0.9;
      ctx.beginPath(); ctx.arc(x - Math.cos(ang) * d + jx, y - Math.sin(ang) * d + jy, 1.6 + (i % 3), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

export { HIT };
