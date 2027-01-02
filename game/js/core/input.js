// Unified input: keyboard+mouse, gamepad, touch (touch UI calls setVirtual / setAxis / addLook).
import { G, emit } from './ctx.js';
export const BINDINGS = {
  jump: ['Space'], dodge: ['KeyC', 'ControlLeft'], sprint: ['ShiftLeft', 'ShiftRight'], light: ['Mouse0', 'KeyJ'], heavy: ['KeyF', 'KeyK'],
  block: ['Mouse2', 'KeyL'], aim: ['KeyQ'], interact: ['KeyE'], lock: ['KeyR', 'Mouse1'], mount: ['KeyH'], heal: ['KeyV'],
  ally1: ['Digit1'], ally2: ['Digit2'], ally3: ['Digit3'], ally4: ['Digit4'],
  map: ['KeyM'], codex: ['KeyN'], party: ['KeyP'], skills: ['KeyO'], pause: ['Escape'], skip: ['Enter', 'NumpadEnter'],
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
};
const PAD = { jump: 0, dodge: 1, light: 2, heavy: 3, aim: 6, sprint: 10, block: 4, lock: 11, interact: 5, heal: 13, mount: 12, ally1: 14, ally2: 15, map: 8, pause: 9 };
// An embedded preview can forbid gamepads. Keyboard and pointer controls still work.
export function gamepads() {
  try { return navigator.getGamepads?.() || []; } catch { return []; }
}

export function createInput(canvas) {
  // A key or button may go down and up between two frames. Deliver that edge once,
  // including when a previous tap used the same action on the preceding frame.
  const taps = new Set(), held = new Set(), virt = new Set();
  function press(code) {
    if (held.has(code)) return;
    held.add(code);
    for (const a in BINDINGS) if (BINDINGS[a].includes(code)) taps.add(a);
  }
  let prev = new Set(), cur = new Set();
  const inp = {
    move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, axis: { x: 0, y: 0 }, _lx: 0, _ly: 0, sens: 1, invertY: false, device: 'kbm', locked: false,
    /** y=+1 is forward (away from camera), x=+1 is right */
    down: a => cur.has(a), pressed: a => cur.has(a) && !prev.has(a), released: a => !cur.has(a) && prev.has(a),
    consume(a) { prev.add(a); }, // stop anyone else seeing this press this frame
    setVirtual(a, v) { if (v && !virt.has(a)) taps.add(a); v ? virt.add(a) : virt.delete(a); inp.device = 'touch'; }, setAxis(x, y) { inp.axis.x = x; inp.axis.y = y; }, addLook(x, y) { inp._lx += x; inp._ly += y; },
    lockPointer() { if (G.test || inp.device === 'touch') return; try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { } },
    unlockPointer() { if (document.pointerLockElement) document.exitPointerLock(); },
    clear() { taps.clear(); held.clear(); virt.clear(); cur.clear(); prev.clear(); },
    update() {
      prev = cur; cur = new Set(virt);
      for (const a of taps) { cur.add(a); prev.delete(a); }
      taps.clear();
      for (const a in BINDINGS) if (BINDINGS[a].some(k => held.has(k))) cur.add(a);
      let mx = inp.axis.x + (cur.has('right') ? 1 : 0) - (cur.has('left') ? 1 : 0), my = inp.axis.y + (cur.has('up') ? 1 : 0) - (cur.has('down') ? 1 : 0);
      const gp = gamepads().find(g => g && g.connected);
      if (gp) {
        const dz = v => Math.abs(v) < 0.16 ? 0 : v; const ax = dz(gp.axes[0]), ay = dz(gp.axes[1]);
        mx += ax; my -= ay; inp._lx += dz(gp.axes[2] || 0) * 1400 * G.rawDt; inp._ly += dz(gp.axes[3] || 0) * 1000 * G.rawDt;
        for (const a in PAD) if (gp.buttons[PAD[a]]?.pressed) cur.add(a);
        if (ax || ay || gp.buttons.some(b => b.pressed)) inp.device = 'pad';
      }
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      inp.move.x = mx; inp.move.y = my;
      inp.look.x = inp._lx * 0.0024 * inp.sens; inp.look.y = inp._ly * 0.0024 * inp.sens * (inp.invertY ? -1 : 1); inp._lx = inp._ly = 0;
    },
  };
  addEventListener('keydown', e => { if (e.repeat) return; press(e.code); inp.device = 'kbm'; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); emit('key', e.code); });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); taps.clear(); drag = false; });
  let drag = false;
  canvas.addEventListener('mousedown', e => { inp.device = 'kbm'; if (G.mode === 'play' && !inp.locked) { inp.lockPointer(); } drag = true; press('Mouse' + e.button); e.preventDefault(); });
  addEventListener('mouseup', e => { drag = false; held.delete('Mouse' + e.button); });
  addEventListener('mousemove', e => { if (inp.locked || (drag && G.mode === 'play')) { inp._lx += e.movementX; inp._ly += e.movementY; } });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { const was = inp.locked; inp.locked = document.pointerLockElement === canvas; if (was && !inp.locked) emit('pointer-unlocked'); });
  return inp;
}
