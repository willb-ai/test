// Inca architecture: public surface. See docs/ENGINE.md. Owner: inca-arch.
// Every function: (opts) -> Object3D, origin at base centre, front +Z, userData.colliders in local space. put(L,obj,x,z,ry,y) places object and colliders.
import * as THREE from 'three';
import { put, compound, addColliders } from './inca_place.js';
import { wall, kallanka, house, kancha, usnu, qollqa, tambo, chaski_hut, gate, stairs, tower, plaza_wall, plaza_floor, rubble } from './inca_build.js';
import { fortress_zigzag, terrace, rope_bridge, road, roadMask, fountain, huaca, apacheta, waterStrip } from './inca_field.js';
import { sun_disc, litter, tent, gold_llama, gold_garden, coricancha, steam_bath, steam, tiana } from './inca_royal.js';
export { put, compound, addColliders, wall, kallanka, house, kancha, usnu, qollqa, tambo, chaski_hut, gate, stairs, tower, plaza_wall, plaza_floor, rubble, fortress_zigzag, terrace, rope_bridge, road, roadMask, fountain, huaca, apacheta, waterStrip, sun_disc, litter, tent, gold_llama, gold_garden, coricancha, steam_bath, steam, tiana };
const ALL = { wall, kallanka, house, kancha, usnu, qollqa, tambo, chaski_hut, gate, stairs, tower, plaza_wall, fortress_zigzag, terrace, rope_bridge, fountain, huaca, apacheta, sun_disc, litter, tent, gold_llama, gold_garden, coricancha, steam_bath, tiana };

/** ?demo=world/inca            a small Inca town, walkable by camera tour
 *  ?demo=world/inca&one=usnu   a single structure (&opts={"tiers":4}) */
export async function demo(G, query) {
  const { createTerrain } = await import('./terrain.js'), one = query.get('one'), opts = query.get('opts') ? JSON.parse(query.get('opts')) : {};
  G.sky.set({ time: +(query.get('time') || 9.5), cloud: 0.45, weather: 'clear' });
  const canyon = (x, z) => { const q = Math.abs(z - 150) / 21; return q < 1 ? -30 * (1 - q ** 6) : 0; }, hill = (x, z) => 0;
  G.terrain = createTerrain({ size: one ? 300 : 620, segments: 200, height: one ? (x, z) => opts.deep ? (Math.abs(z) < (opts.len || 45) / 2 - 0.5 ? -24 : 0) : 0 : (x, z) => canyon(x, z) + hill(x, z), grass: query.get('grass') === '0' ? null : { kind: 'ichu', density: 0.35, height: 0.5, mask: (x, z) => one ? (Math.hypot(x, z) > 40 ? 1 : 0) : Math.max(Math.abs(x), Math.abs(z)) > 92 ? 1 : 0 }, far: { kind: 'andes' } }); G.scene.add(G.terrain.group); G.demoTick = () => {};
  const human = (x, z, h = 1.7) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, h - 0.5, 4, 10), new THREE.MeshLambertMaterial({ color: '#c33' })); m.position.set(x, G.world.groundY(x, z) + h / 2, z); m.castShadow = true; G.scene.add(m); };
  if (one) { G.demoObj = put(null, ALL[one](opts), 0, 0, 0); const b = new THREE.Box3().setFromObject(G.demoObj); human(b.max.x * 0.35 + 1.2, Math.min(b.max.z + 1.5, 60)); G.demoBox = b; let tris = 0; G.demoObj.traverse(m => { if (m.isMesh) tris += m.geometry.index.count / 3 * (m.count || 1); }); console.log(one, 'tris', tris, 'meshes', G.demoObj.children.length, 'size', JSON.stringify(b.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(1)))); return; }
  put(null, plaza_floor({ w: 180, d: 150, key: 'sand', tint: '#f4deb0' }), 0, 0); put(null, plaza_wall({ w: 180, d: 150, h: 5.4, gates: [{ side: 's', at: 0, w: 5, h: 7.5, gold: true }, { side: 'e', w: 4 }, { side: 'w', w: 4 }] }), 0, 0);
  put(null, kallanka({ len: 110, width: 15, doors: 10 }), 0, -62); put(null, kallanka({ len: 62, width: 14, doors: 6, paint: 'red' }), -78, 8, Math.PI / 2); put(null, usnu({}), 42, -14, -Math.PI / 2); put(null, sun_disc({ r: 1.5 }), 26, -40);
  put(null, litter({}), 8, 6, 0.35); put(null, tent({ grand: true }), -34, 38, 2.2); for (let i = 0; i < 9; i++) put(null, tent({}), 20 + (i % 3) * 7, 40 + Math.floor(i / 3) * 7, Math.PI);
  const list = []; for (let i = 0; i < 4; i++) list.push({ obj: kancha({ seed: i + 20, paint: ['ochre', 'red', 'white', 'cream'][i] }), x: -60 + i * 40, z: -104 }); put(null, compound(list), 0, 0); put(null, fortress_zigzag({ len: 120, tiers: 3 }), -10, -170); put(null, tower({}), -10, -214, 0, 18.6); put(null, terrace({ len: 60, tiers: 7 }), 130, -60, -Math.PI / 2); for (let i = 0; i < 5; i++) put(null, qollqa({}), 108, 20 + i * 8, -Math.PI / 2);
  put(null, rope_bridge({ len: 44 }), 0, 150); put(null, road({ pts: [[0, 76], [0, 100], [0, 127]] }), 0, 0, 0, 0); put(null, steam_bath({}), -128, 30, Math.PI / 2); put(null, coricancha({}), -150, -80, Math.PI / 2); put(null, huaca({}), 40, 110, 3); put(null, apacheta({}), 7, 176); put(null, fountain({}), -22, -50); put(null, chaski_hut({}), 14, 112, -1.5); put(null, tambo({}), -60, 120, 3.1); for (const [x, z] of [[3, 20], [4, 21], [0, -48], [40, 0], [1, 72], [0, 125]]) human(x, z);
}
