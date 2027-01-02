// Thumbs. A stick that appears where the left thumb lands, the right half of the glass to look, and only the buttons that mean something now.
import { G, on, dist2 } from '../core/ctx.js';
import { el, icon } from './hud_dom.js';
export function createTouch(root, ui) {
  const L = el('div.touch'), pad = el('div.t-look'), zone = el('div.t-zone'), base = el('div.t-base', el('i')), knob = base.firstChild, B = {}; L.append(pad, zone, base); root.append(L); let on_ = false, stick = null, look = null, run = false, scan = 0, state = '';
  const use = () => { if (on_) return; on_ = true; G.input.device = 'touch'; document.documentElement.classList.add('is-touch'); ui.onDevice?.('touch'); ui.resize?.(); }, drop = () => { if (!on_) return; on_ = false; release(); document.documentElement.classList.remove('is-touch'); ui.onDevice?.('kbm'); ui.resize?.(); };
  addEventListener('touchstart', e => { G.input.device = 'touch'; use(); if (e.target.closest?.('.touch,canvas')) e.preventDefault(); }, { passive: false, capture: true }); addEventListener('touchmove', e => { if (!e.target.closest?.('.scrolls,.ch-scroll,[data-scroll]')) { if (e.target.closest?.('.touch,canvas')) e.preventDefault(); } }, { passive: false }); addEventListener('keydown', drop, true); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) drop(); });
  const setRun = v => { if (v !== run) { run = v; G.input.setVirtual('sprint', v); base.classList.toggle('run', v); } };
  function release() { endHold(); stick = look = null; G.input.setAxis(0, 0); setRun(false); base.classList.remove('on'); for (const a in B) { G.input.setVirtual(a, false); B[a].classList.remove('down'); } }
  const grab = (e, t) => { try { t.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); };
  zone.addEventListener('pointerdown', e => { if (stick) return; grab(e, zone); const r = base.offsetWidth / 2, x = Math.max(r + 6, e.clientX), y = Math.min(innerHeight - r - 6, e.clientY); stick = { id: e.pointerId, x, y }; base.style.left = x + 'px'; base.style.top = y + 'px'; base.classList.add('on'); drag(e); });
  function drag(e) { const R = base.offsetWidth / 2 || 60; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy); setRun(d > R * 1.45); if (d > R) { dx *= R / d; dy *= R / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(1, d / R), m = k < .14 ? 0 : (k - .14) / .86; G.input.setAxis(d ? dx / Math.min(d, R) * m : 0, d ? -dy / Math.min(d, R) * m : 0); }
  zone.addEventListener('pointermove', e => { if (stick?.id === e.pointerId) drag(e); }); const up = e => { if (stick?.id !== e.pointerId) return; stick = null; G.input.setAxis(0, 0); setRun(false); base.classList.remove('on'); knob.style.transform = ''; }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  pad.addEventListener('pointerdown', e => { if (look) return; grab(e, pad); look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }); pad.addEventListener('pointermove', e => { if (look?.id !== e.pointerId) return; const k = 900 / Math.max(480, Math.min(innerWidth, innerHeight * 1.6)) * 1.9; G.input.addLook((e.clientX - look.x) * k, (e.clientY - look.y) * k); look.x = e.clientX; look.y = e.clientY; }); const lu = e => { if (look?.id === e.pointerId) look = null; }; pad.addEventListener('pointerup', lu); pad.addEventListener('pointercancel', lu);
  const button = (a, ic, label, { hold = true, fn } = {}) => { const b = el('button.t-b.' + 't-' + a, { type: 'button', 'aria-label': label }, icon(ic)); B[a] = b; b.addEventListener('pointerdown', e => { grab(e, b); b.classList.add('down'); navigator.vibrate?.(6); if (fn) return fn(); G.input.setVirtual(a, true); if (!hold) setTimeout(() => G.input.setVirtual(a, false), 90); }); const end = () => { b.classList.remove('down'); if (!fn && hold) G.input.setVirtual(a, false); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end); L.append(b); return b; };
  button('light', 'sword', 'Strike'); button('jump', 'jump', 'Jump or climb'); button('dodge', 'dodge', 'Dodge'); button('heavy', 'heavy', 'Heavy blow'); button('block', 'block', 'Guard and parry'); button('aim', 'aim', 'Aim'); button('lock', 'lock', 'Lock on', { hold: false }); button('mount', 'horse', 'Horse', { hold: false }); button('santiago', 'cross', 'Santiago', { fn: () => G.combat?.santiago?.() }); button('pause', 'pause', 'Pause', { fn: () => ui.pause() }); button('codex', 'book', 'Codex', { fn: () => ui.screen('codex') });
  // the prompt is a button; so are the men at the edge of the picture
  const pulse = a => { G.input.setVirtual(a, true); setTimeout(() => G.input.setVirtual(a, false), 90); };
  let heldPointer = null;
  function endHold(e) {
    if (heldPointer === null || (e && heldPointer !== e.pointerId)) return;
    heldPointer = null; G.input.setVirtual('interact', false);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) document.addEventListener(event, endHold);
  document.addEventListener('pointerdown', e => {
    if (!on_) return;
    const prompt = e.target.closest?.('.prompt.on');
    if (prompt) {
      if (heldPointer !== null) return;
      if (!prompt.classList.contains('hold')) { e.preventDefault(); pulse('interact'); return; }
      grab(e, prompt); heldPointer = e.pointerId; G.input.setVirtual('interact', true);
    } else {
      const r = e.target.closest?.('.pt-row');
      if (r) { e.preventDefault(); pulse('ally' + ([...r.parentNode.children].indexOf(r) + 1)); }
    }
  });
  let fight = false; on('combat-start', () => { fight = true; }); on('combat-end', () => { fight = false; });
  return {
    get on() { return on_; }, use, release, reset() { fight = false; if (on_) release(); },
    update(dt, show) {
      const v = on_ && show; if (L.classList.contains('on') !== v) { L.classList.toggle('on', v); if (!v) release(); } if (!v) return; if ((scan -= dt) > 0) return; scan = .2; const p = G.player; if (!p) return;
      const s = p.state || 'move', f = fight || ui.inFight || !!p.lockTarget, ride = s === 'ride', climb = s === 'climb' || s === 'swim', steed = ride || G.actors.some(a => a.isMount && !a.rider && !a.dead && dist2(a.pos, p.pos) < 40), want = { light: !climb, jump: true, dodge: !ride, heavy: (f || ride) && !climb, block: f && !ride && !climb, aim: !!p.canAim && !climb, lock: f && !climb, mount: steed && !climb, santiago: f && (G.progress?.fe || 0) >= 100, pause: true, codex: !f };
      const k = Object.keys(want).filter(a => want[a]).join(); if (k !== state) { state = k; for (const a in B) { const w = !!want[a]; B[a].classList.toggle('show', w); if (!w && B[a].classList.contains('down')) { B[a].classList.remove('down'); if (a !== 'santiago' && a !== 'pause' && a !== 'codex') G.input.setVirtual(a, false); } } }
    },
  };
}
