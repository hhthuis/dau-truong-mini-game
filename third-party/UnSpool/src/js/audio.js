// Original synthesised sound effects + a gentle generative ambient loop (Web Audio, no asset files),
// and haptic feedback helpers.

const PENTA = [0, 2, 4, 7, 9]; // major pentatonic degrees
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.settings = { music: 0.35, sfx: 0.7, mute: false };
    this.musicTimer = null;
    this.step = 0;
    this.calm = false;
  }

  configure(s) {
    this.settings = { ...this.settings, ...s };
    if (this.ctx) {
      this.master.gain.value = this.settings.mute ? 0 : 1;
      this.sfxBus.gain.value = this.settings.sfx;
      this.musicBus.gain.value = this.settings.music * 0.6;
    }
    this.updateMusic();
  }

  /** Must be called from a user gesture at least once. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus.connect(this.master); this.musicBus.connect(this.master); this.master.connect(this.ctx.destination);
      this.configure({});
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.updateMusic();
    return true;
  }

  get active() { return !!this.ctx && !this.settings.mute; }

  tone({ f, d = 0.15, type = 'sine', v = 0.3, at = 0, slide = 0, bus = 'sfx', attack = 0.005 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(bus === 'music' ? this.musicBus : this.sfxBus);
    o.start(t0); o.stop(t0 + d + 0.05);
  }

  /** Short filtered noise burst (used for the "whoosh" of a sliding arrow). */
  noise({ d = 0.2, v = 0.12, f0 = 1800, f1 = 400, at = 0 }) {
    if (!this.ctx) return;
    const rate = this.ctx.sampleRate, len = Math.max(1, Math.floor(rate * d));
    const buf = this.ctx.createBuffer(1, len, rate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filt = this.ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 1.2;
    const t0 = this.ctx.currentTime + at;
    filt.frequency.setValueAtTime(f0, t0); filt.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(filt); filt.connect(g); g.connect(this.sfxBus);
    src.start(t0); src.stop(t0 + d + 0.02);
  }

  play(name, arg = 0) {
    if (!this.active || this.settings.sfx <= 0) return;
    const T = (o) => this.tone(o);
    switch (name) {
      case 'click': T({ f: 660, d: 0.07, type: 'triangle', v: 0.18 }); break;
      case 'slide': { // pitch climbs with the combo, along a pentatonic scale
        const c = Math.min(arg, 14), n = PENTA[c % 5] + 12 * Math.floor(c / 5);
        this.noise({ d: 0.22, v: 0.1, f0: 2200, f1: 500 });
        T({ f: midi(67 + n), d: 0.25, type: 'sine', v: 0.14, slide: 1.5 });
        break;
      }
      case 'bump': T({ f: 140, d: 0.16, type: 'triangle', v: 0.3, slide: 0.55 }); this.noise({ d: 0.08, v: 0.1, f0: 600, f1: 200 }); break;
      case 'locked': T({ f: 330, d: 0.05, type: 'square', v: 0.08 }); T({ f: 247, d: 0.08, type: 'square', v: 0.08, at: 0.06 }); break;
      case 'band': T({ f: 220, d: 0.12, type: 'sine', v: 0.18, slide: 0.8 }); break;
      case 'crack': T({ f: 880, d: 0.04, type: 'square', v: 0.1 }); this.noise({ d: 0.06, v: 0.1, f0: 3000, f1: 1200 }); break;
      case 'pop': T({ f: 500, d: 0.15, type: 'triangle', v: 0.22, slide: 0.3 }); this.noise({ d: 0.2, v: 0.14, f0: 1200, f1: 200 }); break;
      case 'portal': T({ f: 300, d: 0.3, type: 'sine', v: 0.2, slide: 3 }); break;
      case 'gem': T({ f: midi(88), d: 0.12, v: 0.2 }); T({ f: midi(95), d: 0.22, v: 0.18, at: 0.07 }); break;
      case 'hint': T({ f: midi(81), d: 0.3, v: 0.15, type: 'triangle' }); T({ f: midi(88), d: 0.3, v: 0.1, type: 'triangle', at: 0.1 }); break;
      case 'star': T({ f: midi(79 + arg * 3), d: 0.4, v: 0.25, type: 'triangle' }); T({ f: midi(91 + arg * 3), d: 0.3, v: 0.08, at: 0.02 }); break;
      case 'win': [0, 4, 7, 12, 16].forEach((n, i) => T({ f: midi(72 + n), d: 0.5, v: 0.22, at: i * 0.09, type: 'triangle' })); this.noise({ d: 0.9, v: 0.06, f0: 800, f1: 6000 }); break;
      case 'fail': T({ f: midi(60), d: 0.35, v: 0.25, type: 'triangle', slide: 0.6 }); T({ f: midi(55), d: 0.45, v: 0.25, at: 0.18, type: 'triangle', slide: 0.6 }); break;
      case 'coin': T({ f: midi(88 + (arg % 5)), d: 0.09, v: 0.12, type: 'square' }); break;
      case 'buy': T({ f: midi(76), d: 0.1, v: 0.2 }); T({ f: midi(83), d: 0.1, v: 0.2, at: 0.08 }); T({ f: midi(88), d: 0.2, v: 0.2, at: 0.16 }); break;
      case 'achieve': [0, 7, 12, 19].forEach((n, i) => T({ f: midi(67 + n), d: 0.6, v: 0.2, at: i * 0.12, type: 'sine' })); break;
      default:
    }
  }

  /* --------------------------------------------------------------- ambient music */
  updateMusic() {
    const want = this.ctx && !this.settings.mute && this.settings.music > 0 && !document.hidden;
    if (want && !this.musicTimer) {
      this.musicTimer = setInterval(() => this.musicBeat(), 900);
      this.musicBeat();
    } else if (!want && this.musicTimer) {
      clearInterval(this.musicTimer); this.musicTimer = null;
    }
  }

  musicBeat() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const i = this.step++;
    const roots = [48, 53, 55, 50]; // gentle I - IV - V - ii colours in C
    const root = roots[Math.floor(i / 4) % roots.length];
    if (i % 4 === 0) {
      for (const n of [0, 7, 16]) this.tone({ f: midi(root + n), d: 4.2, v: 0.09, type: 'sine', bus: 'music', attack: 1.2 });
    }
    if (Math.random() < (this.calm ? 0.45 : 0.7)) {
      const n = PENTA[Math.floor(Math.random() * 5)] + (Math.random() < 0.5 ? 12 : 24);
      this.tone({ f: midi(root + 12 + n), d: 1.6, v: 0.07, type: 'triangle', bus: 'music', attack: 0.02, at: Math.random() * 0.4 });
    }
  }
}

/** Short vibration patterns, only on devices that support it and when enabled. */
export function haptic(enabled, pattern) {
  if (!enabled || !('vibrate' in navigator)) return;
  try { navigator.vibrate(pattern); } catch { /* ignore */ }
}
