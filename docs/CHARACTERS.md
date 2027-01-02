# People: bodies, faces, hair, clothes (the sculpted pipeline)

Replaces the block-built humans. Everything lives in `game/js/chars/body/` (runtime), `tools/blender/` (bakes) and `game/assets/people/` (shipped data).
`js/chars/human.js` is the door to it. See "Switched over" near the end.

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
Outfit entry options: `{c: main colour, <slot name>: '#colour' | {c, fabric, pattern, tint, uv}}`. Fabrics: `cloth.js FABRIC`. Patterns: `patterns.js register(name, draw)`; `'name:arg,arg'`; at most 36 pattern layers alive (patterns.js MAX).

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

## Making hair (`tools/blender/hair_cast.py`, shader `js/chars/body/hair.js`)

Run `hair_cast.py` for everything, or `hair_cast.py [sheet] style ...`. Hair: swept, swept_young, thin_old, short, short_grey, bob, bowl, curly, tonsure, cropped, long, andean, long_f. Beards: beard_thin, beard_old, beard_full, beard_big, beard_pointed, goatee, scruff. Shaven men have no beard mesh, only `skin.beardShade`.
A style is a list of `lay(L, mask, n, seed, flow, length, width, lift, cols, ...)` layers. Masks are `scalp(recede, temples, nape, crown, low)` or the beard mask; `low` brings the hairline down (metres). `front()` fills behind the hairline, `temple()` is the fine row in front of swept-back hair, `whorl()` covers the crown.
- Keep cards narrow (about 4-10 mm). Wide cards read as paper chips, above all in moustaches and curls.
- Only border cards start at the root of the sheet, where the shader fades them in. Do not feather a beard mask by more than about 5 rings or it breaks into islands.
- Grey is baked per card and shows only if the person has `hair.color2` / `beard.color2`.
- `save_hair` packs the file (steps in byte planes); `unpackHair` in `human.js` undoes it. Change both together. Normals and skin weights are derived at run time.
- LOD0 is drawn twice (core + soft pass). LOD1/2 hair is part of the cloth mesh, fabric `hair`.

- **Wrinkles**: authored lines in `skins.py` (`LINES`, `BOTH`), strength by relief `mid` / `old`.
- **Shape**: `poise()` (head 4% narrower, neck 8% slimmer, shoulder slope lower) and `planes()` (sharper face planes; override with `face.planes`, default .32 men, .15 women, 0 children) are applied to everyone at run time; clothes and hair follow.
- **Dyes**: cloth.js holds every non-metal colour below a pure primary and varies it thread by thread. Author the colour you want on a new garment; it will read a little aged.
- **Bends**: cloth gathers at elbow, knee, hip and waist from `uBend`, no work for garment authors.
- **Edges**: skin and lower layers darken next to whatever is worn over them (`nearEdge`).
- **Standing**: `idle.js` gives each person a weight leg, shoulder counter-tilt, hands, breathing, weight shifts and glances in stance `relaxed`. `spec.idle`: `hang | belt | folded | hip | mantle | stiff` (use `stiff` for guards and ceremonies); `spec.calm` glances less. It also runs on the old `chars/human.js` people.
- **Never undressed**: if the outfit does not resolve to something covering breast and loins (missing or half-built asset), `decent()` puts on `g_unku_plain` and the console names the missing garment.
- **Demo**: `light=portrait` is the flattering set-up for portraits and cutscenes; `G.demoSet({light,view,who,yaw,expr})` takes many shots in one page load.

## File ownership

| who | owns |
|---|---|
| foundation | `tools/blender/{mhlib,body,skins,fabrics,glib,preview}.py`, `js/chars/body/{load,skeleton,shape,skin,cloth,face,human,people,glsl,weapon_lod,demo}.js`, core of `patterns.js`, `human.hmz`, `skin*.webp`, `mask.webp`, `brows.webp`, `fabrics_*.webp` |
| heads / cast | `js/chars/body/cast_<group>.js` (one file per group: `cast_heroes`, `cast_spain`, `cast_inca`, ...), each imported by one line in `cast.js`; `outfits.js` (registry) |
| hair | `tools/blender/hair_*.py`, `js/chars/body/hair.js`, `h_*.hmz`, `hair.webp` |
| Spanish dress & armour | `tools/blender/garments_spain.py`, `g_*.hmz` it writes, `js/chars/body/patterns_spain.js`, `outfits_spain.js` |
| Inca dress | `tools/blender/garments_inca.py`, its `g_*.hmz`, `js/chars/body/patterns_inca.js` (tocapu, unku designs), `outfits_inca.js` |
`garments_base.py` is the reference piece; improve it in place only if you own that culture, otherwise copy. Pattern files only call `register()`; import them from your cast file.
Log every downloaded source in `game/assets/CREDITS.md`. Budget for `game/assets/people/`: 20 MB (now about 6 MB).

## Wanted outfits (list by the cast agent; built by the dress agents)

Mechanism: `js/chars/body/outfits.js`. Dress agents register each id below in **`outfits_spain.js`** / **`outfits_inca.js`** (already imported by `cast.js`):
`addOutfit('captain_plate', { outfit: [...garment entries], hat })` or `addOutfit(id, o => ({ outfit, hat }))` with `o = { c, c2, c3, n }` (colours and a small variation number chosen by the cast; use them, give defaults).
The cast already asks for every id; until it is registered the person wears a complete plain outfit, so nobody is ever undressed. Every outfit must be complete (torso, hips, thighs covered; feet per culture).
Sources: `docs/research/07` (arms, dress), 03, 04, 06, 11.

| id (Spain) | who | what |
|---|---|---|
| `conquistador_ragged` | pizarro_1527, molina, Gallo men | torn linen shirt under worn leather jerkin (cuera), patched breeches, old boots, short ragged cape |
| `governor_plate` | pizarro | black-brown doublet with mail at the neck, blackened half armour with gorget, pauldrons of several narrow lames (not a shell), tassets, long dark cloak, tall boots, sword belt |
| `governor_gala` | pizarro_gala | black velvet, slashed sleeves, white shirt at neck and wrist, white cloak with red Santiago cross, flat cap |
| `marquis_black` | pizarro_1541 | ankle-length black coat, high waist, white hat, white deerskin shoes, white towel round the neck |
| `noble_plate` | hernando | rich dark crimson doublet, fluted half armour, closed burgonet off, short velvet cloak |
| `captain_slashed` | soto | pale and blue slashed doublet, breast and back, gorget, tall tan boots, plumed hat or burgonet |
| `horseman_mail` | juan, jinete | mail shirt under sleeveless jerkin, tall boots, short cloak; `hat` morion for soldiers (1530s form) |
| `horseman_black` | gonzalo | black-green doublet, blackened breast, short cloak, flat cap |
| `almagro_gown` | almagro | short fur-collared gown over rust doublet, flat cap, boots |
| `gunner_mail` | candia | mail to mid thigh, red brigandine, kettle hat, powder flasks (giant; 1.93 m) |
| `dominican` | valverde, friar | white habit and scapular, black cappa with hood down, leather belt, rosary, sandals |
| `priest_black` | luque | black cassock, collar, bonnet |
| `bishop_cope` | bishop | alb, crimson and gold cope, mitre |
| `secretary` | xerez | dark blue short gown, fitted doublet, pen case and inkhorn, flat cap |
| `interpreter_mixed` | felipillo | Spanish sleeveless doublet and shirt over Andean woven breeches, sandals, chuspa bag |
| `page_livery` | page, martinillo | small doublet with puffed sleeves, hose, shoes, flat cap |
| `settler` / `settler_f` | settler, settler_f, francisca | townsman jerkin and straw hat / kirtle with white coif and apron |
| `chile_poor` | rada, chileno, chileno_captain | threadbare black cloak over hidden mail, worn jerkin, wide black hat |
| `sailor` | sailor, sailor_2, ruiz | loose shirt, wide knee breeches, neck cloth, red wool cap or headscarf, (ruiz: blue jerkin) |
| `sword_escaupil` | rodelero, piquero | quilted cotton armour over hose, steel cap |
| `crossbow_jerkin` | ballestero | leather jerkin, breeches, bolt quiver, kettle hat |
| `arquebus` | arcabucero | slashed doublet, brigandine or none, bandolier, skull cap |

| id (Inca and others) | who | what |
|---|---|---|
| `inca_sapa` | atahualpa | royal tocapu unku, long mantle, gold breastplate and wristlets, gold ear spools, mascapaicha (fringe a hand wide, falls to the brows, slightly fanned), knee fringes |
| `inca_sapa_captive` | atahualpa_captive | plain dark tunic, bat-fur mantle that can go over the head and tied under the chin (hides torn ear) |
| `inca_sapa_young` | manco | ochre and crimson tocapu unku, white mantle, fringe |
| `inca_deposed` | huascar | rope-tied, torn but complete long tunic, bare head |
| `inca_general` | chalcuchimac, quisquis, ruminahui, inca_captain | key or tocapu-belt unku, quilted cotton armour, gold disc, mantle, crested helmet (`hat`) |
| `inca_orejon` | inca_noble, ciquinchara, inca_litter_bearer (blue, no mantle) | tocapu-belt unku, mantle, silver or gold spools, noble llautu |
| `inca_guard` | inca_guard | black and white checker unku with red stepped yoke, gold cuffs, guard helmet |
| `inca_soldier` | macero, hondero, lancero, hachero | patterned unku by company (`o.n` 0-3), quilted armour, knee fringes, cane or wood helmet or sling-llautu |
| `inca_runner` | chasqui, inca_sweeper | short checker unku, feather tuft, satchel |
| `inca_singer` | inca_singer | bright diamond unku, mantle, feather crown |
| `priest_sun` | priest_sun | long white tunic with gold hem, sun disc, mantle |
| `runa` | commoner_m, tallan, child | plain woven tunic, mantle knotted on the chest, chuspa, sandals, sling or cloth band |
| `warmi` | commoner_f | long wrapped anacu to the ankle with woven belt, lliclla shawl pinned with tupu, folded cloth on the head |
| `aclla` / `mamacona` | aclla, mamacona, cuxirimay | fine white / white and gold anacu and lliclla, gold tupu |
| `nusta` | quispe_sisa | crimson anacu, white lliclla, large gold tupu, flower band |
| `puna_islander` / `puna_lord` | puna_warrior / puna_chief | full cotton sleeveless tunic to the knee, shell collar, band; lord: teal mantle, gold, feather crown. Always a full tunic |
| `canari` / `huanca` / `chachapoya` | allied warriors | black tunic with hoop crown / striped tunic, mantle, wool band / white diamond tunic, pelt, wool turban |

## Switched over

`js/chars/human.js` is the one door for levels, party, menus, cutscenes and mounts. `createHuman(spec)` hands the part to, in this order: the Sapa Inca's model (`sapa_cast.js`), a generated hero (`hero/roster.js`, if loaded), the sculpted people (`body/human.js`). It also translates the old spec words (`outfit:[['cuera',{}]]`, `hat:'hat_felt'`, `skin:'#4a2c1e'`).
- **Loading**: `core/level.js` awaits `preloadLevel(id)` before building. Lists are in `level_people.js`: add a cast id there when a level or cutscene gains a person. Someone who is missing stays invisible until his clothes have streamed in, never undressed.
- **Synchronous pictures** (party screen): `await prepare(id)` before `figure(id)`, or the picture comes out empty and is cached that way.
- **Inked HUD portraits** use `CAST[id].ink` (the old drawing words); 3D people use `CAST[id].human`.
- **Crowd**: `crowd_geo.js` takes its figures from `people/crowd.hmz`, baked from the new people by `tools/blender/crowd_bake.py`.
- **Shadows**: `shadowProxy(geo)` in `body/human.js`. The far mesh throws the shadow for people, heroes and animals; the real parts cast only within 2.6 m. Use it for anything heavy that is skinned: two cascades double its cost.
- **Long skirts** bend at the knee: bones `hemF`, `hemB` (`skeleton.js`) hang under the rig's skirt bones, and `kneeSkirt()` in `cloth.js` hands them the weights below the knee. Nothing to do for garment authors.
- **If the cloth shader does not compile**, nobody is shown (`watchCloth`): an empty place, not an undressed person.
- **Animals**: `animals_mat.js` is the coat, mane and tack shader. `aKind` per vertex: 0 coat, 1 mane, 2 cloth, 3 leather, 4 hoof and eye.
- The old block-built files (`human_*.js`) are no longer imported, except by each other.

## Known limits
- Cloaks and skirts do not collide with raised arms (no cloth simulation; bones only).
- Hose has no feet; always pair with `boots`, `shoes` or `sandals`. Toes are bare in sandals by design.
- Shell garments inherit the skin's triangle flow; very stiff plate still bends a little with the spine.
- Hair cards are alpha-tested: at 960x540 they alias; the soft pass hides most of it.

## Atahualpa is owned separately
`cast_atahualpa.js`, `patterns_atahualpa.js`, `tools/blender/garments_atahualpa.py`, outfit ids `sapa_*`. It is imported LAST in `cast.js` so its `addPerson('atahualpa', ...)` wins. Other agents: do not restyle him. See DIRECTION.md "THE SAPA INCA".

## The litter (`js/world/litter.js`, `tools/blender/litter/`)
`litter({grand})` keeps its old contract: +Z is forward, `userData.seat`, `userData.bearers`, `userData.platform`, deck at 1.65 m, poles at 1.42 m. It returns at once and fills itself when `game/assets/litter/*` has loaded (`userData.ready`). Look at it with `?demo=world/litter&view=throne&light=edge&bear=1`; force a level with `&litterlod=0|1|2`.

The idea: an Inca doorway in beaten gold, carried on shoulders, set in a cliff of scarlet feathers. Five outlines were built (`form=horns|hood|slab|pylon|tower`) and compared at 300 m; `horns` was kept.

| Part | Status |
|---|---|
| Lined with many-coloured macaw plumes, plates of gold and silver, carried by nobles | attested: Xerez (research/03) |
| Tall gold arch over the seat; sun, moon and serpents on royal litters | arch attested: Cieza, *Senorio* ch. 20 (research/11). He has TWO arches set with stones, and hangings closing it on all sides. We show one, no stones, no hangings (the player must see his face), and no sun, moon or serpents |
| No tall feather crown; the feathers belong to the litter | attested (research/03) |
| Silver on the pole ends | remembered as Mena's detail; searched for and NOT confirmed. Treat as unverified |
| Feather parasol | the 1534 woodcut shows a round one (research/09). Left out: it hides his face |
| Trapezoid double jamb, stepped parapets, chased geometry | Inca forms, but their use on a litter is invented |
| Condor-quill edge, the winged outline, the black blind door behind, the hem, the total size (about 7.5 m from the ground to the feather tips), 38 bearers | invented for the game |
| One ruling red; blue only as a thin edge course | our choice. "Many-coloured" would allow more |

## Generated heroes
Source models `game/assets/people/hero/*_src.glb` (Higgsfield: Meshy 7 / Tripo H3.1 from generated pictures). They are SOURCES: never publish them; ship only the rigged, compressed versions.

**Never in the shipped set** (sources, 15-20 MB each): `game/assets/people/hero/pizarro_src.glb`, `guard_src.glb`, `soldier_src.glb`, `soto_src.glb`, `valverde_src.glb`, `atahualpa_src.glb` (pattern: `game/assets/people/hero/*_src.glb`). Nothing in `game/js` loads them; the game loads `<name>.hmz` and `<name>_{b,f}_{col,nrm,orm}.webp`.

| what | where |
|---|---|
| who is played by which model | `js/chars/hero/roster.js` `ROLES` (`squad: n` = every seed is another man) |
| a person | `createHuman(spec)` as before; `human.js` asks the roster. `spec.noHero` keeps the sculpted body |
| options | `createHero({ model, seed, skinT, hairT, dye: [r,g,b,share], wear: 0..1, heightK, shape: {jawW,nose,cheek,brow,chin,girth}, cloak, rest })` |
| Pizarro's red cloak | `cloak: 1` or `h.wear('cloak', true/false)`, a separate part on the cloth bones |
| armies | `createHeroCrowd({ model, max, clips, role })` in `js/chars/hero/crowd.js`, documented in its header |
| look at them | `js/chars/hero/demo.js` (parameters in its header) |

**Building one** (`tools/blender`, python with bpy, numpy, scipy): `hero_rig.py <name>` fits the skeleton and binds weights, `hero_face.py <name>` repairs the picture (seams, blemishes, lamp light) and fits the living head, `hero_build.py <name>` joins them, makes the LODs and packs. All per-person numbers are in `hero_chars.py`, colour and region tests in `hero_masks.py`. Run one at a time: each needs 2-4 GB.

Then `hero_kit.py <name>` (needs the two files above) writes `<name>_kit.hmz`: the rest of the template's head fitted behind the face (skull, ears, neck), coloured from his own skin.

### One face, several men: head kits

`js/chars/hero/kit.js` puts a generated face, skull and hands on the sewn wardrobe of the sculpted people: same bones, same animator, same `createHuman` door. Listed in `roster.js`:

| list | who |
|---|---|
| `KITS` | named people who would share a face with somebody in their own scenes: `hernando juan gonzalo` (Pizarro's brothers), `alcantara rada chileno_captain friar`, and `pizarro_1541` (`own: 1`: his own scanned hair and beard, 65 years old, in the gown) |
| `MATES` | half of every company that plays the `soldier` model, picked by seed: caps, kettle hats, bare heads, five reshaped faces |

An entry: `{ m: model of the face, k: share of the PEOPLE face, shape: {morph: weight}, age: -1..1, nose: reddened tip, skinT, cloak: [colour, share], set: {hair, beard, hat, outfit, height}, drop: [garments] }`. `shape` takes every face morph of this document (`noseVol`, `headFat`, `jawBone` ...): the whole head follows, skull, ears, eyes, hair and hat. `age` below 0 fills the furrows of the scan, above 0 whitens hair and adds them. Rule for casting: nobody named may share a scan with a scene partner unless `shape`, hair and beard all differ.

- **Crowds**: `hero/heads.js` bakes six heads per army model (face shapes plus headgear: helmet, bare head, cap); the seed picks one, or `add({ head: 0..5 })`. Still one draw call per level of detail.
- **The guard's chessboard** is drawn in the shader from body position (`HERO_CHECK` in `hero/material.js`), so it is straight at every distance and behind.
- **Hero light**: `HERO_LIGHT` in `hero/material.js`, a rim from sky and sun plus a soft fill from the camera's left, scaled by the scene's own light. `h.light = 0..1`; the player gets 1 by himself, named people .8, companies .5.
- **Jaw**: MakeHuman's groups `oris05/06` are the UPPER lip. `mhlib.jaw_split` is the one place that says what the jaw carries; the lips meet at half weight in the corners.
- **Soft shadows on people**: `fine` in `patchCinematic` (more taps, slope-scaled bias) is for heroes only.

### Judging the cast, crowds up close, light on people

- **See anyone through the real door**: `?demo=chars/door_demo&ids=pizarro,inca_guard&light=key|portrait|dusk&seeds=3&back=ashlar&wallz=5&floor=flagstone&dof=.6` (same options as the body demo, but it calls `createHuman`, so heroes, Atahualpa and sculpted people all come out as the game shows them).
- **Who is who**: `chars/hero/roster.js` ROLES. New options per role: `dyeC`/`dyeK` (cloth colour and share), `dyes` (a list for squads), `plain` (1 = the guard's chequer becomes plain banded cloth, .1 = the chequer is kept and dyed), `trim`, `m2` (a second model for every other man), `hairT`, `skinT`, `heightK`. Named Inca generals, nobles, women and civilians are still sculpted people.
- **The front of a crowd is scanned people**: `chars/hero/near.js` takes the nearest soldiers of `G.crowd` (14 at quality 1, 36 at quality 2, none at 0) and draws them with `hero/crowd.js`, weapons and shields in hand, livery colour kept. Only Spaniards on foot and helmeted Inca soldiers who stand, march or run; only if the level already loaded `soldier` / `guard`. Kneeling, bowing, torch, banner and broom carriers keep the crowd's own figure.
- **Fill light**: `PERSON` in `render/materials.js` lifts skinned people a little out of the ground behind them, scaled by `U.person`. Each grade in `render/pipeline.js` may set `fill` (default 1; night supper 2.6). Raise it there when faces go black, not in the character shaders.
- **Memory**: `hero/asset.js` caps hero maps at 1024 (q0), 2048 (q1) and full size (q2).
