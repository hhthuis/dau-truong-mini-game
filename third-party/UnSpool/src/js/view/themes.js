// Colour themes. Canvas drawing and CSS variables both read from here. Every theme has a light and a dark variant.

const common = {
  gold: '#f5b83d', goldDeep: '#e19a14', drop: '#4aa8e8', dropDeep: '#2a7fc4', good: '#5fb37a', bad: '#e0626a',
  steel: '#8393a3',
};

const THEMES = {
  cream: {
    name: 'Cream & Coral',
    bg: '#fbf3e4', bg2: '#f3e6cc', panel: '#fffaf0', text: '#6b4a3a', soft: '#a58b7a',
    line: '#e8735f', bands: ['#e8735f', '#4a9be0', '#4fae7a', '#9b6fd6', '#e0a02a'],
    pair: ['#e0a02a', '#4a9be0', '#9b6fd6', '#2fb7a8', '#e86fa0'], stone: '#a9988a', twin: '#2fb7a8',
    portal: ['#9b6fd6', '#2fb7a8', '#e86fa0', '#e0a02a'],
  },
  clarity: { // Okabe-Ito based, colour-blind safe; meaning is always also carried by shape, number or pattern
    name: 'Clarity',
    bg: '#fbf8f1', bg2: '#eee9dc', panel: '#ffffff', text: '#2b2b2b', soft: '#6a6a6a',
    line: '#d55e00', bands: ['#d55e00', '#0072b2', '#009e73', '#cc79a7', '#e69f00'],
    pair: ['#e69f00', '#56b4e9', '#cc79a7', '#009e73', '#0072b2'], stone: '#8a8a8a', twin: '#0072b2',
    portal: ['#0072b2', '#d55e00', '#cc79a7', '#e69f00'], gold: '#e69f00', goldDeep: '#b87d00', drop: '#0072b2', dropDeep: '#005a8d', good: '#009e73', bad: '#d55e00', patterns: true,
  },
  mint: {
    name: 'Mint Tea',
    bg: '#eef8f1', bg2: '#dff0e6', panel: '#f8fffa', text: '#355a49', soft: '#7fa391',
    line: '#3fa57d', bands: ['#3fa57d', '#3f8fd9', '#e0735f', '#9d6fd6', '#e0a02a'],
    pair: ['#e0a02a', '#3f8fd9', '#9d6fd6', '#e0735f', '#2fb7a8'], stone: '#9db0a5', twin: '#e8798f',
    portal: ['#9d6fd6', '#e8798f', '#3f8fd9', '#e0a02a'],
  },
  sky: {
    name: 'Morning Sky',
    bg: '#e9f4fb', bg2: '#d6eaf6', panel: '#f6fbff', text: '#254a68', soft: '#6d92ad',
    line: '#3a8fd1', bands: ['#3a8fd1', '#e8845a', '#3fb58a', '#a074dd', '#e0b02a'],
    pair: ['#f0a830', '#1fb5c9', '#a074dd', '#e8845a', '#3fb58a'], stone: '#9fb3c2', twin: '#e8845a',
    portal: ['#a074dd', '#e8845a', '#3fb58a', '#f0a830'],
  },
  rose: {
    name: 'Rose Quartz',
    bg: '#fff1f3', bg2: '#ffe0e6', panel: '#fff9fa', text: '#7a4455', soft: '#b58a97',
    line: '#d9577f', bands: ['#d9577f', '#5b8fe0', '#4fae7a', '#9b6fd6', '#e0a02a'],
    pair: ['#e0a02a', '#5b8fe0', '#9b6fd6', '#4fbfae', '#d9577f'], stone: '#b8a2aa', twin: '#4fbfae',
    portal: ['#9b6fd6', '#4fbfae', '#e0a02a', '#5b8fe0'],
  },
  ember: {
    name: 'Ember Night', dark: true,
    bg: '#1b1614', bg2: '#251e1b', panel: '#2b2320', text: '#f2e4d6', soft: '#a8917f',
    line: '#ff8a5c', bands: ['#ff8a5c', '#5cb8ff', '#6fd39a', '#c39bff', '#ffd25c'],
    pair: ['#ffd25c', '#5cb8ff', '#c39bff', '#6fd39a', '#ff7aa8'], stone: '#6e625a', twin: '#58d8c8',
    portal: ['#c39bff', '#58d8c8', '#ff7aa8', '#ffd25c'],
  },
  mono: {
    name: 'Monochrome',
    bg: '#f5f5f2', bg2: '#e8e8e3', panel: '#ffffff', text: '#222222', soft: '#777777',
    line: '#2e2e2e', bands: ['#2e2e2e', '#6b6b6b', '#999999', '#4a4a4a', '#b5b5b5'],
    pair: ['#333333', '#777777', '#555555', '#999999', '#222222'], stone: '#aaaaaa', twin: '#555555',
    portal: ['#444444', '#777777', '#999999', '#555555'], patterns: true, gold: '#8a8a8a', goldDeep: '#555555', drop: '#555555', dropDeep: '#333333', good: '#555555', bad: '#111111',
  },
};

const DARK = { bg: '#1d1815', bg2: '#271f1b', panel: '#2b2320', text: '#f2e4d6', soft: '#a8917f' };

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** Resolve a palette for a theme id and dark flag. */
export function palette(themeId, dark) {
  const t = { ...common, ...(THEMES[themeId] || THEMES.cream) };
  const forceDark = !!t.dark;
  if (!dark && !forceDark) return { ...t, dark: false };
  const lift = (c) => mix(c, '#ffffff', 0.22);
  const base = forceDark ? t : { ...t, ...DARK };
  return {
    ...base,
    line: forceDark ? t.line : lift(t.line),
    bands: forceDark ? t.bands : t.bands.map(lift),
    stone: forceDark ? t.stone : mix(t.stone, '#000000', 0.35),
    dark: true,
  };
}

export const THEME_IDS = Object.keys(THEMES);
export const themeName = (id) => (THEMES[id] || THEMES.cream).name;

export function applyCssVars(p, root = document.documentElement) {
  const set = (k, v) => root.style.setProperty(`--${k}`, v);
  set('bg', p.bg); set('bg2', p.bg2); set('panel', p.panel); set('text', p.text); set('soft', p.soft);
  set('line', p.line); set('gold', p.gold); set('gold-deep', p.goldDeep); set('drop', p.drop); set('drop-deep', p.dropDeep);
  set('good', p.good); set('bad', p.bad);
  root.style.colorScheme = p.dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', p.bg);
}

/** Four swatches for the shop preview. */
export function previewColors(themeId) {
  const p = palette(themeId, false);
  return [p.bg, p.line, p.gold, p.drop];
}
