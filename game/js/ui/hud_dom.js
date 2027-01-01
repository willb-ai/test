// DOM helpers, key caps, glyphs, and the UI clock. Shared by hud, dialogue, cards and touch (menus may use them too).
import { G } from '../core/ctx.js';
import { BINDINGS } from '../core/input.js';
import { raguly } from './hud_ink.js';
/** el('div.a.b', {attrs|onclick|style}, ...kids) */
export function el(sel, at, ...kids) {
  if (at && (at.nodeType || typeof at !== 'object' || Array.isArray(at))) { kids.unshift(at); at = null; }
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (at) for (const k in at) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') for (const s in v) s[0] === '-' ? e.style.setProperty(s, v[s]) : e.style[s] = v[s]; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
export const svg = (vb, inner, cls = '') => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`; return t.content.firstChild; };
/** set text only when it changed */
export const put = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
export const poly = p => p.map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' ');
/** one ragged limb of the Cross of Burgundy as an SVG polygon string */
export const stave = (len, w, n, vertical = false, stub = .75) => poly(vertical ? raguly(w * 1.6, len, w * 1.6, 0, w, { n, stub }) : raguly(0, w * 1.6, len, w * 1.6, w, { n, stub }));
const P = d => `<path d="${d}"/>`, S = (d, w = 1.7) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const CROSS = 'M10.4 2.2C11 3.2 13 3.2 13.6 2.2L13.2 8.1 18.9 7.7C18.1 8.5 18.1 10.3 18.9 11.1L13.2 10.7 13.8 21.6C13.1 20.8 10.9 20.8 10.2 21.6L10.8 10.7 5.1 11.1C5.9 10.3 5.9 8.5 5.1 7.7L10.8 8.1Z';
const ICON = {
  cross: P(CROSS), coin: S('M12 3.5a8.5 8.5 0 1 0 .01 0M12 7.2v9.6M8.6 9.2h6.8M9.6 14.8h4.8', 1.5), quill: S('M20 3.5C12 4.5 7.5 9.5 6 17.5M20 3.5c-.4 6-4 10.5-11 11.5M4.5 20.5L6 17.5M12 9.5l-1.2 5', 1.5), laurel: S('M8 20C3.5 16 3.5 8.5 7.5 4M16 20c4.5-4 4.5-11.5.5-16M5.2 15c1.8-.4 2.8-1.4 3.2-3M4.8 10.5c1.8 0 3-.8 3.6-2.4M18.8 15c-1.8-.4-2.8-1.4-3.2-3M19.2 10.5c-1.8 0-3-.8-3.6-2.4', 1.5), sun: S('M12 7.6a4.4 4.4 0 1 0 .01 0M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8', 1.5), bread: S('M4 14c0-5 3.5-8 8-8s8 3 8 8c0 2.5-3 4-8 4s-8-1.5-8-4M8.5 9.5l1.5 3M12 8.5l1.5 3M15.5 9.5l1 2.5', 1.5), horse: S('M5.5 20.5c-.5-5 1-8.5 4-10.5L8.5 5l3 1.8c4-.3 6.5 2.7 8 7.2l-2.5 2-3.5-2.5c-.5 2.5.5 4 1.5 7M14.5 9.8v.1', 1.5), eye: S('M2.5 12C5 8 8.5 6 12 6s7 2 9.5 6c-2.5 4-6 6-9.5 6s-7-2-9.5-6M12 9.2a2.8 2.8 0 1 0 .01 0', 1.5), khipu: S('M3 6.5c6-2 12-2 18 0M6 6v11M10 5.3v14M14 5.3v10M18 6v12M5 10h2M5 13h2M9 11.5h2M9 15h2M13 9.5h2M17 12h2M17 14.5h2', 1.5), dot: P('M12 8l4 4-4 4-4-4z'),
  sword: S('M19.5 4.5L9 15M6 13l5 5M8.5 15.5L4 20M19.5 4.5l-.6 3.6L10.8 16.2M19.5 4.5l-3.6.6L7.8 13.2', 1.5), heavy: S('M12 2.5v12.5M9.8 4.5L12 2.5l2.2 2v10.5H9.8zM7 15h10M12 15v5M10.5 21h3', 1.5), jump: S('M5 15l7-8 7 8', 2), dodge: S('M4 7l6 5-6 5M12 7l6 5-6 5', 2), block: S('M12 3.5a8.5 8.5 0 1 0 .01 0M12 9.8a2.2 2.2 0 1 0 .01 0', 1.6), aim: S('M12 5a7 7 0 1 0 .01 0M12 2v5M12 17v5M2 12h5M17 12h5', 1.6), lock: S('M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4M12 11.5v1', 1.8), pause: S('M8.5 6v12M15.5 6v12', 2.4), book: S('M12 6C9.5 4.3 6.5 4 3.5 4.5v13.5c3-.5 6-.2 8.5 1.5 2.5-1.7 5.5-2 8.5-1.5V4.5C17.5 4 14.5 4.3 12 6zM12 6v13.5', 1.5),
};
export const icon = (n, cls = 'ic') => svg('0 0 24 24', ICON[n] || ICON.dot, cls);
// ---- key caps that follow whatever is in the player's hands
const KEY = { Space: 'Space', ControlLeft: 'Ctrl', ShiftLeft: 'Shift', ShiftRight: 'Shift', Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Escape: 'Esc', Enter: 'Enter', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const PAD = { jump: 'A', dodge: 'B', light: 'X', heavy: 'Y', aim: 'LT', sprint: 'L3', block: 'LB', lock: 'R3', interact: 'RB', heal: '↓', mount: '↑', ally1: '←', ally2: '→', map: 'View', pause: 'Menu', skip: 'A', move: 'LS', look: 'RS', santiago: 'LB+Y' };
const TOUCH = { jump: 'jump', dodge: 'dodge', light: 'sword', heavy: 'heavy', block: 'block', aim: 'aim', lock: 'lock', mount: 'horse', codex: 'book', pause: 'pause', santiago: 'cross' };
export const device = () => G.input?.device || 'kbm';
export function keyText(a) { if (device() === 'pad') return PAD[a] || ''; if (a === 'move') return 'WASD'; if (a === 'look') return 'Mouse'; if (a === 'santiago') return 'G'; const c = BINDINGS[a]?.[0]; return !c ? '' : KEY[c] || c.replace(/^Key|^Digit/, ''); }
/** a key cap element for an action, for the device in use */
export function cap(a) { if (device() === 'touch') return TOUCH[a] ? el('kbd.cap.round', icon(TOUCH[a])) : el('kbd.cap.round', icon('dot')); const t = keyText(a); return el('kbd.cap' + (device() === 'pad' && /^[ABXY]$/.test(t) ? '.pad.b' + t : t.length > 1 ? '.wide' : ''), t); }
/** "Hold {block}. Strike with {light}." -> nodes with key caps */
export const fmt = t => String(t ?? '').split(/(\{[a-z0-9]+\})/).filter(Boolean).map(s => s[0] === '{' ? cap(s.slice(1, -1)) : s);
// ---- time that belongs to the page, stepped by ui.update so headless runs stay deterministic
export function createClock() {
  const T = new Set(); return {
    after(s, fn, tag) { const t = { s, fn, tag }; T.add(t); return () => T.delete(t); }, wait(s, tag) { return new Promise(r => this.after(s, r, tag)); },
    update(dt) { for (const t of [...T]) if ((t.s -= dt) <= 0) { T.delete(t); try { t.fn(); } catch (e) { console.error('ui timer', e); } } }, clear(tag) { for (const t of [...T]) if (!tag || t.tag === tag) T.delete(t); },
  };
}
export const clock = createClock();
export const auto = () => !!G.test?.auto;
export const sfx = (id, o) => G.audio?.sfx?.(id, o);
// ---- who has the buttons. Top of the stack gets confirm / back / move(dx,dy) / num(n)
const stack = []; let held = 0, hx = 0, hy = 0;
export const focus = {
  get active() { return stack.length > 0; }, get top() { return stack[stack.length - 1]; },
  /** h: {confirm(), back(), move(dx,dy), num(n), grace}. returns release() */
  push(h) { h.age = 0; stack.push(h); return () => { const i = stack.indexOf(h); if (i >= 0) stack.splice(i, 1); }; },
  clear() { stack.length = 0; },
  update(dt) {
    const h = stack[stack.length - 1], I = G.input; if (!h || !I) { held = 0; hx = hy = 0; return; } h.age += dt; if (h.age < (h.grace ?? .12)) return;
    const ok = ['skip', 'interact', 'jump'].filter(a => I.pressed(a)); if (I.pressed('light') && (device() !== 'kbm' || h.canvasClick)) ok.push('light'); const back = ['pause', 'dodge'].filter(a => I.pressed(a)); [...ok, ...back].forEach(a => I.consume(a));
    if (ok.length) return h.confirm?.(); if (back.length) return h.back?.(back[0]);
    const x = I.down('right') || I.move.x > .55 ? 1 : I.down('left') || I.move.x < -.55 ? -1 : 0, y = I.down('down') || I.move.y < -.55 ? 1 : I.down('up') || I.move.y > .55 ? -1 : 0; if (x !== hx || y !== hy) { hx = x; hy = y; held = 0; if (x || y) h.move?.(x, y); } else if (x || y) { held += dt; if (held > .36) { held -= .11; h.move?.(x, y); } }
    for (let n = 1; n <= 4; n++) if (I.pressed('ally' + n) && device() === 'kbm') { I.consume('ally' + n); h.num?.(n); }
  },
};
