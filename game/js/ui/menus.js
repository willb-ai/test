// Title, pause, and every screen behind them. The HUD calls these three; they also accept (el, done) directly.
//   buildTitle(el, done)          done({action:'new'|'continue'|'chapter', index, stage}) then the chapter is loaded from here
//   buildPause(el, done)          done('resume'|'restart'|'title')
//   buildScreens(name, el, done)  map | codex | party | skills | settings | controls | chapters | credits
// Settings live in G.progress.settings: quality 0-2 (unset = automatic), master music sfx 0-1, sens 0.3-2.5, invertY, difficulty
// 'peon'|'hidalgo'|'conquistador', subs 0|1|2 (sets --subs on #ui: 0.88 1 1.25), unlockAll. applySettings() pushes them into the engine.
import { G, on, emit, clamp } from '../core/ctx.js';
import { LEVELS } from '../levels/index.js';
import { h, nav, item, slider, picker, toggle, hints, menusCss, sfx, roman, wait } from './menus_kit.js';
import { playable, revealed, chapterLabel, previewChapters } from './discovery.js';
import { voyagePlate } from './voyage.js';
import { poster, HUES } from './menus_art.js';
import { buildMap } from './map.js';
import { buildCodexBook as buildCodex } from './codex_book.js';

const CARD = { // one line each: the situation, never the outcome
  gallo: 'A beach, a storm, and a ship that has come to take everyone home.', puna: 'An island that welcomes you with music, and watches where you sleep.', sierra: 'A road no European has seen, straight up into the cold.',
  banos: 'Hernando de Soto rides ahead to meet a king who does not look up.', cajamarca: 'An empty square. An invitation to supper.', rescate: 'A prisoner raises his hand against the wall, and names a height.',
  vilcaconga: 'Soto has gone too far, too fast. Somewhere up there is a trumpet.', cusco: 'The city everything was for.', lima: 'An old man’s Sunday.',
};
const BRIDLE = { gallo: 'Survive and choose', puna: 'Command and cross', sierra: 'Climb, ride, explore', banos: 'Horsemanship and parley', cajamarca: 'Watch, wait, strike', rescate: 'Intrigue', vilcaconga: 'Chase and rescue', cusco: 'Wonder and stealth', lima: 'Hold the door' };

// ------------------------------------------------------------------------------------------------ settings
const SUBS = [0.88, 1, 1.25], DEF = { master: 0.9, music: 0.75, sfx: 0.9, sens: 1, invertY: false, difficulty: 'hidalgo', subs: 1, guide: 0, unlockAll: false };
const S = () => G.progress?.settings || {}, get = k => S()[k] ?? DEF[k], set = (k, v) => { S()[k] = v; applySettings(k); };
/** push stored settings into the running engine. Called at start-up and on every change. */
export function applySettings(only) {
  const is = (...k) => !only || k.includes(only); try {
    if (is('master', 'music', 'sfx')) G.audio?.setVolume?.({ master: get('master'), music: get('music'), sfx: get('sfx') });
    if (G.input && is('sens')) G.input.sens = get('sens'); if (G.input && is('invertY')) G.input.invertY = !!get('invertY');
    if (is('subs')) document.getElementById('ui')?.style.setProperty('--subs', SUBS[get('subs')] ?? 1);
    if (only === 'quality' && S().quality != null) { G.pipeline?.setQuality ? G.pipeline.setQuality(S().quality) : (G.quality = S().quality); } emit('settings', only || null);
  } catch (e) { console.warn('settings', e); } if (only) G.progress?.save?.();
}
setTimeout(function first(n = 0) { G.progress && G.input && G.audio ? applySettings() : n < 40 && setTimeout(first, 100, n + 1); }, 0);


// ------------------------------------------------------------------------------------------------ plumbing
const isEl = x => x && x.nodeType === 1;
/** accept both calling conventions: fn(el, done) and the HUD's fn(ui, {host}) -> Promise */
const adapt = build => (a, b) => { if (isEl(a)) return build(a, b || (() => {}), {}); return new Promise(res => build(b?.host || b?.el, res, b || {})); };
/**
 * A page: full-bleed panel laid over whatever is there, with its own focus. fill(body, page) -> may return {key, leave}
 * page.close() fades it and resolves page.closed
 */
function page(host, cls, fill, { title = '', note = '', hint = [['ok', 'Choose']], bare = false } = {}) {
  const body = h('div.m-body'), foot = h('footer.m-foot'), el = h('section.mm.m-page' + cls, title && h('header.m-head', h('h1', title), note && h('p', note)), body, foot); let n, end, ext = {}; const p = { el, body, foot, closed: new Promise(r => end = r), get nav() { return n; } };
  p.close = v => { if (p.dead) return; p.dead = true; n?.off(); ext.leave?.(); el.classList.remove('on'); setTimeout(() => el.remove(), 420); end(v); }; p.setHints = (l = hint) => foot.replaceChildren(hints(l, () => (ext.back || p.close)())); if (!bare) p.setHints();
  host.append(el); n = nav(el, { back: () => (ext.back || p.close)(), key: (k, e) => ext.key?.(k, e) }); ext = fill(body, p) || {}; menusCss().then(() => requestAnimationFrame(() => el.classList.add('on'))); if (G.test) el.classList.add('on'); n.refresh(); return p;
}
/** keep my focus manager quiet while somebody else's screen has the buttons */
const hush = host => { const n = nav(h('div'), { key: () => true }); return () => n.off(); };
function ask(host, text, sub, yes, no = 'Not yet') {
  return new Promise(res => { const p = page(host, '.m-ask', (b, pg) => { b.append(h('h2', text), sub && h('p', sub), h('div.m-list', item(no, () => pg.close(false), { first: true }), item(yes, () => pg.close(true)))); }, { bare: true }); p.closed.then(v => res(!!v)); });
}
const clock = t => { const m = Math.round((t || 0) / 60); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

// ------------------------------------------------------------------------------------------------ settings / controls
function settingsPage(host) {
  return page(host, '.m-set', b => {
    const q = S().quality, sec = (t, ...r) => h('section.m-sec', h('h3', t), ...r);
    b.append(
      sec('Picture', picker('Detail', [['auto', 'Automatic', 'Chosen for this machine'], [0, 'Plain', 'Older laptops and phones'], [1, 'Fine', 'Most machines'], [2, 'Full', 'A strong graphics card']], q ?? 'auto', v => { if (v === 'auto') { delete S().quality; G.progress?.save?.(); } else set('quality', v); }),
        picker('Subtitles', [[0, 'Small'], [1, 'Medium'], [2, 'Large']], get('subs'), v => { set('subs', v); ex.style.setProperty('--subs', SUBS[v]); })),
      sec('Sound', slider('All', get('master'), v => set('master', v)), slider('Music', get('music'), v => set('music', v)), slider('The world', get('sfx'), v => set('sfx', v))),
      sec('Hand', slider('Look speed', get('sens'), v => set('sens', v), { min: 0.3, max: 2.5, step: 0.1, show: v => v.toFixed(1) }), toggle('Invert vertical look', get('invertY'), v => set('invertY', v))),
      sec('Campaign', picker('Hardship', [['peon', 'Peón', 'Blows land softer. For the story and the road'], ['hidalgo', 'Hidalgo', 'As it was meant to be played'], ['conquistador', 'Conquistador', 'Three men with maces will kill you']], get('difficulty'), v => set('difficulty', v)),
        toggle('Show me the way', get('guide'), v => set('guide', v ? 1 : 0), ['The world shows you', 'Aims, markers and compass on screen']),
        toggle('All chapters open', get('unlockAll'), v => set('unlockAll', v), ['Turn on to reveal all titles and artwork', 'Show all chapters and play in any order'])));
    const ex = h('p.m-subs', 'We are a hundred and sixty-eight. Say it quietly.'); ex.style.setProperty('--subs', SUBS[get('subs')]); b.firstChild.append(ex);
  }, { title: 'Settings', hint: [['adjust', 'Change']] });
}
const CTRL = [
  ['On foot', [['Move', 'W A S D', 'Left stick'], ['Look', 'Mouse', 'Right stick'], ['Run', 'Shift', 'L3'], ['Jump, climb', 'Space', 'A'], ['Step aside, let go', 'C', 'B'], ['Use, speak, take', 'E', 'RB'], ['Call or mount your horse', 'H', 'D-pad up']]],
  ['With steel', [['Strike', 'Left click or J', 'X'], ['Heavy blow', 'F or K', 'Y'], ['Guard, parry', 'Right click or L', 'LB'], ['Aim', 'Q', 'LT'], ['Keep to one man', 'R', 'R3'], ['Bind a wound', 'V', 'D-pad down'], ['Call on Santiago', 'F and right click', 'Y and LB']]],
  ['The company', [['A companion acts. Hold to choose the order', '1  2  3', 'D-pad left, right'], ['Stay here, or to me', '4', '—'], ['Map', 'M', 'View'], ['Codex', 'N', '—'], ['The Company', 'P', '—'], ['What you have learned', 'O', '—'], ['Pause', 'Esc', 'Menu']]],
];
function controlsPage(host) {
  return page(host, '.m-ctl', b => { b.append(h('div.m-cols', CTRL.map(([t, r]) => h('section.m-sec', h('h3', t), h('table', h('tbody', r.map(([a, k, p]) => h('tr', h('td', a), h('td.k', k), h('td.p', p))))))), ), h('p.m-note', 'On a touch screen the buttons are drawn where your thumbs are. Drag the left side to walk and the right side to look.')); }, { title: 'Controls', hint: [] });
}

// ------------------------------------------------------------------------------------------------ chapters: nine slits of colour
/** closes with an index, or undefined */
function chaptersPage(host, { first } = {}) {
  return page(host, '.m-chap', (b, p) => {
    const P = G.progress, at = first ?? clamp(P?.last?.level ?? P?.unlocked ?? 0, 0, 8), strip = h('div.m-strip');
    LEVELS.forEach((L, i) => {
      if (!playable(P, i)) return;
      const known = revealed(P, i), r = P?.results?.[i], cv = h('canvas.m-plate');
      const src = known ? poster(L.id) : voyagePlate(innerWidth > innerHeight ? 1440 : 900, 1000);
      cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
      const start = i === P?.last?.level && P.last.stage ? 'From the beginning' : 'Begin';
      const c = h('button.m-slit', {
        'data-f': true, 'data-first': i === at, 'aria-label': chapterLabel(P, i),
        style: `--hue:${known ? HUES[L.id] : '#e8b961'}`,
        onclick: () => { if (!c.classList.contains('is-on')) return p.nav.focus(c); sfx('ui_ok'); p.close(i); }
      }, cv, h('b.m-num', L.num), h('div.m-cap',
        h('h2', known ? L.title : chapterLabel(P, i)),
        known ? [h('p.m-when', `${L.place}. ${L.date}`), h('p', CARD[L.id]), h('p.m-verb', BRIDLE[L.id])] : null,
        r ? h('p.m-res', `Finished in ${clock(r.time)}${r.deaths ? `, falling ${r.deaths === 1 ? 'once' : r.deaths + ' times'}` : ', never once falling'}`) : null,
        h('span.m-go', r ? 'Play again' : start)));
      strip.append(c);
    }); b.append(strip);
    return { key: k => { if (k === 'up' || k === 'down') { if (innerWidth > innerHeight) return true; } if (k === 'prev' || k === 'next') { p.nav.go(k === 'next' ? (innerWidth > innerHeight ? 'right' : 'down') : innerWidth > innerHeight ? 'left' : 'up'); return true; } return false; } };
  }, { title: 'Chapters', hint: [] });
}

// ------------------------------------------------------------------------------------------------ screens by name
async function partyish(host, which) {
  const m = await import('./party_screen.js'), un = hush(), box = h('div.m-host'); host.append(box); await new Promise(r => { const f = which === 'skills' ? m.buildSkillsScreen : m.buildPartyScreen; try { f(box, r); } catch (e) { console.error(which, e); r(); } }); box.classList.add('gone'); un(); setTimeout(() => box.remove(), 300);
}
async function credits() { const un = hush(); try { await G.ui?.credits?.(); } finally { un(); } }
/** open any screen over host; resolves when it is closed */
async function show(host, name, opts = {}) {
  switch (name) {
    case 'settings': return settingsPage(host).closed; case 'controls': return controlsPage(host).closed; case 'chapters': return chaptersPage(host, opts).closed;
    case 'party': case 'skills': return partyish(host, name); case 'credits': return credits();
    case 'map': case 'codex': return new Promise(res => (name === 'map' ? buildMap : buildCodex)(host, res, opts)); default: console.warn('no such screen', name);
  }
}
export function buildScreens(a, b, c) {
  if (typeof a === 'string') return void show(b, a).then(v => c?.(v)); // contract: (name, el, done)
  if (isEl(a)) return void show(a, c?.name || 'map').then(v => b?.(v)); const { name, host, el, ...o } = b || {}; return show(host || el, name, o).then(v => { if (name === 'chapters' && Number.isInteger(v)) setTimeout(() => G.RUN.load(v)); return v; });
}

// ------------------------------------------------------------------------------------------------ title
const LOGO = () => h('header.m-logo', h('h1', { 'aria-label': '168' }, h('span', '1'), h('span', '6'), h('span', '8')), h('p', 'God, Gold & Glory'));
async function title(el, done) {
  const root = h('div.mm.m-title'), shade = h('div.m-shade'), veil = h('div.m-veil'), menu = h('nav.m-list', { 'aria-label': 'Main menu' }), tag = h('p.m-tag'), face = h('div.m-face', LOGO(), menu, tag); root.append(shade, face, veil); el.append(root);
  let scene = null, gone = false, n = null, busy = false; G.mode = 'title'; G.input?.unlockPointer?.(); G.audio?.ambience?.('puna_wind'); G.audio?.music?.('title', { fade: 3 }); await menusCss(); if (G.test) root.classList.add('quick');
  const sceneReady = import('./title_scene.js').then(async m => { const seen = G.ui?._titleSeen; if (gone) return; scene = await m.createTitleScene(); if (gone) return scene.dispose(); if (seen) scene.skipIntro(); if (G.ui) G.ui._titleSeen = true; root.classList.add('lit'); }).catch(e => { console.error('title scene', e); root.classList.add('lit', 'flat'); });
  const leave = async r => {
    if (gone || busy) return;
    busy = true; n.off(); face.setAttribute('inert', ''); root.classList.add('leaving');
    sfx('ui_ok'); G.audio?.music?.(null, { fade: 1.5 });
    // An early Enter can beat the scene imports. Dispose the title before it can clear a live level.
    await Promise.all([sceneReady, G.ui.fade(true, G.test ? 0 : 1.1, true)]);
    gone = true; scene?.dispose(); root.remove(); done(r);
    setTimeout(() => G.RUN.load(r.index, r.stage || 0).catch(e => { console.error('load', e); G.lastError = String(e.stack || e); }), 0);
  };
  const sub = async name => { if (busy) return; busy = true; root.classList.add('under'); face.setAttribute('inert', ''); n.focus(null); const v = await show(el, name); G.audio?.music?.('title', { fade: 2 }); face.removeAttribute('inert'); root.classList.remove('under'); busy = false; build(name); if (name === 'chapters' && Number.isInteger(v)) leave({ action: 'chapter', index: v }); };
  const fresh = async () => { if (busy || gone) return; const P = G.progress; if (P?.hasSave?.()) { busy = true; face.setAttribute('inert', ''); const ok = await ask(el, 'Begin again?', 'The campaign you have will be written over: pages, renown, and the men’s trust in you.', 'Begin again'); face.removeAttribute('inert'); busy = false; if (!ok) return n.refresh(); } P?.reset?.(); leave({ action: 'new', index: 0 }); };
  function build(keep) {
    const P = G.progress, l = P?.last, L = l && LEVELS[l.level], it = []; if (L) it.push(['continue', item('Continue', () => leave({ action: 'continue', index: l.level, stage: l.stage }), { first: !keep, sub: chapterLabel(P, l.level) })]);
    it.push(['new', item(P?.hasSave?.() ? 'New campaign' : 'Begin', fresh, { first: !keep && !L })], ['chapters', item('Chapters', () => sub('chapters'))], ['codex', item('The Codex', () => sub('codex'))], ['settings', item('Settings', () => sub('settings'))], ['controls', item('Controls', () => sub('controls'))], ['credits', item('Credits', () => sub('credits'))]);
    menu.replaceChildren(...it.map(x => x[1])); menu.classList.toggle('two', true); tag.textContent = P?.finished ? 'The campaign is finished. The Codex stays open.' : ''; const k = it.find(x => x[0] === keep)?.[1]; if (n) { n.cur = null; n.focus(k || it[0][1], true); }
  }
  n = nav(root, {}); build(); n.refresh(); root.classList.add('on');
}
export const buildTitle = adapt(title);

// ------------------------------------------------------------------------------------------------ pause
function pause(el, done) {
  const P = G.progress, L = LEVELS[G.RUN?.index], was = G.paused; G.paused = true; G.input?.unlockPointer?.(); let n, busy = false, gone = false;
  const obj = G.ui?._objective || G.ui?.obj || '', goal = document.querySelector('.objective h4')?.textContent || (typeof obj === 'string' ? obj : ''), feast = P?.feast;
  const root = h('div.mm.m-pause'), left = h('div.m-face'), right = h('aside.m-side'); root.append(left, right); el.append(root);
  const out = v => { if (gone) return; gone = true; n.off(); root.classList.remove('on'); G.paused = was; setTimeout(() => root.remove(), 400); done(v); };
  const sub = async name => { if (busy) return; busy = true; root.classList.add('under'); left.setAttribute('inert', ''); await show(el, name); left.removeAttribute('inert'); root.classList.remove('under'); busy = false; n.refresh(); };
  const sure = async (a, b, c, v, run) => { if (busy) return; busy = true; left.setAttribute('inert', ''); const ok = await ask(el, a, b, c, 'Stay'); left.removeAttribute('inert'); busy = false; if (!ok) return n.refresh(); out(v); setTimeout(run, 30); };
  const found = P?.codex?.size || 0;
  left.append(L ? h('header.m-where', h('b', L.num), h('div', h('h1', revealed(P, G.RUN.index) ? L.title : L.place), revealed(P, G.RUN.index) ? h('p', L.place) : null)) : h('header.m-where', h('h1', 'Halt')),
    h('nav.m-list', { 'aria-label': 'Pause' }, item('Go on', () => out('resume'), { first: true }), item('Map', () => sub('map')), item('The Codex', () => sub('codex'), { sub: found ? `${found} ${found === 1 ? 'leaf' : 'leaves'}` : '' }), item('The Company', () => sub('party')), item('What you have learned', () => sub('skills'), { sub: P?.free ? `${P.free} renown` : '' }), item('Settings', () => sub('settings')), item('Controls', () => sub('controls')),
      h('hr'), item('Begin this passage again', () => sure('Begin this passage again?', 'You return to where it opened. What you have found stays found.', 'Begin it again', 'restart', () => G.RUN.startStage(G.RUN.stage))), item('Leave for the title', () => sure('Leave for the title?', 'You will come back to the start of this passage.', 'Leave', 'title', () => G.RUN.toTitle()))));
  right.append(...[goal && h('section', h('h3', 'To do'), h('p', goal)), feast && h('section', h('h3', feast.label || 'Today'), h('p', feast.name), feast.text && h('p.m-dim', feast.text)), P && h('section.m-purse', h('div', h('b', (P.oro || 0).toLocaleString('en')), h('span', 'gold pesos')), h('div', h('b', (P.fama || 0).toLocaleString('en')), h('span', 'renown')))].filter(Boolean));
  n = nav(root, { back: () => out('resume') }); n.refresh(); menusCss().then(() => requestAnimationFrame(() => root.classList.add('on'))); if (G.test) root.classList.add('on');
}
export const buildPause = adapt(pause);

/** ?demo=ui/menus&screen=title|pause|map|codex|settings|controls|chapters|party|skills&all=1 */
export async function demo(GG, q) {
  const s = q.get('screen') || 'title', host = h('div', { style: 'position:absolute;inset:0;pointer-events:auto;z-index:20' }); G.ui.el.append(host); if (q.get('all') === '1') previewChapters(GG.progress);
  if (s === 'title') { G.mode = 'title'; return buildTitle(host, v => { console.log('title done', JSON.stringify(v)); host.remove(); }); }
  if (s === 'pause') return buildPause(host, v => { console.log('pause done', v); host.remove(); }); buildScreens(s, host, v => { console.log('closed', s, v); host.remove(); });
}
