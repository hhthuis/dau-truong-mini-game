// Application controller: navigation, play flow for every mode, session events, rewards, settings, persistence.

import {
  adventureInfo, dailyInfo, endlessInfo, timeAttackInfo, zenInfo, customInfo, buildLevel, conceptsOf, refOf, infoFromRef,
  normalizeCustom, encodeCustom, decodeCustom, localDate, sanitizeSeed, TUTORIAL_AT, normalizeLevel, DEFAULT_CUSTOM,
} from './core/levels.js';
import { Session, Run } from './game/session.js';
import { createStore } from './game/storage.js';
import * as P from './game/progression.js';
import { Renderer } from './view/renderer.js';
import { BoardInput } from './view/input.js';
import { palette, applyCssVars } from './view/themes.js';
import { AudioEngine, haptic } from './audio.js';
import { rewarded } from './ads.js';
import { $, esc, ICON, toast, announce, modal, fmtTime, fmtNum } from './ui/dom.js';
import { screens } from './ui/screens.js';
import * as O from './ui/overlays.js';

export const VERSION = '1.0.0';
const HINT_SHOW_MS = 7000;

function safeStorage() {
  try { return window.localStorage; } catch { return null; }
}

export class App {
  constructor() {
    this.version = VERSION;
    this.store = createStore(safeStorage());
    this.save = this.store.load();
    this.audio = new AudioEngine();
    this.view = $('#view');
    this.playEl = $('#play');
    this.canvas = $('#board');
    this.renderer = new Renderer(this.canvas);
    this.session = null;
    this.level = null;
    this.run = null;
    this.last = null;
    this.screen = 'home';
    this.params = {};
    this.canInstall = false;
    this.deferredInstall = null;
    this.playing = false;      // the play screen is showing
    this.busy = false;         // a win/loss sequence is running
    this.playGen = 0;          // bumped whenever a level starts or is left; stale timers compare against it
    this.hintUntil = 0;
    this._persistTimer = 0;
    this._confirm = null;
    this._lastTick = performance.now();
    this.mq = {
      dark: window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null,
      motion: window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null,
    };
  }

  /* ================================================================== lifecycle */
  today() { return localDate(); }
  adsAvailable() { return !!rewarded.provider && rewarded.provider.ready(); }

  init() {
    const today = this.today();
    P.login(this.save, today);
    P.ensureQuests(this.save, today);
    P.tickBulbs(this.save, Date.now());
    this.applySettings();
    this.bindGlobal();
    this.input = new BoardInput(this.canvas, this.renderer, {
      tap: (id) => this.tapArrow(id),
      enabled: () => this.canPlay(),
      view: () => this.refreshZoomUi(),
    });
    if (window.ResizeObserver) new ResizeObserver(() => { if (this.playing) this.renderer.resize(); }).observe($('#board-wrap'));
    window.addEventListener('resize', () => { if (this.playing) this.renderer.resize(); });
    this.go('home', {}, { push: false });
    history.replaceState({ us: 'home' }, '');
    setInterval(() => this.tick(), 250);
    if (P.giftReady(this.save, today)) {
      this.defer(() => { if (this.screen === 'home' && !this.playing && !modal.isOpen()) this.showGift(); }, 700);
    }
    this.openFromUrl();
    this.persist(true);
  }

  /** Open a shared custom board when the URL carries a code, e.g. index.html#board=UNSP1-12x16-85-5-0-0-hello */
  openFromUrl() {
    const m = /(?:[#?&])board=([^&]+)/.exec(location.hash + location.search);
    if (!m) return;
    const opts = decodeCustom(decodeURIComponent(m[1]));
    if (opts) this.defer(() => this.launch(customInfo(opts)), 50);
    else toast('That board link is not valid.', { kind: 'bad' });
  }

  isDark() {
    const d = this.save.settings.dark;
    return d === 'on' || (d === 'auto' && !!(this.mq.dark && this.mq.dark.matches));
  }
  reduced() {
    const r = this.save.settings.reduceMotion;
    return r === 'on' || (r === 'auto' && !!(this.mq.motion && this.mq.motion.matches));
  }

  applySettings() {
    const s = this.save, st = s.settings;
    this.audio.configure({ music: st.music, sfx: st.sfx, mute: st.mute });
    const dark = this.isDark();
    const pal = palette(s.equip.theme, dark);
    applyCssVars(pal);
    const root = document.documentElement;
    root.classList.toggle('reduce-motion', this.reduced());
    root.classList.toggle('dark', pal.dark);
    this.renderer.setTheme(s.equip.theme, dark);
    this.renderer.setStyle({ line: s.equip.line, head: s.equip.head, trail: s.equip.trail, bg: s.equip.bg, patterns: st.patterns, reduceMotion: this.reduced() });
    this.renderer.setPadding({ top: 62, bottom: 62, left: 8, right: 8 });
  }

  persist(now = false) {
    clearTimeout(this._persistTimer);
    if (now) { this.store.save(this.save); return; }
    this._persistTimer = setTimeout(() => this.store.save(this.save), 300);
  }

  /** setTimeout that quietly does nothing if the player has left (or relaunched) the level in the meantime. */
  defer(fn, ms) {
    const gen = this.playGen;
    return setTimeout(() => { if (gen === this.playGen) fn(); }, ms);
  }

  /* ================================================================== navigation */
  go(name, params = {}, { push = true } = {}) {
    if (!screens[name]) name = 'home';
    this.leavePlay(false);
    modal.closeAll();
    this.screen = name; this.params = params;
    P.ensureQuests(this.save, this.today());
    this.playEl.classList.add('hidden');
    this.view.classList.remove('hidden');
    const out = screens[name](this, params);
    this.view.innerHTML = out.html;
    this.view.scrollTop = 0;
    document.title = name === 'home' ? 'Unspool — Slide the Arrows Free' : `${out.title} · Unspool`;
    if (push && name !== 'home') history.pushState({ us: name }, '');
    this.refreshPills();
  }

  /** Re-render the current menu screen without touching history or scroll. */
  rerender() {
    if (this.playing) return;
    const y = this.view.scrollTop;
    const out = screens[this.screen](this, this.params);
    this.view.innerHTML = out.html;
    this.view.scrollTop = y;
  }

  leavePlay(save = true) {
    if (!this.playing) return;
    if (save) this.saveResume();
    this.playing = false;
    this.busy = false;
    this.playGen++;
    this.session = null;
    this.renderer.setHint(-1);
    this.playEl.classList.add('hidden');
  }

  refreshPills() {
    for (const pill of this.view.querySelectorAll('.pill.coin b')) pill.textContent = fmtNum(this.save.coins);
    const bulb = this.view.querySelector('.pill.bulb');
    if (bulb) {
      bulb.querySelector('b').textContent = this.save.bulbs;
      const cd = P.bulbCountdown(this.save, Date.now());
      let el = bulb.querySelector('.pill-cd');
      if (cd && !el) { el = document.createElement('small'); el.className = 'pill-cd'; bulb.appendChild(el); }
      if (el) { if (cd) el.textContent = fmtTime(cd / 1000); else el.remove(); }
    }
  }

  /* ================================================================== events (delegated) */
  bindGlobal() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act],[data-go],[data-play]');
      if (!el || el.disabled) return;
      this.audio.unlock();
      if (el.dataset.go) { this.audio.play('click'); this.go(el.dataset.go); return; }
      if (el.dataset.play) { this.playAction(el.dataset.play); return; }
      this.act(el.dataset.act, el.dataset.a, el.dataset.b, el);
    });
    document.addEventListener('input', (e) => this.onInput(e));
    document.addEventListener('change', (e) => this.onInput(e, true));
    document.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-form]');
      if (!f) return;
      e.preventDefault();
      this.onForm(f.dataset.form, f);
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('popstate', () => {
      if (modal.isOpen()) { modal.top().close('back'); history.pushState({ us: this.playing ? 'play' : this.screen }, ''); return; }
      if (this.playing) { this.leavePlay(true); this.go('home', {}, { push: false }); return; }
      if (this.screen !== 'home') this.go('home', {}, { push: false });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.saveResume(); this.persist(true); }
      this.audio.updateMusic();
      this._lastTick = performance.now();
    });
    window.addEventListener('pagehide', () => { this.saveResume(); this.persist(true); });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.deferredInstall = e; this.canInstall = true; if (this.screen === 'settings') this.rerender(); });
    window.addEventListener('appinstalled', () => { this.canInstall = false; this.deferredInstall = null; });
    this.mq.dark && this.mq.dark.addEventListener && this.mq.dark.addEventListener('change', () => this.applySettings());
  }

  onKey(e) {
    if (modal.isOpen()) return;
    if (this.playing) {
      if (this.input.key(e)) { e.preventDefault(); return; }
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === 'h') { e.preventDefault(); this.useHint(); } else if (k === 'p' || k === 'escape') { e.preventDefault(); this.openPause(); }
    }
  }

  onInput(e, isChange = false) {
    const t = e.target;
    if (t.dataset && t.dataset.set) {
      const key = t.dataset.set;
      const v = t.type === 'checkbox' ? t.checked : t.dataset.num ? Number(t.value) : t.value;
      this.save.settings[key] = v;
      if (key === 'music' || key === 'sfx' || key === 'mute') this.audio.configure({ music: this.save.settings.music, sfx: this.save.settings.sfx, mute: this.save.settings.mute });
      if (isChange || t.type === 'range') { this.applySettings(); this.persist(); }
      if (isChange && key === 'sfx') this.audio.play('slide', 2);
      return;
    }
    if (t.closest && t.closest('[data-form="custom"]') && t.type === 'range') {
      const out = $(`#o-${t.name}`);
      if (out) out.textContent = t.value + (t.name === 'density' ? '%' : '');
    }
    if (t.closest && t.closest('[data-form="custom"]') && t.name !== 'code') this.syncCustomCode();
  }

  readCustomForm() {
    const f = $('[data-form="custom"]');
    const d = new FormData(f);
    return normalizeCustom({ w: d.get('w'), h: d.get('h'), density: d.get('density'), lenMax: d.get('lenMax'), shape: d.get('shape'), mech: d.getAll('mech'), seed: d.get('seed') });
  }
  syncCustomCode() {
    const f = $('[data-form="custom"]');
    if (!f) return;
    $('#custom-code').value = encodeCustom(this.readCustomForm());
  }

  onForm(name, form) {
    if (name === 'custom') {
      const opts = this.readCustomForm();
      this.save.custom.opts = opts;
      this.persist();
      this.launch(customInfo(opts));
    } else if (name === 'jump') {
      const raw = $('#jump-n', form).value.trim();
      if (!/^\d{1,9}$/.test(raw)) { toast('Type a level number, like 243.', { kind: 'bad' }); return; }
      const n = normalizeLevel(raw);
      if (n > this.save.adventure.highest) toast(`Level ${fmtNum(n)} is beyond your progress — practice only, no rewards.`, { ms: 3200 });
      this.launch(adventureInfo(n));
    }
  }

  /* ================================================================== menu actions */
  act(name, a, b, el) {
    switch (name) {
      case 'modal-close': this.audio.play('click'); modal.top() && modal.top().close('button'); break;
      case 'play-adv': this.playAdventure(); break;
      case 'play-level': this.launch(adventureInfo(Number(a))); break;
      case 'play-daily': this.launch(dailyInfo(this.today())); break;
      case 'levels-page': this.go('levels', { page: Number(a) }, { push: false }); break;
      case 'start-run': this.startRun(a); break;
      case 'start-zen': this.launch(zenInfo(this.save.zen.count + 1, a)); break;
      case 'quests-tab': this.go('quests', { tab: a }, { push: false }); break;
      case 'shop-tab': this.go('shop', { slot: a }, { push: false }); break;
      case 'claim-quest': {
        const n = P.claimQuest(this.save, Number(a));
        if (n) { this.audio.play('coin'); toast(`+${n} coins`, { kind: 'good', icon: ICON.coin }); P.checkAchievements(this.save); this.persist(); this.rerender(); }
        break;
      }
      case 'buy': this.buy(a, b); break;
      case 'equip':
        if (P.equipItem(this.save, a, b)) { this.audio.play('click'); this.applySettings(); this.persist(); this.rerender(); }
        break;
      case 'buy-bulb': this.buyBulb(); break;
      case 'buy-bulb-ask': this.act('buy-bulb'); break;
      case 'gift': this.showGift(); break;
      case 'custom-dice': { const f = $('[data-form="custom"]'); f.elements.seed.value = Math.random().toString(36).slice(2, 8); this.syncCustomCode(); break; }
      case 'custom-copy': this.copyText($('#custom-code').value, 'Board code copied'); break;
      case 'custom-load': {
        const o = decodeCustom($('#custom-code').value);
        if (!o) { $('#custom-err').textContent = 'That is not a valid board code.'; break; }
        this.go('custom', { opts: o }, { push: false });
        toast('Code loaded');
        break;
      }
      case 'export': this.showExport(); break;
      case 'import': this.showImport(); break;
      case 'do-import': this.doImport(); break;
      case 'reset': this.confirm('Reset all progress?', 'This deletes your levels, coins, items and settings on this device. It cannot be undone.', 'Delete everything', true, () => this.doReset()); break;
      case 'install': if (this.deferredInstall) { this.deferredInstall.prompt(); this.deferredInstall = null; this.canInstall = false; this.rerender(); } break;
      case 'confirm-yes': { const f = this._confirm; this._confirm = null; modal.closeAll(); if (f) f(); break; }
      // play-time overlays
      case 'next': modal.closeAll(); this.nextLevel(); break;
      case 'replay': modal.closeAll(); this.replay(); break;
      case 'quit': modal.closeAll(); this.quitToMenu(); break;
      case 'continue': this.continueAfterLoss(false); break;
      case 'continue-ad': this.continueAfterLoss(true); break;
      case 'run-again': modal.closeAll(); this.startRun(this.run ? this.run.mode : (this.last && this.last.runMode) || 'endless'); break;
      case 'set-theme':
        if (P.equipItem(this.save, 'theme', a)) { this.audio.play('click'); this.applySettings(); this.persist(); const h = modal.top(); if (h) h.el.innerHTML = O.look({ save: this.save }); }
        break;
      case 'buy-bulb-play': if (this.buyBulb(true)) { modal.closeAll(); this.updateHud(); } break;
      case 'bulb-ad': this.bulbAd(); break;
      case 'howto-in-game': modal.closeAll(); this.leavePlay(true); this.go('howto'); break;
      default: break;
    }
    void el;
  }

  confirm(title, text, yes, danger, fn) {
    this._confirm = fn;
    modal.open(O.confirm(title, text, yes, danger), { onClose: () => { /* cancelled */ } });
  }

  copyText(text, msg) {
    const done = () => toast(msg, { kind: 'good', icon: ICON.check });
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => this.fallbackCopy(text, done));
    else this.fallbackCopy(text, done);
  }
  fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { toast('Copy failed — select the code and copy it by hand.', { kind: 'bad' }); }
    ta.remove();
  }

  buy(slot, id) {
    const r = P.buyItem(this.save, slot, id);
    if (r.ok) {
      this.audio.play('buy');
      P.equipItem(this.save, slot, id);
      this.applySettings();
      toast(`${r.item.name} unlocked`, { kind: 'good', icon: ICON.bag });
      this.persist(true);
      this.rerender();
    } else if (r.reason === 'coins') {
      const item = P.shopCatalog(this.save).find((c) => c.slot === slot).items.find((x) => x.id === id);
      toast(`You need ${item.cost - this.save.coins} more coins.`, { kind: 'bad' });
    }
  }

  buyBulb(silent = false) {
    if (!P.buyBulb(this.save)) { toast(`A bulb costs ${P.BULB_PRICE} coins.`, { kind: 'bad' }); return false; }
    this.audio.play('buy');
    if (!silent) toast('+1 hint bulb', { kind: 'good', icon: ICON.bulb });
    this.persist(true);
    this.rerender();
    return true;
  }

  async bulbAd() {
    modal.closeAll();
    const ok = await rewarded.show(this.save.settings);
    if (ok) { this.save.bulbs++; toast('+1 hint bulb', { kind: 'good', icon: ICON.bulb }); this.persist(true); this.updateHud(); }
  }

  showGift() {
    const g = P.claimGift(this.save, this.today());
    if (!g) { toast('You already claimed today\'s gift.'); return; }
    this.audio.play('achieve');
    P.checkAchievements(this.save);
    this.persist(true);
    modal.open(O.gift(g, this.save.login.streak));
    if (this.screen === 'home') this.rerender();
  }

  showExport() { modal.open(O.textbox('Export your save', this.store.exportText(this.save)), { className: 'wide' }); setTimeout(() => { const t = $('#textbox'); if (t) { t.focus(); t.select(); } }, 60); }
  showImport() { modal.open(O.textbox('Import a save', '', { readonly: false, action: 'do-import', actionLabel: 'Import' }), { className: 'wide' }); }
  doImport() {
    try {
      const data = this.store.importText($('#textbox').value);
      this.save = data;
      this.persist(true);
      modal.closeAll();
      this.applySettings();
      toast('Save imported', { kind: 'good', icon: ICON.check });
      this.go('home', {}, { push: false });
    } catch {
      const e = $('#textbox-err');
      if (e) e.textContent = 'That does not look like an Unspool save.';
    }
  }
  doReset() {
    this.store.clear();
    this.save = this.store.load();
    P.login(this.save, this.today());
    P.ensureQuests(this.save, this.today());
    this.persist(true);
    this.applySettings();
    toast('Progress reset');
    this.go('home', {}, { push: false });
  }

  /* ================================================================== starting play */
  playAdventure() {
    const r = this.save.resume;
    if (r) {
      const info = infoFromRef(r.ref);
      if (info) { this.launch(info, { resume: r }); return; }
      this.save.resume = null;
    }
    this.launch(adventureInfo(this.save.adventure.highest));
  }

  startRun(mode) {
    const seed = Math.random().toString(36).slice(2, 8);
    this.save.resume = null;
    this.run = new Run(mode, seed);
    this.launch(this.infoForRun(this.run), { run: this.run });
  }
  infoForRun(run) { return run.mode === 'endless' ? endlessInfo(run.round, run.seed) : timeAttackInfo(run.round, run.seed); }

  /**
   * Build the level and show the play screen.
   * opts: { run, resume }  — resume = saved { ref, s, run }
   */
  launch(info, opts = {}) {
    this.audio.unlock();
    modal.closeAll();
    this.playGen++;
    this.busy = false;
    let level;
    try { level = buildLevel(info); } catch (err) { console.error(err); toast('Could not build that level.', { kind: 'bad' }); return; }
    let run = opts.run || null;
    if (opts.resume && opts.resume.run) run = Run.restore(opts.resume.run);
    this.run = run;
    this.level = level;
    const sopts = run ? run.sessionOpts() : {};
    this.session = opts.resume ? Session.restore(level, opts.resume.s, sopts) : new Session(level, sopts);
    this.last = { info, runMode: run ? run.mode : null };
    this.save.resume = null;
    P.bump(this.save, 'plays', 1);

    this.playing = true;
    this.view.classList.add('hidden');
    this.playEl.classList.remove('hidden');
    history.pushState({ us: 'play' }, '');
    $('#play-title').textContent = this.titleFor(info);
    this.renderer.resize();
    this.renderer.setBoard(level.board, this.session.st, { fog: level.board.fog });
    if (opts.resume && level.board.fog) this.relightFog();
    this.input.clearSelection();
    this.updateHud();
    this.refreshZoomUi();
    announce(`${info.name}. ${level.arrows} arrows.`);
    this.coachFor(info, opts);
    this.audio.calm = info.mode === 'zen';
    document.title = `${this.titleFor(info)} · Unspool`;
    this.persist();
  }

  titleFor(info) {
    switch (info.mode) {
      case 'adventure': return `Level ${fmtNum(info.level)}`;
      case 'daily': return 'Daily Puzzle';
      case 'endless': return `Endless · ${info.round}`;
      case 'timeattack': return `Time Attack · ${info.round}`;
      case 'zen': return 'Zen';
      default: return 'Custom board';
    }
  }

  relightFog() { // after resuming: light the surroundings of every arrow that is already gone
    const b = this.level.board, st = this.session.st;
    for (const a of b.arrows) if (!st.alive[a.id]) for (const c of a.cells) this.renderer.revealAround(c, 2);
  }

  /** Tutorial modal for the first unseen concept of this level, plus level-1 coaching. */
  coachFor(info, opts) {
    const seen = this.save.seen;
    const queue = [];
    if (info.tutorial && TUTORIAL_AT[info.level] === info.tutorial && !seen[info.tutorial]) queue.push(info.tutorial);
    else for (const c of conceptsOf(info)) if (!seen[c] && !queue.length) queue.push(c);
    if (info.kind === 'boss' && !seen.boss && !queue.length) queue.push('boss');
    if (opts.resume) return;
    const first = queue[0];
    if (first && this.save.settings.hintAssist !== false || (first && info.mode !== 'adventure')) {
      seen[first] = true;
      this.persist();
      this.defer(() => {
        modal.open(first === 'boss' ? O.bossIntro(info) : O.tutorial(first), { className: 'wide', label: 'Tutorial' });
      }, 350);
    }
    if (info.level === 1 && info.mode === 'adventure' && this.save.settings.hintAssist !== false && !this.save.adventure.levels[1]) {
      this.setCoach('Tap an arrow to slide it out');
      this.defer(() => { if (this.session && this.session.moves === 0) this.renderer.setHint(this.session.peekHint()); }, 900);
    } else if (info.rule === 'perfect') this.setCoach('One bump ends this level', 4000);
    else if (info.rule === 'limited') this.setCoach('Only two drops here', 4000);
    else if (info.rule === 'timed') this.setCoach('Beat the clock!', 3000);
    else if (info.kind === 'relax') this.setCoach('A calm one. Take your time.', 3500);
    else if (info.mode === 'zen') this.setCoach('No drops, no clock', 3500);
    else this.setCoach('');
  }

  setCoach(text, ms = 0) {
    const el = $('#coach');
    clearTimeout(this._coachT);
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text;
    el.classList.remove('hidden');
    if (ms) { const g = this.playGen; this._coachT = setTimeout(() => { if (g === this.playGen) el.classList.add('hidden'); }, ms); }
  }

  /* ================================================================== play: HUD, camera, buttons */
  canPlay() {
    return this.playing && !!this.session && this.session.status === 'playing' && !this.busy && !modal.isOpen();
  }

  hintsFree() { return this.session ? Math.max(0, this.session.info.hintsFree - this.session.hintsUsed) : 0; }

  updateHud() {
    const s = this.session;
    if (!s) return;
    const info = s.info;
    // drops (top-left): blue drop + number; time attack shows the clock instead
    const ic = $('#drops-ic'), n = $('#drops-n');
    if (info.mode === 'timeattack') { ic.innerHTML = ICON.timer; n.textContent = fmtTime(s.timeLeftMs / 1000); }
    else {
      ic.innerHTML = ICON.drop;
      n.textContent = s.zen ? '∞' : String(s.drops);
    }
    $('#hud-drops').classList.toggle('low', !s.zen && info.mode !== 'timeattack' && s.drops <= 1);
    // bulb (top-right) with a badge: free hints left, else bulbs, else AD / 0
    const free = this.hintsFree();
    const badge = $('#bulb-badge');
    $('#bulb-ic').innerHTML = ICON.bulb;
    if (free > 0 && free < 50) { badge.textContent = free > 1 ? String(free) : '1'; badge.className = 'badge free'; }
    else if (free >= 50) { badge.textContent = '∞'; badge.className = 'badge free'; }
    else if (this.save.bulbs > 0) { badge.textContent = String(this.save.bulbs); badge.className = 'badge'; }
    else if (this.adsAvailable()) { badge.textContent = 'AD'; badge.className = 'badge ad'; }
    else { badge.textContent = '0'; badge.className = 'badge empty'; }
    // small info line
    const bits = [`${s.arrowsLeft} left`];
    if (this.run) bits.unshift(`${fmtNum(this.run.score + s.points)} pts`);
    if (s.timeLimitMs > 0 && info.mode !== 'timeattack') bits.push(`⏱ ${fmtTime(s.timeLeftMs / 1000)}`);
    else if (this.save.settings.showTimer && info.mode !== 'timeattack') bits.push(fmtTime(s.elapsed / 1000));
    if (this.run && this.run.mode === 'endless') bits.push(`${s.drops} ${s.drops === 1 ? 'drop' : 'drops'} in pool`);
    $('#hud-info').textContent = bits.join(' · ');
    $('#hud-info').classList.toggle('warn', s.timeLimitMs > 0 && s.timeLeftMs < 10000);
  }

  refreshZoomUi() {
    const fit = $('#btn-fit');
    if (fit) fit.classList.toggle('active', this.renderer.zoomed);
  }

  playAction(name) {
    this.audio.unlock();
    switch (name) {
      case 'back': this.backFromPlay(); break;
      case 'menu': this.openPause(); break;
      case 'look': modal.open(O.look({ save: this.save }), { label: 'Colours' }); break;
      case 'hint': this.useHint(); break;
      case 'zin': this.renderer.zoomAt(1.3, this.renderer.W / 2, this.renderer.H / 2); this.refreshZoomUi(); break;
      case 'zout': this.renderer.zoomAt(1 / 1.3, this.renderer.W / 2, this.renderer.H / 2); this.refreshZoomUi(); break;
      case 'fit': this.renderer.fit(true); this.refreshZoomUi(); break;
      case 'drops': {
        const s = this.session;
        if (s) toast(s.zen ? 'Zen: bumps cost nothing.' : this.run && this.run.mode === 'timeattack' ? 'A bump costs 4 seconds.' : `${s.drops} ${s.drops === 1 ? 'drop' : 'drops'} left — every bump costs one.`);
        break;
      }
      default: break;
    }
  }

  backFromPlay() {
    const s = this.session;
    if (s && s.status === 'playing' && s.moves > 0 && !this.run) {
      this.confirm('Leave this level?', 'Your progress is saved — you can continue it from the home screen.', 'Leave', false, () => { this.leavePlay(true); this.go('home', {}, { push: false }); });
    } else if (this.run && s && s.status === 'playing' && s.moves > 0) {
      this.confirm('Leave this run?', 'Your progress is saved — you can continue it from the home screen.', 'Leave', false, () => { this.leavePlay(true); this.go('home', {}, { push: false }); });
    } else { this.leavePlay(true); this.go('home', {}, { push: false }); }
  }

  openPause() {
    if (!this.canPlay() && !(this.session && this.session.status === 'playing')) return;
    const label = this.titleFor(this.session.info);
    modal.open(O.pause({ label, settings: this.save.settings }), { label: 'Paused' });
  }

  useHint() {
    const s = this.session;
    if (!this.canPlay() || !s) return;
    const free = this.hintsFree() > 0;
    if (!free && this.save.bulbs <= 0) {
      if (s.info.mode === 'zen') return;
      modal.open(O.noBulbs({ countdown: P.bulbCountdown(this.save, Date.now()), coins: this.save.coins, adReady: this.adsAvailable() }));
      return;
    }
    const id = s.peekHint();
    if (id < 0) return;
    P.takeHint(this.save, free);
    s.useHint();
    this.renderer.setHint(id);
    this.hintUntil = performance.now() + HINT_SHOW_MS;
    const b = s.board, a = b.arrows[id];
    this.renderer.focusOn(a.cells[a.cells.length - 1]);
    this.audio.play('hint');
    announce('Hint: the glowing arrow can slide out now.');
    this.updateHud();
    this.persist();
  }

  /* ================================================================== play: taps and results */
  tapArrow(id) {
    if (!this.canPlay()) return;
    const s = this.session, st = this.save.settings;
    this.audio.unlock();
    if (this.renderer.hint >= 0) this.renderer.setHint(-1);
    const ev = s.tap(id);
    if (!ev) return;
    const r = this.renderer;
    switch (ev.type) {
      case 'launch': {
        r.animateLaunch(ev);
        this.audio.play('slide', ev.combo - 1);
        if (ev.gems.length) setTimeout(() => this.audio.play('gem'), 120);
        if (ev.popped.length) setTimeout(() => this.audio.play('pop'), 60);
        if (ev.rays.some((ray) => ray.jumps.length)) setTimeout(() => this.audio.play('portal'), 80);
        haptic(st.haptics, 12);
        P.noteLaunch(this.save, ev.ids.length + ev.popped.length, ev.gems.length, ev.combo);
        this.setCoach('');
        this.showCombo(ev.combo);
        announce(`${s.arrowsLeft} arrows left.`);
        if (ev.win) this.onWin();
        break;
      }
      case 'blocked':
        r.animateBump(ev);
        this.audio.play('bump');
        haptic(st.haptics, [28, 30, 28]);
        P.noteBump(this.save);
        this.pulseDrops();
        announce(s.zen ? 'Blocked.' : `Blocked. ${s.drops} ${s.drops === 1 ? 'drop' : 'drops'} left.`);
        if (ev.lost) this.onLose();
        break;
      case 'locked': r.animateLocked(ev); this.audio.play('locked'); haptic(st.haptics, 10); announce('That arrow is locked. Slide its key arrow out first.'); break;
      case 'band': r.animateBand(ev); this.audio.play('band'); haptic(st.haptics, 10); announce('Wrong colour order. Clear the lowest number first.'); break;
      case 'crack': r.animateCrack(ev); this.audio.play('crack'); haptic(st.haptics, 8); break;
      default: break;
    }
    this.updateHud();
    this.checkQuestToast();
    this.persist();
  }

  checkQuestToast() {
    const n = this.save.quests.list.filter((q) => q.done).length;
    if (this._questDone !== undefined && n > this._questDone) toast('Quest complete! Claim it from the Quests page.', { kind: 'good', icon: ICON.trophy });
    this._questDone = n;
  }

  showCombo(c) {
    const el = $('#combo');
    if (c < 3) return;
    el.textContent = `×${c}`;
    el.classList.remove('hidden', 'pop'); void el.offsetWidth; el.classList.add('pop');
    clearTimeout(this._comboT);
    this._comboT = setTimeout(() => el.classList.add('hidden'), 900);
  }

  pulseDrops() {
    const el = $('#hud-drops');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  /* ---- win */
  onWin() {
    const s = this.session, info = s.info;
    this.busy = true;
    this.save.resume = null;
    const gen = this.playGen;
    this.audio.play('win');
    haptic(this.save.settings.haptics, [20, 40, 20, 40, 60]);
    announce('Level complete!');
    const inRun = !!this.run;
    // let the last arrow finish sliding, then the golden star
    setTimeout(() => { if (gen === this.playGen) this.renderer.celebrate(); }, 380);
    setTimeout(() => { if (gen === this.playGen) (inRun ? this.finishRunRound() : this.showComplete()); }, inRun ? 1500 : 1700);
  }

  showComplete() {
    const s = this.session, info = s.info;
    const seconds = s.elapsed / 1000;
    const r = P.finishLevel(this.save, { info, mistakes: s.mistakes, hints: s.hintsUsed, drops: s.maxDrops, arrows: s.arrowsTotal, cleared: s.cleared, gems: s.gems, bestCombo: s.bestCombo, seconds }, this.today());
    P.tickBulbs(this.save, Date.now());
    this.persist(true);
    for (let i = 0; i < r.stars; i++) setTimeout(() => this.audio.play('star', i), 400 + i * 280);
    if (r.coins) setTimeout(() => this.audio.play('coin', 2), 1100);
    if (r.achievements.length) setTimeout(() => this.audio.play('achieve'), 1500);
    const hasNext = info.mode === 'adventure' || info.mode === 'zen';
    const nextLabel = info.mode === 'adventure' ? `Next level · ${fmtNum(info.level + 1)}` : 'Next board';
    this.last = { info, runMode: null };
    modal.open(O.complete(r, { info, session: s, seconds, hasNext, nextLabel }), { dismiss: false, className: 'wide', label: 'Level complete' });
  }

  finishRunRound() {
    const s = this.session, run = this.run;
    const r = run.finishRound(s);
    this.audio.play('coin', 3);
    const bonus = r.board + r.flawless;
    toast(`Board cleared · +${fmtNum(s.points + bonus)}${r.regained ? ' · drop regained!' : ''}${r.timeBonus ? ' · +8s' : ''}`, { kind: 'good', icon: ICON.star, ms: 1800 });
    P.bump(this.save, 'wins', 0);
    this.persist(true);
    this.busy = false;
    this.launch(this.infoForRun(run), { run });
  }

  /* ---- loss */
  onLose() {
    const s = this.session;
    this.busy = true;
    const gen = this.playGen;
    this.audio.play('fail');
    haptic(this.save.settings.haptics, [60, 40, 90]);
    P.recordLoss(this.save);
    setTimeout(() => { if (gen === this.playGen) this.showLoss(); }, 750);
    void s;
  }

  showLoss() {
    const s = this.session, run = this.run;
    if (run) { // a run ends when its drops or its clock run out
      const r = P.finishRun(this.save, { mode: run.mode, score: run.score + s.points, boards: run.boards, arrows: run.arrows + s.cleared }, this.today());
      run.score += s.points; run.arrows += s.cleared; run.over = true;
      this.save.resume = null;
      this.persist(true);
      this.audio.play(r.newBest ? 'achieve' : 'fail');
      modal.open(O.runOver(run, r, {}), { dismiss: false, className: 'wide', label: 'Run over' });
      return;
    }
    const time = s.loseReason === 'time';
    const canContinue = s.info.rule === 'none' || s.info.rule === 'timed' && time;
    this.persist(true);
    modal.open(O.failed(s.loseReason, { coins: this.save.coins, cleared: s.cleared, total: s.arrowsTotal, canContinue, adReady: canContinue && this.adsAvailable() }), { dismiss: false, label: 'Level failed' });
  }

  continueAfterLoss(viaAd) {
    const s = this.session;
    if (!s || s.status !== 'lost') return;
    const go = () => {
      const ok = s.loseReason === 'time' ? s.extendTime(20000) : s.extend(3);
      if (!ok) return;
      modal.closeAll();
      this.busy = false;
      this.audio.play('buy');
      this.updateHud();
      this.persist(true);
    };
    if (viaAd) { rewarded.show(this.save.settings).then((ok) => { if (ok) go(); }); return; }
    if (!P.spendCoins(this.save, P.CONTINUE_PRICE)) { toast(`You need ${P.CONTINUE_PRICE} coins to continue.`, { kind: 'bad' }); return; }
    go();
  }

  /* ---- navigation after a level */
  nextLevel() {
    const info = this.last && this.last.info;
    if (!info) { this.go('home', {}, { push: false }); return; }
    if (info.mode === 'adventure') this.launch(adventureInfo(info.level + 1));
    else if (info.mode === 'zen') this.launch(zenInfo(this.save.zen.count + 1, info.id.split(':')[1]));
    else this.quitToMenu();
  }

  replay() {
    const info = this.last && this.last.info;
    if (!info) { this.go('home', {}, { push: false }); return; }
    if (this.run) { // restart the whole run
      const mode = this.run.mode;
      this.startRun(mode);
      return;
    }
    this.launch(info);
  }

  quitToMenu() {
    this.leavePlay(false);
    this.save.resume = null;
    this.go(this.last && this.last.info && this.last.info.mode === 'daily' ? 'daily' : 'home', {}, { push: false });
  }

  /* ---- persistence of an unfinished level */
  saveResume() {
    const s = this.session;
    if (!this.playing || !s || s.status !== 'playing' || this.busy) return;
    if (s.moves === 0 && s.elapsed < 1500 && !this.run) return;
    const ref = refOf(s.info);
    if (!ref) return;
    this.save.resume = { ref, s: s.snapshot(), run: this.run ? this.run.snapshot() : null };
  }

  /* ================================================================== clock */
  tick() {
    const now = performance.now();
    const dt = Math.min(1000, now - this._lastTick);
    this._lastTick = now;
    if (P.tickBulbs(this.save, Date.now())) this.persist();
    if (!this.playing) {
      if (this.screen === 'home' || this.screen === 'shop') this.refreshPills();
      return;
    }
    const s = this.session;
    if (!s) return;
    if (this.renderer.hint >= 0 && performance.now() > this.hintUntil) this.renderer.setHint(-1);
    if (s.status === 'playing' && !this.busy && !modal.isOpen() && !document.hidden) {
      s.tick(dt);
      this.save.stats.playSeconds += dt / 1000;
      this.updateHud();
      if (s.status === 'lost') this.onLose();
    }
  }

  /* ================================================================== test / debug helpers */
  /** Client coordinates of an arrow's head cell (used by the browser tests to click like a real player). */
  arrowClientPoint(id) {
    const r = this.renderer, a = this.level.board.arrows[id];
    const g = r.geo[id];
    const x = g.cp[g.cp.length - 2], y = g.cp[g.cp.length - 1];
    void a;
    const box = this.canvas.getBoundingClientRect();
    const [sx, sy] = r.toScreen(x, y);
    return { x: box.left + sx, y: box.top + sy };
  }
}
