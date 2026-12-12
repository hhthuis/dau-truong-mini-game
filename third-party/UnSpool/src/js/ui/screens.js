// Menu screens. Each is a function (app, params) => { title, html, after? } — plain HTML strings, wired up by the
// app controller through data-act / data-go attributes (no inline handlers, so nothing here can be a "fake button").

import { esc, ICON, stars, fmtTime, fmtNum, plural } from './dom.js';
import { TUTORIALS, ORDER, illustration } from './tutorials.js';
import { SHOP, SLOTS, SLOT_LABEL, ACHIEVEMENTS, CHARMS, questText } from '../game/catalog.js';
import {
  adventureInfo, dailyInfo, localDate, addDays, parseDate, prettyDate, dayDiff, MECHS, SHAPES, DEFAULT_CUSTOM, normalizeCustom, encodeCustom,
  INTRO_LEVEL, isBoss, normalizeLevel,
} from '../core/levels.js';
import * as P from '../game/progression.js';
import { previewColors, themeName } from '../view/themes.js';

const MECH_LABEL = {
  stones: 'Stones', portals: 'Portals', locks: 'Locks & keys', twins: 'Twins', armor: 'Armour', bands: 'Colour order', bombs: 'Bombs', fog: 'Fog', gems: 'Gems',
  timed: 'Timed', perfect: 'Zero mistakes', limited: 'Limited drops',
};
export const mechLabel = (m) => MECH_LABEL[m] || m;
const SHAPE_LABEL = { rect: 'Rectangle', diamond: 'Diamond', oval: 'Oval', ring: 'Ring', plus: 'Plus', holes: 'Holes' };

const mark = `<svg class="logo-mark" viewBox="0 0 120 120" aria-hidden="true">
  <rect x="4" y="4" width="112" height="112" rx="28" fill="var(--panel)" stroke="var(--line)" stroke-width="3"/>
  <g fill="none" stroke="var(--line)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M28 78V50h44"/><path d="M44 96h34V70"/><path d="M46 78V62h14"/></g>
  <g fill="var(--line)"><path d="M86 50l-11-7v14z"/><path d="M78 62l-7 11h14z"/><path d="M70 62l-10-6v12z"/></g>
  <path d="M98 20l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="var(--gold)"/></svg>`;

const back = (to = 'home') => `<button class="icon-btn" data-go="${to}" aria-label="Back">${ICON.back}</button>`;
const head = (title, right = '', to = 'home') => `<header class="screen-head">${back(to)}<h1>${esc(title)}</h1><div class="head-right">${right}</div></header>`;

function pills(app) {
  const s = app.save, now = Date.now();
  const cd = P.bulbCountdown(s, now);
  return `<div class="pills">
    <span class="pill coin" aria-label="${s.coins} coins"><span class="pill-ic">${ICON.coin}</span><b>${fmtNum(s.coins)}</b></span>
    <button class="pill bulb" data-act="buy-bulb-ask" aria-label="${s.bulbs} hint bulbs${cd ? `, next in ${fmtTime(cd / 1000)}` : ''}"><span class="pill-ic">${ICON.bulb}</span><b>${s.bulbs}</b>${cd ? `<small class="pill-cd">${fmtTime(cd / 1000)}</small>` : ''}</button>
  </div>`;
}

/* ------------------------------------------------------------------ home */

function home(app) {
  const s = app.save, today = app.today();
  const lvl = s.adventure.highest;
  const resume = s.resume && s.resume.ref ? s.resume : null;
  const dailyDone = !!s.daily.done[today];
  const streak = P.dailyStreakNow(s, today);
  const giftReady = P.giftReady(s, today);
  const questDone = s.quests.list.some((q) => q.done && !q.claimed);
  return {
    title: 'Unspool',
    html: `<div class="home">
      <div class="home-top">${pills(app)}
        <div class="top-btns">
          ${giftReady ? `<button class="icon-btn glow" data-act="gift" aria-label="Daily gift ready">${ICON.gift}</button>` : ''}
          <button class="icon-btn" data-go="settings" aria-label="Settings">${ICON.hex}</button>
        </div>
      </div>
      <div class="logo">${mark}<h1 class="logo-text">Un<span>spool</span></h1><p class="tagline">Slide the arrows free</p></div>
      <div class="home-actions">
        <button class="btn primary big" data-act="play-adv" id="btn-play"><span class="btn-ic">${ICON.play}</span><span class="btn-txt">${resume ? 'Continue' : 'Play'} · Level ${fmtNum(resume && resume.ref.m === 'adventure' ? resume.ref.level : lvl)}<small>${resume ? 'Pick up where you left off' : esc(adventureInfo(lvl).name)}</small></span></button>
        <button class="daily-card ${dailyDone ? 'done' : ''}" data-go="daily" id="btn-daily">
          <span class="dc-ic">${ICON.cal}</span>
          <span class="dc-txt"><b>Daily Puzzle</b><small>${dailyDone ? `Cleared today · streak ${streak}` : streak ? `Keep your ${streak}-day streak alive` : 'A fresh board, the same for everyone'}</small></span>
          <span class="dc-go">${dailyDone ? stars(s.daily.done[today].stars) : '<em>PLAY</em>'}</span>
        </button>
      </div>
      <div class="mode-grid">
        <button class="mode-tile" data-go="endless"><span class="mc-ic">${ICON.infinity}</span><b>Endless</b><small>${s.endless.best ? `Best ${fmtNum(s.endless.best)}` : '3 drops, how far?'}</small></button>
        <button class="mode-tile" data-go="timeattack"><span class="mc-ic">${ICON.timer}</span><b>Time Attack</b><small>${s.timeattack.best ? `Best ${fmtNum(s.timeattack.best)}` : '90 seconds'}</small></button>
        <button class="mode-tile" data-go="zen"><span class="mc-ic">${ICON.leaf}</span><b>Zen</b><small>No drops, no clock</small></button>
        <button class="mode-tile" data-go="custom"><span class="mc-ic">${ICON.wrench}</span><b>Custom</b><small>Build &amp; share boards</small></button>
      </div>
      <nav class="home-nav" aria-label="More">
        <button data-go="levels"><span>${ICON.levels}</span>Levels</button>
        <button data-go="quests">${questDone ? '<i class="dot"></i>' : ''}<span>${ICON.trophy}</span>Quests</button>
        <button data-go="shop"><span>${ICON.bag}</span>Shop</button>
        <button data-go="stats"><span>${ICON.chart}</span>Stats</button>
        <button data-go="howto"><span>${ICON.help}</span>How to play</button>
        <button data-go="settings"><span>${ICON.gear}</span>Settings</button>
      </nav>
    </div>`,
  };
}

/* ------------------------------------------------------------------ levels */

const PAGE = 40;

function levels(app, params) {
  const s = app.save, hi = s.adventure.highest;
  const page = Number.isInteger(params.page) ? Math.max(0, params.page) : Math.floor((hi - 1) / PAGE);
  const start = page * PAGE + 1;
  let cells = '';
  for (let n = start; n < start + PAGE; n++) {
    const rec = s.adventure.levels[n];
    const locked = n > hi;
    const kind = isBoss(n) ? 'boss' : '';
    cells += `<button class="lvl ${rec ? 'done' : ''} ${n === hi ? 'current' : ''} ${locked ? 'locked' : ''} ${kind}" data-act="play-level" data-a="${n}" ${locked ? 'disabled aria-label="Level ' + n + ' locked"' : `aria-label="Level ${n}${rec ? `, ${rec.stars} stars` : ''}"`}>
      <b>${n}</b>${rec ? `<span class="mini-stars">${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}</span>` : locked ? `<span class="mini-stars">${ICON.lock}</span>` : ''}${kind ? `<i class="kb">${ICON.trophy}</i>` : ''}</button>`;
  }
  const hist = s.adventure.history.slice().reverse().slice(0, 12).map((h) => `<li class="row hist"><span class="num">${h.l}</span><span class="grow"><b>Level ${fmtNum(h.l)}</b><small>${esc(adventureInfo(h.l).name)}</small></span>${stars(h.s)}<button class="btn small" data-act="play-level" data-a="${h.l}">Replay</button></li>`).join('');
  return {
    title: 'Levels',
    html: `${head('Levels', `<span class="pill"><span class="pill-ic">${ICON.star}</span><b>${fmtNum(s.stats.stars)}</b></span>`)}
      <form class="jump" data-form="jump" autocomplete="off">
        <label class="sr-only" for="jump-n">Jump to level</label>
        <input id="jump-n" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="Go to level (1–${fmtNum(hi)}${'+'})" maxlength="9">
        <button class="btn small" type="submit">Go</button>
      </form>
      <div class="pager"><button class="icon-btn" data-act="levels-page" data-a="${page - 1}" ${page <= 0 ? 'disabled' : ''} aria-label="Previous page">${ICON.back}</button>
        <b>Levels ${start}–${start + PAGE - 1}</b>
        <button class="icon-btn flip-x" data-act="levels-page" data-a="${page + 1}" aria-label="Next page">${ICON.back}</button></div>
      <div class="lvl-grid">${cells}</div>
      <button class="btn" data-act="levels-page" data-a="${Math.floor((hi - 1) / PAGE)}">Jump to my current level (${fmtNum(hi)})</button>
      <h2>History</h2>
      ${hist ? `<ul class="list">${hist}</ul>` : '<p class="empty">Cleared levels show up here.</p>'}
      <p class="fine">Any level number works — the game never runs out. Levels past your current one can be tried for practice and pay no rewards.</p>`,
  };
}

/* ------------------------------------------------------------------ daily */

function daily(app) {
  const s = app.save, today = app.today();
  const info = dailyInfo(today);
  const done = s.daily.done[today];
  const streak = P.dailyStreakNow(s, today);
  const days = P.recentDays(today, 28);
  const first = parseDate(days[0]);
  const lead = (new Date(Date.UTC(first.y, first.mo - 1, first.d)).getUTCDay() + 6) % 7; // Monday first
  const cal = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span class="cal-h">${d}</span>`).join('')
    + '<span></span>'.repeat(lead)
    + days.map((d) => {
      const rec = s.daily.done[d];
      return `<div class="cal-day ${rec ? 'done' : ''} ${d === today ? 'today' : ''}" title="${prettyDate(d)}${rec ? ` — ${rec.stars} stars` : ''}"><small>${parseDate(d).d}</small>${rec ? ICON.check : ''}</div>`;
    }).join('');
  return {
    title: 'Daily Puzzle',
    html: `${head('Daily Puzzle')}
      <div class="card daily-hero">
        <div class="dh-date">${prettyDate(today)}</div>
        <div class="chips">${info.mechanics.map((m) => `<span class="chip">${esc(mechLabel(m))}</span>`).join('')}<span class="chip">${info.spec.w}×${info.spec.h}</span></div>
        <p class="fine">Everyone who plays on ${prettyDate(today)} gets exactly this board.</p>
        ${done ? `<div class="center">${stars(done.stars)}<p class="fine">Cleared today — nicely done. Come back tomorrow for a new board.</p></div>` : ''}
        <button class="btn primary big" data-act="play-daily">${done ? 'Play again (practice)' : 'Play today\'s puzzle'}</button>
      </div>
      <div class="result-grid"><div><small>Streak</small><b>${streak}</b><em>${streak ? 'days in a row' : 'start one today'}</em></div><div><small>Best streak</small><b>${s.daily.best}</b><em>days</em></div></div>
      <h2>Last 4 weeks</h2>
      <div class="cal">${cal}</div>
      <p class="fine">Practice runs don't change your streak or pay rewards.</p>`,
  };
}

/* ------------------------------------------------------------------ run modes */

const RUN_INFO = {
  endless: { title: 'Endless', icon: ICON.infinity, blurb: 'Board after board, each a little bigger. You share one pool of 3 drops — a flawless board wins one back. Score is arrows × combo.' },
  timeattack: { title: 'Time Attack', icon: ICON.timer, blurb: 'Start with 90 seconds. Clearing a board adds 8 seconds; a bump costs 4. How many boards before the clock runs out?' },
};

function runmode(app, params) {
  const mode = params.mode;
  const info = RUN_INFO[mode];
  const s = app.save, rec = s[mode], board = s.boards[mode];
  const rows = board.map((e, i) => `<li><b>${fmtNum(e.score)}</b> <small>${plural(e.round, 'board')} · ${esc(e.date)}</small></li>`).join('');
  return {
    title: info.title,
    html: `${head(info.title)}
      <div class="card center"><div class="mode-hero">${info.icon}</div><p>${info.blurb}</p>
        <div class="result-grid"><div><small>Best score</small><b>${fmtNum(rec.best)}</b></div><div><small>Best boards</small><b>${rec.bestRound}</b></div></div>
        <button class="btn primary big" data-act="start-run" data-a="${mode}">Start</button></div>
      <h2>Leaderboard <small class="fine">· this device only</small></h2>
      ${rows ? `<ol class="board">${rows}</ol>` : '<p class="empty">No runs yet. Scores are saved on this device only — there is no online leaderboard.</p>'}`,
  };
}

function zen(app) {
  const s = app.save;
  const size = (id, label, sub) => `<button class="mode-card" data-act="start-zen" data-a="${id}"><span class="mc-ic">${ICON.leaf}</span><span class="mc-txt"><b>${label}</b><small>${sub}</small></span></button>`;
  return {
    title: 'Zen',
    html: `${head('Zen')}
      <div class="card center"><div class="mode-hero">${ICON.leaf}</div><p>No drops, no clock, no score. Bumps only wobble. Soft music, endless boards.</p>
        <p class="fine">${plural(s.zen.count, 'board')} cleared · Zen pays a few coins each, up to ${P.ZEN_DAILY_COIN_CAP} a day.</p></div>
      <div class="mode-list">${size('small', 'Pebble', 'A small, quick board')}${size('medium', 'Pond', 'A comfortable medium board')}${size('large', 'Lake', 'A big board — zoom and wander')}</div>`,
  };
}

/* ------------------------------------------------------------------ custom */

function custom(app, params) {
  const o = normalizeCustom(params.opts || app.save.custom.opts || DEFAULT_CUSTOM);
  const code = encodeCustom(o);
  const mechs = MECHS.map((m) => `<label class="check"><input type="checkbox" name="mech" value="${m}" ${o.mech.includes(m) ? 'checked' : ''}>${esc(mechLabel(m))}</label>`).join('');
  const shapes = SHAPES.map((x) => `<option value="${x}" ${o.shape === x ? 'selected' : ''}>${SHAPE_LABEL[x]}</option>`).join('');
  const slider = (name, label, min, max, val, unit = '') => `<label class="field">${label}<output id="o-${name}">${val}${unit}</output><input type="range" name="${name}" min="${min}" max="${max}" value="${val}"></label>`;
  return {
    title: 'Custom board',
    html: `${head('Custom board')}
      <form class="form card" data-form="custom" autocomplete="off">
        ${slider('w', 'Width', 3, 36, o.w)}${slider('h', 'Height', 3, 48, o.h)}
        ${slider('density', 'Density', 40, 98, o.density, '%')}${slider('lenMax', 'Longest arrow', 2, 12, o.lenMax)}
        <label class="field">Shape<select name="shape">${shapes}</select></label>
        <fieldset><legend>Mechanics</legend><div class="checks">${mechs}</div></fieldset>
        <label class="field">Seed
          <span class="seed-row"><input type="text" name="seed" value="${esc(o.seed)}" maxlength="24" autocapitalize="off" spellcheck="false"><button type="button" class="btn small" data-act="custom-dice" aria-label="Random seed">${ICON.sparkle}</button></span></label>
        <div class="field">Share code
          <span class="seed-row"><input type="text" name="code" id="custom-code" value="${esc(code)}" spellcheck="false" aria-label="Board code"><button type="button" class="btn small" data-act="custom-copy" aria-label="Copy code">${ICON.copy}</button><button type="button" class="btn small" data-act="custom-load">Load</button></span></div>
        <p class="form-error" id="custom-err" role="alert"></p>
        <p class="fine">The same code builds the same board on every device. Custom boards are for fun: they don't pay coins.</p>
        <button class="btn primary big" type="submit">Play this board</button>
      </form>`,
  };
}

/* ------------------------------------------------------------------ quests & achievements */

function quests(app, params) {
  const s = app.save;
  const tab = params.tab || 'quests';
  const qs = s.quests.list.map((q, i) => `<li class="card quest">
      <div class="row-top"><b>${esc(questText(q))}</b><span class="reward">${ICON.coin}${q.reward}</span></div>
      <div class="bar"><i style="width:${Math.round((q.progress / q.goal) * 100)}%"></i></div>
      <div class="row-top"><small>${q.progress}/${q.goal}</small>${q.claimed ? `<span class="chip">Claimed</span>` : q.done ? `<button class="btn primary small" data-act="claim-quest" data-a="${i}">Claim</button>` : ''}</div></li>`).join('');
  const got = Object.keys(s.achievements).length;
  const ach = ACHIEVEMENTS.map((a) => {
    const have = !!s.achievements[a.id], p = P.achievementProgress(s, a);
    return `<li class="row ach-row ${have ? 'got' : ''}"><span class="ach-ic">${ICON[a.icon] || ICON.star}</span><span class="grow"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>${have ? '' : `<span class="bar"><i style="width:${Math.round((p / a.goal) * 100)}%"></i></span>`}</span><span class="reward">${have ? ICON.check : ICON.coin}${have ? '' : a.reward}</span></li>`;
  }).join('');
  return {
    title: 'Quests',
    html: `${head('Quests')}
      <div class="tabs" role="tablist"><button class="tab ${tab === 'quests' ? 'on' : ''}" role="tab" data-act="quests-tab" data-a="quests">Daily quests</button><button class="tab ${tab === 'ach' ? 'on' : ''}" role="tab" data-act="quests-tab" data-a="ach">Achievements ${got}/${ACHIEVEMENTS.length}</button></div>
      ${tab === 'quests' ? `<ul class="list">${qs}</ul><p class="fine">New quests every day.</p>` : `<ul class="list">${ach}</ul>`}`,
  };
}

/* ------------------------------------------------------------------ shop */

function itemPreview(slot, it) {
  switch (slot) {
    case 'theme': return `<div class="item-prev theme-prev">${previewColors(it.id).map((c) => `<i style="background:${c}"></i>`).join('')}</div>`;
    case 'line': return `<div class="item-prev"><svg class="line-prev line-${it.id}" viewBox="0 0 90 50" aria-hidden="true"><path d="M8 38V16h54"/><path d="M62 8l14 8-14 8z" class="fillhead"/></svg></div>`;
    case 'head': {
      const shape = { triangle: '<path d="M70 25L46 12v26z"/>', chevron: '<path d="M46 12l24 13-24 13" fill="none" stroke-width="4"/>', dot: '<circle cx="62" cy="25" r="11"/>', diamond: '<path d="M72 25L58 11 44 25l14 14z"/>', leaf: '<path d="M44 25q12-20 28 0-16 20-28 0z"/>' }[it.id];
      return `<div class="item-prev"><svg class="head-prev" viewBox="0 0 90 50" aria-hidden="true"><path d="M8 25h40" class="stem"/>${shape}</svg></div>`;
    }
    case 'trail': return `<div class="item-prev"><div class="trail-prev trail-${it.id}"></div></div>`;
    case 'bg': return `<div class="item-prev bg-prev bg-${it.id}"></div>`;
    default: return '';
  }
}

function shop(app, params) {
  const s = app.save;
  const slot = SLOTS.includes(params.slot) ? params.slot : 'theme';
  const tabs = SLOTS.map((x) => `<button class="tab ${x === slot ? 'on' : ''}" role="tab" data-act="shop-tab" data-a="${x}">${esc(SLOT_LABEL[x].split(' ')[0])}</button>`).join('');
  const cat = P.shopCatalog(s).find((c) => c.slot === slot);
  const items = cat.items.map((it) => `<div class="item ${it.equipped ? 'on' : ''}">
      ${itemPreview(slot, it)}<div class="item-name">${esc(it.name)}</div><small class="fine">${esc(it.blurb)}</small>
      ${it.equipped ? `<div class="equipped">${ICON.check} Equipped</div>` : it.owned ? `<button class="btn small" data-act="equip" data-a="${slot}" data-b="${it.id}">Equip</button>` : `<button class="btn primary small" data-act="buy" data-a="${slot}" data-b="${it.id}" ${s.coins < it.cost ? 'aria-disabled="true"' : ''}>${ICON.coin} ${it.cost}</button>`}
    </div>`).join('');
  return {
    title: 'Shop',
    html: `${head('Shop', pills(app))}
      <div class="tabs scroll" role="tablist">${tabs}</div>
      <h2>${esc(SLOT_LABEL[slot])}</h2>
      <div class="item-grid">${items}</div>
      <div class="card"><h2>Hint bulbs</h2><p class="fine">You have ${s.bulbs}. One bulb comes back every ${P.BULB_MS / 60000} minutes (up to ${P.BULB_CAP}), and the daily gift adds more.</p>
        <button class="btn" data-act="buy-bulb" ${s.coins < P.BULB_PRICE ? 'aria-disabled="true"' : ''}>${ICON.bulb} Buy a bulb · ${ICON.coin} ${P.BULB_PRICE}</button></div>
      <p class="fine">Everything here is cosmetic — nothing in the shop makes levels easier. There are no ads and no real-money purchases.</p>`,
  };
}

/* ------------------------------------------------------------------ stats */

function stats(app) {
  const s = app.save, st = s.stats;
  const stat = (k, v) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`;
  const lb = (key, title) => {
    const rows = s.boards[key].map((e) => `<li><b>${fmtNum(e.score)}</b> <small>${plural(e.round, 'board')} · ${esc(e.date)}</small></li>`).join('');
    return `<h2>${title} <small class="fine">· this device only</small></h2>${rows ? `<ol class="board">${rows}</ol>` : '<p class="empty">No runs yet.</p>'}`;
  };
  const charms = CHARMS.map((c) => `<div class="relic ${s.charms.includes(c.id) ? 'got' : ''}" title="${esc(c.name)}"><span style="color:hsl(${c.hue} 65% 52%)">${s.charms.includes(c.id) ? '✦' : '·'}</span><small>${s.charms.includes(c.id) ? esc(c.name) : '???'}</small></div>`).join('');
  return {
    title: 'Stats',
    html: `${head('Stats')}
      <div class="card profile"><div class="avatar">${mark}</div><div><b>Unspooler</b><small>Level ${fmtNum(s.adventure.highest)} · ${fmtNum(st.stars)} stars</small><small>Playing since ${new Date(s.created).toLocaleDateString()}</small></div></div>
      <div class="card"><div class="stats-grid">
        ${stat('Levels cleared', fmtNum(st.wins))}${stat('Arrows slid out', fmtNum(st.arrows))}${stat('Flawless wins', fmtNum(st.flawless))}${stat('Bosses beaten', fmtNum(st.bossWins))}
        ${stat('Best combo', `×${st.bestCombo}`)}${stat('Gems collected', fmtNum(st.gems))}${stat('Bumps', fmtNum(st.bumps || 0))}${stat('Hints used', fmtNum(st.hints))}
        ${stat('Daily streak', `${P.dailyStreakNow(s, app.today())} (best ${s.daily.best})`)}${stat('Coins earned', fmtNum(st.coinsEarned))}${stat('Endless best', fmtNum(s.endless.best))}${stat('Time Attack best', fmtNum(s.timeattack.best))}
        ${stat('Play time', st.playSeconds >= 3600 ? `${Math.floor(st.playSeconds / 3600)}h ${Math.floor((st.playSeconds % 3600) / 60)}m` : fmtTime(st.playSeconds))}${stat('Achievements', `${Object.keys(s.achievements).length}/${ACHIEVEMENTS.length}`)}
      </div></div>
      <h2>Charms</h2><p class="fine">Every boss level (10, 20, 30…) drops a charm the first time you beat it.</p>
      <div class="relic-grid">${charms}</div>
      ${lb('endless', 'Endless leaderboard')}${lb('timeattack', 'Time Attack leaderboard')}`,
  };
}

/* ------------------------------------------------------------------ settings */

function settings(app) {
  const s = app.save.settings;
  const sw = (key, label, sub = '') => `<label class="setting"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input class="switch" type="checkbox" data-set="${key}" ${s[key] ? 'checked' : ''}></label>`;
  const sel = (key, label, opts, sub = '') => `<label class="setting"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><select data-set="${key}" data-str="1">${opts.map(([v, t]) => `<option value="${v}" ${s[key] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const rng = (key, label) => `<label class="setting"><span>${label}</span><input type="range" min="0" max="1" step="0.05" value="${s[key]}" data-set="${key}" data-num="1" aria-label="${label}"></label>`;
  return {
    title: 'Settings',
    html: `${head('Settings')}
      <div class="card"><h2>Sound</h2>${rng('music', 'Music')}${rng('sfx', 'Sound effects')}${sw('mute', 'Mute everything')}${sw('haptics', 'Vibration', 'On devices that support it')}</div>
      <div class="card"><h2>Look &amp; accessibility</h2>
        ${sel('dark', 'Dark mode', [['auto', 'Automatic'], ['off', 'Light'], ['on', 'Dark']])}
        ${sel('reduceMotion', 'Reduce motion', [['auto', 'Automatic'], ['off', 'Off'], ['on', 'On']], 'Calmer animations')}
        ${sw('patterns', 'Colour-blind patterns', 'Dashes and numbers on colour-coded arrows')}
        ${sw('showTimer', 'Show play time')}
        <button class="btn" data-go="shop">Themes &amp; styles ${ICON.back}</button>
        <p class="fine">The "Clarity" theme (free) uses a colour-blind-safe palette.</p></div>
      <div class="card"><h2>Optional extras</h2>
        ${sw('hintAssist', 'Coach marks', 'Short tips on early levels')}
        <label class="setting"><span>Rewarded ads<small>${app.adsAvailable() ? 'Watch an optional ad for a hint bulb' : 'Off — no ad provider is bundled with this build'}</small></span><input class="switch" type="checkbox" data-set="ads" ${s.ads ? 'checked' : ''} ${app.adsAvailable() ? '' : 'disabled'}></label></div>
      <div class="card"><h2>Your data</h2><p class="fine">Progress is saved on this device only.</p>
        <div class="btn-row"><button class="btn small" data-act="export">${ICON.download} Export</button><button class="btn small" data-act="import">${ICON.upload} Import</button><button class="btn small danger" data-act="reset">Reset</button></div>
        ${app.canInstall ? `<button class="btn" data-act="install">Install the app</button>` : ''}</div>
      <p class="fine center">Unspool v${esc(app.version)} · made without ads or tracking</p>`,
  };
}

/* ------------------------------------------------------------------ how to play */

function howto() {
  const intro = Object.fromEntries(Object.entries(INTRO_LEVEL).map(([k, v]) => [k, v]));
  const card = (id) => {
    const t = TUTORIALS[id];
    const lvl = intro[id] ? `<span class="chip">from level ${intro[id]}</span>` : '';
    return `<article class="card tut"><h2>${esc(t.title)} ${lvl}</h2>${illustration(id)}<p>${esc(t.text)}</p></article>`;
  };
  return {
    title: 'How to play',
    html: `${head('How to play')}
      <div class="card"><h2>The idea</h2><p>Every thread on the board points somewhere. Tap one and it slides out the way it points — as long as nothing is in its path. Clear them all to win and watch the golden star streak by.</p>
        <p><b>Stars:</b> no mistakes and at most one hint is ⭐⭐⭐. <b>Drops:</b> a bump costs a drop; at zero you lose the level. <b>Combo:</b> quick successive slides build a combo for bonus coins.</p>
        <p class="fine">Keyboard: arrow keys select an arrow · Enter slides it · + / − zoom · 0 fits the board · Shift+arrows pan · H hint · P pause.</p></div>
      ${ORDER.map(card).join('')}
      <div class="card"><h2>Modes</h2><p><b>Adventure</b> — endless numbered levels, every 10th a boss. <b>Daily</b> — one shared board a day. <b>Endless</b> — share 3 drops across ever-bigger boards. <b>Time Attack</b> — beat the clock. <b>Zen</b> — calm and free. <b>Custom</b> — build a board and share its code.</p></div>`,
  };
}

export const screens = { home, levels, daily, endless: (a) => runmode(a, { mode: 'endless' }), timeattack: (a) => runmode(a, { mode: 'timeattack' }), zen, custom, quests, shop, stats, settings, howto };
export { dayDiff, addDays, localDate, normalizeLevel, SHOP };
