// The Codex as one bound book. Openings: picture on the left leaf, the secretary's hand on the right, a plain reading at the side.
//   buildCodexBook(el, done, {openId, all})   drawFolio(ctx,w,h,id,{progress,side,crop})   demo(G, query)
// Keys: left/right turn, up/down read, Enter or Space look closer, T table, R draw again, Esc or N close. Pad: LB/RB, A, B, Y, sticks.
import { gamepads } from '../core/input.js';
import { LEVELS } from '../levels/index.js';
import { revealed } from './discovery.js';
import { G, clamp } from '../core/ctx.js';
import { leaf, drawFolio, uncache } from './codex_folio.js';
import { paper } from './codex_ink.js';
import { FOLIOS, ORDER, FREE, PARTS, folioFor, leafId, keysFor, SQUARE, setSolved } from '../data/folios.js';
export { drawFolio };
const R = 1.414, KEY = '168.folios', PI = Math.PI, HAND = { s: 'The secretary', f: 'The friar', a: 'A later Andean hand', c: 'The censor' };
const store = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { } return { seen: new Set(Array.isArray(d.seen) ? d.seen : []), sq: typeof d.sq === 'string' ? d.sq : '', last: typeof d.last === 'string' ? d.last : '', save() { try { localStorage.setItem(KEY, JSON.stringify({ seen: [...this.seen], sq: this.sq, last: this.last })); } catch { } } }; })();
setSolved(store.sq === SQUARE);
const css = () => { if (document.getElementById('cxb-css')) return Promise.resolve(); return new Promise(r => { const l = Object.assign(document.createElement('link'), { id: 'cxb-css', rel: 'stylesheet', href: new URL('../../css/codex.css', import.meta.url).href }); l.onload = l.onerror = r; document.head.append(l); }); };
const h = (sel, at, ...kids) => { const [t, ...c] = sel.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); for (const k in at || {}) { if (at[k] == null || at[k] === false) continue; if (k.startsWith('on')) e[k] = at[k]; else e.setAttribute(k, at[k] === true ? '' : at[k]); } e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e; };
const sfx = id => { try { G.audio?.sfx?.(id); } catch { } };
const curl = t => String(t).replace(/(^|[\s(\[~])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/(\w)'/g, '$1\u2019');
const rich = t => curl(t).split('~').map((x, i) => i & 1 ? h('s', null, x) : x);
const calm = () => G.progress?.settings?.reducedMotion || G.progress?.settings?.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
const owned = () => { const c = G.progress?.codex; return !c ? [] : c instanceof Set ? [...c] : Array.isArray(c) ? c : []; };
/** is this leaf drawn yet? */
export const isOpen = id => id === 'endnote' ? !!G.progress?.finished : FREE.has(id) || (k => owned().some(o => k.has(leafId(o)) || k.has(o)))(new Set(keysFor(id)));

// Assemble the book before drawing anything, including the table, paper bleed and catchwords.
export function bookContents(all = false, openId = null) {
  const open = id => all || isOpen(id);
  const extra = [...new Set(owned().map(leafId))].filter(id => !FOLIOS[id]);
  const seq = [...ORDER.slice(0, -1), ...extra, ORDER.at(-1)];
  const want = openId && leafId(openId);
  if (want && open(want) && !seq.includes(want)) seq.splice(seq.length - 1, 0, want);
  return { open, want, seq: all || G.progress?.finished ? seq : seq.filter(open) };
}

export function buildCodexBook(el, done, { id = null, openId = id, all = false } = {}) {
  const { open, want, seq } = bookContents(all, openId);
  const part = f => f.lv === 'front' || all || revealed(G.progress, LEVELS.findIndex(l => l.id === f.lv)) ? f.lv : 'more';
  const cv = h('canvas', { 'aria-hidden': true }), g = cv.getContext('2d'), stage = h('div.cxb-stage', { role: 'img', tabindex: 0 }, cv), read = h('article.cxb-read', { tabindex: 0, 'aria-live': 'polite' }), no = h('span.cxb-no');
  const bPrev = h('button', { onclick: () => turn(-1) }, 'Back'), bNext = h('button', { onclick: () => turn(1) }, 'Turn'), bZoom = h('button', { onclick: () => zoomTo(z > 1 ? 1 : 2.4) }, 'Look closer'), bTab = h('button', { onclick: () => table() }, 'Contents');
  const root = h('section.cxb', { 'aria-label': 'The Codex', tabindex: -1 }, stage, read, h('nav.cxb-bar', null, bPrev, no, bNext, bZoom, bTab), h('button.cxb-x', { onclick: () => close() }, 'Close'));
  let at = Math.max(0, seq.indexOf(want || (store.last && seq.includes(store.last) ? store.last : 'title'))), side = 0, z = 1, px = 0, py = 0, W = 0, H = 0, dpr = 1, dead = false, raf = 0, fl = null, ink = null, tab = null, soft = 0, qz = 1;
  const wide = () => W > H * 1.02, two = () => wide();
  const geo = () => { const m = Math.max(14, Math.min(W, H) * .045), top = Math.max(m, 56); let w = Math.min((W - 2 * m) / (two() ? 2 : 1), (H - top - m) / R); w = Math.max(60, w); return { w, h: w * R, x: W / 2 - (two() ? w : w / 2), y: top + (H - top - m - w * R) / 2 }; };
  const res = () => { const q = geo().w * dpr * (z > 1 ? z : 1); return Math.max(240, Math.min(1900, Math.ceil(q / 40) * 40)); };
  // ---- leaves. The cheap size is always made first; the sharp one follows when nothing moves
  const mine = new Map(), put = (k, c) => { mine.delete(k); mine.set(k, c); let px2 = 0; for (const v of mine.values()) px2 += v.width * v.height; for (const [a, v] of mine) { if (px2 < 26e6 || mine.size < 5) break; px2 -= v.width * v.height; mine.delete(a); } return c; };
  const get = (i, s, w) => { const id = seq[i]; if (id === undefined) return back(w); const o = open(id), k = [id, s, o, w].join(); if (mine.has(k)) return put(k, mine.get(k)); return put(k, leaf(id, s, w, { order: seq, open: o, into: mk(w, Math.round(w * R)), p: 1 })); };
  const best = (i, s, w) => { const id = seq[i], o = open(id); let b = null; for (const [k, c] of mine) { const a = k.split(','); if (a[0] === String(id) && a[1] === s && a[2] === String(o) && (!b || Math.abs(c.width - w) < Math.abs(b.width - w))) b = c; } return b; };
  const mk = (w, hh) => Object.assign(document.createElement('canvas'), { width: w, height: hh }); let BACK; const back = w => BACK ||= (c => { c.getContext('2d').drawImage(paper(c.width, c.height, 'r', 0), 0, 0); return c; })(mk(480, Math.round(480 * R)));
  const show = (i, s) => { const w = qz ? Math.min(res(), 760) : res(); const b = best(i, s, res()); return b && (qz || b.width >= res()) ? b : get(i, s, w); };
  const settle = () => { clearTimeout(soft); soft = setTimeout(() => { if (dead || fl || ink) return; qz = 0; const q = two() ? ['v', 'r'] : [side ? 'r' : 'v']; let n = 0; const go = () => { if (dead || fl || ink || qz) return; if (n < q.length) { get(at, q[n++], res()); draw(); setTimeout(go, 20); } else if (n < q.length + 2 && z === 1) { const d = n++ - q.length ? -1 : 1; if (seq[at + d]) { get(at + d, 'v', Math.min(res(), 760)); if (two() || d < 0) get(at + d, 'r', Math.min(res(), 760)); } setTimeout(go, 40); } }; go(); }, 140); };

  // ---- the object
  function board(G0) { const { x, y, w, h: hh } = G0, t = two(), L = t ? x : x - w * .012, RR = x + (t ? 2 * w : w), k = at / seq.length, a = 3 + 9 * k, b = 3 + 9 * (1 - k), o = w * .022; g.save(); g.shadowColor = '#000a'; g.shadowBlur = w * .05; g.shadowOffsetY = w * .015; const c = g.createLinearGradient(L, y, RR, y + hh); c.addColorStop(0, '#cdbf9f'); c.addColorStop(.5, '#dccfb0'); c.addColorStop(1, '#bfae8b'); g.fillStyle = c; g.beginPath(); g.roundRect((t ? L - a : L) - o, y - o, RR + b + o * 2 - (t ? L - a : L), hh + o * 2.2, w * .012); g.fill(); g.restore();
    g.lineWidth = 1; for (let i = Math.ceil(b); i > 0; i--) { g.fillStyle = i & 1 ? '#cfc6af' : '#eee7d4'; g.fillRect(RR, y + i * .35, i, hh); } if (t) for (let i = Math.ceil(a); i > 0; i--) { g.fillStyle = i & 1 ? '#cfc6af' : '#eee7d4'; g.fillRect(L - i, y + i * .35, i, hh); }
    if (t) { g.strokeStyle = '#8f2f2a'; g.lineWidth = Math.max(1.5, w * .006); g.beginPath(); const X = x + w * 1.004; g.moveTo(X, y + hh); g.bezierCurveTo(X + w * .02, y + hh * 1.02, X - w * .03, y + hh * 1.035, X + w * .012, y + hh * 1.06); g.stroke(); } }
  const img = (c, x, y, w, hh) => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, hh); };
  /** the leaf in the air: strips of paper bent round a moving curl */
  function flying(G0, front, rear, e, spine) {
    const { y, w, h: hh } = G0, N = 44; let X = spine, Z = 0; const lift = Math.sin(e * PI), S = []; for (let i = 0; i < N; i++) { const u = (i + .5) / N, th = PI * clamp(e + (u - .5) * -.34 * lift + .0), dx = Math.cos(th) * w / N, dz = Math.sin(th) * w / N; S.push([X, dx, Z, th, i]); X += dx; Z += dz; }
    g.save(); const sh = g.createLinearGradient(spine, 0, X, 0); sh.addColorStop(0, `rgba(20,14,8,${.3 * lift})`); sh.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = sh; g.fillRect(Math.min(spine, X), y, Math.abs(X - spine), hh); g.restore();
    const ord = e < .5 ? S : [...S].reverse(); void ord; for (const [sx, dx, sz, th, i] of S) { const f = dx >= 0, c = f ? front : rear, k = 1 + sz / w * .07, a = Math.abs(dx) + .8, cw = c.width / N, u = f ? i * cw : c.width - (i + 1) * cw, Y = y + hh / 2 - hh * k / 2; g.drawImage(c, u, 0, cw, c.height, f ? sx : sx - a + .8, Y, a, hh * k); const d = Math.pow(1 - Math.abs(Math.cos(th)), 1.3) * .36 * (f ? 1 : .8); if (d > .01) { g.fillStyle = f ? `rgba(38,28,18,${d})` : `rgba(38,28,18,${d * .7})`; g.fillRect(f ? sx : sx - a + .8, Y, a, hh * k); } }
  }
  function draw() {
    if (dead || !W) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const G0 = geo(), { x, y, w, h: hh } = G0; g.translate(W / 2 + px, H / 2 + py); g.scale(z, z); g.translate(-W / 2, -H / 2); board(G0); const t = two();
    if (ink) { const c = ink.c; if (t) { img(c.v, x, y, w, hh); img(c.r, x + w, y, w, hh); } else img(side ? c.r : c.v, x, y, w, hh); }
    else if (fl) { const { from, to, d, e } = fl, k = d > 0 ? e : 1 - e; if (t) { const a = d > 0 ? from : to, b = d > 0 ? to : from; img(show(a, 'v'), x, y, w, hh); img(show(b, 'r'), x + w, y, w, hh); flying(G0, show(a, 'r'), show(b, 'v'), k, x + w); } else { const A = d > 0 ? fl.a : fl.b, B = d > 0 ? fl.b : fl.a; img(show(...B), x, y, w, hh); g.save(); g.beginPath(); g.rect(x, 0, W, H); g.clip(); flying(G0, show(...A), back(), k, x); g.restore(); } }
    else if (t) { img(show(at, 'v'), x, y, w, hh); img(show(at, 'r'), x + w, y, w, hh); } else img(show(at, side ? 'r' : 'v'), x, y, w, hh);
  }
  const kick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };

  function turn(d) {
    if (dead || fl || tab) return; if (ink) stopInk(); const one = !two(); let to = at, s = side; if (one) { s += d; if (s > 1) { s = 0; to++; } else if (s < 0) { s = 1; to--; } } else to += d; if (to < 0 || to >= seq.length) { sfx('ui_back'); return; } go(to, d, s);
  }
  function go(to, d = Math.sign(to - at) || 1, s = 0) {
    if (z > 1) { z = 1; px = py = 0; root.classList.remove('near'); bZoom.textContent = 'Look closer'; } qz = 1; clearTimeout(soft); const a = [at, side ? 'r' : 'v'], b = [to, s ? 'r' : 'v'], from = at; const end = () => { fl = null; const same = at === to; at = to; side = s; store.last = seq[at]; store.save(); if (!same || !read.firstChild) text(); else buttons(); arrive(); }; sfx('page');
    if (calm() || to === at && two()) return end(); fl = { from, to, d, e: 0, a, b }; for (const q of two() ? [[to, 'v'], [to, 'r']] : [b]) show(...q); let t0 = 0; const T = G.test ? 60 : 720, step = t => { if (dead || !fl) return; t0 ||= t; const k = clamp((t - t0) / T); fl.e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); if (k >= 1) return end(); draw(); raf = requestAnimationFrame(step); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
  }
  /** a new leaf is drawn while you watch: line first, then colour; the writing follows the picture */
  function arrive() { const id = seq[at]; if (open(id) && !store.seen.has(id)) { store.seen.add(id); store.save(); if (!calm() && !G.test) return inking(); } draw(); settle(); }
  function inking(hold) {
    const id = seq[at], w = Math.min(res(), 860), hh = Math.round(w * R), c = { v: mk(w, hh), r: mk(w, hh) }; ink = { c, t: 0 }; const T = 5.2; let t0 = 0, n = 0; const f = k => { const a = clamp(k / .78), b = clamp((k - .3) / .7); if (two() || !side) leaf(id, 'v', w, { order: seq, into: c.v, p: Math.min(a, .9999) }); if (two() && (n++ & 1 || k === 0 || hold != null) || side) leaf(id, 'r', w, { order: seq, into: c.r, p: Math.min(two() ? b : a, .9999) }); draw(); };
    if (hold != null) return f(hold); sfx('quill'); const step = t => { if (dead || !ink) return; t0 ||= t; const k = (t - t0) / 1000 / T; if (k >= 1) return stopInk(); f(k); raf = requestAnimationFrame(step); }; f(0); raf = requestAnimationFrame(step);
  }
  function stopInk() { cancelAnimationFrame(raf); ink = null; draw(); settle(); }

  // ---- the plain reading
  function buttons() {
    bPrev.disabled = at === 0 && (two() || side === 0);
    bNext.disabled = at === seq.length - 1 && (two() || side === 1);
  }
  function text() {
    const id = seq[at], f = folioFor(id), o = open(id), n = at + 1; no.textContent = `${n} of ${seq.length}`; buttons(); stage.setAttribute('aria-label', o ? `Leaf ${n}: ${f.t}. A drawing with writing, and a page of script.` : `Leaf ${n}: blank`); read.replaceChildren(); read.scrollTop = 0;
    if (!o) { read.append(h('div.cxb-pl', null, PARTS[part(f)] || ''), h('h2', null, 'Not drawn yet'), h('p', null, 'The sheet has been pricked and ruled, and someone has left room for a picture. It will be drawn when you have seen what belongs here.')); return; }
    read.append(h('div.cxb-pl', null, f.pl || PARTS[part(f)] || ''), h('h2', null, rich(f.t))); if (f.puzzle) read.append(square()); if (f.en) read.append(h('p.cxb-en', null, rich(f.en))); if (f.fact) read.append(h('p', { style: 'margin-top:14px' }, rich(f.fact)));
    if (f.m?.length && !f.made) read.append(h('ul.cxb-mg', null, f.m.map(m => h('li.' + m.h, null, h('small', null, HAND[m.h]), rich(m.en)))));
    if (f.r) { if (id === 'endnote') read.append(h('dl', null, f.r.map(t => { const i = t.indexOf(':'), a = t.slice(0, i); return [h('dt', null, a[0] + a.slice(1).toLowerCase()), h('dd', null, rich(t.slice(i + 2)))]; }))); else read.append(h('dl', null, [['What it was', f.r[0]], ['What it meant to the Inca world', f.r[1]], ['What the Spaniards took it for', f.r[2]]].map(([a, b]) => [h('dt', null, a), h('dd', { 'aria-label': b ? null : 'Left blank. Nobody knows.' }, rich(b))]))); }
    if (f.src) read.append(h('p.cxb-src', null, rich(f.src)));
  }
  /** the word square. Each letter has up to three echoes; filling one place marks the places that answer it */
  function square() {
    const given = FOLIOS.wordsquare.given, box = h('div.cxb-sq'), a = [...(store.sq.length === 25 ? store.sq : ' '.repeat(25))]; given.forEach(i => a[i] = SQUARE[i]); let sel = a.indexOf(' '), won = a.join('') === SQUARE; const note = h('p', { role: 'status' }), cells = []; const ech = i => { const r = i / 5 | 0, c = i % 5; return [c * 5 + r, (4 - r) * 5 + 4 - c, (4 - c) * 5 + 4 - r].filter(k => k !== i); };
    const paint = () => cells.forEach((b, i) => { b.textContent = a[i] === ' ' ? '' : a[i]; b.className = [given.includes(i) && 'given', i === sel && !won && 'at', !won && sel >= 0 && ech(sel).includes(i) && 'echo', a[i] !== ' ' && !given.includes(i) && ech(i).some(k => a[k] !== ' ' && a[k] !== a[i]) && 'bad'].filter(Boolean).join(' '); b.setAttribute('aria-label', `Row ${(i / 5 | 0) + 1}, place ${i % 5 + 1}: ${a[i] === ' ' ? 'empty' : a[i]}`); });
    const type = ch => { if (won || sel < 0 || given.includes(sel)) return; a[sel] = ch; store.sq = a.join(''); store.save(); sfx('quill'); if (store.sq === SQUARE) { won = true; setSolved(true); uncache('wordsquare'); for (const k of [...mine.keys()]) if (k.startsWith('wordsquare,')) mine.delete(k); sel = -1; note.textContent = 'The four springs answer. The square is written on the leaf.'; paint(); G.emit?.('codex-square'); sfx('choir'); inking(); return; } const nx = a.findIndex((c, i) => i > sel && c === ' '); if (ch !== ' ') sel = nx >= 0 ? nx : a.indexOf(' ') >= 0 ? a.indexOf(' ') : sel; note.textContent = a.includes(' ') ? '' : 'Every place is filled, but somewhere a spring does not answer.'; paint(); };
    for (let i = 0; i < 25; i++) cells.push(h('button', { onclick: () => { if (!won) { sel = i; paint(); } } })); box.append(h('div.cxb-g', null, cells), h('div.cxb-k', null, [...'MICUST'].map(c => h('button', { onclick: () => type(c), 'aria-label': 'Write ' + c }, c)), h('button', { onclick: () => type(' ') }, 'Rub out')), note); note.textContent = won ? 'The four springs answer.' : 'Choose an empty place. The blue places must carry the same letter.'; box._type = type; paint(); queueMicrotask(() => root._sq = box); return box;
  }
  function table() {
    if (tab) { tab.remove(); tab = null; root.focus(); return; } const parts = {}; seq.forEach((id, i) => { const f = folioFor(id); (parts[id === 'endnote' ? 'end' : part(f) || 'more'] ||= []).push([id, i, f]); }); const NM = { ...PARTS, more: 'Other leaves', end: 'The end' };
    tab = h('div.cxb-tab', { role: 'dialog', 'aria-label': 'Contents' }, h('header', null, h('h2', null, 'Contents'), h('button', { onclick: () => table() }, 'Back to the book')),
      seq.length === 1 ? h('p', null, 'As you travel, the people you meet and the things you find will fill these pages.') : null,
      h('div.cxb-cols', null, Object.entries(parts).map(([p, L]) => h('section' + (L.length > 12 ? '.long' : ''), null, h('h3', null, NM[p]), L.map(([id, i, f]) => { const o = open(id); return h('button' + (o ? '' : '.no') + (i === at ? '.on' : '') + (o && !store.seen.has(id) ? '.new' : ''), { onclick: () => { table(); if (i !== at) go(i); } }, h('i', null, String(i + 1)), o ? f.t : 'not drawn yet'); }))))); root.append(tab); (tab.querySelector('.on') || tab.querySelector('button')).focus({ preventScroll: false });
  }

  // ---- hands
  const lim = () => { const q = geo(), ww = (two() ? 2 : 1) * q.w * z, hh = q.h * z; const mx = Math.max(0, (ww - W) / 2 + 40), my = Math.max(0, (hh - H) / 2 + 60); px = clamp(px, -mx, mx); py = clamp(py, -my, my); };
  function zoomTo(v, cx = W / 2, cy = H / 2) { if (fl) return; if (ink) stopInk(); const n = clamp(v, 1, 4.5), k = n / z; px = (px + W / 2 - cx) * k + cx - W / 2; py = (py + H / 2 - cy) * k + cy - H / 2; z = n; if (z <= 1.02) { z = 1; px = py = 0; } lim(); root.classList.toggle('near', z > 1); bZoom.textContent = z > 1 ? 'Step back' : 'Look closer'; qz = qz || 1; kick(); settle(); }
  const P = new Map(); let sx = 0, sy = 0, moved = 0, pin = 0, tap = 0; const loc = e => { const r = stage.getBoundingClientRect(), k = r.width / (stage.clientWidth || r.width) || 1; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
  stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); P.set(e.pointerId, loc(e)); if (P.size === 1) { [sx, sy] = loc(e); moved = 0; stage.classList.add('drag'); } else { const [a, b] = [...P.values()]; pin = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } };
  stage.onpointermove = e => { if (!P.has(e.pointerId)) return; const q = loc(e), o = P.get(e.pointerId); P.set(e.pointerId, q); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) zoomTo(z * d / pin, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pin = d; return; } moved = Math.max(moved, Math.hypot(q[0] - sx, q[1] - sy)); if (z > 1) { px += q[0] - o[0]; py += q[1] - o[1]; lim(); kick(); } };
  stage.onpointerup = stage.onpointercancel = e => { if (!P.has(e.pointerId)) return; const q = loc(e), one = P.size === 1; P.delete(e.pointerId); stage.classList.remove('drag'); if (!one || e.type === 'pointercancel') return; const dx = q[0] - sx, dy = q[1] - sy; if (z === 1 && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.3) return turn(dx < 0 ? 1 : -1); if (moved < 9) { const now = performance.now(); if (now - tap < 320) { tap = 0; clearTimeout(stage._t); return zoomTo(z > 1 ? 1 : 2.4, ...q); } tap = now; if (ink) return stopInk(); if (z === 1) { const G0 = geo(), edge = q[0] < G0.x + G0.w * .22 ? -1 : q[0] > W - (G0.x + G0.w * .22) ? 1 : 0; if (edge) stage._t = setTimeout(() => turn(edge), 330); } } };
  stage.onwheel = e => { e.preventDefault(); zoomTo(z * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), ...loc(e)); };
  const SW = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Enter', 'NumpadEnter', 'Space', 'Escape', 'KeyN', 'KeyT', 'KeyR', 'Home', 'End', 'PageUp', 'PageDown', 'Equal', 'Minus']);
  const key = e => {
    if (dead) return; if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Tab') { e.stopPropagation(); const f = [...(tab || root).querySelectorAll('button:not(:disabled),[tabindex="0"]')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); return; } e.stopPropagation(); const k = e.code, sq = seq[at] === 'wordsquare' && open('wordsquare') && !tab && root._sq?.isConnected;
    if (sq && /^Key[MICUST]$/.test(k)) { e.preventDefault(); return root._sq._type(k[3]); } if (sq && k === 'Backspace') return root._sq._type(' '); if (!SW.has(k)) return; const btn = document.activeElement?.tagName === 'BUTTON' && root.contains(document.activeElement); if ((k === 'Enter' || k === 'Space') && btn) return; e.preventDefault();
    if (tab) { if (k === 'Escape' || k === 'KeyT') return table(); const b = [...tab.querySelectorAll('button')], i = b.indexOf(document.activeElement), d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1, ArrowRight: 12, ArrowLeft: -12, PageDown: 12, PageUp: -12 }[k]; if (d) b[clamp(i + d, 0, b.length - 1)].focus(); return; }
    if (k === 'Escape' || k === 'KeyN') return z > 1 && k === 'Escape' ? zoomTo(1) : close(); if (k === 'KeyT') return table(); if (k === 'KeyR') { if (open(seq[at]) && !fl) { if (ink) stopInk(); inking(); } return; } if (k === 'Home') return at && go(0); if (k === 'End') return at < seq.length - 1 && go(seq.length - 1); if (k === 'Equal') return zoomTo(z * 1.3); if (k === 'Minus') return zoomTo(z / 1.3); if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space') return zoomTo(z > 1 ? 1 : 2.4);
    const v = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], PageUp: [0, -4], PageDown: [0, 4] }[k]; if (z > 1) { px -= v[0] * 80; py -= v[1] * 80; lim(); return kick(); } if (v[0]) { if (!e.repeat) turn(v[0]); } else read.scrollBy({ top: v[1] * 90, behavior: calm() ? 'auto' : 'smooth' });
  };
  let pad = [], pr = 0; const pads = () => { if (dead) return; pr = requestAnimationFrame(pads); const p = gamepads().find(Boolean); if (!p) return; const b = p.buttons.map(x => x.pressed), hit = i => b[i] && !pad[i]; if (pad.length) { if (tab) { if (hit(1) || hit(3)) table(); else if (hit(12) || hit(13)) { const q = [...tab.querySelectorAll('button')], i = q.indexOf(document.activeElement); q[clamp(i + (b[13] ? 1 : -1), 0, q.length - 1)].focus(); } else if (hit(0)) document.activeElement?.click?.(); } else { if (hit(5) || hit(15)) turn(1); else if (hit(4) || hit(14)) turn(-1); else if (hit(0)) zoomTo(z > 1 ? 1 : 2.4); else if (hit(3)) table(); else if (hit(1)) { pad = b; return z > 1 ? zoomTo(1) : close(); } const [lx = 0, ly = 0, , ry = 0] = p.axes; if (z > 1 && Math.hypot(lx, ly) > .2) { px -= lx * 14; py -= ly * 14; lim(); kick(); } if (Math.abs(ry) > .2) read.scrollTop += ry * 13; } } pad = b; };
  const size = () => { W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); const a = Math.round(W * dpr), b = Math.round(H * dpr); if (!W) return; buttons(); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } lim(); if (!ink && !fl) { draw(); settle(); } }; const ro = new ResizeObserver(size);
  function close() { if (dead) return; dead = true; cancelAnimationFrame(raf); cancelAnimationFrame(pr); clearTimeout(soft); clearTimeout(stage._t); ro.disconnect(); removeEventListener('keydown', key, true); mine.clear(); sfx('ui_back'); root.remove(); done?.(); }
  addEventListener('keydown', key, true); root.style.visibility = 'hidden'; el.append(root); const ready = Promise.all([css(), document.fonts?.ready]).then(() => { if (dead) return; root.style.visibility = ''; text(); W = stage.clientWidth; H = stage.clientHeight; size(); ro.observe(stage); root.focus(); arrive(); pr = requestAnimationFrame(pads); });
  return { root, close, turn, go: id => { const i = seq.indexOf(leafId(id)); if (i >= 0) go(i); }, zoomTo, table, ready, hold: k => { inking(k); }, flip: (k, d = 1) => { fl = { from: at, to: at + d, d, e: k, a: [at, side ? 'r' : 'v'], b: two() ? [at + d, 'v'] : side ? [at + d, 'v'] : [at, 'r'] }; draw(); }, get id() { return seq[at]; } };
}

/** ?demo=ui/codex_book&id=raft [&all=0] [&p=.5 half drawn] [&flip=.4 mid turn] [&zoom=2.4] [&tab=1] [&side=r] [&sheet=1&from=0&n=24&w=300] */
export async function demo(GG, q) {
  const host = h('div', { style: 'position:absolute;inset:0;pointer-events:auto;z-index:40' }); (GG.ui?.el || document.getElementById('ui')).append(host);
  if (q.get('sheet')) { const w = +(q.get('w') || 300), a = +(q.get('from') || 0), n = +(q.get('n') || 24), s = q.get('side') || 'v'; host.style.cssText += ';background:#26262a;line-height:0;overflow:auto'; for (const id of ORDER.slice(a, a + n)) for (const k of s) host.append(leaf(id, k, w, { into: Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * R) }), p: 1 })); return; }
  const b = buildCodexBook(host, () => { console.log('book closed'); host.remove(); }, { openId: q.get('id'), all: q.get('all') !== '0' }); await b.ready; if (q.get('side') === 'r') b.turn(1); await new Promise(r => setTimeout(r, 400)); if (q.get('p')) b.hold(+q.get('p')); if (q.get('flip')) b.flip(+q.get('flip')); if (q.get('zoom')) b.zoomTo(+q.get('zoom'), +(q.get('x') || 300), +(q.get('y') || 300)); if (q.get('tab')) b.table(); await new Promise(r => setTimeout(r, 1500)); globalThis.__book = b;
}

