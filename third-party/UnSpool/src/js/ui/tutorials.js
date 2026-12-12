// Tutorial cards: one short explanation + a small hand-drawn illustration per rule or mechanic.

const GOLD = 'var(--gold)', RED = 'var(--bad)', GREY = '#9aa3ab';
const D = { u: [0, -1], r: [1, 0], d: [0, 1], l: [-1, 0] };

const path = (d, col = 'var(--line)', w = 3.2, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
function head(x, y, dir, col = 'var(--line)', s = 7) {
  const [dx, dy] = D[dir], px = -dy, py = dx;
  const tip = [x + dx * s * 1.4, y + dy * s * 1.4], a = [x - dx * s * 0.5 + px * s * 0.9, y - dy * s * 0.5 + py * s * 0.9], b = [x - dx * s * 0.5 - px * s * 0.9, y - dy * s * 0.5 - py * s * 0.9];
  return `<path d="M${tip} L${a} L${b}Z" fill="${col}"/>`;
}
/** pts = [[x,y],...] tail->head */
function arrow(pts, dir, col = 'var(--line)', w = 3.2) {
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  const h = pts[pts.length - 1];
  return path(d, col, w) + head(h[0], h[1], dir, col);
}
const text = (x, y, t, col = 'var(--text)', size = 13, weight = 800) => `<text x="${x}" y="${y}" fill="${col}" font-size="${size}" font-weight="${weight}" text-anchor="middle" font-family="system-ui,sans-serif">${t}</text>`;
const circle = (x, y, r, col, fill = 'none', w = 2.4, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" stroke="${col}" stroke-width="${w}" fill="${fill}" ${extra}/>`;
const drop = (x, y, s = 1, col = 'var(--drop)') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -11c4 5 8 8 8 13a8 8 0 01-16 0c0-5 4-8 8-13z" fill="${col}"/>`;
const padlock = (x, y, col) => `<rect x="${x - 7}" y="${y - 2}" width="14" height="11" rx="2.5" fill="${col}"/><path d="M${x - 4} ${y - 2}v-3a4 4 0 018 0v3" fill="none" stroke="${col}" stroke-width="2.4"/>`;
const keyg = (x, y, col) => `${circle(x - 4, y, 4.5, col, 'none', 2.4)}${path(`M${x + 1} ${y} h10 M${x + 8} ${y} v4`, col, 2.4)}`;
const gem = (x, y) => `<path d="M${x} ${y - 7}l5.5 7-5.5 7-5.5-7z" fill="${GOLD}" stroke="var(--gold-deep)" stroke-width="1.4"/>`;
const frame = (inner) => `<svg class="illus" viewBox="0 0 240 130" width="100%" height="130" role="img" aria-hidden="true"><rect x="2" y="2" width="236" height="126" rx="18" fill="var(--bg)" stroke="var(--line-soft, rgba(120,90,70,.2))" stroke-width="1.5"/>${inner}</svg>`;

const ART = {
  tap: () => frame(
    arrow([[40, 80], [40, 52], [96, 52]], 'r') + arrow([[40, 100], [110, 100]], 'r', 'var(--line)') +
    `<g opacity=".5">${path('M128 52H180', 'var(--line)', 2, 'stroke-dasharray="3 6"')}</g>` + arrow([[150, 52], [196, 52]], 'r', 'var(--line)', 3.2).replace(/stroke="var\(--line\)"/, 'stroke="var(--line)" opacity=".35"') +
    circle(72, 52, 13, GOLD, 'none', 2.4, 'opacity=".9"') + circle(72, 52, 20, GOLD, 'none', 1.6, 'opacity=".5"')),
  bump: () => frame(
    arrow([[30, 62], [88, 62]], 'r') + arrow([[120, 62], [120, 30], [180, 30]], 'r') + path('M120 62h0', 'var(--line)') +
    `<path d="M104 52l12 10-12 10" fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
    path('M96 40l-8-8M96 84l-8 8M110 36l-3-9', RED, 2.4) + drop(190, 94, 1.4) + text(190 + 24, 100, '−1', RED, 15)),
  hint: () => frame(
    arrow([[40, 40], [100, 40]], 'r') + arrow([[40, 70], [40, 96], [110, 96]], 'r', GOLD, 5) + circle(110, 96, 15, GOLD, 'none', 2, 'opacity=".5"') +
    `<g transform="translate(176 60)"><path d="M-14 22h28M-10 30h20" stroke="var(--text)" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M0 -26a18 18 0 00-11 32c2 2 3 4 3 7h16c0-3 1-5 3-7a18 18 0 00-11-32z" fill="${GOLD}" opacity=".9"/><path d="M-30 -14l-8-6M30 -14l8-6M0 -36v-8" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/></g>`),
  zoom: () => frame(
    path('M30 90c20-40 40-40 60 0M60 30v50M120 40h70M120 70h50', 'var(--line)', 2.4, 'opacity=".5"') +
    circle(150, 50, 7, 'var(--text)', 'var(--text)', 1, 'opacity=".75"') + circle(196, 92, 7, 'var(--text)', 'var(--text)', 1, 'opacity=".75"') +
    path('M142 58l-18 18M204 100l18 18', 'var(--text)', 2.4, 'marker-end="none"') + path('M150 50l-8 0M150 50l0 8M196 92l8 0M196 92l0-8', 'var(--text)', 2.4)),
  gems: () => frame(arrow([[30, 65], [100, 65]], 'r') + gem(130, 65) + gem(160, 65) + gem(190, 65) + `<g opacity=".4">${path('M104 65h96', GOLD, 2, 'stroke-dasharray="2 6"')}</g>` + text(120, 108, 'Slide through gems to collect them', 'var(--soft)', 11, 700)),
  stones: () => frame(
    arrow([[30, 40], [100, 40]], 'r') + arrow([[30, 90], [90, 90], [90, 66], [150, 66]], 'r') +
    [[125, 40], [170, 90], [124, 90]].map(([x, y]) => `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="8" fill="${GREY}"/>`).join('') + text(120, 118, 'Stones never move', 'var(--soft)', 11, 700)),
  locks: () => frame(
    arrow([[30, 40], [120, 40]], 'r', 'var(--line)') + padlock(75, 22, GOLD) +
    arrow([[30, 96], [120, 96]], 'r', 'var(--line)') + keyg(50, 80, GOLD) + path('M80 90c10-24 10-30 0-40', GOLD, 2, 'stroke-dasharray="3 5"') + text(180, 70, 'Key first,', 'var(--text)', 12) + text(180, 86, 'then lock', 'var(--text)', 12)),
  twins: () => frame(
    arrow([[30, 38], [110, 38]], 'r', 'var(--line)') + arrow([[30, 92], [110, 92]], 'r', 'var(--line)') +
    [38, 92].map((y) => circle(30, y, 9, 'var(--twin, #2fb7a8)', 'none', 2.4) + circle(110, y, 9, 'var(--twin, #2fb7a8)', 'none', 2.4)).join('') + path('M110 38c26 20 26 34 0 54', 'var(--twin, #2fb7a8)', 2, 'stroke-dasharray="3 5"') + text(186, 70, 'Move as a pair', 'var(--text)', 12)),
  portals: () => frame(
    arrow([[24, 50], [80, 50]], 'r') + circle(100, 50, 12, '#9b6fd6', 'none', 3) + circle(100, 50, 6, '#9b6fd6', 'none', 2) +
    circle(150, 94, 12, '#9b6fd6', 'none', 3) + circle(150, 94, 6, '#9b6fd6', 'none', 2) + path('M162 94H214', 'var(--line)', 3, 'stroke-dasharray="1 7"') + head(218, 94, 'r') + path('M112 50c20 0 20 44 26 44', '#9b6fd6', 2, 'stroke-dasharray="3 5"')),
  armor: () => frame(path('M40 65H150', '#8b99a6', 11, 'opacity=".55"') + arrow([[40, 65], [150, 65]], 'r') + [0, 1].map((i) => circle(70 + i * 14, 40, 4, '#8393a3', '#8393a3', 1)).join('') + text(190, 62, 'Tap', 'var(--text)', 13) + text(190, 80, 'twice', 'var(--text)', 13)),
  bands: () => frame(
    arrow([[30, 40], [100, 40]], 'r', '#e8735f') + text(112, 46, '1', '#e8735f', 14) + arrow([[30, 70], [100, 70]], 'r', '#4a9be0') + text(112, 76, '2', '#4a9be0', 14) + arrow([[30, 100], [100, 100]], 'r', '#4fae7a') + text(112, 106, '3', '#4fae7a', 14) +
    text(180, 62, 'Lowest', 'var(--text)', 12) + text(180, 78, 'number first', 'var(--text)', 12)),
  bombs: () => frame(
    arrow([[40, 65], [100, 65]], 'r') + `<circle cx="40" cy="65" r="9" fill="#3b3330"/><path d="M46 58q6-8 12-6" stroke="var(--soft)" stroke-width="2" fill="none"/><circle cx="60" cy="52" r="3.4" fill="${GOLD}"/>` +
    arrow([[40, 100], [40, 90]], 'r', 'var(--line)') + arrow([[160, 40], [200, 40]], 'u', 'var(--line)') + path('M120 65l16-6M120 65l16 6M120 65l12-14', GOLD, 3) + text(120, 118, 'Shatters touching arrows', 'var(--soft)', 11, 700)),
  fog: () => frame(
    arrow([[30, 50], [90, 50]], 'r') + arrow([[30, 85], [90, 85]], 'r') + `<g opacity=".28">${path('M140 50h60M140 85h60M150 30v90', 'var(--soft)', 3)}</g>` + `<rect x="120" y="14" width="106" height="102" rx="14" fill="var(--bg)" opacity=".55"/>` + text(172, 70, '?', 'var(--soft)', 34)),
  timed: () => frame(circle(120, 66, 34, 'var(--text)', 'none', 4) + path('M120 66V42M120 66l16 10M108 26h24', 'var(--text)', 4) + text(120, 120, 'Beat the clock', 'var(--soft)', 11, 700)),
  perfect: () => frame(drop(120, 64, 2.6) + text(120, 74, '1', '#fff', 22, 900) + path('M72 24l96 82', RED, 4) + text(120, 122, 'No mistakes allowed', 'var(--soft)', 11, 700)),
  limited: () => frame(drop(100, 66, 2) + drop(150, 66, 2) + text(100, 112, '2', 'var(--text)', 14) + text(150, 112, 'drops in total', 'var(--soft)', 11, 700).replace('x="150"', 'x="160"')),
};

export const TUTORIALS = {
  tap: { icon: 'play', title: 'Tap to slide', text: 'Tap an arrow and it slides out of the board along the way it points. Clear every arrow to win.' },
  bump: { icon: 'drop', title: 'Don\'t touch the others', text: 'If another arrow is in the way, yours bumps it and you lose a drop. Look along the path before you tap. Out of drops? The level ends.' },
  hint: { icon: 'bulb', title: 'Need a nudge?', text: 'The light bulb highlights an arrow that is free to go. Every level includes one free hint; more bulbs refill over time and come with the daily gift.' },
  zoom: { icon: 'fit', title: 'Big boards', text: 'Pinch or scroll to zoom, drag to pan, and press the corner button to fit the whole board back on screen.' },
  gems: { icon: 'sparkle', title: 'Gems', text: 'Gems lie on the paths where arrows slide out. Sliding over one collects it for bonus coins.' },
  stones: { icon: 'stone', title: 'Stones', text: 'Stones are solid and never move. Arrows are always able to leave around them, but plan your route.' },
  locks: { icon: 'lock', title: 'Locks & keys', text: 'A padlocked arrow cannot move until its matching key arrow has slid out. Matching colours and dots show which belong together.' },
  twins: { icon: 'twin', title: 'Twins', text: 'Twin arrows (ringed ends joined by a dotted line) always leave together. Both paths must be clear.' },
  timed: { icon: 'timer', title: 'Against the clock', text: 'This level has a time limit. The timer pauses when you pause the game. Faster hands, calmer head!' },
  portals: { icon: 'portal', title: 'Portals', text: 'A path that runs into a portal pops out of its twin and carries on in the same direction. Matching numbers are partners.' },
  armor: { icon: 'shield', title: 'Armoured arrows', text: 'Steel-cased arrows need several taps — the dots show how many. Each tap still checks the path, so a blocked tap costs a drop.' },
  perfect: { icon: 'drop', title: 'Zero mistakes', text: 'One bump and this level is over. Take your time and use the hint if you are unsure.' },
  bands: { icon: 'layers', title: 'Colour order', text: 'Arrows carry numbers (and patterns, for colour-blind players). Always clear the lowest number first.' },
  limited: { icon: 'drop', title: 'Limited drops', text: 'This level gives you just two drops in total. Make each tap count.' },
  bombs: { icon: 'bomb', title: 'Bombs', text: 'When a bomb arrow slides out it shatters every arrow touching it, chain reactions included. Free clears!' },
  fog: { icon: 'eye', title: 'Fog', text: 'Parts of the board are hidden. Clear arrows to light up their surroundings, and work inwards from the edges.' },
};

export const ORDER = ['tap', 'bump', 'hint', 'zoom', 'gems', 'stones', 'locks', 'twins', 'portals', 'armor', 'bands', 'bombs', 'fog', 'timed', 'perfect', 'limited'];
export const illustration = (id) => (ART[id] ? ART[id]() : '');
