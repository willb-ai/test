// Shared bones of every menu: stylesheet, element helper, one focus manager for keyboard / mouse / pad / touch, and small controls.
import { G, on, clamp } from '../core/ctx.js';
let sheet = null;
/** css/menus.css, once. Resolves when applied. */
export function menusCss() {
  if (sheet) return sheet; return sheet = new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/menus.css', import.meta.url).href; l.onload = l.onerror = () => r(); document.head.append(l); });
}
menusCss();
/** h('button.m-item', {attrs|on*}, ...children) */
export function h(sel, at = {}, ...kids) {
  if (at && (at.nodeType || typeof at !== 'object' || Array.isArray(at))) { kids.unshift(at); at = {}; }
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const k in at || {}) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
export const sfx = (id, o) => { try { G.audio?.sfx?.(id, o); } catch { } };
export const roman = n => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n] || String(n + 1);

// ------------------------------------------------------------------------------------------------ focus
// One stack; only the top entry hears anything. Focusables carry data-f. Arrow keys pick the nearest one in that direction.
const stack = []; let pads = new Map(), rafId = 0, lastPad = 0;
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyE: 'ok', Escape: 'back', Backspace: 'back', PageUp: 'prev', KeyQ: 'prev', PageDown: 'next', KeyR: 'next', Tab: 'tab' };
const PADB = { 0: 'ok', 1: 'back', 4: 'prev', 5: 'next', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
/**
 * nav(root, {back(), key(name, ev)->true if handled, start, wrap:true, first}) -> {focus(el|null, quiet), current, refresh(), off()}
 * names: up down left right ok back prev next start
 */
export function nav(root, opt = {}) {
  const n = {
    root, opt, cur: null,
    list: () => [...root.querySelectorAll('[data-f]')].filter(e => !e.disabled && e.offsetParent !== null && !e.closest('[inert]')),
    focus(e, quiet) { if (n.cur === e) return; n.cur?.classList.remove('is-on'); n.cur = e; if (!e) return; e.classList.add('is-on'); e.focus?.({ preventScroll: true }); if (!quiet) { e.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); sfx('ui_move'); } e.dispatchEvent(new CustomEvent('m-focus', { bubbles: true })); },
    get current() { return n.cur && root.contains(n.cur) ? n.cur : null; },
    refresh() { if (!n.current || n.cur.disabled || n.cur.offsetParent === null) n.focus(n.list().find(e => e.hasAttribute('data-first')) || n.list()[0] || null, true); },
    go(dir) {
      const L = n.list(); if (!L.length) return; const c = n.current; if (!c || !L.includes(c)) return n.focus(L[0]); const a = c.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, v = dir === 'up' || dir === 'down', s = dir === 'down' || dir === 'right' ? 1 : -1; let best = null, bd = 1e9;
      for (const e of L) { if (e === c) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, fwd = s * (v ? by - ay : bx - ax); if (fwd < 4) continue; const gap = v ? Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)) : Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)), side = Math.abs(v ? bx - ax : by - ay), d = fwd + gap * 4 + side * 0.35; if (d < bd) { bd = d; best = e; } }
      if (!best && v && opt.wrap !== false) best = s > 0 ? L[0] : L[L.length - 1]; if (best) n.focus(best);
    },
    act(name, ev) {
      if (opt.key?.(name, ev)) return true; const c = n.current;
      if (c?._adjust && (name === 'left' || name === 'right')) { c._adjust(name === 'right' ? 1 : -1); return true; }
      if (['up', 'down', 'left', 'right'].includes(name)) { n.go(name); return true; }
      if (name === 'ok') { if (!c) n.refresh(); else c.click(); return true; }
      if (name === 'back' || name === 'start') { if (opt.back) { sfx('ui_back'); opt.back(); } return !!opt.back; } return false;
    },
    off() { const i = stack.indexOf(n); if (i >= 0) stack.splice(i, 1); root.removeEventListener('pointermove', over); if (!stack.length) { cancelAnimationFrame(rafId); rafId = 0; } },
  };
  let px = -1, py = -1; const over = e => { if (e.pointerType === 'touch' || (e.clientX === px && e.clientY === py)) return; px = e.clientX; py = e.clientY; const t = e.target.closest?.('[data-f]'); if (t && !t.disabled && root.contains(t) && !t.hasAttribute('data-nohover')) n.focus(t); };
  root.addEventListener('pointermove', over); stack.push(n); seed(); if (!rafId) rafId = requestAnimationFrame(poll); setTimeout(() => stack.includes(n) && n.refresh(), 0); return n;
}
const top = () => stack[stack.length - 1];
addEventListener('keydown', e => {
  const t = top(); if (!t) return; if (e.target?.matches?.('input[type=text]')) return; let k = KEYS[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'tab') k = e.shiftKey ? 'up' : 'down'; if (e.repeat && !['up', 'down', 'left', 'right'].includes(k)) return; document.documentElement.dataset.dev = 'key'; if (t.act(k, e)) { e.preventDefault(); if (k === 'back' || k === 'ok') G.input?.clear?.(); }
});
addEventListener('pointerdown', e => { document.documentElement.dataset.dev = e.pointerType === 'touch' ? 'touch' : 'mouse'; }, true);
const getPads = () => { try { return [...(navigator.getGamepads?.() || [])].filter(Boolean); } catch { return []; } };
const axes = g => [(g.axes[1] < -0.55 && 'up') || (g.axes[1] > 0.55 && 'down'), (g.axes[0] < -0.55 && 'left') || (g.axes[0] > 0.55 && 'right')].filter(Boolean);
function held() { const s = new Set(); for (const g of getPads()) { for (const b in PADB) if (g.buttons[b]?.pressed) s.add(PADB[b]); axes(g).forEach(a => s.add(a)); } return s; }
// whatever is down when a menu opens belongs to the game, not to the menu
function seed() { pads = new Map([...held()].map(k => [k, Infinity])); }
function poll(t) {
  rafId = stack.length ? requestAnimationFrame(poll) : 0; const H = held(), T = top(); if (!T) return; if (H.size && t - lastPad > 50) { lastPad = t; document.documentElement.dataset.dev = 'pad'; }
  for (const k of H) { const dir = k === 'up' || k === 'down' || k === 'left' || k === 'right', p = pads.get(k); if (p === undefined) { pads.set(k, t + 380); if (dir || k === 'prev' || k === 'next') top()?.act(k); } else if (dir && t > p) { pads.set(k, t + 110); top()?.act(k); } }
  for (const [k, p] of [...pads]) if (!H.has(k)) { pads.delete(k); if (p !== Infinity && ['ok', 'back', 'start'].includes(k)) top()?.act(k); } // on release, so the press never leaks into the game
}

// ------------------------------------------------------------------------------------------------ controls
/** a plain line of menu */
export const item = (label, fn, { sub = '', first = false, disabled = false } = {}) => h('button.m-item', { 'data-f': true, 'data-first': first, disabled, onclick: () => { sfx('ui_ok'); fn(); } }, h('span', label), sub && h('small', sub));
/** slider row: value 0..1 */
export function slider(label, value, fn, { min = 0, max = 1, step = 0.05, show = v => Math.round(v * 100) } = {}) {
  let v = clamp(value, min, max); const fill = h('i'), out = h('output'), track = h('div.m-track', fill), row = h('div.m-row', { 'data-f': true, role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }, h('label', label), track, out);
  const draw = () => { fill.style.width = (v - min) / (max - min) * 100 + '%'; out.textContent = show(v); row.setAttribute('aria-valuenow', v.toFixed(2)); }, set = (x, quiet) => { x = clamp(Math.round(x / step) * step, min, max); if (Math.abs(x - v) < 1e-6) return; v = x; draw(); fn(v); if (!quiet) sfx('ui_move'); };
  row._adjust = d => set(v + d * step); const at = e => { const b = track.getBoundingClientRect(); set(min + clamp((e.clientX - b.left) / b.width) * (max - min), true); };
  track.addEventListener('pointerdown', e => { at(e); track.setPointerCapture(e.pointerId); const mv = ev => at(ev), up = () => { track.removeEventListener('pointermove', mv); sfx('ui_move'); }; track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up, { once: true }); track.addEventListener('pointercancel', up, { once: true }); }); draw(); return row;
}
/** one of several: options [[value, label, note]] */
export function picker(label, options, value, fn) {
  let i = Math.max(0, options.findIndex(o => o[0] === value)); const out = h('b'), note = h('small'), step = d => { i = (i + d + options.length) % options.length; draw(); sfx('ui_move'); fn(options[i][0]); };
  const row = h('div.m-row.m-pick', { 'data-f': true, role: 'group', tabindex: 0, 'aria-label': label }, h('label', label), h('div.m-opts', h('button.m-arw', { tabindex: -1, 'aria-label': 'Previous', onclick: e => { e.stopPropagation(); step(-1); } }, '‹'), out, h('button.m-arw', { tabindex: -1, 'aria-label': 'Next', onclick: e => { e.stopPropagation(); step(1); } }, '›')), note);
  const draw = () => { out.textContent = options[i][1]; note.textContent = options[i][2] || ''; row.setAttribute('aria-valuetext', options[i][1]); }; row._adjust = step; row.addEventListener('click', () => step(1)); draw(); return row;
}
export const toggle = (label, value, fn, notes = ['', '']) => picker(label, [[false, 'Off', notes[0]], [true, 'On', notes[1]]], !!value, fn);
/** what the buttons do, in the hand you are using: hints([['ok','Choose'],['back','Return']]) */
const GL = { ok: ['Enter', 'A'], back: ['Esc', 'B'], adjust: ['← →', '← →'], page: ['Q  R', 'LB  RB'], move: ['↑ ↓', '↑ ↓'], drag: ['Drag', 'Stick'] };
export const hints = (list, back) => h('div.m-hints', back && h('button.m-back', { onclick: () => { sfx('ui_back'); back(); } }, 'Return'), list.map(([k, t]) => h('span.m-hint', h('kbd.k', GL[k][0]), h('kbd.p', GL[k][1]), t)));
export const wait = ms => new Promise(r => setTimeout(r, G.test ? Math.min(ms, 30) : ms));
export { on };
