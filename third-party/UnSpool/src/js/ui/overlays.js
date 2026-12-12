// Modal dialogs: tutorials, level results, failure, pause, look picker, gifts, confirmations.

import { esc, ICON, stars, fmtTime, fmtNum, plural } from './dom.js';
import { TUTORIALS, illustration } from './tutorials.js';
import { palette, previewColors, themeName } from '../view/themes.js';
import { SHOP, ACHIEVEMENTS, CHARMS } from '../game/catalog.js';
import { CONTINUE_PRICE, BULB_PRICE, BULB_CAP, bulbCountdown, giftFor } from '../game/progression.js';

export function tutorial(id, { last = true } = {}) {
  const t = TUTORIALS[id];
  if (!t) return '';
  return `<div class="tutorial"><div class="tut-ic">${ICON[t.icon] || ICON.info}</div><h2>${esc(t.title)}</h2>${illustration(id)}<p>${esc(t.text)}</p>
    <div class="stack"><button class="btn primary big" data-act="modal-close" autofocus>${last ? 'Got it' : 'Next'}</button></div></div>`;
}

const REWARD_LABEL = {
  clear: 'Level cleared', stars: 'Star bonus', flawless: 'Flawless', combo: 'Combo bonus', gems: 'Gems', replay: 'Replay', streak: 'Streak bonus', zen: 'Zen',
};

/** Level complete. r = finishLevel() result, c = context { info, session, seconds, hasNext, nextLabel } */
export function complete(r, c) {
  const s = c.session;
  const label = c.info.mode === 'adventure' ? `Level ${fmtNum(c.info.level)}` : c.info.name;
  const rows = r.parts.map((p, i) => `<li style="--i:${i}"><span>${esc(REWARD_LABEL[p.key] || p.key)}</span><b>+${p.amount}</b></li>`).join('');
  const charm = r.charm !== null && r.charm !== undefined ? `<div class="relic-found"><span style="color:hsl(${CHARMS[r.charm].hue} 65% 52%)">✦</span><div><b>New charm: ${esc(CHARMS[r.charm].name)}</b><small>Added to your collection</small></div></div>` : '';
  const ach = r.achievements.map((a) => `<li class="ach-new"><span>${ICON[a.icon] || ICON.star}</span><span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><b>+${a.reward}</b></li>`).join('');
  const note = r.skipped ? '<p class="fine">Practice level — beat your current level to progress.</p>' : r.practice && r.parts.length === 0 ? '<p class="fine">Practice run — no rewards.</p>' : '';
  const showStars = c.info.mode !== 'zen';
  return `<div class="complete"><div class="halo"></div>
    <h2>${r.bossWin ? 'Boss cleared!' : c.info.mode === 'zen' ? 'Peaceful.' : 'Unspooled!'}</h2><p class="fine">${esc(label)}</p>
    ${showStars ? `<div class="big-stars" role="img" aria-label="${r.stars} of 3 stars">${[0, 1, 2].map((i) => `<span class="bs ${i < r.stars ? 'on' : ''}" style="--d:${0.25 + i * 0.28}s">${ICON.star}</span>`).join('')}</div>` : ''}
    <div class="result-grid">
      <div><small>Arrows</small><b>${s.cleared}</b><em>${plural(s.moves, 'slide')}</em></div>
      <div><small>Drops lost</small><b>${s.mistakes}</b><em>${s.hintsUsed ? plural(s.hintsUsed, 'hint') : 'no hints'}</em></div>
      <div><small>Time</small><b>${fmtTime(c.seconds)}</b><em></em></div>
      <div><small>Best combo</small><b>×${s.bestCombo}</b><em>${s.gems ? plural(s.gems, 'gem') : ''}</em></div>
    </div>
    ${r.flawless && showStars ? '<div class="flag">Flawless — no drops lost, no hints!</div>' : ''}
    ${rows ? `<ul class="rewards">${rows}</ul><div class="total">${ICON.coin} +${r.coins}</div>` : ''}${note}${charm}
    ${ach ? `<ul class="rewards ach-list">${ach}</ul>` : ''}
    <div class="stack">
      ${c.hasNext ? `<button class="btn primary big" data-act="next" autofocus>${esc(c.nextLabel || 'Next')}</button>` : ''}
      <div class="btn-row"><button class="btn" data-act="replay">${ICON.restart} Replay</button><button class="btn" data-act="quit">${ICON.home} Menu</button></div>
    </div></div>`;
}

/** Out of drops / out of time. */
export function failed(reason, c) {
  const time = reason === 'time';
  const canContinue = c.coins >= CONTINUE_PRICE;
  return `<div class="failed"><div class="fail-ic">${time ? ICON.timer : ICON.drop}</div>
    <h2>${time ? 'Time\'s up' : 'Out of drops'}</h2>
    <p>${time ? 'The clock ran out.' : 'Too many bumps.'} ${c.cleared ? `You slid out ${c.cleared} of ${c.total} arrows.` : ''}</p>
    <div class="stack">
      ${c.canContinue ? `<button class="btn primary big" data-act="continue" ${canContinue ? '' : 'aria-disabled="true"'}>${ICON.coin} ${CONTINUE_PRICE} — ${time ? '+20 seconds' : '+3 drops'}</button>` : ''}
      ${c.adReady ? `<button class="btn" data-act="continue-ad">Watch an ad for ${time ? '+20 seconds' : '+3 drops'}</button>` : ''}
      <button class="btn ${c.canContinue ? '' : 'primary big'}" data-act="replay" ${c.canContinue ? '' : 'autofocus'}>${ICON.restart} Try again</button>
      <button class="btn" data-act="quit">${ICON.home} Menu</button>
    </div></div>`;
}

export function runOver(run, r, c) {
  return `<div class="complete"><div class="halo"></div><h2>${r.newBest ? 'New best!' : 'Run over'}</h2>
    <div class="score-big">${fmtNum(run.score)}</div>
    <div class="result-grid"><div><small>Boards</small><b>${run.boards}</b></div><div><small>Arrows</small><b>${fmtNum(run.arrows)}</b></div></div>
    ${r.rank ? `<p class="flag">#${r.rank} on this device's leaderboard</p>` : ''}
    ${r.coins ? `<div class="total">${ICON.coin} +${r.coins}</div>` : ''}
    ${r.achievements.map((a) => `<ul class="rewards ach-list"><li class="ach-new"><span>${ICON[a.icon] || ICON.star}</span><span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><b>+${a.reward}</b></li></ul>`).join('')}
    <div class="stack"><button class="btn primary big" data-act="run-again" autofocus>Play again</button><button class="btn" data-act="quit">${ICON.home} Menu</button></div></div>`;
}

export function pause(c) {
  const st = c.settings;
  return `<div class="pause"><h2>Paused</h2><p class="fine">${esc(c.label)}</p>
    <div class="stack"><button class="btn primary big" data-act="modal-close" autofocus>${ICON.play} Resume</button>
    <div class="btn-row"><button class="btn" data-act="replay">${ICON.restart} Restart</button><button class="btn" data-act="quit">${ICON.home} Quit</button></div></div>
    <div class="pause-sliders">
      <label class="setting"><span>Music</span><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-set="music" data-num="1" aria-label="Music volume"></label>
      <label class="setting"><span>Effects</span><input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-set="sfx" data-num="1" aria-label="Effects volume"></label>
      <label class="setting"><span>Mute</span><input class="switch" type="checkbox" data-set="mute" ${st.mute ? 'checked' : ''}></label>
      <label class="setting"><span>Vibration</span><input class="switch" type="checkbox" data-set="haptics" ${st.haptics ? 'checked' : ''}></label>
    </div><button class="btn small" data-act="howto-in-game">${ICON.help} How to play</button></div>`;
}

export function look(c) {
  const themes = SHOP.theme.filter((t) => c.save.inv.theme.includes(t.id));
  const st = c.save.settings;
  return `<div class="look"><h2>Colours</h2>
    <div class="theme-list">${themes.map((t) => `<button class="theme-opt ${c.save.equip.theme === t.id ? 'on' : ''}" data-act="set-theme" data-a="${t.id}" aria-pressed="${c.save.equip.theme === t.id}">
      <span class="swatch">${previewColors(t.id).map((x) => `<i style="background:${x}"></i>`).join('')}</span><span>${esc(t.name)}</span></button>`).join('')}</div>
    <label class="setting"><span>Dark mode</span><select data-set="dark" data-str="1"><option value="auto" ${st.dark === 'auto' ? 'selected' : ''}>Automatic</option><option value="off" ${st.dark === 'off' ? 'selected' : ''}>Light</option><option value="on" ${st.dark === 'on' ? 'selected' : ''}>Dark</option></select></label>
    <label class="setting"><span>Colour-blind patterns</span><input class="switch" type="checkbox" data-set="patterns" ${st.patterns ? 'checked' : ''}></label>
    <p class="fine">More themes, line styles and trails are in the shop.</p>
    <div class="stack"><button class="btn primary" data-act="modal-close" autofocus>Done</button></div></div>`;
}

export function gift(g, streak) {
  return `<div class="gift"><div class="gift-ic">${ICON.gift}</div><h2>Daily gift!</h2><p>Day ${streak} of your streak.</p>
    <div class="total">${ICON.coin} +${g.coins}</div><div class="total small">${ICON.bulb} +${g.bulbs}</div>
    <p class="fine">Come back tomorrow for ${giftFor(streak + 1).coins} coins${(streak + 1) % 7 === 0 ? ' and two bulbs' : ''}.</p>
    <div class="stack"><button class="btn primary big" data-act="modal-close" autofocus>Thanks!</button></div></div>`;
}

export function confirm(title, text, yes = 'Yes', danger = false) {
  return `<div><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="stack"><button class="btn ${danger ? 'danger' : 'primary'} big" data-act="confirm-yes">${esc(yes)}</button><button class="btn" data-act="modal-close" autofocus>Cancel</button></div></div>`;
}

export function noBulbs(c) {
  const cd = c.countdown;
  return `<div><div class="tut-ic">${ICON.bulb}</div><h2>Out of hint bulbs</h2>
    <p>${cd ? `The next bulb is ready in ${fmtTime(cd / 1000)}.` : 'Bulbs refill over time.'} You can also grab one with coins.</p>
    <div class="stack"><button class="btn primary big" data-act="buy-bulb-play" ${c.coins >= BULB_PRICE ? '' : 'aria-disabled="true"'}>${ICON.coin} ${BULB_PRICE} — buy a bulb</button>
    ${c.adReady ? '<button class="btn" data-act="bulb-ad">Watch an ad for a bulb</button>' : ''}
    <button class="btn" data-act="modal-close" autofocus>Not now</button></div></div>`;
}

export function textbox(title, text, { readonly = true, action = '', actionLabel = '' } = {}) {
  return `<div class="textbox"><h2>${esc(title)}</h2><textarea id="textbox" rows="8" ${readonly ? 'readonly' : ''} spellcheck="false" aria-label="${esc(title)}">${esc(text)}</textarea>
    <p class="form-error" id="textbox-err" role="alert"></p>
    <div class="stack">${action ? `<button class="btn primary" data-act="${action}">${esc(actionLabel)}</button>` : ''}<button class="btn" data-act="modal-close">Close</button></div></div>`;
}

export function loading(text = 'Building your board…') {
  return `<div class="loading"><div class="spinner" aria-hidden="true"></div><p>${esc(text)}</p></div>`;
}

export function bossIntro(info) {
  return `<div><div class="tut-ic">${ICON.trophy}</div><h2>Boss level</h2><p><b>${esc(info.name)}</b></p><p>A bigger, trickier board — and a charm if you clear it.</p>
    <div class="stack"><button class="btn primary big" data-act="modal-close" autofocus>Bring it on</button></div></div>`;
}
void ACHIEVEMENTS; void palette; void themeName; void BULB_CAP; void bulbCountdown; void stars;
