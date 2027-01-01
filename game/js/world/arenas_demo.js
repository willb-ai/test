// ?demo=world/arenas&site=puna|fort|plaza|ridge|terraces|lima&view=name  The player camera, 4.5 m behind a man, in every arena. &ev=method,method runs events; &t=seconds after them
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { U } from '../render/materials.js';
import { createTerrain } from './terrain.js';
import { Actor } from '../core/actor.js';
import * as AR from './arenas.js';
const SITE = { puna: 'arenaPunaNight', fort: 'arenaFortStair', plaza: 'arenaCajamarcaPlaza', ridge: 'arenaVilcacongaRidge', terraces: 'arenaCuscoTerraces', lima: 'arenaLimaPalace' };
export async function demo(G_, q) {
  const id = q?.get('site') || 'puna', F = AR[SITE[id]], opts = JSON.parse(q?.get('o') || '{}'), plan = F.plan(opts), t0 = performance.now(), sk = q?.get('sky') ? plan[q.get('sky')] : plan.sky; G.sky.set(sk); G.sky.update(.02);
  if (plan.terrain) { G.terrain = createTerrain(plan.terrain); G.scene.add(G.terrain.group); } const t1 = performance.now(), A = await F(null, { ...opts, plan }); window.__A = A; A.enter(null); G.demoTick = dt => A.update(dt);
  console.log('arena', id, 'terrain', Math.round(t1 - t0) + 'ms build', Math.round(performance.now() - t1) + 'ms', 'views', Object.keys(A.views).join(' '));
  const actors = []; const look = name => { const v = A.views[name] || Object.values(A.views)[0]; for (const a of actors) a.remove(); actors.length = 0; const w = A.W(v.p[0], v.p[1]), y = v.y != null ? A.y + v.y : undefined, mk = (cast, x, z, yaw, Y) => { const u = A.W(x, z); try { const a = new Actor({ cast, x: u.x, z: u.z, y: Y, yaw: A.yaw(yaw) }); a.anim?.setStance?.('combat'); actors.push(a); return a; } catch (e) { console.log('actor', cast, e.message); } }; const h = mk(v.cast || 'pizarro', v.p[0], v.p[1], v.yaw, y); for (const e of v.who || []) mk(e[0], e[1], e[2], e[3], e[4] != null ? A.y + e[4] : y); G.demoHero = h; if (h) A.hero = h;
    const Y = A.yaw(v.yaw), p = v.pitch ?? .08, gy = h ? h.pos.y : G.world.groundY(w.x, w.z, y != null ? y + 1 : undefined), d = v.dist ?? 4.5, dir = new THREE.Vector3(Math.sin(Y) * Math.cos(p), -Math.sin(p), Math.cos(Y) * Math.cos(p)), pv = new THREE.Vector3(w.x - Math.cos(Y) * .45, gy + 1.55, w.z + Math.sin(Y) * .45), c = pv.clone().addScaledVector(dir, -d); c.y = Math.max(c.y, G.world.terrainAt(c.x, c.z) + .35); const l = c.clone().addScaledVector(dir, 20); window.__cam = [c.x, c.y, c.z, l.x, l.y, l.z, v.fov || 56]; G.camera.position.copy(c); G.camera.lookAt(l); G.camera.fov = v.fov || 56; G.camera.updateProjectionMatrix(); };
  window.__view = look; look(q?.get('view')); for (const e of (q?.get('ev') || '').split(',').filter(Boolean)) { const [n, a] = e.split(':'); A[n](a == null ? undefined : isNaN(a) ? a : +a); } const t = +(q?.get('t') || 0); for (let i = 0; i < t * 20; i++) { G.time += .05; A.update(.05); G.crowd.update(.05); }
}
