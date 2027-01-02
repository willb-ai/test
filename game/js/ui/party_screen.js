// The Company, and What You Have Learned. Two full-bleed screens: buildPartyScreen(el, done) and buildSkillsScreen(el, done).
// el is an empty overlay; done() closes it (the caller removes el). Both clean up after themselves however they are closed.
// Keys: arrows / WASD move, Enter or E acts, Q / Tab swaps screens when the caller allows it, Esc or Backspace leaves. Pad, mouse and touch too.
import { gamepads } from '../core/input.js';
import { G, clamp } from '../core/ctx.js';
import { h, partyCss } from './party_dom.js';
import { figure, prepare, MOOD } from './party_studio.js';
import { portrait } from './hud_portrait.js';
import { CAST } from '../chars/cast.js';
import { COMPANIONS, ROLL } from '../game/party_roster.js';
import { SKILLS, BRANCHES } from '../game/progress.js';
const SVG = (tag, at = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
const click = (id, v = 0.6) => G.audio?.sfx?.(id, { vol: v });
const pad = () => G.input?.device === 'pad', key = (k, p) => G.input?.device === 'touch' || !pad() && matchMedia('(hover: none)').matches ? null : h('kbd', {}, pad() ? p : k);
/** one listener for keyboard and pad. act: up down left right ok back alt */
function controls(el, act) {
  const MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', KeyE: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', KeyP: 'back', KeyO: 'back' };
  const born = performance.now(), kd = e => { const a = MAP[e.code]; if (!a) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat && /ok|back/.test(a) || performance.now() - born < 180) return; act(a); };
  addEventListener('keydown', kd, true); let prev = {}, t0 = 0, raf = 0, dead = false; const poll = now => {
    if (dead) return; if (!el.isConnected && now - born > 1500) return stop(); raf = requestAnimationFrame(poll); const g = gamepads().find(Boolean); if (!g) return; const B = i => !!g.buttons[i]?.pressed, x = g.axes[0] || 0, y = g.axes[1] || 0, s = { up: B(12) || y < -0.55, down: B(13) || y > 0.55, left: B(14) || x < -0.55, right: B(15) || x > 0.55, ok: B(0), back: B(1) || B(8) };
    for (const k in s) { if (s[k] && (!prev[k] || !/ok|back/.test(k) && now - t0 > 260)) { if (prev.init) { t0 = now + (prev[k] ? -110 : 120); act(k); } } } prev = { ...s, init: 1 };
  }; raf = requestAnimationFrame(poll); const stop = () => { dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd, true); }; return stop;
}

// ==================================================================================================== the company
export function buildPartyScreen(el, done, start) {
  partyCss(); const P = G.party, known = ROLL.filter(i => P.status(i)?.known), ids = [...known.filter(i => P.status(i).here), ...known.filter(i => !P.status(i).here)]; let cur = Math.max(0, ids.indexOf(start ?? P.active[0] ?? ids[0])), closed = false, wait = 0;
  const root = h('div.pc'), ground = h('div.pc-ground'), sun = h('div.pc-sun'), fig = h('div.pc-fig'), list = h('nav.pc-list', { 'aria-label': 'The company' }), page = h('article.pc-page'), foot = h('footer.pc-foot'); root.append(ground, sun, fig, h('div.pc-veil'), list, page, foot); el.append(root);
  const stop = controls(root, a => { if (a === 'up' || a === 'left') go(cur - 1); else if (a === 'down' || a === 'right') go(cur + 1); else if (a === 'ok') toggle(); else leave(); });
  function leave() { if (closed) return; closed = true; clearTimeout(wait); stop(); click('ui_back'); root.classList.add('out'); setTimeout(() => done?.(P.active), 260); }
  const count = h('small'), rows = ids.map((id, i) => { const b = h('button', { type: 'button', onclick: () => { if (i === cur) return; go(i); } }, h('i'), COMPANIONS[id].name); return b; });
  list.append(h('h1', {}, 'The Company'), count, ...rows); if (!ids.length) { page.append(h('p.pc-bio', {}, 'Nobody has thrown in with you yet.')); foot.append(h('button', { type: 'button', onclick: leave }, key('Esc', 'B'), 'Close')); return root; }
  function marks() { const A = P.active; rows.forEach((b, i) => { const s = P.status(ids[i]); b.classList.toggle('with', A.includes(ids[i])); b.classList.toggle('away', !s.here); b.classList.toggle('on', i === cur); b.setAttribute('aria-current', i === cur); }); count.textContent = A.length ? `${['No one', 'One', 'Two', 'Three'][A.length]} at your side` : 'You march alone'; }
  function toggle() {
    const id = ids[cur], s = P.status(id), A = P.active; if (!s.here) return click('ui_back'); let next; if (A.includes(id)) next = A.filter(x => x !== id); else if (A.length >= 3) { root.classList.remove('full'); void root.offsetWidth; root.classList.add('full'); click('ui_back'); return; } else next = [...A, id];
    P.setActive(next); click('ui_ok'); if (G.player && P.members.length + next.length > 0 && !P.busy && G.RUN && !P.frozen) P.deploy(G.L, {}); marks(); tail();
  }
  function tail() { const id = ids[cur], s = P.status(id), A = P.active, on = A.includes(id), short = s.here ? on ? 'Leave him in camp' : A.length >= 3 ? 'Three already march with you' : 'March together' : ''; const say = id === 'quispe_sisa' ? short.replace('him', 'her') : short; foot.replaceChildren(...[say && s.here && !on && A.length >= 3 ? h('span', {}, say) : say && h('button.go' + (on ? '.on' : ''), { type: 'button', onclick: toggle }, key('E', 'A'), say), h('button', { type: 'button', onclick: leave }, key('Esc', 'B'), 'Close')].filter(Boolean)); }
  function go(i) { i = clamp(i, 0, ids.length - 1); if (i === cur) return; cur = i; click('ui_move', 0.4); show(); }
  function show() {
    const id = ids[cur], d = COMPANIONS[id], s = P.status(id), m = MOOD[id]; marks(); tail(); rows[cur].scrollIntoView({ block: 'nearest' }); root.style.setProperty('--sky', m.sky); root.style.setProperty('--glow', m.glow); root.style.setProperty('--edge', m.edge);
    const orders = h('ul.pc-orders', {}, s.moves.filter(v => v.known).map(v => h('li', {}, h('b', {}, v.name), h('p', {}, v.text))), s.moves.every(v => v.known) ? null : h('li.no', {}, d.beast ? 'More, when he trusts you.' : id === 'quispe_sisa' ? 'More, when she knows you better.' : 'More, when he knows you better.'));
    page.replaceChildren(h('small.pc-title', {}, d.title), h('h2', {}, d.name), h('p.pc-bio', {}, d.bio), d.margin ? h('p.pc-margin', {}, d.margin) : '', s.here ? h('p.pc-gift', {}, h('span', {}, s.bond), d.gift.text) : h('p.pc-gift', {}, h('span', {}, s.gone ? 'Gone' : 'Not here'), s.where || ''), s.fate ? h('p.pc-gift', {}, h('span', {}, 'Afterwards'), s.fate) : '', s.here ? orders : ''); page.classList.remove('in'); void page.offsetWidth; page.classList.add('in');
    fig.replaceChildren(); clearTimeout(wait); fig.className = 'pc-fig ' + (d.beast || 'man'); wait = setTimeout(async () => { await prepare(id); if (closed || ids[cur] !== id) return; const big = innerHeight > 700 ? 1 : 0.72, wd = d.beast === 'horse' ? 1.5 : d.beast ? 1.35 : 0.86, H = Math.round(1000 * big); let c = figure(id, Math.round(H * wd), H); if (!c && d.cast && CAST[d.cast]) { c = portrait(CAST[d.cast].ink || CAST[d.cast].human, { scale: 2 }); fig.classList.add('ink'); } if (c) { c.classList.add('pc-cut'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; fig.append(c); } }, 130);
  }
  show(); click('ui_open'); return root;
}

// ==================================================================================================== what you have learned
// each art is a thing you could hold: a sword, a cross, and the wheel that turns under everybody
const AT = { // node positions in a 300 x 470 panel: tier1, tier2 a/b, tier3 a/b, tier4
  espada: [[150, 420], [78, 318], [222, 318], [112, 196], [188, 196], [150, 62]], fe: [[150, 420], [92, 316], [208, 316], [62, 180], [238, 180], [150, 62]], fortuna: [[150, 388], [47, 299], [253, 299], [47, 180], [253, 180], [150, 91]],
};
const P_ = (d, o = {}) => SVG('path', { d, ...o });
const DRAW = {
  espada: () => [P_('M150 24 L163 62 L161 300 L139 300 L137 62 Z'), P_('M150 50 L150 300', { class: 'thin' }), P_('M56 318 C72 304 92 306 110 308 L190 308 C208 306 228 304 244 318 C228 330 208 326 190 322 L110 322 C92 326 72 330 56 318 Z'), P_('M141 322 L142 394 M159 322 L158 394', {}), P_('M142 334 L158 342 M142 348 L158 356 M142 362 L158 370 M142 376 L158 384', { class: 'thin' }), P_('M120 322 C104 352 128 372 141 368 M180 322 C196 352 172 372 159 368', {}), SVG('circle', { cx: 150, cy: 420, r: 27 }), P_('M138 236 C124 236 112 222 112 196 M162 236 C176 236 188 222 188 196', {}), P_('M112 196 C112 168 128 152 138 140 M188 196 C188 168 172 152 162 140', { class: 'thin' })],
  fe: () => [P_('M138 62 L138 168 L62 168 L62 192 L138 192 L138 396 L162 396 L162 192 L238 192 L238 168 L162 168 L162 62 Z'), P_('M150 80 L150 390 M80 180 L220 180', { class: 'thin' }), SVG('circle', { cx: 150, cy: 180, r: 46, class: 'thin' }), ...Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 62 : 74; return i % 6 === 0 ? P_('') : P_(`M${150 + Math.sin(a) * 50} ${180 - Math.cos(a) * 50} L${150 + Math.sin(a) * r} ${180 - Math.cos(a) * r}`, { class: 'thin' }); }), P_('M138 352 C112 352 92 340 92 316 M162 352 C188 352 208 340 208 316', {}), SVG('circle', { cx: 150, cy: 420, r: 25 })],
  fortuna: () => [SVG('circle', { cx: 150, cy: 239.5, r: 148.5 }), SVG('circle', { cx: 150, cy: 239.5, r: 132, class: 'thin' }), SVG('circle', { cx: 150, cy: 239.5, r: 30 }), SVG('circle', { cx: 150, cy: 239.5, r: 9 }), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return P_(`M${150 + Math.sin(a) * 30} ${239.5 - Math.cos(a) * 30} L${150 + Math.sin(a) * 132} ${239.5 - Math.cos(a) * 132}`, { class: i % 2 ? 'thin' : '' }); }), P_('M138 388 L120 452 L180 452 L162 388 M108 452 L192 452', {})],
};
export function buildSkillsScreen(el, done, start) {
  partyCss(); const P = G.progress, B = Object.keys(BRANCHES), T = b => Object.values(SKILLS).filter(s => s.branch === b), lay = Object.fromEntries(B.map(b => [b, T(b)])); let closed = false, cur = SKILLS[start]?.id || lay[B[0]].find(s => !P.why(s.id))?.id || lay[B[0]][0].id;
  const root = h('div.ps'), fama = h('div.ps-fama'), wall = h('div.ps-wall'), desk = h('div.ps-desk'), node = {}; root.append(wall, h('header.ps-head', {}, h('h1', {}, 'What You Have Learned'), fama), desk); el.append(root);
  for (const b of B) {
    const svg = SVG('svg', { viewBox: '0 0 300 470', class: 'ps-em', 'aria-hidden': 'true' }, SVG('g', { class: 'ink' }, ...DRAW[b]())), box = h('div.ps-box', {}, svg); lay[b].forEach((s, i) => { const [x, y] = AT[b][i], n = h('button.ps-node', { type: 'button', 'aria-label': s.name, style: { left: x / 3 + '%', top: y / 4.7 + '%' }, onclick: () => { if (cur === s.id) buy(); else pick(s.id); }, onpointerenter: e => { if (e.pointerType === 'mouse' && cur !== s.id) pick(s.id); } }, h('i')); node[s.id] = n; box.append(n); });
    wall.append(h(`section.ps-art.${b}`, {}, box, h('div.ps-name', {}, h('h2', {}, BRANCHES[b].name), h('p', {}, BRANCHES[b].line))));
  }
  const stop = controls(root, a => { if (a === 'ok') return buy(); if (a === 'back') return leave(); move(a); });
  function leave() { if (closed) return; closed = true; stop(); click('ui_back'); root.classList.add('out'); setTimeout(() => done?.(), 260); }
  function move(a) { // the nearest thing that way, on the wall as it is drawn
    const A = node[cur].getBoundingClientRect(), ax = A.x + A.width / 2, ay = A.y + A.height / 2, d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a]; let best = null, bs = 1e9; for (const id in node) { if (id === cur) continue; const r = node[id].getBoundingClientRect(), x = r.x + r.width / 2 - ax, y = r.y + r.height / 2 - ay, f = x * d[0] + y * d[1], s = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (f < 8 || s > f * 2.4) continue; const k = f + s * 1.7; if (k < bs) { bs = k; best = id; } } if (best) pick(best);
  }
  function pick(id) { cur = id; click('ui_move', 0.35); draw(); }
  function buy() { const w = P.why(cur); if (w) { if (w !== 'known') { desk.classList.remove('no'); void desk.offsetWidth; desk.classList.add('no'); click('ui_back'); } return; } if (!P.buy(cur)) return; node[cur].classList.add('new'); draw(); }
  function draw() {
    fama.replaceChildren(h('b', {}, String(P.free)), h('small', {}, 'renown to spend')); for (const id in node) { const w = P.why(id), c = node[id].classList; c.toggle('has', w === 'known'); c.toggle('can', w === ''); c.toggle('far', w === 'needs'); c.toggle('on', id === cur); } wall.querySelectorAll('.ps-art').forEach(s => s.classList.toggle('on', s.classList.contains(SKILLS[cur].branch)));
    const s = SKILLS[cur], w = P.why(cur), need = w === 'needs' ? 'After ' + s.needs.map(n => SKILLS[n].name).join(' or ') : ''; desk.className = 'ps-desk ' + s.branch;
    desk.replaceChildren(h('div.ps-who', {}, h('h3', {}, s.name), h('small', {}, s.native)), h('div.ps-say', {}, h('p', {}, s.text), h('p.eff', {}, s.say)), h('div.ps-do', {}, w === 'known' ? h('span.done', {}, 'Learned') : w === 'needs' ? h('span', {}, need) : h('button.go', { type: 'button', disabled: !!w, onclick: buy }, key('E', 'A'), w ? `${s.cost - P.free} more renown` : `Learn for ${s.cost}`), h('button', { type: 'button', onclick: leave }, key('Esc', 'B'), 'Close')));
  }
  draw(); click('ui_open'); return root;
}
