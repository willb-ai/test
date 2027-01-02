# Standards, the Roman thread, and the leaf of the two Romes

Facts and sources: `docs/research/14_new_rome.md`. Nothing in `levels/` or `chars/` was edited; section 3 is the list to paste.

## 1. `game/js/world/standards.js`
```js
banner({ kind, h = 4, ground = true, size = 1, hang = false, finial = 'spear', col })   // same call as before
eagleStandard({ kind = 'imperial', h = 2.35, size = .78 })   // carried: grip at the origin, shaft +Y, cloth +X
carry(human, side = 'R', { kind })                            // puts it in a man's hand; needs nothing from chars/
cloth({ kind, w, h, hang })                                   // the cloth alone, for a yard, a wall, a mast
await standardsReady()                                        // all pictures asked for so far are in (title, demo)
```
- `kind`: **castile, plusultra, imperial, maria, burgundy** (new cloths); santiago, pizarro, chile, inca (the old painted ones, on the new cloth shader). `finial: 'eagle'` gives a planted pole the gilt bird.
- **Already wired in.** `props_faith.js` re-exports this `banner`, so every `P.banner(...)` in levels, arenas and the title has it with no change. Hanging point, sizes and collider are as they were. `props_tex.js` repaints `flag_castile`, `flag_imperial`, `flag_maria` and `flag_burgundy` with the same cloths, so `banner_pole`, the palace hangings, tapestries and altar follow.
- Wind is the shared `U.wind`: cloth droops when it drops, streams when it rises, gusts on its own. The depth pass uses the same function, so shadows move with it. In a level, calm is `G.sky.set({ wind: .1 })`.
- Cost: pole about 2k triangles (the eagle a little more); cloth 2.3k near, 430 past 22 m, 80 past 75 m with no shadow. One material per kind and size. Pictures 950 KB in all, loaded when first asked for; until then a plain cloth of the right colour.
- Cloth flies toward local +X. Turn the pole downwind with `ry`.
- `G.fx.flag({ tex })` still takes any texture: `import { sheet } from '../world/standards.js'`, then `tex: sheet('burgundy')`.
- Repaint: `python3 tools/standards/gen_standards.py SRC OUT [kinds]`; the script says which Met images go in SRC.
- See it: `node tools/shot.mjs --demo world/standards --page "set=row|one|old|far|carried&kind=maria&wind=.1" --out a.png`

## 2. Words
Fourteen short lines in six levels; puna, banos and vilcaconga have none, on purpose. Two play already. Four need a line in section 3.

| level | beat in `data/script` | plays now? |
|---|---|---|
| gallo | `tafur_refuses`, first two lines | yes |
| sierra | `road_rome` | needs hook |
| cajamarca | `post_xerez` | needs hook |
| rescate | `triumph` | needs hook |
| cusco | `sancho_walls` | needs hook |
| lima | `francisca_walk`, first two lines | yes |

If any must go, cut `sancho_walls` first. Keep `triumph`.

## 3. Hook-up lines

**sierra.js**, fork stage. Replace `near(L, alongRoad(WD.roads.valley, 40), 8, () => bark('soto', S.barks.road, 0));` with
```js
near(L, alongRoad(WD.roads.valley, 40), 8, () => walk(L, S.road_rome).catch(() => {}));
```
**cajamarca.js**, posts stage, beside Juan's `inter`. Somewhere with a brazier, off the path to the posts:
```js
const xz = npc(L, 'xerez', 'xerez', BX, BZ, yaw, { name: 'Xerez', hold: 'book_open' }); inter(L, xz, 'Stand with him', async () => { await say(L, S.post_xerez, { walk: true }); }, { r: 2.6 });
```
**rescate.js**, stage 'rain', between the `gold_talk` scene and `// ---- that evening`. Atahualpa has to have left the room first:
```js
a.moveTo(LODGE.x + 1.05, LODGE.z, { speed: 1.6, face: Wt, timeout: 20 }).catch(() => {}); const x = N(L, 'xerez', 'xerez', VAULT.x + 1.6, VAULT.z + 3.6, PI, { name: 'Xerez' }); await silence(L, 4);
await scene(L, two(p, x), () => beat(L, 'triumph')); await silence(L, 3);
```
**cusco**, by the great wall on the way down from the hill (sunrise stage, `cusco_a.js`) or any long Inca wall in the city (`cusco_b.js`):
```js
const ps = npc(L, 'sancho', 'xerez', WX, WZ, yaw, { name: 'Pedro Sancho' }); sc.find(ps, 'The secretary is looking up', async () => { await scene(L, () => L.cam.twoShot(G.player, ps, { dist: 3.4, side: 1, dur: 12 }), S.sancho_walls); }, { r: 2.8 });
```
He borrows Xerez's clothes; there is no Sancho in the cast yet.

**Codex.** The leaf is `two_romes`, in the Cusco chapter after the map. Natural place: straight after `sancho_walls` (`L.unlock('two_romes');` inside that callback). If that scene is not staged, `cusco_b.js` after `L.unlock('coricancha')`, with a few seconds between the two.

**The ensign.** Any standing Spaniard:
```js
import { carry } from '../world/standards.js';
carry(actor.human, 'R', { kind: 'plusultra' });   // imperial from 1531 on; one per level is plenty
```
To make it a weapon like the others, in `chars/weapons.js`, first line of `createWeapon`: `if (kind === 'standard') { const g = eagleStandard(); g.rotation.x = PI / 2; return g; }`, and add `standard` to `POLE` in `anim_loco.js`. Crowds draw weapons as instances and would show all three levels of detail at once; use `eagleStandard({ lod: false })` there.

**Swaps.** All optional; the calls work as they stand.

| where | now | suggested | why |
|---|---|---|---|
| `cajamarca.js:165` by the field altar | burgundy h 4.4 | `{ kind: 'maria', h: 4.4 }` | Mass before the square. The best place for her |
| `cusco_d.js:77` the founding | castile h 7.5 | `{ kind: 'plusultra', h: 7.5, size: 1.5, finial: 'eagle' }` | the royal standard is in the record here |
| `rescate_world.js:60` the camp | burgundy h 4.2 | `{ kind: 'castile', h: 4.2 }` | the king's fifth is weighed under it |
| `sierra_life.js:24` | castile h 5 | leave | |
| `puna_world.js:185`, `arenas_*`, title | burgundy | leave | soldiers' flag; the restraint is the point |
| `vilcaconga_world.js:122` `flag(tex, ...)` | `fx.flag` | `tex: sheet('burgundy')` | same cloth |

## 4. Welding static meshes
The cloth shader needs each cloth in its own space, so a cloth must never be welded into a static mesh: it comes off its pole. Cloths carry `userData.keep = true` and sit in a `THREE.LOD`. The bakers in `puna_world.js` and `cusco_opt.js` respect that. `fuse` in `cajamarca_world.js`, the weld in `lima_world.js` and the camp bins in `gallo_world.js` do **not** look at it: add banners there with `L.add`/`dyn`, outside the group being welded.
