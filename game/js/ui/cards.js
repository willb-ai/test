// Full-page things: chapter card, vista, a rival's name, the page found, the chronicle leaf, the end, the credits, the loading plate.
import { arrival, revealed } from './discovery.js';
import { voyagePlate } from './voyage.js';
import { LEVELS } from '../levels/index.js';
import { G, clamp } from '../core/ctx.js';
import { el, svg, clock, auto, focus, sfx, fmt, cap, icon, stave, CROSS } from './hud_dom.js';
import { posterArt, LIGHT_ART, HUE } from './hud_art.js';
import { paper, hand } from './hud_ink.js';
import { whois } from './hud_portrait.js';
let CODEX = {}; import('../data/codex.js').then(m => { CODEX = m.CODEX || {}; }, () => { });
const TIPS = [
  'Xerez counted the company that turned for the mountains: sixty-two on horses, a hundred and two on foot. Three of them had handguns.',
  'The road of the Inca was built for feet and for llamas. Where the hill is steep the road becomes a stair, and a horse must think about it.',
  'Runners carried the news in relays. A message could outpace any horse in the company.',
  'Pizarro never learned to read. A clerk wrote the name; he drew a flourish on either side of it.',
  'Red shell from warm water was worth more here than gold. They had asked for it from the gods, and the gods liked it.',
  'A knotted cord could hold a census, a harvest, an army. What else it could hold, nobody now alive can say.',
  'A horse on the flat is a terror. A horse on a slope is a liability with an opinion.',
  'A sling stone can break a sword. Close the distance, or find a wall.',
  'Raise the guard as the blow falls, not before. {block}',
  'Everything can be climbed while the breath lasts. Look for the ledge where you will rest.',
  'Raise the Cross on a summit and the country below it opens.',
  'Whatever the Sapa Inca had touched was put away in chests. Once a year the chests were burned.',
  'Men who have eaten something hot climb better. Nobody has ever needed this proved.',
  'Steel turns bronze. Bronze, swung two-handed, does not much care.',
];
const shot = (c, q = .9) => { try { return `url(${c.toDataURL('image/jpeg', q)})`; } catch { return 'none'; } };
let leafUrl = null; export const leafPaper = () => leafUrl ||= (() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; paper(c.getContext('2d'), 900, 1200, 11); return shot(c, .92); })();
const mmss = s => s >= 3600 ? `${s / 3600 | 0} h ${String((s % 3600) / 60 | 0).padStart(2, '0')} m` : `${s / 60 | 0} m ${String(s % 60 | 0).padStart(2, '0')} s`;
export function createCards(low, high, hooks) {
  let live = null; // the one timed card on stage
  /** show a timed card in `low`; confirm hurries it once it has been read */
  function card(node, dur) {
    if (auto()) return Promise.resolve();
    live?.();
    return new Promise(res => {
      let gone = false, release;
      low.append(node); void node.offsetWidth; node.classList.add('on');
      const out = () => {
        if (gone) return;
        gone = true; off(); release?.(); live = null;
        node.style.pointerEvents = 'none'; node.classList.remove('on'); node.classList.add('out');
        clock.after(.7, () => node.remove()); res();
      };
      const off = clock.after(dur, out); live = out;
      if (node.classList.contains('chapter')) {
        // The name and date take two seconds to arrive. After that the reader can turn the page.
        const controls = { confirm: out, grace: 2, canvasClick: true };
        release = focus.push(controls);
        node.style.pointerEvents = 'auto';
        node.onpointerdown = e => {
          e.preventDefault();
          if (focus.top === controls && controls.age >= controls.grace) out();
        };
      }
    });
  }
  function screen(node, h = {}) { high.append(node); void node.offsetWidth; node.classList.add('on'); const rel = focus.push({ grace: .5, ...h }); hooks.modal(true); G.input.unlockPointer(); return () => { rel(); hooks.modal(false); node.classList.remove('on'); clock.after(.6, () => node.remove()); }; }
  const btn = (t, fn, cls = '') => el('button.btn' + cls, { type: 'button', onclick: fn }, el('span', t));
  const screens = new Set(); let found = [], showing = false, load = null, loadId = null;
  function nextFound() {
    if (showing || !found.length) return; showing = true; const id = found.shift(), E = CODEX[id] || {}, name = (E.name || E.title || '').replace(/\//g, ' ') || id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()), c = document.createElement('canvas'); c.width = 260; c.height = 320; const x = c.getContext('2d'); paper(x, 260, 320, id.length * 7 + 1);
    if (CODEX[id]) import('./codex_folio.js').then(m => { const t = document.createElement('canvas'); t.width = 260; t.height = 320; m.drawFolio(t.getContext('2d'), 260, 320, id, { crop: true }); x.drawImage(t, 0, 0); }).catch(() => sprig(x, id)); else sprig(x, id); // the true leaf out of the book, when the book has it
    const n = el('div.found', el('div.found-leaf', c), el('div.found-t', el('small', 'A page for the codex'), el('h3', name), typeof E.native === 'string' && E.native ? el('em', E.native) : null, el('p', cap('codex'), 'Read it'))); low.append(n); void n.offsetWidth; n.classList.add('on'); G.audio?.stinger?.('codex'); clock.after(5.2, () => { n.classList.remove('on'); clock.after(.6, () => { n.remove(); showing = false; nextFound(); }); });
  }
  const sprig = (x, id) => { const P = hand(x, id.length * 31 + id.charCodeAt(0)); P.line([[130, 290], [126, 210], [136, 130], [130, 50]], { w: 3 }); for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, y = 250 - i * 30; P.shape([[130, y], [130 + s * 30, y - 26], [130 + s * 62, y - 34], [130 + s * 40, y - 4]], i % 3 ? '#5f9a4a' : '#2f8f7a', { w: 2 }); } P.ring(130, 46, 16, { c: '#d2452b', w: 2 }); P.ring(130, 46, 6, { c: '#edbf2f', w: 1.5 }); };
  const api = {
    /** {num,title,place,date}: over the live picture */
    chapter(m = {}) { if (auto()) return Promise.resolve(); m = arrival(G.progress, m); G.audio?.stinger?.('chapter'); return card(el('div.chapter', svg('0 0 24 300', `<polygon points="${stave(300, 7.5, 8, true, .7)}" fill="#c8102e"/>`, 'ch-stave'), el('div', m.num ? el('small', m.num) : null, el('h1', el('span', m.title || '')), el('p', [m.place, m.date].filter(Boolean).join('   ·   ')))), 5); },
    /** the Cross stands on a summit */
    vista(name = '', { title = 'The Cross is raised', sub = '' } = {}) { if (auto()) return Promise.resolve(); G.audio?.stinger?.('vista'); return card(el('div.vista', svg('3 1 18 22', `<path d="${CROSS}"/>`), el('h2', title), el('p', name), sub ? el('small', sub) : null), 4.6); },
    levelUp({ title = 'An art is learned', text = '', sub = '' } = {}) { if (auto()) return Promise.resolve(); G.audio?.stinger?.('levelup'); return card(el('div.vista.learn', icon('laurel'), el('h2', title), text ? el('p', text) : null, sub ? el('small', sub) : null), 3.6); },
    /** a held shot and a name. Combat holds the shot; this is the name. */
    champion({ actor, name, title, quote } = {}) { if (auto()) return Promise.resolve(); const w = whois(actor), own = actor && !G.director.active && actor.pos; if (own) G.director.closeup(actor, { dist: 2.6, side: .9, dur: 3.2, push: .35, fov: 34 }); const q = typeof quote === 'object' ? quote?.text : quote; return card(el('div.champ', el('i'), el('div', el('small', title || actor?.title || w.title || ''), el('h1', el('span', name || w.name)), q ? el('p', q) : null)), q ? 3.4 : 2.9).then(() => { if (own) G.director.release(); }); },
    codexCard(id) { if (auto()) return; found.push(id); nextFound(); },
    get loadingActive() { return !!load; },
    loading(meta, pct = 0) {
      if (!meta) { if (load) { const n = load; load = null; loadId = null; n.classList.add('out'); clock.after(.9, () => n.remove()); } return; }
      if (loadId !== meta.id) {
        load?.remove(); loadId = meta.id;
        const W = Math.min(1920, Math.max(900, innerWidth)), tall = innerHeight > innerWidth;
        const w = tall ? Math.round(W * .8) : W, h = Math.round(w * clamp(innerHeight / innerWidth, .42, tall ? 2.4 : .8));
        const known = revealed(G.progress, LEVELS.findIndex(l => l.id === meta.id));
        const heading = known
          ? el('div.ld-t', el('small', [meta.num, meta.date].filter(Boolean).join('   ·   ')), el('h1', meta.title), el('p', meta.place))
          : el('div.ld-t', tall ? { style: { top: '72%' } } : null, el('h1', `Chapter ${meta.num}`));
        load = el('div.loading' + (known && LIGHT_ART.has(meta.id) ? '.light' : ''),
          { style: { '--hue': known ? HUE[meta.id]?.[1] || '#ffc72c' : '#e8b961' } },
          el('div.ld-art', known ? posterArt(meta.id, w, h) : voyagePlate(w, h)), heading,
          known && (G.progress?.finished || G.progress?.settings?.unlockAll) ? el('p.ld-tip', ...fmt(TIPS[(hashTip++) % TIPS.length])) : null,
          el('div.ld-bar', { role: 'progressbar', 'aria-label': 'Loading chapter' }, el('i')));
        high.append(load);
      }
      load.querySelector('.ld-bar').setAttribute('aria-valuenow', Math.round(100 * clamp(pct)));
      load.querySelector('.ld-bar i').style.transform = `scaleX(${clamp(pct)})`;
    },
    /** the leaf at the end of a mission: what happened, what is argued over, what is ours */
    chronicle(d = {}) {
      if (auto()) return Promise.resolve(); const id = G.level?.meta?.id || d.id || 'cajamarca', m = G.level?.meta || {}, S = d.score || {}, src = (d.sources || []).filter(s => !/docs\/research/.test(s)), sec = (h, t, c = '') => t ? el('section' + c, el('h3', h), el('p', t)) : null;
      const art = el('div.ch-art', posterArt(id, 1200, 520)), body = el('div.ch-cols', el('div', art, el('small.ch-over', [m.num, m.place, m.date].filter(Boolean).join('  ·  ')), el('h2', d.title || m.title || ''), sec('What happened', d.happened, '.first')), el('div', sec('What is disputed', d.disputed), sec('What we made up', d.invented), d.quote ? el('blockquote', el('p', `“${d.quote.text}”`), el('cite', d.quote.by || '')) : null, src.length ? el('section.src', el('h3', 'Who says so'), el('p', src.join('. ') + '.')) : null, el('p.honest', 'Buildings, crowds and mountains are drawn larger here than they were. They were large.')));
      const row = el('ul.ch-score', el('li', el('b', mmss(d.time || 0)), 'on the road'), el('li', el('b', String(S.deaths || 0)), S.deaths === 1 ? 'fall' : 'falls'), S.kills ? el('li', el('b', String(S.kills)), 'beaten in arms') : null), scroll = el('div.ch-scroll', body);
      return new Promise(res => { const ok = () => { if (!close) return; const c = close; close = null; screens.delete(ok); sfx('page'); c(); res(); }, page = el('div.chron', { style: { '--paper': leafPaper() } }, el('div.ch-leaf', scroll, el('div.ch-foot', row, btn('Turn the page', ok, '.red')))); let close = screen(page, { confirm: ok, move: (x, y) => scroll.scrollBy({ top: y * 140, behavior: 'smooth' }), grace: .8 }); screens.add(ok); sfx('page'); });
    },
    gameOver({ reason = '', quote = null } = {}) {
      if (auto()) return Promise.resolve('retry'); G.audio?.stinger?.('defeat'); const q = quote ? typeof quote === 'string' ? { text: quote } : quote : null;
      return new Promise(res => { let sel = 0; const fin = v => { if (!close) return; const c = close; close = null; screens.delete(kill); sfx(v === 'retry' ? 'ui_ok' : 'ui_back'); c(); res(v); }, kill = () => fin('retry'), b = [btn('Get up', () => fin('retry'), '.red'), btn('Leave it here', () => fin('quit'))], mark = i => { sel = i; b.forEach((e, k) => e.classList.toggle('sel', k === i)); }; mark(0); b.forEach((e, i) => e.addEventListener('pointerenter', () => mark(i))); const n = el('div.over', el('div.over-in', el('p.dies', { lang: 'la' }, el('span', 'Dies iræ, dies illa,'), el('span', 'solvet sæclum in favilla.')), el('h1', reason || 'You fell.'), q ? el('p.over-q', q.text, q.by ? el('cite', q.by) : null) : null, el('div.row', ...b))); let close = screen(n, { confirm: () => fin(sel ? 'quit' : 'retry'), move: (x, y) => { if (x || y) { mark(1 - sel); sfx('ui_move'); } }, grace: 1.1 }); screens.add(kill); });
    },
    credits() {
      if (auto()) return Promise.resolve(); G.audio?.music?.('credits', { fade: 2 }); const finished = G.progress?.finished, A = (h, ...l) => el('section', h ? el('h3', h) : null, ...l.filter(Boolean).map(t => el('p', t)));
      const roll = el('div.cr-roll', el('h1', '168'), el('p.cr-sub', 'God, Gold & Glory'), finished ? [A('', 'Juan de Barbarán and his wife buried Francisco Pizarro in haste. There was barely time to put the mantle of Santiago on him. Barbarán paid for the candles.'), A('The empire', 'Manco Inca rose against the men he had been crowned by, and very nearly finished them. His sons held out in the forest at Vilcabamba until 1572.')] : null, A('Those who wrote it down', 'Francisco de Xerez', 'Pedro Sancho', 'Miguel de Estete', 'Cristóbal de Mena', 'Hernando Pizarro', 'Pedro Pizarro', 'Diego de Trujillo', 'Pedro Cieza de León', 'Juan de Betanzos', 'Titu Cusi Yupanqui', 'Felipe Guaman Poma de Ayala', 'Inca Garcilaso de la Vega'), A('Those who could not', 'The keepers of the cords', finished && 'The bearers who would not put it down', 'The interpreters', 'The men and women brought from Nicaragua, Panama and Africa, whom the lists do not name'), A('Music', 'Wolfgang Amadeus Mozart: Mass in C minor, K. 427 (1783). He never finished it.', "St Matthew's Choir and West London Sinfonia, recorded in concert, 11 June 2011", 'Given to the public domain (CC0). archive.org/details/MozartCMinorMass-2011', finished && 'The Kyrie is heard once.'), A('Words', 'Dies iræ and Salve Regina are sung as they were then.', 'Whatever is invented, the Chronicle pages say so.'), A('Made with', 'Three.js', 'Grenze Gotisch, IM Fell and Alegreya Sans, under the SIL Open Font License', 'Scanned surfaces from Poly Haven and ambientCG, CC0', 'Every borrowed thing is listed in assets/CREDITS.md'), svg('3 1 18 22', `<path d="${CROSS}"/>`, 'cr-cross'), finished && el('p.cr-end', { lang: 'la' }, 'Requiem æternam dona eis, Domine.'));
      const n = el('div.credits', el('div.ld-art', finished ? posterArt('lima', 1400, 900) : voyagePlate(1400, 900)), roll, el('p.cr-skip', cap('skip'), 'Skip')); return new Promise(res => { let y = innerHeight, off = null; const fin = () => { if (!close) return; const c = close; close = null; off?.(); tickers.delete(t); screens.delete(fin); c(); res(); }, t = dt => { y -= dt * 46; roll.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; if (y < -roll.offsetHeight + innerHeight * .42) { tickers.delete(t); off = clock.after(5, fin); } }; n.addEventListener('pointerdown', e => { if (e.target.closest('.cr-skip')) fin(); }); let close = screen(n, { confirm: fin, back: fin, grace: 1.5 }); tickers.add(t); screens.add(fin); });
    },
    update(dt) { for (const t of [...tickers]) t(dt); }, hurry() { live?.(); }, get carding() { return !!live; },
    reset() { live?.(); found = []; showing = false; low.querySelectorAll('.found').forEach(e => e.remove()); },
  }; const tickers = new Set(); let hashTip = Math.floor(Math.random() * TIPS.length); return api;
}
