// Small quiet pieces of page used by the party and by prayer: a lower third when somebody joins, a caption for a prayer, the order ring.
import { G } from '../core/ctx.js';
/** h('div.cls', {attrs}, ...children) */
export function h(sel, at = {}, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const k in at) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : e.style[s] = v[s]; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
/** css/party.css, once. Resolves when it can be seen. */
let sheet = null;
export function partyCss() {
  if (sheet) return sheet; if (typeof document === 'undefined') return Promise.resolve();
  return sheet = new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/party.css', import.meta.url).href; l.onload = l.onerror = () => r(); document.head.append(l); });
}
const host = () => document.getElementById('ui') || document.body;
const after = (s, f) => setTimeout(f, s * 1000);

/** Latin above, its meaning beneath. Two short lines and a great deal of room. */
export function prayerCaption([latin, english], dur = 5) {
  partyCss(); const e = h('div.pt-prayer', { lang: 'la', style: { '--d': dur + 's' } }, h('p', {}, latin), h('small', { lang: 'en' }, english)); host().append(e);
  return { remove() { e.classList.add('out'); after(1.2, () => e.remove()); } };
}
/** somebody has joined, or something has changed between you. kind: 'join' | 'bond' */
export function lowerThird({ kind = 'join', over = '', name, line = '', dur = 5.5, face = null }) {
  partyCss(); const e = h(`div.pt-third.${kind}`, { style: { '--d': dur + 's' } }, face, h('div', {}, over && h('small', {}, over), h('h2', {}, name), line && h('p', {}, line))); host().append(e); after(dur + 0.2, () => e.remove()); return e;
}
/** The order ring: four orders round a man's name. */
export function orderRing(name, moves) {
  partyCss(); const els = moves.map((m, i) => h(`div.pt-o.o${i}` + (m.locked ? '.locked' : m.cool > 0 ? '.cool' : ''), { style: { '--k': m.cool } }, h('b', {}, m.locked ? 'Not yet' : m.name), m.locked ? null : h('small', {}, m.native), m.cool > 0 && !m.locked ? h('i') : null));
  const say = h('p'), e = h('div.pt-ring', {}, h('div.pt-hub', {}, h('h3', {}, name)), ...els, say); host().append(e);
  return { pick(i) { els.forEach((x, k) => x.classList.toggle('on', k === i)); const m = moves[i]; say.textContent = !m ? '' : m.locked ? 'He does not know you well enough to be asked.' : m.text; }, remove() { e.classList.add('out'); after(0.25, () => e.remove()); } };
}
/** the company at the edge of the picture while there is something to do. rows: [{key,name,move,cool 0..1,down}] */
export function musterStrip() {
  partyCss(); const e = h('div.pt-strip'); host().append(e); let sig = '', rows = [];
  return {
    show(v) { e.classList.toggle('on', !!v && rows.length > 0); },
    set(list) { const s = list.map(r => r.name + r.move + r.down).join('|'); if (s !== sig) { sig = s; e.replaceChildren(...(rows = list.map(r => h('div.pt-row' + (r.down ? '.down' : ''), {}, h('div', {}, h('b', {}, r.name), h('small', {}, r.down ? 'is down' : r.move)), h('kbd', {}, r.key), h('i'))))); } list.forEach((r, i) => { const c = r.cool.toFixed(2); if (rows[i]._c !== c) { rows[i]._c = c; rows[i].style.setProperty('--k', c); rows[i].classList.toggle('cool', r.cool > 0); } }); },
    clear() { rows = []; sig = ''; e.classList.remove('on'); e.replaceChildren(); },
  };
}
export const keyName = a => G.input?.device === 'pad' ? ({ ally1: '◀', ally2: '▶' }[a] || '') : ({ ally1: '1', ally2: '2', ally3: '3', ally4: '4' }[a] || '');
