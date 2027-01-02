// The quiet instruments: life, faith, bearing, purpose. Everything here fades when it has nothing to say.
import * as THREE from 'three';
import { G, on, clamp, damp } from '../core/ctx.js';
import { el, svg, put, stave, icon, cap, fmt, clock, CROSS, device } from './hud_dom.js';
import { whois } from './hud_portrait.js';
const v = new THREE.Vector3(), v2 = new THREE.Vector3(), BL = 246;
const posOf = t => { if (!t) return null; if (t.pos) { v.copy(t.pos); v.y += (t.height || 1.7) + .5; return v; } if (t.isObject3D) { t.getWorldPosition(v); v.y += 1.2; return v; } v.set(t.x, t.y ?? G.world?.groundY?.(t.x, t.z) ?? 0, t.z); if (!t.y) v.y = (G.world?.groundY?.(t.x, t.z) ?? 0); v.y += 1.8; return v; };
export function createHud(root) {
  const H = el('div.hud'); root.append(H);
  // ---- life: one lopped limb of the Burgundy cross
  const pts = stave(BL, 9, 9, false, .62), bar = svg(`-2 0 ${BL + 4} 29`, `<defs><clipPath id="hp-c"><rect x="-2" y="0" width="${BL + 4}" height="29"/></clipPath><clipPath id="hp-g"><rect x="-2" y="0" width="${BL + 4}" height="29"/></clipPath><linearGradient id="hp-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef3340"/><stop offset=".55" stop-color="#c8102e"/><stop offset="1" stop-color="#8a0c22"/></linearGradient></defs><polygon points="${pts}" fill="rgba(14,10,16,.56)" stroke="rgba(255,253,246,.62)" stroke-width="1.3" stroke-linejoin="round"/><polygon points="${pts}" fill="#ffe7b8" clip-path="url(#hp-g)"/><polygon points="${pts}" fill="url(#hp-r)" clip-path="url(#hp-c)"/>`, 'hp-bar');
  const rHp = bar.querySelector('#hp-c rect'), rGh = bar.querySelector('#hp-g rect'), faith = svg('3 1 18 22', `<defs><clipPath id="fe-c"><rect x="0" y="0" width="24" height="24"/></clipPath><linearGradient id="fe-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".5" stop-color="#ffc72c"/><stop offset="1" stop-color="#d98a12"/></linearGradient></defs><path d="${CROSS}" fill="rgba(14,10,16,.5)" stroke="rgba(255,236,180,.85)" stroke-width=".7" stroke-linejoin="round"/><path d="${CROSS}" fill="url(#fe-g)" clip-path="url(#fe-c)"/>`, 'fe-cross'), rFe = faith.querySelector('#fe-c rect');
  const cry = el('p.cry'), vit = el('div.vitals', el('div.fe', faith), el('div.life', bar, cry)); H.append(vit);
  // ---- bearing
  const comp = el('div.compass'), cv = el('canvas'), dist = el('span.c-dist'); comp.append(cv, dist); H.append(comp); const cx = cv.getContext('2d'); let cw = 0, ch = 0, lastKey = '';
  // ---- purpose
  const obj = el('div.objective'), mk = el('div.marker', svg('0 0 24 24', '<path d="M12 2.5L20 12l-8 9.5L4 12z" fill="#ffc72c" stroke="#161a26" stroke-width="1.4"/><path d="M12 7l4.2 5-4.2 5-4.2-5z" fill="#161a26"/>'), el('b')); H.append(obj, mk); let target = null, mkOn = false;
  const pr = el('div.prompt'); H.append(pr); let prLabel = null, prDev = '';
  const side = el('div.side'), top = el('div.topstack'), counters = el('div.counters'), toasts = el('div.toasts'), timer = el('div.timer', el('small'), el('b')), boss = el('div.boss', el('h3'), el('small'), el('div.boss-bar', el('u'), el('i'))); side.append(counters, toasts); top.append(timer, boss); H.append(side, top);
  const barks = el('div.barks'); root.append(barks);
  const hurt = el('div.hurt', el('i')); root.append(hurt); let hurtA = 0;
  const bH = boss.querySelector('i'), bG = boss.querySelector('u'), cnt = new Map(); let bossA = null, bossG = 1, tSec = null, hp = 1, ghost = 1, ghostT = 0, fe = 0, seen = 0, feSeen = 0, fight = false, vis = false, quiet = true, lastHp = null, lastFeTxt = '', cryOn = null;
  on('hit', e => { if (e.target !== G.player || !(e.amount > 0)) return; hurtA = Math.min(1, .35 + e.amount / 34); seen = 7; const f = e.from?.pos, c = G.camera; if (f && c) { c.getWorldDirection(v); const a = Math.atan2(v.x, v.z) - Math.atan2(f.x - G.player.pos.x, f.z - G.player.pos.z); hurt.style.setProperty('--a', (a * 57.3).toFixed(0) + 'deg'); hurt.classList.remove('all'); } else hurt.classList.add('all'); });
  on('fe', () => { feSeen = 3.5; }); on('combat-start', () => { fight = true; }); on('combat-end', () => { fight = false; seen = 4; }); on('santiago', () => { feSeen = 4; });
  let famaQ = 0, famaOff = null; on('fama', n => { if (n <= 12 || G.mode === 'menu') return; famaQ += n; famaOff?.(); famaOff = clock.after(.5, () => { api.toast(`Renown +${famaQ}`, { icon: 'laurel' }); famaQ = 0; }); });
  on('oro', n => { if (n > 0 && G.mode !== 'menu') api.toast(`${n.toLocaleString('en')} pesos of gold`, { icon: 'coin', kind: 'gold' }); });
  let objCancel = null;
  // The world leads, not the screen (user direction): by default there is no objective text, no marker, no distance, no compass.
  // The goal stays readable on the pause page. Only a player who has got nowhere for a long while is shown the bearing, for a few seconds.
  // settings.guide = 1 (Settings > Play) brings the classic guidance back.
  const guide = () => G.level?.meta?.id === 'gallo' || !!G.progress?.settings?.guide, seenKeys = new Set(); let goal = '', raw = ['', ''], stuckT = 0, bestD = 1e9, help = 0, cOn = null;
  const LOST = 150, HELP = 9;
  const api = {
    get goal() { return goal; },
    el: H, get inFight() { return fight; },
    setObjective(text, sub = '') { goal = text ? plain(text) : ''; raw = [text, sub]; stuckT = 0; bestD = 1e9; help = 0; if (text && !guide()) { if (/\{\w+\}/.test(sub || '')) api.hint(sub, 6); text = ''; } objCancel?.(); obj.classList.remove('in', 'rest', 'done'); if (!text) { if (obj.firstChild) { obj.classList.add('done'); objCancel = clock.after(.7, () => obj.replaceChildren()); } return; } obj.replaceChildren(svg('0 0 16 74', `<polygon points="${stave(74, 4.6, 4, true, .6)}" fill="#c8102e"/>`, 'obj-stave'), el('div', el('h4', ...fmt(text)), sub ? el('p', ...fmt(sub)) : null)); void obj.offsetWidth; obj.classList.add('in'); objCancel = clock.after(7, () => obj.classList.add('rest')); },
    marker(t) { target = t || null; stuckT = 0; bestD = 1e9; help = 0; },
    prompt(label) {
      const progress = G.L?.near?.holdProgress;
      if (label && progress != null) pr.style.setProperty('--held', progress.toFixed(3));
      if (label === prLabel && prDev === device()) return;
      prLabel = label; prDev = device(); pr.classList.toggle('on', !!label);
      if (label) {
        pr.classList.toggle('hold', progress != null);
        pr.replaceChildren(cap('interact'), el('span', ...fmt(label)));
      }
    },
    toast(text, { icon: ic = null, kind = '', dur = 3.6 } = {}) { const t = el('div.toast' + (kind ? '.' + kind : ''), ic ? icon(ic) : icon('dot'), el('span', ...fmt(text))); toasts.append(t); while (toasts.children.length > 3) toasts.firstChild.remove(); requestAnimationFrame(() => t.classList.add('on')); clock.after(dur, () => { t.classList.remove('on'); clock.after(.5, () => t.remove()); }); return t; },
    counter(id, o) { let c = cnt.get(id); if (!o) { if (c) { cnt.delete(id); c.classList.remove('on'); clock.after(.4, () => c.remove()); } return; } if (!c) { c = el('div.counter', el('small'), el('b'), el('div.c-bar', el('i'))); cnt.set(id, c); counters.append(c); requestAnimationFrame(() => c.classList.add('on')); } const [l, b, r] = c.children, num = typeof o.value === 'number', m = o.max; put(l, o.label || ''); put(b, o.bar && m ? '' : m != null && num ? `${fmtN(o.value)} / ${fmtN(m)}` : fmtN(o.value ?? '')); r.hidden = !(m > 0 && num); if (!r.hidden) r.firstChild.style.transform = `scaleX(${clamp(o.value / m).toFixed(3)})`; c.classList.toggle('bar-only', !!(o.bar && m)); },
    bossBar(a) { bossA = a || null; boss.classList.toggle('on', !!a); if (a) { const w = whois(a); put(boss.children[0], w.name); put(boss.children[1], a.title || w.title || ''); bossG = clamp(a.hp / a.maxHp); } },
    timer(sec, label = '') { tSec = sec; timer.classList.toggle('on', sec != null); if (sec == null) return; put(timer.children[0], label); const s = Math.max(0, Math.ceil(sec)); put(timer.children[1], `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`); timer.classList.toggle('low', sec < 10); },
    bark(who, text, dur) { const w = whois(who), life = dur ?? clamp(1.5 + text.length * .055, 2.2, 7), foe = typeof who === 'object' && G.player && who.faction && who.faction !== 'neutral' && who.faction !== G.player.faction, b = el('p.bark' + (foe ? '.foe' : ''), w.name ? el('b', w.name) : null, el('span', text)); while (barks.children.length > 1) barks.firstChild.remove(); barks.append(b); requestAnimationFrame(() => b.classList.add('on')); clock.after(life, () => { b.classList.remove('on'); clock.after(.4, () => b.remove()); }, 'bark'); return b; },
    clearBarks() { clock.clear('bark'); barks.replaceChildren(); },
    /** one line of instruction, centre low, with key caps: "Hold {block} to raise the shield" */
    hint(text, dur = 6) {
      // A prompt with no timeout belongs to a live interaction, even on a replay.
      if (text && dur > 0 && !guide()) {
        if (seenKeys.has(text)) return () => {};
        seenKeys.add(text);
      }
      api._hint?.();
      if (!text) return () => {};
      const h = el('div.hint', { role: 'status' }, ...fmt(text));
      H.append(h);
      const out = () => {
        if (api._hint !== out) return;
        api._hint = null; cancel(); h.classList.remove('on'); clock.after(.4, () => h.remove());
      };
      const cancel = dur ? clock.after(dur, out) : () => {};
      api._hint = out;
      requestAnimationFrame(() => { if (api._hint === out) h.classList.add('on'); });
      return out;
    },
    reset() { api.setObjective(''); obj.replaceChildren(); target = null; api.prompt(null); cnt.forEach(c => c.remove()); cnt.clear(); api.bossBar(null); api.timer(null); api.clearBarks(); api._hint?.(); fight = false; hurtA = 0; seen = feSeen = 0; lastHp = null; },
    resize() { const r = comp.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cw = r.width || 420; ch = 34; cv.width = cw * d; cv.height = ch * d; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; cx.setTransform(d, 0, 0, d, 0, 0); lastKey = ''; },
    update(dt, show) {
      if (show !== vis) { vis = show; H.classList.toggle('on', show); } if (hurtA > 0) { hurtA = Math.max(0, hurtA - dt * 1.5); hurt.style.opacity = hurtA.toFixed(3); }
      const p = G.player; if (!p || !vis) return;
      const k = clamp(p.hp / p.maxHp); if (lastHp !== null && k < lastHp - .001) { ghostT = .5; seen = 7; } else if (lastHp !== null && k > lastHp + .001) seen = Math.max(seen, 2.5); if (lastHp === null) { hp = ghost = k; } lastHp = k; hp = damp(hp, k, 16, dt); if ((ghostT -= dt) < 0) ghost = damp(ghost, k, 5, dt); ghost = Math.max(ghost, hp); rHp.setAttribute('width', (2 + BL * hp).toFixed(1)); rGh.setAttribute('width', (2 + BL * ghost).toFixed(1));
      fe = damp(fe, (G.progress?.fe || 0) / 100, 8, dt); const ft = (22.2 - 20.6 * fe).toFixed(1); if (ft !== lastFeTxt) { lastFeTxt = ft; rFe.setAttribute('y', ft); } const full = (G.progress?.fe || 0) >= 100; vit.classList.toggle('full', full); if (cryOn !== (full && fight) + device()) { cryOn = (full && fight) + device(); cry.replaceChildren(...(full && fight ? [cap('santiago'), '¡Santiago!'] : [])); }
      seen -= dt; feSeen -= dt; const q = !(fight || seen > 0 || k < .995 || G.progress?.praying), q2 = q && feSeen <= 0 && !full; if (q2 !== quiet) { quiet = q2; vit.classList.toggle('on', !q2); } vit.classList.toggle('low', k < .25);
      if (bossA) { const b = clamp(bossA.hp / bossA.maxHp); bH.style.transform = `scaleX(${b.toFixed(3)})`; bossG = damp(bossG, b, 2.4, dt); bG.style.transform = `scaleX(${bossG.toFixed(3)})`; if (bossA.removed) api.bossBar(null); }
      const g = guide(); if (!g && target && !fight) { const q = posOf(target), d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < bestD - 4) { bestD = d; stuckT = 0; } else if (d > 6) stuckT += dt; if (stuckT > LOST) { stuckT = LOST * .5; help = HELP; } } help = Math.max(0, help - dt);
      const c = g || help > 0; if (c !== cOn) { cOn = c; comp.style.transition = 'opacity 1.6s'; comp.style.opacity = c ? '' : '0'; } if (c) drawCompass(p);
      let on_ = false; if (target && g) { const q = posOf(target), d = Math.hypot(v2.copy(q).sub(p.pos).x, v2.z); if (d > 4.5) { q.project(G.camera); if (q.z < 1 && Math.abs(q.x) < .96 && Math.abs(q.y) < .9) { on_ = true; mk.style.transform = `translate3d(${((q.x * .5 + .5) * innerWidth).toFixed(1)}px,${((-q.y * .5 + .5) * innerHeight).toFixed(1)}px,0)`; put(mk.lastChild, Math.round(d) + ' m'); } } } if (on_ !== mkOn) { mkOn = on_; mk.classList.toggle('on', on_); }
    },
  };
  on('settings', () => { if (goal || obj.firstChild) api.setObjective(...raw); });
  const plain = t => String(t).replace(/\{\w+\}/g, '').replace(/\s+/g, ' ').trim();
  const fmtN = n => typeof n === 'number' ? (Number.isInteger(n) ? n : +n.toFixed(1)).toLocaleString('en') : n;
  function drawCompass(p) {
    G.camera.getWorldDirection(v); const b = Math.atan2(v.x, -v.z); let tb = null, td = 0; if (target) { const q = posOf(target), dx = q.x - p.pos.x, dz = q.z - p.pos.z; tb = Math.atan2(dx, -dz); td = Math.hypot(dx, dz); } const key = b.toFixed(3) + '|' + (tb?.toFixed(3) ?? '') + '|' + cw; if (key === lastKey) return; lastKey = key;
    cx.clearRect(0, 0, cw, ch); const span = 1.9, X = a => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) > span / 2 * 1.02 ? null : cw / 2 + d / span * cw; }, fade = x => Math.pow(Math.max(0, 1 - Math.abs(x - cw / 2) / (cw / 2)), .7);
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 4;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, x = X(a); if (x === null) continue; cx.globalAlpha = fade(x); const m = i % 6 === 0, d = i % 3 === 0; if (m) { cx.fillStyle = '#fffdf6'; cx.font = '700 17px Alegreya,sans-serif'; cx.fillText('NESW'[i / 6], x, 12); } else if (d) { cx.fillStyle = 'rgba(255,253,246,.8)'; cx.font = '500 11.5px Alegreya,sans-serif'; cx.fillText(['NE', 'SE', 'SW', 'NW'][(i - 3) / 6], x, 12.5); } else { cx.fillStyle = 'rgba(255,253,246,.62)'; cx.fillRect(x - .6, 9, 1.2, 6); } }
    cx.globalAlpha = 1; const g = cx.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, 'rgba(255,253,246,0)'); g.addColorStop(.5, 'rgba(255,253,246,.75)'); g.addColorStop(1, 'rgba(255,253,246,0)'); cx.fillStyle = g; cx.fillRect(0, 23, cw, 1.2); cx.fillStyle = '#fffdf6'; cx.beginPath(); cx.moveTo(cw / 2 - 4, 29.5); cx.lineTo(cw / 2, 24.5); cx.lineTo(cw / 2 + 4, 29.5); cx.fill();
    if (tb !== null) { let x = X(tb), off = false; if (x === null) { off = true; let d = tb - b; d = Math.atan2(Math.sin(d), Math.cos(d)); x = d > 0 ? cw - 8 : 8; } cx.globalAlpha = off ? .85 : 1; cx.fillStyle = '#ffc72c'; cx.strokeStyle = 'rgba(22,26,38,.9)'; cx.lineWidth = 1.2; cx.beginPath(); if (off) { const s = x > cw / 2 ? 1 : -1; cx.moveTo(x - 4 * s, 17.5); cx.lineTo(x + 5 * s, 23.5); cx.lineTo(x - 4 * s, 29.5); } else { cx.moveTo(x, 16); cx.lineTo(x + 6, 23.5); cx.lineTo(x, 31); cx.lineTo(x - 6, 23.5); } cx.closePath(); cx.fill(); cx.stroke(); cx.globalAlpha = 1; }
  }
  return api;
}
