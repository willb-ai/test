// The title vista: one old man, a cross and a banner on the lip of a mountain, the sun going down into the Cajamarca valley,
// and an army's tents lighting up below him to the horizon. Built from the game's own systems; dispose() leaves nothing behind.
import * as THREE from 'three';
import { revealed } from './discovery.js';
import { G, clamp, lerp, smooth, damp } from '../core/ctx.js';
import { fbm, ridged } from '../core/noise.js';

const TIP = { x: -1.5, z: -25, y: 76 };
// A spur thrusting in from the left, ending in a knoll; everything else is air, then the valley.
// Written looking north, built looking south (x and z negated): the sky dome's cloud bands have a seam due north.
function height(X, Z) {
  const x = -X, z = -Z;
  const mid = -70 + 60 * fbm(z / 420, 4.2, 2), side = Math.abs(x - mid);
  let h = 3 * fbm(x / 90, z / 90, 3) + 5 * smooth(-500, -900, z);
  h += smooth(250, 560, side) * (70 + 190 * ridged(x / 330 + 2, z / 330, 4)) * (0.45 + 0.55 * smooth(60, -420, z));
  const out = Math.max(x - 4.5 - 1.6 * fbm(z / 7, 1, 2) + Math.max(0, z + 8) * 0.24, -(z + 33) + 2 * fbm(x / 6, 2, 2), 0);
  const knoll = 3.1 * Math.exp(-(((x - TIP.x) / 7) ** 2) - ((z - TIP.z) / 7) ** 2);
  const top = 72.4 + knoll + 0.5 * fbm(x / 6, z / 6, 3) + smooth(-14, -70, x) * 9 + smooth(6, 60, z) * 4 - 1.2 * smooth(-12, 2, z);
  const fall = smooth(0, 74, out * (0.82 + 0.36 * ridged(x / 26, z / 26, 3)));
  return lerp(top, h, Math.pow(fall, 0.72));
}

export async function createTitleScene() {
  const S = { ready: false, disposed: false, t: 0, px: 0, py: 0, sx: 0, sy: 0, intro: 0, human: null, horse: null }, grp = new THREE.Group(), steps = [];
  grp.name = 'title'; G.scene.add(grp);
  const soft = async (what, fn) => { if (S.disposed) return; try { await fn(); } catch (e) { console.warn('title scene:', what, e); } };
  const breathe = () => G.test ? null : new Promise(r => setTimeout(r, 0)), q = G.quality;
  const prevTick = G.demoTick, prevPaused = G.paused; G.paused = false; G.timeScale = 1;
  const old = { fov: G.camera.fov, near: G.camera.near };

  // the sky module's own 'title' world, with a bigger, dimmer, redder sun hung exactly behind the man
  G.sky.set({ preset: 'title', time: 18.1, sunEl: 8.6, sunAz: 14, sunSize: 5.4, sunDisc: 0.16, dust: 0.16, dustH: 20, fogNear: 160, fogFar: 4200, aerial: '#43206e', ambSky: '#5a44b4', fogHeight: 0, ...S.sky });

  await soft('terrain', async () => {
    const { createTerrain } = await import('../world/terrain.js');
    const t = createTerrain({ size: 1500, segments: 512, height, palette: 'andes', dry: 0.9,
      splat: (x, z, h, s) => h > 64 && x > -12 && z < 60 ? { dry: 0.75, rock: smooth(0.42, 0.62, s), dirt: 0.5 * smooth(0.1, 0.7, fbm(x / 3, z / 3, 2) + 0.4) } : undefined,
      grass: { kind: 'ichu', density: 1, height: 0.42, mask: (x, z) => z < 70 && z > -40 && x > -14 ? 0.9 : 0 }, far: { kind: 'andes', heroes: 3, snow: 0.7, height: 0.36, seed: 21 } });
    if (S.disposed) { t.dispose?.(); return; } S.terrain = G.terrain = t; grp.add(t.group);
  });
  const gy = (x, z) => G.terrain ? G.terrain.heightAt(x, z) : height(x, z);
  await breathe();

  await soft('props', async () => {
    const P = await import('../world/props.js');
    const put = (o, x, z, ry = 0) => { o.position.set(-x, gy(-x, -z), -z); o.rotation.y = ry + Math.PI; grp.add(o); return o; };
    put(P.cross({ h: 6.4, cairn: true }), TIP.x - 3.7, TIP.z - 0.6, 0.18);
    put(P.banner({ kind: 'burgundy', h: 4.6, size: 1.1 }), TIP.x + 2.5, TIP.z + 0.7, -0.35);
  });
  await soft('pizarro', async () => {
    const [{ createHuman }, { CAST }] = await Promise.all([import('../chars/human.js'), import('../chars/cast.js')]);
    const c = CAST.pizarro || {}, h = createHuman({ ...(c.human || {}), hero: true }); h.equip?.('R', 'sword');
    h.root.position.set(-TIP.x, gy(-TIP.x, -TIP.z), -TIP.z); h.root.rotation.y = -Math.PI * 0.07; grp.add(h.root); h.anim?.setLocomotion?.(0, 0, true); h.anim?.setStance?.('relaxed'); S.human = h;
  });
  await soft('horse', async () => {
    const { createHorse } = await import('../chars/animals.js'), h = createHorse({ coat: 'black', tack: true }), x = TIP.x - 9.2, z = TIP.z + 1.8;
    h.root.position.set(-x, gy(-x, -z), -z); h.root.rotation.y = 2.35 - Math.PI; grp.add(h.root); h.anim?.setLocomotion?.(0, 0, true); S.horse = h;
  });
  await breathe();
  if (revealed(G.progress, 2)) await soft('army', async () => {
    const C = G.crowd, k = [0.5, 0.68, 0.85][q] ?? 0.85, area = { x: 60, z: 560, w: 560, d: 760, blocks: [9, 10], gap: 15, dx: 6.4, dz: 8.6, yaw: Math.PI, jitter: 0.22 };
    C.add({ kind: 'tent_row', count: Math.round(5200 * k), area, drill: 0.4 });
    C.add({ kind: 'inca_army', count: Math.round(3000 * k), area: { x: 60, z: 540, w: 540, d: 740, jitter: 0.5 }, anim: 'idle', torches: 0.1, jitter: 0.5, drill: 0.15, banners: 90 });
    S.fires = C.fires?.({ area: { x: 60, z: 560, w: 580, d: 800 }, count: Math.round(1300 * k), size: 1.9, lit: false }); C.tentLight = 0;
  });
  await soft('birds', async () => { const { flock } = await import('../chars/animals.js'); const f = flock?.('condor', 3, { x: -40, z: 150, r: 60, h: 92 }); if (f) { S.birds = f; const o = f.root || f.group; if (o && !o.parent) grp.add(o); } });
  if (S.disposed) return S;
  await soft('flora', () => { G.flora.scatter('rock', { count: 46, area: { x: 14, z: 14, r: 30 }, mask: (x, z) => x > -3 && z < 32 && Math.hypot(x + TIP.x, z + TIP.z) > 3.5 ? 1 : 0, seed: 5, scale: [0.25, 0.9] }); });

  const onMove = e => { if (e.pointerType === 'touch') return; S.px = (e.clientX / innerWidth - 0.5) * 2; S.py = (e.clientY / innerHeight - 0.5) * 2; }; addEventListener('pointermove', onMove);
  const cam = () => {
    const c = G.camera, t = S.t, k = 1 - Math.pow(1 - clamp(S.intro / 9), 3), a = c.aspect, tall = smooth(1.35, 0.6, a);
    // settles from high over the sun down to the man's shoulder, then breathes
    const x = 4.2 + 1.5 * Math.sin(t * 0.045) + S.sx * 0.35 - tall * 2, y = 75.8 + (1 - k) * 7 + 0.35 * Math.sin(t * 0.06 + 1) - S.sy * 0.12, z = 2.5 - (1 - k) * 8 + tall * 9 + 0.8 * Math.cos(t * 0.04);
    c.position.set(-x, Math.max(y, gy(-x, -z) + 1.1), -z); c.up.set(0, 1, 0); c.lookAt(-(x - 12.6 + 6 * tall + S.sx * 0.5), y + 1.4 + (1 - k) * 9 - S.sy * 0.2, 42 - z); const f = lerp(36, 46, tall); if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); }
  };
  const tick = S.tick = dt => {
    prevTick?.(dt); if (S.disposed) return; S.t += dt; S.intro += dt; S.sx = damp(S.sx, S.px, 1.6, dt); S.sy = damp(S.sy, S.py, 1.6, dt);
    S.human?.update?.(dt); S.horse?.update?.(dt); S.birds?.update?.(dt);
    if (S.fires && !S.lit && S.t > 1.5) { S.lit = true; S.fires.ignite?.({ duration: 24 }); } if (G.crowd) G.crowd.tentLight = 0.3 * smooth(3, 26, S.t);
    if (!G.director.active) cam();
  };
  G.demoTick = tick; cam();
  /** everything lit at once: used when the player comes back to the title, and by tests */
  S.skipIntro = () => { S.intro = 99; S.t = Math.max(S.t, 30); S.fires?.setIntensity?.(1); };
  S.dispose = () => {
    if (S.disposed) return; S.disposed = true; removeEventListener('pointermove', onMove); if (G.demoTick === tick) G.demoTick = prevTick || null;
    S.human?.dispose?.(); S.horse?.dispose?.(); (S.birds?.remove || S.birds?.dispose)?.call(S.birds); G.crowd?.clear?.(); G.flora?.clear?.(); G.fx?.reset?.();
    if (S.terrain) { grp.remove(S.terrain.group); if (G.terrain === S.terrain) G.terrain = null; S.terrain.dispose?.(); }
    grp.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); G.scene.remove(grp); grp.clear(); G.world?.clear?.();
    G.camera.fov = old.fov; G.camera.updateProjectionMatrix(); G.sky.set({}); G.pipeline.setDof?.(null); G.paused = prevPaused;
  };
  S.ready = true; return S;
}

/** ?demo=ui/title_scene : the vista alone */
export async function demo() { const s = await createTitleScene(); s.skipIntro(); return s; }
