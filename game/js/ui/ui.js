// The whole page over the picture. Composes hud, dialogue, cards, touch and the menus (js/ui/menus.js). See docs/ENGINE.md for the contract.
import { G, on } from '../core/ctx.js';
import { el, clock, auto, focus, sfx } from './hud_dom.js';
import { createHud } from './hud.js';
import { createDialogue } from './dialogue.js';
import { createCards } from './cards.js';
import { createTouch } from './touch.js';
import { portrait, whois } from './hud_portrait.js';
import { voyagePlate } from './voyage.js';
import { posterArt } from './hud_art.js';
import * as dom from './hud_dom.js';
export const demo = async (GG, q) => (await import('./demo.js')).demo(GG, q);
const KEYS = { map: 'map', codex: 'codex', party: 'party', skills: 'skills' };
export function createUI(root) {
  root.replaceChildren(); const layer = n => { const e = el('div.l.l-' + n); root.append(e); return e; };
  const lHud = layer('hud'), lTouch = layer('touch'), lBox = layer('box'), lFade = layer('fade'), lTalk = layer('talk'), lCard = layer('card'), lScreen = layer('screen'), lTop = layer('top'); lBox.append(el('i'), el('i'));
  let boxed = false, modal = 0, talking = false, walking = false, menus = null, open = null, overlays = new Set(), wasLocked = false, shade = 0;
  const hud = createHud(lHud), cards = createCards(lCard, lScreen, { modal: v => { modal = Math.max(0, modal + (v ? 1 : -1)); } });
  const talk = createDialogue(lTalk, { modal: v => { modal = Math.max(0, modal + (v ? 1 : -1)); }, talking: (v, w) => { talking = v; walking = !!w; root.classList.toggle('talking', v && !w); root.classList.toggle('walk-talk', v && !!w); } });
  const menuReady = import('./menus.js').then(m => { menus = m; }, e => { if (!/fetch|import|404|load/i.test(e?.message || '')) console.error('menus', e); });
  const ui = {
    get _objective() { return hud.goal; },
    el: root, layers: { hud: lHud, talk: lTalk, card: lCard, screen: lScreen, top: lTop }, dom, clock, focus, portrait, whois, posterArt, sfx,
    bark: (w, t, d) => hud.bark(w, t, d), setObjective: (t, s) => hud.setObjective(t, s), marker: t => hud.marker(t), toast: (t, o) => hud.toast(t, o || {}), prompt: l => hud.prompt(talking && !walking ? null : l), counter: (i, o) => hud.counter(i, o), bossBar: a => hud.bossBar(a), timer: (s, l) => hud.timer(s, l), hint: (t, d) => hud.hint(t, d),
    letterbox(v) { if (v === boxed) return; boxed = v; root.classList.toggle('boxed', v); },
    /** resolves when the picture is fully hidden / fully back */
    fade(black, dur = .8, realtime = false) { shade = black ? 1 : 0; lFade.style.transitionDuration = dur + 's'; lFade.classList.toggle('on', !!black); if (!dur || auto()) return Promise.resolve();
      return realtime && !G.test ? new Promise(resolve => setTimeout(resolve, dur * 1000)) : clock.wait(dur); },
    get faded() { return shade > 0; },
    loading(meta, pct) { cards.loading(meta, pct); },
    get coversWorld() { return cards.loadingActive || talk.inDark; },
    loadFailed() {
      G.input.clear(); G.input.unlockPointer();
      return list('.pse', [el('h2', 'The chapter could not open.')], ['Try again', 'Return to title']);
    },
    dialogue: (l, o) => talk.dialogue(l, o), choice: o => talk.choice(o), interlude: l => talk.interlude(l),
    chapter: m => cards.chapter(m), vista: (n, o) => cards.vista(n, o), levelUp: o => cards.levelUp(o), champion: o => cards.champion(o), codexCard: id => cards.codexCard(id), chronicle: d => cards.chronicle(d), gameOver: d => cards.gameOver(d), credits: () => cards.credits(),
    /** build(el, done) fills a full-screen panel; resolves with done(value). Game mode is the caller's business. */
    overlay(build, { cls = '', unlock = true } = {}) { return new Promise(res => { const e = el('div.overlay' + (cls ? '.' + cls : '')); let over = false; const done = v => { if (over) return; over = true; overlays.delete(done); modal = Math.max(0, modal - 1); e.classList.remove('on'); clock.after(.3, () => e.remove()); res(v); }; overlays.add(done); modal++; if (unlock) G.input.unlockPointer(); lScreen.append(e); const r = build(e, done); void e.offsetWidth; e.classList.add('on'); if (r?.catch) r.catch(x => { console.error('overlay', x); done(undefined); }); }); },
    async title() { await menuReady; lFade.style.transitionDuration = '1.2s'; lFade.classList.remove('on'); shade = 0; G.input.unlockPointer(); if (menus?.buildTitle) { try { return await run(menus.buildTitle, {}); } catch (e) { console.error('title', e); } } return plainTitle(); },
    /** pause sheet: stops the world until it is closed */
    async pause() { if (open || G.mode !== 'play' || modal > 0) return; await menuReady; if (open || G.mode !== 'play') return; open = 'pause'; await sheet(menus?.buildPause, {}, () => plainPause()); },
    /** 'map' | 'codex' | 'party' | 'skills' | 'settings' ... */
    async screen(name, opts = {}) { if (open) return; if (name === 'pause') return ui.pause(); await menuReady; if (open) return; const f = menus?.buildScreens; if (!f) return; open = name; await sheet(f, { name, ...opts }, () => Promise.resolve()); },
    onDevice() { hud.prompt(null); },
    get touch() { return touch; }, get busy() { return modal > 0 || !!open || talk.choosing; }, get modal() { return modal; }, get inFight() { return hud.inFight; }, get openScreen() { return open; },
    /** stage torn down: nothing of it may linger. The fade stays as it is. */
    reset() { talk.reset(); hud.reset(); cards.reset(); touch.reset(); for (const d of [...overlays]) d(undefined); ui.letterbox(false); },
    update(dt) {
      clock.update(dt); talk.update(dt); cards.update(dt); focus.update(dt); const play = G.mode === 'play' && !boxed && !modal && !open && !shade && !cards.carding, I = G.input; hud.update(dt, play); touch.update(dt, play);
      if (!play || focus.active || G.test?.auto) return; if (I.pressed('pause')) { I.consume('pause'); ui.pause(); return; } if (G.player && !G.player.dead) for (const a in KEYS) if (I.pressed(a)) { I.consume(a); ui.screen(KEYS[a]); return; }
    },
    resize(w, h) { const W = w || innerWidth, H = h || innerHeight, b = Math.max(H * .07, Math.min(H * .15, (H - W / 2.39) / 2)); root.style.setProperty('--box', (W < H ? H * .1 : b).toFixed(0) + 'px'); root.classList.toggle('tall', W < H); root.classList.toggle('small', Math.min(W, H) < 560); hud.resize(); menus?.resize?.(W, H); },
  };
  const touch = createTouch(lTouch, ui);
  /** menus.js builders: fn(ui, opts) -> Promise, or element, or {el, done:Promise}; or fn(host, ui, opts). Whatever comes back is waited for. */
  async function run(fn, opts) { const host = el('div.sheet'); lScreen.append(host); modal++; try { let r = fn(ui, { ...opts, host, el: host }); r = await r; if (r?.nodeType && !r.isConnected) host.append(r); if (r?.el && !r.el.isConnected) host.append(r.el); return r?.done ? await r.done : r; } finally { modal = Math.max(0, modal - 1); host.classList.add('out'); clock.after(.4, () => host.remove()); } }
  async function sheet(fn, opts, plain) { const was = G.mode, hadLock = G.input.locked || wasLocked; G.paused = true; G.mode = 'menu'; G.input.clear(); G.input.unlockPointer(); sfx('ui_open'); try { await (fn ? run(fn, opts) : plain()); } catch (e) { console.error('screen', e); } finally { open = null; G.paused = false; if (G.mode === 'menu') { G.mode = was; G.input.clear(); if (hadLock) G.input.lockPointer(); } wasLocked = false; } }
  const list = (cls, head, items) => new Promise(res => { let sel = 0; const b = items.map((t, i) => el('button.btn', { type: 'button', onclick: () => fin(i), onpointerenter: () => mark(i) }, el('span', t))), n = el('div.plain' + cls, ...head, el('div.col', ...b)), mark = i => { sel = i; b.forEach((e, k) => e.classList.toggle('sel', k === i)); }, rel = focus.push({ confirm: () => fin(sel), back: () => { if (cls !== '.ttl') fin(0); }, move: (x, y) => { if (y) mark((sel + y + b.length) % b.length); } }), fin = i => { rel(); n.classList.remove('on'); clock.after(.5, () => n.remove()); res(i); }; lScreen.append(n); void n.offsetWidth; n.classList.add('on'); mark(0); });
  async function plainTitle() { const P = G.progress, go = P?.hasSave?.() && P.last, items = go ? ['Continue', 'Begin again'] : ['Begin']; const i = await list('.ttl', [el('div.ld-art', voyagePlate(1600, 900)), el('h1', '168'), el('p', 'God, Gold & Glory')], items); if (go && i === 0) return G.RUN.load(P.last.level, P.last.stage); P?.reset?.(); return G.RUN.load(0); }
  async function plainPause() { const i = await list('.pse', [el('h2', 'Halt')], ['Go on', 'Begin this passage again', 'Leave for the title']); if (i === 1) setTimeout(() => G.RUN.startStage(G.RUN.stage)); if (i === 2) setTimeout(() => G.RUN.toTitle()); }
  on('codex', id => { if (G.mode !== 'menu') ui.codexCard(id); }); on('vista', v => { const o = typeof v === 'object' && v ? v : { id: v }; ui.vista(o.name || (o.id ? String(o.id).replace(/_/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase()) : ''), o); });
  on('pointer-unlocked', () => { if (G.mode === 'play' && !modal && !open && !talk.choosing && !document.hidden) { wasLocked = true; ui.pause(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.test) ui.pause(); });
  ui.resize(); return ui;
}
