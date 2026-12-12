// Pointer, wheel and keyboard input for the board: tap an arrow, drag to pan, pinch / wheel to zoom.

const TAP_SLOP = 9;       // px a finger may wobble and still count as a tap
const TAP_MAX_MS = 1200;

export class BoardInput {
  /**
   * @param {HTMLElement} el      element that receives events (the canvas)
   * @param {import('./renderer.js').Renderer} renderer
   * @param {{ tap:(id:number)=>void, enabled:()=>boolean, view?:()=>void }} h
   */
  constructor(el, renderer, h) {
    this.el = el; this.r = renderer; this.h = h;
    this.ptrs = new Map();
    this.g = null;
    this.sel = -1;
    this.on = (t, fn, o) => el.addEventListener(t, fn, o);
    this.on('pointerdown', (e) => this.down(e));
    this.on('pointermove', (e) => this.move(e));
    this.on('pointerup', (e) => this.up(e, false));
    this.on('pointercancel', (e) => this.up(e, true));
    this.on('pointerleave', () => { if (!this.ptrs.size) this.r.setHover(-1); });
    this.on('wheel', (e) => this.wheel(e), { passive: false });
    this.on('contextmenu', (e) => e.preventDefault());
  }

  local(e) {
    const b = this.el.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  down(e) {
    if (!this.h.enabled()) return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = this.local(e);
    this.ptrs.set(e.pointerId, { x: p.x, y: p.y });
    if (this.ptrs.size === 1) {
      const id = e.button === 0 || e.pointerType !== 'mouse' ? this.r.hit(p.x, p.y) : -1;
      this.g = { mode: 'tap', sx: p.x, sy: p.y, id, t0: performance.now(), pointer: e.pointerId };
      this.r.setPressed(id);
    } else if (this.ptrs.size === 2) {
      this.r.setPressed(-1);
      this.g = { mode: 'pinch', ...this.pinchState() };
    }
    if (this.el.focus) { try { this.el.focus({ preventScroll: true }); } catch { /* ignore */ } }
  }

  pinchState() {
    const [a, b] = [...this.ptrs.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  move(e) {
    const p = this.local(e);
    if (!this.ptrs.has(e.pointerId)) { // plain mouse hover
      if (e.pointerType === 'mouse' && this.h.enabled()) {
        const id = this.r.hit(p.x, p.y);
        this.r.setHover(id);
        this.el.style.cursor = id >= 0 ? 'pointer' : 'grab';
      }
      return;
    }
    if (!this.h.enabled()) return;
    const prev = this.ptrs.get(e.pointerId);
    this.ptrs.set(e.pointerId, { x: p.x, y: p.y });
    const g = this.g;
    if (!g) return;
    if (g.mode === 'pinch' && this.ptrs.size >= 2) {
      const s = this.pinchState();
      this.r.zoomAt(s.dist / g.dist, s.cx, s.cy);
      this.r.panBy(s.cx - g.cx, s.cy - g.cy);
      g.dist = s.dist; g.cx = s.cx; g.cy = s.cy;
      if (this.h.view) this.h.view();
      return;
    }
    if (g.mode === 'tap') {
      if (Math.hypot(p.x - g.sx, p.y - g.sy) > TAP_SLOP) { g.mode = 'pan'; this.r.setPressed(-1); this.el.style.cursor = 'grabbing'; }
    }
    if (g.mode === 'pan') {
      this.r.panBy(p.x - prev.x, p.y - prev.y);
      if (this.h.view) this.h.view();
    }
  }

  up(e, cancelled) {
    const had = this.ptrs.has(e.pointerId);
    this.ptrs.delete(e.pointerId);
    try { this.el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (!had) return;
    const g = this.g;
    if (this.ptrs.size === 0) {
      this.r.setPressed(-1);
      this.el.style.cursor = '';
      if (g && g.mode === 'tap' && !cancelled && this.h.enabled() && performance.now() - g.t0 <= TAP_MAX_MS) {
        const p = this.local(e);
        let id = g.id;
        if (id < 0) id = this.r.hit(p.x, p.y);
        if (id >= 0) this.h.tap(id);
      }
      this.g = null;
    } else if (this.ptrs.size === 1) { // pinch ended: carry on as a pan with the remaining finger, never as a tap
      const rest = [...this.ptrs.values()][0];
      this.g = { mode: 'pan', sx: rest.x, sy: rest.y };
    }
  }

  wheel(e) {
    if (!this.h.enabled()) return;
    e.preventDefault();
    const p = this.local(e);
    if (e.shiftKey && !e.ctrlKey) { this.r.panBy(-e.deltaY, 0); if (this.h.view) this.h.view(); return; }
    const k = e.deltaMode === 1 ? 16 : 1;
    const f = Math.exp(-e.deltaY * k * (e.ctrlKey ? 0.01 : 0.0016));
    this.r.zoomAt(f, p.x, p.y);
    if (this.h.view) this.h.view();
  }

  /* ------------------------------------------------------------ keyboard */

  alive() {
    const b = this.r.board, st = this.r.st;
    return b ? b.arrows.filter((a) => st.alive[a.id]) : [];
  }

  headXY(a) {
    const g = this.r.geo[a.id];
    return [g.cp[g.cp.length - 2], g.cp[g.cp.length - 1]];
  }

  ensureSelection() {
    const b = this.r.board, st = this.r.st;
    if (!b) return -1;
    if (this.sel >= 0 && st.alive[this.sel]) return this.sel;
    const cx = b.w / 2, cy = b.h / 2;
    let best = -1, bd = Infinity;
    for (const a of this.alive()) { const [x, y] = this.headXY(a); const d = Math.hypot(x - cx, y - cy); if (d < bd) { bd = d; best = a.id; } }
    this.sel = best;
    return best;
  }

  /** Move the keyboard selection to the nearest arrow head in a direction (0 up, 1 right, 2 down, 3 left). */
  moveSelection(dir) {
    const cur = this.ensureSelection();
    if (cur < 0) return -1;
    const [cx, cy] = this.headXY(this.r.board.arrows[cur]);
    const dx = [0, 1, 0, -1][dir], dy = [-1, 0, 1, 0][dir];
    let best = -1, bs = Infinity;
    for (const a of this.alive()) {
      if (a.id === cur) continue;
      const [x, y] = this.headXY(a);
      const along = (x - cx) * dx + (y - cy) * dy, perp = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
      if (along <= 0.2) continue;
      const score = along + perp * 2.2;
      if (score < bs) { bs = score; best = a.id; }
    }
    if (best >= 0) this.sel = best;
    this.r.setSelected(this.sel);
    this.r.focusOn(this.r.board.arrows[this.sel].cells[this.r.board.arrows[this.sel].cells.length - 1]);
    return this.sel;
  }

  /** Returns true when the key was handled. */
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.h.enabled()) return false;
    const k = e.key;
    const dirs = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
    if (k in dirs) {
      if (e.shiftKey) {
        const step = 60;
        this.r.panBy(dirs[k] === 1 ? -step : dirs[k] === 3 ? step : 0, dirs[k] === 2 ? -step : dirs[k] === 0 ? step : 0);
      } else this.moveSelection(dirs[k]);
      return true;
    }
    if (k === 'Enter' || k === ' ') {
      const id = this.ensureSelection();
      if (id >= 0) { this.r.setSelected(id); this.h.tap(id); this.sel = -1; this.ensureSelection(); this.r.setSelected(this.sel); }
      return true;
    }
    if (k === '+' || k === '=') { this.r.zoomAt(1.25, this.r.W / 2, this.r.H / 2); return true; }
    if (k === '-' || k === '_') { this.r.zoomAt(0.8, this.r.W / 2, this.r.H / 2); return true; }
    if (k === '0') { this.r.fit(true); return true; }
    return false;
  }

  clearSelection() { this.sel = -1; this.r.setSelected(-1); }

  destroy() { /* element is discarded with the screen; listeners die with it */ }
}
