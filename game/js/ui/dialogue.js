// Speech and decisions. In a cutscene: a painted leaf, a name, and the line, in your own time. While walking: a smaller caption that moves on by itself.
import { G, clamp } from '../core/ctx.js';
import { actorById } from '../core/actor.js';
import { el, clock, auto, focus, sfx, fmt, cap, put } from './hud_dom.js';
import { whois, portrait } from './hud_portrait.js';
const RATE = 52, norm = l => Array.isArray(l) ? { who: l[0], text: l[1], ...(l[2] || {}) } : l, dwell = t => clamp(1.3 + t.length * .058, 2, 8.5);
const PAUSE = { '.': .26, '?': .26, '!': .24, ',': .1, ';': .16, ':': .16, '…': .3, '—': .14 };
export function createDialogue(root, hooks) {
  const box = el('div.dlg', { role: 'dialog', 'aria-live': 'polite' }), leaf = el('div.dlg-leaf'), name = el('h3.dlg-name'), title = el('small.dlg-title'), shown = el('span'), rest = el('span.rest'), text = el('p.dlg-text', shown, rest), next = el('div.dlg-next'), catcher = el('div.dlg-catch'); box.append(leaf, el('div.dlg-body', el('div.dlg-head', name, title), text, next)); root.append(catcher, box);
  const ch = el('div.choice'), dark = el('div.dark'); root.append(ch, dark);
  let cur = null, last = '';
  const face = (o, w) => { const k = w.human ? w.key + '|' + (o.mood || 'neutral') : ''; if (k === last) return; const swap = k.split('|')[0] !== last.split('|')[0]; last = k; box.classList.toggle('bare', !w.human); if (!w.human) { leaf.replaceChildren(); return; } const c = portrait(w.human, { seed: w.key, mood: o.mood }); c.className = ''; leaf.replaceChildren(c); if (swap) { leaf.classList.remove('turn'); void leaf.offsetWidth; leaf.classList.add('turn'); } };
  /** lines: [who,text,{mood}] | {who,text,mood}. Resolves after the last */
  function dialogue(lines, opts = {}) {
    lines = (lines || []).map(norm).filter(l => l && l.text != null); if (!lines.length) return Promise.resolve(); if (auto()) { for (const l of lines) act(l); return Promise.resolve(); } end();
    return new Promise(res => { cur = { lines, i: -1, res, opts, n: 0, t: 0, wait: 0, full: false, hold: 0, rel: null, walk: false }; step(); });
  }
  const act = l => { const a = typeof l.who === 'object' ? l.who : l.who === 'pizarro' ? G.player : actorById(l.who) || G.actors.find(q => q.spec?.cast === l.who || q.name === l.who); if (a && !a.dead) a.human?.expression?.(l.mood || 'neutral'); return a; };
  const coast = () => G.level?.meta?.id === 'gallo';
  function step() {
    const c = cur; if (!c) return; if (++c.i >= c.lines.length) { end(); return; } const l = c.lines[c.i], w = whois(l.who), walk = c.opts.walk ?? (G.mode === 'play'); if (walk !== c.walk || !c.rel) { c.walk = walk; c.rel?.(); c.rel = walk ? () => {} : focus.push({ confirm: advance, grace: .15, canvasClick: true }); }
    act(l); c.text = l.text; c.n = 0; c.pause = 0; c.full = false; c.hold = 0; box.classList.toggle('coast', coast());
    if (coast()) { leaf.replaceChildren(); last = ''; }
    else face(l, w);
    put(name, w.name); put(title, w.title || ''); shown.textContent = ''; rest.textContent = l.text; box.classList.toggle('walk', walk); box.classList.toggle('blank', !w.name); catcher.classList.toggle('on', !walk); next.replaceChildren(); next.classList.remove('on'); box.classList.add('on'); hooks.talking(true, walk);
    if (coast()) { c.n = c.text.length; paint(c); }
    else sfx('quill', { vol: .1, rate: .9 + (c.i % 3) * .1 });
  }
  function advance() { const c = cur; if (!c) return; if (!c.full) { c.n = c.text.length; paint(c); return; } sfx('page', { vol: .25 }); step(); }
  function paint(c) { const n = Math.floor(c.n); if (n >= c.text.length) { c.full = true; c.hold = 0; if (!c.walk) { next.replaceChildren(cap('interact')); next.classList.add('on'); } } shown.textContent = c.text.slice(0, n); rest.textContent = c.text.slice(n); }
  function end() { const c = cur; if (!c) return; cur = null; c.rel?.(); box.classList.remove('on'); catcher.classList.remove('on'); hooks.talking(false); c.res(); }
  catcher.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'touch') G.input.device = 'touch'; advance(); });
  // ---- a choice: cards cut on the diagonal
  let pick = null;
  function choice({ prompt = '', options = [] }) {
    if (!options.length) return Promise.resolve(null); if (auto()) return Promise.resolve(options[0].id); closeChoice();
    return new Promise(res => {
      let sel = 0, done = false; const was = G.mode, grab = was === 'play', locked = G.input.locked; if (grab) { G.mode = 'menu'; if (G.player) G.player.vel.set(0, 0, 0); } hooks.modal(true); G.input.clear(); G.input.unlockPointer();
      const cards = options.map((o, i) => el('button.card', { type: 'button', style: { '--i': i }, onpointerenter: e => { if (e.pointerType === 'mouse') mark(i); }, onclick: () => take(i) }, el('i', String(i + 1)), el('span', el('b', ...fmt(o.text)), o.hint ? el('small', ...fmt(o.hint)) : null)));
      ch.classList.toggle('coast', coast());
      ch.replaceChildren(el('div.choice-in', prompt ? el('p', ...fmt(prompt)) : null, ...cards)); void ch.offsetWidth; ch.classList.add('on');
      const mark = i => { if (i !== sel) sfx('ui_move'); sel = i; cards.forEach((c, k) => c.classList.toggle('sel', k === i)); }, n = options.length; cards[0].classList.add('sel');
      const take = i => { if (done) return; done = true; mark(i); sfx('ui_ok'); cards[i].classList.add('took'); ch.classList.add('out'); rel(); clock.after(.42, () => finish(options[i].id, true)); };
      const rel = focus.push({ confirm: () => take(sel), move: (x, y) => { const d = y || x; if (d) mark((sel + d + n) % n); }, num: k => { if (k <= n) take(k - 1); }, grace: .35 });
      const finish = (id, ok) => { pick = null; rel(); ch.classList.remove('on', 'out'); ch.replaceChildren(); if (grab && G.mode === 'menu') { G.mode = was; if (locked && ok) G.input.lockPointer(); } hooks.modal(false); res(id); }; pick = finish; sfx('ui_open');
    });
  }
  function closeChoice() { pick?.(null, false); }
  // ---- two voices in the dark. No plates, no faces: one sits low and left, the other near and to the right.
  function interlude(lines) {
    lines = (lines || []).map(norm).filter(l => l?.text); if (!lines.length || auto()) return Promise.resolve(); hooks.modal(true); dark.replaceChildren(); dark.classList.add('on');
    return new Promise(res => {
      let i = -1, off = null, live = null, stop = false; const go = () => { off?.(); off = null; if (stop) return; if (live) { const e = live; live = null; e.classList.remove('on'); clock.after(.9, () => e.remove()); if (i + 1 >= lines.length) return fin(); off = clock.after(1.2, go); return; } const l = lines[++i]; live = el('p' + (l.who === 'voice' ? '.other' : ''), l.text); dark.append(live); void live.offsetWidth; live.classList.add('on'); off = clock.after(dwell(l.text) + .9, go); };
      const rel = focus.push({ confirm: () => { if (live) go(); else { off?.(); off = null; if (i + 1 >= lines.length) fin(); else go(); } }, canvasClick: true, grace: .5 }), tap = () => focus.top?.confirm?.(); dark.onpointerdown = tap;
      const fin = () => { if (stop) return; stop = true; off?.(); rel(); dark.onpointerdown = null; hooks.modal(false); closeDark = null; clock.after(.25, () => dark.classList.remove('on')); res(); }; closeDark = fin; off = clock.after(.8, go);
    });
  }
  let closeDark = null;
  return {
    dialogue, choice, interlude, get inDark() { return !!closeDark; }, get active() { return !!cur; }, get choosing() { return !!pick; },
    update(dt) {
      // Walking lines belong to the paused world. Advancing here would reclassify
      // the next line as a menu dialogue and give it focus beneath the open book.
      const c = cur; if (!c || (c.walk && G.paused)) return;
      if (!c.full) { if ((c.pause -= dt) > 0) return; const from = Math.floor(c.n); c.n = Math.min(c.text.length, c.n + RATE * dt); for (let k = from; k < Math.floor(c.n); k++) { const q = PAUSE[c.text[k]]; if (q && k < c.text.length - 1 && /[\s"”]/.test(c.text[k + 1] || '')) { c.n = k + 1; c.pause = q; break; } } paint(c); return; }
      c.hold += dt; if (c.walk) { if (c.hold > dwell(c.text) * .62 || (c.hold > .25 && G.input.pressed('skip'))) step(); } else if (c.lines[c.i].auto && c.hold > c.lines[c.i].auto) step();
    },
    reset() { end(); closeChoice(); closeDark?.(); last = ''; },
  };
}
