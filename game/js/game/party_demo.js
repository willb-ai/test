// The company on parade. ?ids=candia,soto,valverde ?foes=4 ?line=1 ?screen=party|skills ?sel=id ?lv=3 ?mounted=1 ?fama=600
import * as THREE from 'three';
import { mat } from '../render/materials.js';
import { createPlayer } from './player.js';
import { COMPANIONS, ROLL } from './party.js';
import { SKILLS } from './progress.js';
export async function demo(G, q) {
  const lv = +(q.get('lv') ?? 5), P = G.party; P.wipe(); if (G.RUN) G.RUN.index = lv; G.progress.reset(); P.autoJoin(lv); G.sky.set({ time: +(q.get('time') || 16.6), cloud: 0.35, haze: 0.4 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), mat({ color: '#b98a54' })); g.receiveShadow = true; G.scene.add(g); G.progress.fama = +(q.get('fama') || 700);
  const wall = (x, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat({ color: '#a8987c' })); o.position.set(x, h / 2, z); o.castShadow = o.receiveShadow = true; G.scene.add(o); G.world.addBox({ x, y: 0, z, w, h, d }); }; wall(0, 14, 9, 4, 0.8); wall(4.5, 10, 0.8, 4, 8); wall(-16, 6, 3, 9, 20);
  for (const s of (q.get('skills') || '').split(',').filter(Boolean)) { G.progress.skills.add(s); G.progress.spent += SKILLS[s].cost; }
  const p = createPlayer({ cast: 'pizarro', x: 0, z: 0, yaw: 0 }); p.resetCamera?.(0);
  if (q.has('line')) { ROLL.forEach((id, i) => { P.recruit(id, { quiet: true }); }); const ids = (q.get('ids') || ROLL.join(',')).split(','); P.deploy(null, { ids: ids.slice(0, 3) }); } else P.deploy(G.L, { ids: q.get('ids')?.split(',') || null, x: 0, z: 0, yaw: 0, mounted: q.has('mounted') });
  const n = +(q.get('foes') || 0); if (n) G.combat.spawnWave(Array.from({ length: n }, (_, i) => ({ cast: ['inca_macero', 'inca_lancero', 'inca_hondero'][i % 3], x: (i - (n - 1) / 2) * 2.2, z: 12 + (i % 2) * 2, yaw: Math.PI })), { group: 'foe' });
  const sc = q.get('screen'); if (sc) { const S = await import('../ui/party_screen.js'); G.mode = 'menu'; const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;pointer-events:auto;z-index:9'; document.getElementById('ui').append(el); (sc === 'skills' ? S.buildSkillsScreen : S.buildPartyScreen)(el, () => { el.remove(); G.mode = 'play'; }, q.get('sel')); }
  G.partyDemo = { COMPANIONS };
}
