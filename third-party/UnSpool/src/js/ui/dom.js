// Tiny DOM helpers: escaping, icons, toasts, accessible modals.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICON = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  play: svg('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
  restart: svg('<path d="M4 4v6h6"/><path d="M5.5 15a8 8 0 100-6L4 10"/>'),
  bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0012 3z" fill="currentColor" fill-opacity=".18"/>'),
  drop: svg('<path d="M12 3c3 4 6 6.5 6 10a6 6 0 01-12 0c0-3.5 3-6 6-10z" fill="currentColor"/>'),
  dropO: svg('<path d="M12 3c3 4 6 6.5 6 10a6 6 0 01-12 0c0-3.5 3-6 6-10z"/>'),
  hex: svg('<path d="M12 2.8l7.8 4.5v9.4L12 21.2l-7.8-4.5V7.3z"/><circle cx="12" cy="12" r="2.6"/>'),
  paletteA: svg('<path d="M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s-.2-2.5 1.5-2.5H17a4 4 0 004-4A9 9 0 0012 3z"/><path d="M9.2 15.2L12 8.6l2.8 6.6M10.3 13h3.4" stroke-width="1.6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
  coin: svg('<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".2"/><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4"/>'),
  star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/>'),
  starO: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  shoot: svg('<path d="M3 4l11 7M2 9l8 5M7 3l6 4" opacity=".6"/><path d="M17 9l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.7 1.4.5-3L12.6 12l3-.4z" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 118 0v3"/>'),
  key: svg('<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v4M15 12v3"/>'),
  trophy: svg('<path d="M8 4h8v6a4 4 0 01-8 0z"/><path d="M8 6H4v2a4 4 0 004 4M16 6h4v2a4 4 0 01-4 4M12 14v4M8 21h8"/>'),
  bag: svg('<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 016 0"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'),
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  levels: svg('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>'),
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" fill-opacity=".2"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>'),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" fill-opacity=".2"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 115 0c0 1.7-2.5 2-2.5 4M12 17h.01"/>'),
  download: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  upload: svg('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'),
  skip: svg('<path d="M5 5l9 7-9 7zM17 5v14"/>'),
  home: svg('<path d="M4 11l8-7 8 7v9H4z"/>'),
  sparkle: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor"/>'),
  fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  gift: svg('<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>'),
  flame: svg('<path d="M12 3c1 3 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" fill="currentColor" fill-opacity=".2"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>'),
  infinity: svg('<path d="M7 8c-3 0-4 2-4 4s1 4 4 4c4 0 6-8 10-8 3 0 4 2 4 4s-1 4-4 4c-4 0-6-8-10-8z"/>'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 13V8M9 2h6"/>'),
  leaf: svg('<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15z" fill="currentColor" fill-opacity=".15"/><path d="M5 19c3-5 6-8 10-10"/>'),
  wrench: svg('<path d="M14.5 6.5a4 4 0 005 5l-9 9a2.1 2.1 0 01-3-3z"/><path d="M14.5 6.5a4 4 0 015-3l-2.5 2.5 1 2 2 1 2.5-2.5a4 4 0 01-3 5"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  stone: svg('<rect x="5" y="5" width="14" height="14" rx="4" fill="currentColor" fill-opacity=".2"/>'),
  portal: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7a5 5 0 105 5"/>'),
  twin: svg('<circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/>'),
  bomb: svg('<circle cx="11" cy="14" r="6" fill="currentColor" fill-opacity=".25"/><path d="M15 9l3-3M17 4l1 1M19 7l1 1"/>'),
  shield: svg('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>'),
};

export function stars(n, total = 3) {
  let out = '';
  for (let i = 0; i < total; i++) out += `<span class="star ${i < n ? 'on' : ''}">${i < n ? ICON.star : ICON.starO}</span>`;
  return `<span class="stars" aria-label="${n} of ${total} stars">${out}</span>`;
}

/* ------------------------------------------------------------------ toasts */
export function toast(message, { kind = 'info', ms = 2600, icon = '' } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `${icon ? `<span class="toast-icon">${icon}</span>` : ''}<span>${esc(message)}</span>`;
  root.appendChild(el);
  while (root.children.length > 3) root.removeChild(root.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}

export function announce(msg) {
  const el = document.getElementById('sr-live');
  if (el) el.textContent = msg;
}

/* ------------------------------------------------------------------ modals */
const stack = [];

export const modal = {
  /** Open a dialog. Returns { el, close }. */
  open(html, { dismiss = true, className = '', onClose = null, label = '' } = {}) {
    const root = document.getElementById('modal-root');
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `<div class="modal ${className}" role="dialog" aria-modal="true" ${label ? `aria-label="${esc(label)}"` : ''} tabindex="-1">${html}</div>`;
    const el = back.firstElementChild;
    const prevFocus = document.activeElement;
    const handle = {
      el, back,
      close(result) {
        const i = stack.indexOf(handle);
        if (i >= 0) stack.splice(i, 1);
        back.classList.add('out');
        setTimeout(() => back.remove(), 160);
        try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
        if (onClose) onClose(result);
      },
      dismiss,
    };
    back.addEventListener('pointerdown', (e) => { if (e.target === back && dismiss) handle.close('backdrop'); });
    root.appendChild(back);
    stack.push(handle);
    const first = el.querySelector('[autofocus], .btn.primary, button, input, select') || el;
    requestAnimationFrame(() => { try { first.focus({ preventScroll: true }); } catch { /* ignore */ } });
    return handle;
  },
  top() { return stack[stack.length - 1] || null; },
  isOpen() { return stack.length > 0; },
  closeAll() { while (stack.length) stack[stack.length - 1].close('all'); },
};

document.addEventListener('keydown', (e) => {
  const top = modal.top();
  if (!top) return;
  if (e.key === 'Escape' && top.dismiss) { e.preventDefault(); e.stopPropagation(); top.close('escape'); return; }
  if (e.key === 'Tab') {
    const f = Array.from(top.el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.disabled && x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}, true);

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const fmtNum = (n) => Math.floor(n).toLocaleString('en-US');
