// VIII. THE NAVEL OF THE WORLD. Cusco, 14-15 November 1533 and the weeks after. Saffron sun on black stone. Wonder; rooftops and hush.
// Set: world/hero_cusco.js (the whole city). Script: data/script/cusco.js. This file: level definition. Stages live in cusco_a..d.js, helpers in cusco_kit.js, extra set in cusco_set.js.
import { buildHouseholds } from '../world/cusco/haukaypata.js';
import { walks } from './cusco_walks.js';
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { mat } from '../render/materials.js';
import { axisY, buildCusco, CUSCO_TERRAIN, CUSCO_SKY } from '../world/hero_cusco.js';
import { S, installBot } from './cusco_kit.js';
import { buildNorth, buildCamp, buildLife, buildStore, buildPost } from './cusco_set.js';
import { thrift, weldStatic, halls, thin } from './cusco_opt.js';
import { buildRing, withoutFill, cleared } from './cusco_ring.js';
import { mist, terraces, sunrise, entry } from './cusco_a.js';
import * as B from './cusco_b.js';
import * as C from './cusco_c.js';
import * as D from './cusco_d.js';
const more = [B.city, B.coricancha, C.roofs, C.priests, C.garden, D.mummies, D.huayna, D.founding, D.casana].filter(Boolean);
export default {
  sky: { ...PRESETS.cusco, ...CUSCO_SKY.dawn }, terrain: { ...CUSCO_TERRAIN, grass: { ...CUSCO_TERRAIN.grass, density: .24 }, far: [CUSCO_TERRAIN.far[0], { kind: 'andes', height: .42, snow: .25, seed: 21, heroes: 3 }] },
  async build(L) {
    const city = L.state.C = await withoutFill(() => buildCusco(L, { burned: false })); G.cusco = city; halls(city);
    const N = buildNorth(L); L.state.north = N.group; L.state.flames = N.flames; L.state.walls = N.walls; L.state.camp = buildCamp(L); L.state.life = buildLife(L); L.state.store = buildStore(L); L.state.post = buildPost(L);
    { const d = city.anchors.sunRoom?.door; if (d) G.world.addBox({ x: d.x + 1.5, y: d.y - 1, z: d.z, w: .5, h: 6, d: 8, climb: false, cam: false, tag: 'sill' }); } // nobody goes in to the Sun
    // budget: weld the town, the camp and the market; then one eye decides what is cut stone and what is a plain wall
    const ring = L.state.ring = buildRing(L), T = L.state.T = thrift(city, { drop: cleared, shade: ring.casters }), old = city.update, flags = new THREE.Group(); flags.name = 'banners'; for (const o of [...city.group.children]) if (o.name === 'bannerColossal') {
      // The twin standards of the Sun road have to be visible above the palace roofs.
      const passage = Math.abs(o.position.x - 20) < 10;
      o.scale.set(passage ? 1.65 : 1.32, passage ? 1.65 : 1.23, 1);
      flags.add(o);
    }
    L.state.households = buildHouseholds(L, T);
    city.group.add(flags); for (const g of [flags, N.group, L.state.camp, L.state.life, L.state.storeGroup, L.state.post]) if (g) weldStatic(g, { cell: g === N.group ? 120 : g === L.state.life ? 110 : 1e9 });
    for (const [g, c, n] of [[L.state.life, .022, 15000], [L.state.storeGroup, .022, 15000], [L.state.camp, .02, 6000]]) try { if (g) thin(g, c, n); } catch (e) { console.warn("thin", e.message, e.stack); }
    walks(city.root || L.group, [{ x: 21.75, y: 11.47, z0: 65.6, z1: 109.8, side: 1 }, { x: 21.75, y: 7.3, z0: 126.4, z1: 177.8, side: 1 }, { x: 30, y: 7.28, y1: 5.58, z0: 182.6, z1: 209.2, n: 6 }]);
    for (const [z, w] of [[-26, 9], [0, 14], [26, 9], [118, 4]]) { const y = axisY(z), slab = new THREE.Mesh(new THREE.BoxGeometry(2.3, .3, w), mat({ color: '#57504a', surf: 'stone', rough: .8 })); for (const [x, t] of [[-64.3, .085], [-73.8, -.08]]) { const q = slab.clone(); q.position.set(x, y + t - .15, z); q.receiveShadow = true; L.group.add(q); G.world.addBox({ x, y: y + t - .3, z, w: 2.3, h: .3, d: w, tag: 'bridgehead', cam: false }); } } // the bridges over the Saphy, carried to both banks
    T.near(L.state.life, 105); T.near(L.state.storeGroup, 70); T.near(L.state.camp, 170); T.near(N.group, 190); T.near(flags, 260); { const g = city.group.getObjectByName('golden garden'); if (g) { try { thin(g, .035, 30000); } catch (e) { console.warn('thin garden', e.message); }
      // full plants only for the beds he is standing in; the next ones throw a plain shadow; the rest none. And in the dark the gold keeps a little of the day
      const near = g.userData.near, beds = []; for (let i = 0; i + 1 < g.children.length; i += 2) if (g.children[i].isInstancedMesh) { const hi = g.children[i], lo = g.children[i + 1], c = hi.boundingSphere.center; beds.push({ hi, lo, x: c.x, z: c.z }); }
      if (near && beds.length) { L.state.gold = beds[0].hi.material; g.userData.near = c => { const v = near(c); for (const b of beds) { const d = Math.hypot(c.x - b.x, c.z - b.z); b.hi.visible = d < 13; b.lo.visible = !b.hi.visible && d < 85; b.hi.castShadow = false; b.lo.castShadow = d < 34; } return v; }; } } }
    // the two great halls are drawn only from their doors; from across the sand a door is a black hole, as it should be
    const inn = [['casana', -32, -56, [-58, -6, -108, -56], [0, 1]], ['hall of the dead', 66, 0, [66, 118, -19.5, 19.5], [-1, 0]]].map(([n, x, z, b, d]) => { const g = city.group.getObjectByName(n), p = new THREE.Mesh(new THREE.PlaneGeometry(13, 15), new THREE.MeshBasicMaterial({ color: '#050305', fog: false })); p.position.set(x - d[0] * 1.9, 7.4, z - d[1] * 1.9); p.rotation.y = Math.atan2(d[0], d[1]); p.name = 'dark of the door'; L.group.add(p); return { g, x, z, b, p }; });
    city.update = dt => { old(dt); const e = G.camera.position; for (const q of inn) { if (!q.g || L.state.shut) { q.p.visible = false; continue; } const d = Math.hypot(e.x - q.x, e.z - q.z), at = e.x > q.b[0] && e.x < q.b[1] && e.z > q.b[2] && e.z < q.b[3]; q.g.visible = at || d < 24; q.p.visible = !q.g.visible; } T.update(G.camera.position); ring.update(G.camera.position); }; T.update(G.camera.position);
    { const m = new THREE.Mesh(new THREE.CircleGeometry(4.55, 28).rotateX(-Math.PI / 2), mat({ color: '#6e5636', surf: 'none', rough: 1, rim: 0 })); m.position.set(-40, 21.26, 33); m.name = 'rushes'; L.group.add(m); } // rushes on the tower floor: bare polished stone up there flashed like a mirror across the valley
    L.state.ground = []; G.scene.traverse(o => { if (o.name === 'caster' && o.castShadow) L.state.ground.push(o); });
    installBot();
    try { const { mapRoad, mapMark } = await import('../ui/map.js'); mapRoad(city.path.descent); mapRoad(city.path.street); for (const [k, label] of [['plaza', 'Haukaypata'], ['kusipata', 'Kusipata'], ['coricanchaGate', 'Coricancha'], ['summit', 'Sunturwasi'], ['fortress', 'Sacsayhuaman']]) { const a = city.anchors[k]; a && mapMark({ x: a.x, z: a.z, label, kind: 'place' }); } } catch { }
  },
  stages: [mist, terraces, sunrise, entry, ...more],
  chronicle: { ...S.chronicle, invented: S.chronicle.invented + " The fight above the city is one dawn here; Quisquis held the pass through an afternoon and slipped away in the night. The store of dried birds is Sancho's; that Candia sat in it is ours. The post, the banner and Manco's fringe were three occasions between December 1533 and March 1534. The city is built larger and darker than it stood. The cloth shelters and the stations of the royal households on the sand are imagined." },
};
