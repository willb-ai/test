# People: bodies, faces, hair, clothes (the sculpted pipeline)

Replaces the block-built humans. Everything lives in `game/js/chars/body/` (runtime), `tools/blender/` (bakes) and `game/assets/people/` (shipped data).
`js/chars/human.js` is NOT switched over yet; the new system sits beside it behind the same signature. See "Switching over" at the end.

Look at them: `node tools/shot.mjs --demo chars/body/demo --page "ids=pizarro,atahualpa&view=face&light=key" --out x.png`
(query: `ids` `view=full|bust|face|eye|hands|feet` `light=key|noon|dusk|shade|fire` `yaw` `expr` `talk=1` `clip` `t` `equip=sword,rodela` `lod=0|1|2` `crowd=40` `bare=1|2` `spin=1` `still=1`; use `--cam` for anything else; `G.demoHumans` holds the instances for `--eval`).

## How it works

One CC0 topology (MakeHuman base mesh, 13 688 vertices kept) for every man, woman and child. `tools/blender/body.py` fits it to the rig of `js/chars/rig.js`
in a natural A-pose and writes `human.hmz`: base vertices, three LOD meshes whose vertices are barycentric points on the base (`l0` 14.5k, `l1` 4.2k, `l2` 1.0k tris),
skin weights (73 bones), identity morphs (9 full-body macros, about 100 signed face/body sliders), 16 expression morphs, brows and lashes (12 + 3 card sets), teeth, tongue.

**Rig.** Animation only knows the rig.js bones, whose rest is identity with the arms hanging. The mesh is bound in the A-pose through inverse bind matrices
(`bind` in human.hmz; `skeleton.js`), so nothing in `anim*.js` changes. Extra bones are children of rig bones and are driven in `skeleton.js`/`human.js`:
half-angle joints `shl elb wr hip kne` and twist carriers `upSw foreSw thSw` (volume at shoulder, elbow, wrist, hip, knee), 15 finger bones a hand, `jaw`, `eyeL`, `eyeR`.
Fingers close when something is equipped (`setGrip(side, 0..1)`). `cloak1-3`, `skirtF`, `skirtB` are the rig's own cloth bones, solved by `anim_cloth.js` as before.

**Everything else follows the base vertices.** Garments, hair, brows and every LOD store, per vertex, three base vertex ids + weights (+ an offset).
At run time `shape.js` builds the person's base vertices from the morphs and every attached thing moves with them (`follow()`), so one garment fits a child, a fat friar and a woman.

**Draw calls.** Hero close-up (LOD0): head skin (morphs), body skin, eyes, brows+lashes, hair (2 passes), beard (2 passes), ONE mesh for all clothing + teeth. LOD1: skin, clothing(+hair, eyes). LOD2: one mesh, vertex-coloured skin.
Skin under clothing is deleted (each garment carries a `hide` bit per base vertex), and an outer garment deletes what it covers of inner ones.
Geometry is cached per resolved spec: 40 soldiers that share a `PEOPLE` entry (same `vary` result) share buffers; only skeleton and materials are per instance.

## Runtime API (`js/chars/body/human.js`)

```js
await preloadHumans(ids?, lods=[1,0], onStep?)   // ids: PEOPLE ids or specs; default = every registered person. Also accepts (ids, onStep).
const h = createHuman('pizarro' | {person:'pizarro', seed, outfit:[...], hat, ...overrides} | fullSpec)   // synchronous
h: { root, bones, height, held{R,L}, anim, equip(side,kind), setHat(kind|null), expression(name), flash(color,dur), setVisible(b), headPos(out), update(dt), dispose(),
     // additions
     talk(seconds), blink(), gaze(x,y,hold), setGrip(side,0..1), forceLod, auto (blink/gaze on/off), face, mounts{R,L}, skeleton, spec, seed, hat, setLod(q) }
```
Expressions: `neutral stern anger shout fear joy smile smirk sorrow pain closed awe proud` (`face.js`, weights on the morphs `blinkL blinkR squint wide browIn browOut browDown smile frown press pucker stretch snarl part flare neck` + jaw). Visemes A E O M F run while `talk()`.
LOD by projected size (`update`): hero 0 < 9 m, 1 < 25 m; others 0 < 6 m, 1 < 17 m (11 m in a crowd).

### A person (`people.js`: `addPerson(id, spec)`)
```js
addPerson('pizarro', {
  height: 1.8, hero: true, sex: 'm'|'f', age: 52, child: 0..1, calm: true, rest: {browDown:.16},         // rest = expression offsets always on
  race: {asian:.4, african:0}, body: {muscle, heavy, lean, vshape, belly, ...}, face: {noseHump:.7, ...},   // morph names: PAIR and ONE tables in tools/blender/body.py, signed -1..1
  skin: {sheet:'eu_mid', relief:'mid', tone:'#b9876a', flush, beardShade, dirt, sweat, scalp, lip, gloss, bump},
  eyes: {iris:'#5f7480', iris2, sclera, red, pupil, wet}, brows: {style:1..12, color}, lashes: {style:1..3, color},
  hair: {style:'swept', color, color2 (grey), gloss}, beard: {style:'beard_thin', color, color2},
  outfit: [['hose', {c:'#1d1a18'}], 'cuirass', ['unku', {cloth:{pattern:'unku_royal'}}]], hat: 'cabasset' | ['llautu_royal', {cord:{pattern:'cords'}}],
  dust: .3, rust: .35, vary: seed => ({...overrides}) })      // vary: one entry for a whole company; keep the number of distinct results small (they are cached)
```
Skin sheets: `eu_young eu_mid eu_old an_young an_mid an_old f_eu f_an f_old` (all balanced to one face colour; `tone` sets the real colour). Relief: `young mid old`.
Outfit entry options: `{c: main colour, <slot name>: '#colour' | {c, fabric, pattern, tint, uv}}`. Fabrics: `cloth.js FABRIC`. Patterns: `patterns.js register(name, draw)`; `'name:arg,arg'`; at most 24 pattern layers alive.

## Making a garment (`tools/blender/garments_*.py`, library `glib.py`)

Run with the Blender python: `/tmp/.../mh/bl/bin/python tools/blender/garments_base.py [name ...]` (whole wardrobe: 25 s). Needs the cache written by `body.py`.
Copy a function from `garments_base.py`. A garment is `build(lod) -> [Mesh, ...]`, called for lod 0, 1, 2 (nothing is decimated: shells use the body's LOD meshes, lofts take fewer segments from `NU[L]`).
- `shell(L, offset, taut, mask, fold)`: the skin pushed out and pulled taut. `offset` metres (number / per-vertex array / fn). `taut` = relax steps: 2 skin-tight hose, 10 padded doublet, 34 hanging tunic, 60 plate.
  Then cut it: `M.clip(field(M, f))` keeps `f > 0` with a clean edge. Ready fields in garments_base: `neck(h,k)`, `limb(ARM|LEG, UA|FA|TH|SH, cut)`, `y - hem`, `ARMS`, `LEGS`, `HEADW`, `TRUNK`.
  **The A-pose hands hang below the waist: leg wear must `clip(.3 - ARMS)`; waist cuts on upper wear must spare the arms (`np.where(ARMS > .3, 1, y - hem)`).**
- `loft(rings)`, `ring`, `hull_ring(y, nu, ease, sel)`, `hull_slice(p, normal, e1, ...)` (outline of the body as cloth wraps it), `loop_ring(M, y, nu)` (continue a shell's cut edge), `skirt(top, hem, nv, flare, folds)`, `drop(points, dir)` (throw points onto the skin), `cape_sheet`.
- `M.rim(depth)` gives every open edge a thickness. Call uv functions AFTER the last clip, rim after uv.
- UV in metres: `uv_tube(a, b)`, `uv_planar()`, `uv_by(limb_axes(M, ['arm','leg']))`; seams fall between triangles automatically. `M.pattern(u0,u1,v0,v1)` maps a window of that uv to the pattern's 0..1.
- `M.slot = i` (index into `slots`), `M.wfn = skirt_w(top, lo) | cloak_w | rigid_w(('head',1))` for loose or rigid pieces; default = the body's weights under the cloth.
- `@garment(layer, slots, hide, erode, hat)`: `layer` inner 1 .. outer 9; `hide` = how far above skin still counts as covered (0 for open things: belts, capes, jewellery); `hat=True` may hide scalp and drops hair roots under it.
AO (ray-cast against body and cloth), wear (ridge/hollow), normals, weights, body hiding are baked by `save_garment`. Typical size 20-150 KB per garment, LOD0 1-5k tris.
Rule of thumb for layering: give each layer at least 5 mm more offset/ease than the one below, and more `taut`.

## Making hair (`tools/blender/hair_*.py`)

`scatter(mask, n, seed)` picks roots on the skin (`B.scalp`, `B.beard` come from `mask.webp`, the same masks the skin shader uses to paint stubble under the cards),
`cards(roots, normals, flow, length, width, segs, lift, hug, gravity, col, grey)` grows strips: `flow(P,N)` is the combing direction, `hug` how long the strip follows the head before it hangs, `col` the column of `hair.webp` (0-1 dense locks .. 6 fly-aways, 7 short curls).
`save_hair(name, build)`; beards and anything that must survive a hat pass `over=True`. Colours are per person (`color`, `color2` mixes in by the card's `grey` value).
LOD0 is drawn twice (alpha-tested core + soft fringe). Keep LOD0 under about 10k tris, LOD1 3k, LOD2 500.

## Faces

A face is a dict of slider weights in `face:` plus `race`, `age`, `skin`. No new mesh is needed. To see the sliders: `PAIR`/`ONE` in `body.py` (nose, mouth, chin, cheek, eye, ear, brow, forehead, head shape, asymmetry).
Keep weights mostly within +-.6, always add 2-3 asymmetry sliders, shoot `view=face` in `light=key`, `shade` and `fire` and at `yaw=35`. Skin `tone` is linear-multiplied onto the sheet: choose it from references, not by eye on one light.
New skin sheets or reliefs: `skins.py` (`SK` table). New expression units or sliders: add to `EX` / `PAIR` in `body.py`, rerun body.py (1 min), then rerun every garment and hair script (binding ids change only if the kept-vertex set changes; it does not for morph additions).

## File ownership

| who | owns |
|---|---|
| foundation | `tools/blender/{mhlib,body,skins,fabrics,glib,preview}.py`, `js/chars/body/{load,skeleton,shape,skin,cloth,face,human,people,glsl,weapon_lod,demo}.js`, core of `patterns.js`, `human.hmz`, `skin*.webp`, `mask.webp`, `brows.webp`, `fabrics_*.webp` |
| heads / cast | `js/chars/body/cast_<group>.js` (one file per group: `cast_heroes`, `cast_spain`, `cast_inca`, ...), each imported by one line in `cast.js` |
| hair | `tools/blender/hair_*.py` (starts from `hair_base.py`), `h_*.hmz`, `hair.webp` |
| Spanish dress & armour | `tools/blender/garments_spain.py`, `g_*.hmz` it writes, `js/chars/body/patterns_spain.js` |
| Inca dress | `tools/blender/garments_inca.py`, its `g_*.hmz`, `js/chars/body/patterns_inca.js` (tocapu, unku designs) |
`garments_base.py` and `hair_base.py` are the reference pieces; improve them in place only if you own that culture, otherwise copy. Pattern files only call `register()`; import them from your cast file.
Log every downloaded source in `game/assets/CREDITS.md`. Budget for `game/assets/people/`: 20 MB (now about 6 MB).

## Switching over (not done yet)

1. Every `CAST[id].human` becomes `{ person: '<people id>' }` (or register PEOPLE under the cast id and pass the id).
2. `js/chars/human.js` becomes: `export { createHuman, preloadHumans, PEOPLE } from './body/human.js'; import './body/cast.js';` plus its `demo`. `main.js` already awaits `preloadHumans(undefined, onProgress)`.
3. Levels that spawn people not in the preload list: `await preloadHumans([ids])` in `build`, or createHuman throws "people assets are not loaded".
4. `crowd.js` keeps its own instanced far crowd; for mid distance it can take geometry from `geoOf` via `h._look()`.

## Known limits
- Cloaks and skirts do not collide with raised arms (no cloth simulation; bones only).
- Hose has no feet; always pair with `boots`, `shoes` or `sandals`. Toes are bare in sandals by design.
- Shell garments inherit the skin's triangle flow; very stiff plate still bends a little with the spine.
- Hair cards are alpha-tested: at 960x540 they alias; the soft pass hides most of it.
