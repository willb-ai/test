# CUSCO, 14-15 November 1533: the master plan

Owner: city planner. Data: `game/js/world/cusco/plan.js` (pure data and maths, runs in node). Builders: `game/js/world/cusco/kit.js` (+ `kit_mason`, `kit_lot`, `kit_props`, `kit_net`, `kit_mass`). District hero modules go in `game/js/world/cusco/<district>.js` and are assembled by `world/hero_cusco.js`.
Look at it: `node tools/shot.mjs --demo world/cusco/kit --page "site=the_square&segs=384" --out x.png` (sites: every SPINE id, plus `sand canal lane ward roofs colca fort east sun`, or `x,z,lookx,lookz[,lift,fov]`). Map: `node tools/cusco_map.mjs out.svg` draws everything below and prints the audit.

## 1. The idea in one paragraph
Cusco is not a town with a big square. It is a machine for making a man small, built by a state that moved nations like furniture. So the plan is a **hierarchy of four sizes** and the player always has at least two of them in frame: the hawk on the hill (Sacsayhuaman, 330 m of zigzag wall, towers to 52 m), the blind palaces of the dead kings round a square of sea sand (walls 6-9 m, halls to 27 m, 100 m a side), the wards of the conquered nations in a ring in the order of their homelands (270 lots, every one with an owner and a trade), and one thing on a doorstep (60 written details, each used once). Nothing repeats because nothing is dealt at random: the variety comes from who lives there.

## 2. Frame, scale, honesty
- Metres. Origin = centre of Haukaypata, sand level y = 0. **+Z runs down the valley** (true south-east: sunrise side in November), -Z uphill to Sacsayhuaman, +X is the Tullumayo side. The real axis runs NW-SE, so compass words in this file are "city" directions; the sun rises over Coricancha (sky sunAz 26) and sets over Pichu (244). At noon it stands at 84 degrees: walls throw almost no shadow, which is why the noon beats are white.
- Core, dense and walkable: x -460..460, z -690..680 (about 920 x 1370 m). Terrain 1800 m so that the granary hills, the sun pillars and 420 farmsteads stand on real ground.
- **Plan scale 1.5 x the surveyed city, heights 2 - 2.5 x.** The real double square was about 190 x 165 m plus Kusipata; ours is 227 x 202 m plus 145 m of Kusipata. The real Qasana hall held "three thousand men" (Garcilaso); ours is 92 x 26 m under a 27 m ridge. Muyuqmarka's real foundation is 22 m across; ours is 46 m and 52 m high. The Chronicle page says so.
- Heights (sand = 0): Kusipata -1, Coricancha court -8, the tail of the puma -39; Qasana platform +3, Tococachi +35, Colcampata +50, Carmenca +54, the overlook +76, Sacsayhuaman towers +124, granary hills +66, the sun pillars +133. The city falls 160 m from hawk to tail: every long view is a stair.

## 3. What is attested and what is ours
| Element | Status | Source |
|---|---|---|
| Two halves Hanan (upper, north of the Antisuyu-Cuntisuyu road) and Hurin | solid | Garcilaso, Betanzos, Sarmiento |
| Two canalised rivers, Saphi and Tullumayo, walled in stone, meeting at Pumapchupan, "the puma's tail" | solid | Sancho, Betanzos, Garcilaso |
| City as a puma, Sacsayhuaman the head | attested, debated (figure of speech or plan) | Betanzos, Sarmiento; Zuidema doubts |
| Double square divided by the Saphi: Haukaypata (ceremony) and Kusipata (fair, musters) | solid | Garcilaso, Polo |
| The square floored with sand carried from the Pacific, gold and silver figures buried in it | solid | Polo de Ondegardo 1559 |
| Ushnu with a basin and drain in the square; mummies brought out to eat and drink there | solid | Pedro Pizarro, Estete, Betanzos |
| Streets straight, narrow, paved, a stone water channel down the middle, room for one rider either side | solid | Sancho 1534 |
| Qasana NW of the square, the best house, round towers at its corners; taken by Pizarro | solid; builder disputed (Pachacuti / Huayna Capac) | Sancho, P. Pizarro, Garcilaso |
| Coracora (Inca Roca), Kiswarkancha (Viracocha; first church, later cathedral), Amarukancha (Huayna Capac; de Soto's lot), Hatunkancha and the Acllawasi, Pucamarca (Topa Inca), Cusicancha, Yachaywasi | attested, attributions mostly Garcilaso only | Garcilaso 1609, Cobo, Sarmiento |
| Sunturwasi, a tall round tower in the square | attested | Garcilaso, Guaman Poma |
| Coricancha: curved wall, gold band, garden of gold maize, Intipampa before it | solid | eyewitness reports of 1533 (the three scouts), Cieza, Garcilaso |
| Ring of outer wards in this order: Colcampata, Cantutpata, Pumacurcu, Tococachi, Munaycenca, Rimacpampa, Pumapchupan, Cayaocachi, Chaquillchaca, Pichu, Quillipata, Carmenca, Huacapuncu | attested | Garcilaso VII.8 |
| Each nation settled on the side of its homeland | attested as a rule | Garcilaso VII.9 |
| Which nation in which ward, and each ward's trade | **ours**, inferred from the rule and from known mitmaq crafts (Chimu smiths, Colla herders, Cana potters, Chachapoya healers, Canari guards) | I |
| Granary rows on the hills, sun pillars (sucanca) on the western skyline seen from the ushnu | attested | Sancho, Cobo, the Anonymous Chronicler |
| Sacsayhuaman: three zigzag walls, three towers (Muyuqmarka round, Sallaqmarka, Paucarmarka), stores for an army | solid | Sancho, P. Pizarro, Garcilaso |
| A house of beasts and a prison of beasts near the tail | attested loosely | Garcilaso, Guaman Poma (sankay) |
| Parts of the city burnt or stripped by Quisquis before he left | attested | Sancho, P. Pizarro |
| The sixty doorstep details, the five rooftop routes, "the hawk framed between two palaces", the lane names | **invented** | X |
Every district, point of interest and lot in `plan.js` carries `src`: S attested, G Garcilaso only, I inferred, X invented. The Chronicle page should read them from there.

## 4. The city as a sequence of revelations (`SPINE`)
The player is never shown the whole and the part at once. Each beat hides the previous one.
1. **overlook** (-318,-452, +76 m). Sunrise down the valley. The whole city backlit: thatch smoking, two threads of silver, one dark wall with a band of gold. Nothing west of the dawn axis rises above 24 m (`SIGHTLINES.dawn_axis`), so the gold band is the only highlight.
2. **carmenca_stair**. The city is gone. A ward gate and a wall of silent Canari.
3. **carmenca_sq**. Hoops in their hair, not cheering. First trade seen: a tambo yard.
4. **huacapuncu**. The Saphi comes out of the hill between blind doors 12 m high. First fine stone.
5. **squeeze**. One horse wide, water down the middle, both walls in reach. 200 m with no sky but a slot.
6. **the_square** (-90,-88). Walls end. 200 m of pale sand, four palaces, a round tower, the ushnu. The fortress is still hidden behind the Qasana roof.
7. **the_hawk** (13,60). Walk to the middle and turn round: Muyuqmarka stands exactly in the gap between Qasana and Coracora, 124 m above you (`SIGHTLINES.square_to_fort`). This is the Dune frame of the level and it is earned by walking.
8. **qasana**. A door nine times a man.
9. **intikijllu** (26,116 to 26,318). 200 m of perfect wall, no awning below 7 m, the dawn sun straight down it (`slit_of_sun`).
10. **intipampa**. Bare feet, burdens, and a wall with seven hundred nail holes where the gold was.
11. **sun_room**, 12. **garden**. Darkness, one slot; then maize that does not move in the wind.
13. **mummies** (-60,40 looking across the sand). Two lines of kings at dinner, Hanan facing Hurin, all of them turned toward you; one empty seat (`MUMMY_SEATS`).
14. **birdhouse** (Qollqakancha). A lantern in a room of ten thousand dead birds (Candia).
15. **coronation**. The fringe; the square full to the rooftops.
16. **tail** (optional). From the meeting of the waters the city is a stair going up to the hawk.
Each entry has `at`, `look`, `see`, the STORY beat it stages, and `hide` (the district that must not be visible yet: builders check their walls against it).

## 5. Districts (31). Every one: owner, work, colour, smell, sound, people, three things to walk to
Colours are `[wall, accent, counter]`; the lot builder takes the ward's wall habit and palette from here. `POIS` holds 100 points (3 or more a district, kinds see / do / hear / find / talk).

**The sacred core, between the rivers**
| id | what it is | owner | colour idea | smell / sound |
|---|---|---|---|---|
| haukaypata | the square of sand, ushnu, the dead at table | the Sun and the twelve kings | bone sand, gold, one magenta canopy | beer on hot sand / one drum, then nobody |
| kusipata | the fair across the river | everyone | terracotta, vermilion, turquoise | chilli, coca, wet wool / twenty languages bargaining low |
| qasana | palace, great hall, two round towers | Inaca Panaca (Pachacuti; or Huayna Capac) | blue-black stone, gold, cream | cold stone, resin / footsteps, late |
| coracora | palace of the musicians | Vicaquirao Panaca, Inca Roca | grey-green, moss, straw | cut grass / flutes practising |
| huascar | the unfinished house: scaffolds, ropes, hammerstones where they fell | Huascar: nobody, now | ash grey, dried blood red | wet ash / one cane shutter |
| yachaywasi | schools, khipu archive, star-watchers (14 lots) | the amauta | slate, chalk, red | wool grease, chalk / boys chanting numbers |
| kiswarkancha | hall with the echo; the first Spanish billet; Sunturwasi beside it | Sucsu Panaca, Viracocha | slate, white, kiswar green | leaves / an echo that answers late |
| hatunkancha + acllawasi | the great enclosure; its western third is the House of the Chosen Women | Inaca Panaca; the aclla | night blue, cream, crimson | rising chicha, lanolin / two thousand spindles make no sound |
| amarukancha | serpent palace, round tower on the square | Tumipampa Panaca, Huayna Capac | green-black, jade, gold | damp, moss / water inside the walls |
| cusicancha | birth-house of Pachacuti (7 lots) | Inaca Panaca | slate, marigold | dried flowers / a lullaby |
| pucamarca | the red town, half stripped by Quisquis | Capac Ayllu, Topa Inca | oxblood, burnt orange | scorched cloth / a stone dragged somewhere |
| panaca | houses of the first kings' kin (16 lots, each with its idol and its quarrel) | Chima, Raurau, Haguayni, Usca Mayta, Apu Mayta, Aucaylli, Sanu, Ayarmaca | warm grey, parchment, red | old cloth and coca / keepers talking to the dead |
| intipampa | forecourt of the Sun | the Sun | straw gold, black, white | burning wool / bare feet |
| coricancha | the golden enclosure | the Sun; Hurin Cusco | black, gold, white | incense, tarnish / wind in metal leaves |
| andenes | curved terraces and the sown tail | the Sun, ploughed by the king | green, maize, earth | turned earth / sluices |
| pumapchupan | the tail: house of beasts, the meeting of the waters | the king's beasts | slate, ochre, river green | river, cage / two rivers and under them a cough |
| stores (Qollqakancha) | the state warehouses: cloth, arms, feathers, sandals, metal, colour, rope (12 lots) | the state | stone grey with turquoise and magenta spilling from doors | dry feathers, pepper / mice |

**Hanan heights**
| colcampata | terrace of the first field and first granaries | Chima Panaca, Manco Capac | stone, maize gold, red | new maize / quail |
| hanan_andenes | the stair of fields under the fortress | Chima Panaca | green, straw, pale stone | bean flowers / water dropping wall to wall |
| saqsaywaman | the Sated Hawk | the state | pale limestone, grey, one red banner | lichen, lightning / wind across mouths of stone |

**The ring of nations, in Garcilaso's order, clockwise from the north-east**
| id | nation (homeland side) | trade | wall habit | colour | smell / sound |
|---|---|---|---|---|---|
| kantutpata | Chachapoya (NE cloud forest) | flower gardens, healers, flower dye | fieldstone | red, yellow, leaf | wet petals / hummingbirds |
| pumacurcu | Anti keepers (E forest) | beasts, birds, corrals | polygonal | tan, forest green | cat, meat, straw / something large turning round |
| tococachi | Anti and Sanu stone-dressers | masons' yards, salt, wood carving, thunder shrine | adobe | white, blue | salt, stone dust / pebbles pecking stone, never in time |
| munaycenca | Cana and Canchi (SE) | potters, kilns | adobe | burnt sienna, cream, soot | dung fires, wet clay / paddles slapping clay |
| rimacpampa | Colla and Lupaca (S, the lake) | wool, freeze-dried potato, reed boats, tambo, the crier's field | fieldstone | violet, bone, peat | llama, peat / a crier and the crowd repeating |
| cayaocachi | Chilque, Masca, families from Chile (S-SW) | a maize village the capital has not noticed | adobe | earth, green, cream | toasting maize / children |
| chaquillchaca | Collagua and Cavana (SW, Cuntisuyu) | weavers, dyers, rope | whitewash with red dado | magenta, teal, cream | urine and cochineal / beaters on warp |
| pichu | Chincha, Ica, Nasca (W, the sea) | shell, cotton, gourds | painted adobe in bands (Tambo Colorado) | vermilion, yellow, white | dried fish, shell / shell saws |
| quillipata | Chimu smiths carried from Chan Chan (NW coast) | goldsmiths, silversmiths, furnaces | adobe with clay friezes | sand, gold, soot | charcoal, acid, hot copper / hammers on small anvils |
| carmenca | Canari, Quitu, Pasto (N) | road guards, tambos, corrals: the Chinchaysuyu gate | adobe | oxblood, straw, indigo | road dust, frying fat / loads set down |
| huacapuncu | Huanca and Huaylas (N-NW) | river shrine, tambo, khipu post | polygonal | slate, fern, cream | wet stone / the river between walls |
This ring is where "I love adobe" lives: Pichu's painted bands and Quillipata's friezes are coast architecture carried up the mountain by the people who were carried up the mountain.

## 6. Streets, water, fields
- `STREETS` (19 named) + `LANES` (64, derived between blocks) = `ROADS`. Widths: royal 11 m, processional 8, street 6, lane 3.4, stair 4. The four suyu roads leave the square by its corners. Every street has the centre gutter (`kit_net.streetInto`), kerbs, and steps where it is steep. Outside the city, connect with `world/roads.js` at the four road ends.
- `CANALS`: **Saphi** (6.5 m water, 5 m walls, open trench through the double square, nine slab bridges), **Tullumayo** (3.6 m, in the middle of a street with a 2.6 m walk either side), **Watanay** below the junction. 18 `BRIDGES`. `planHeight` cuts the beds; `canalInto` builds walls, water, steps down to washing places.
- `BELTS`: nine bands of stepped fields (maize, quinoa, potato, kantuta) between core and ring, so the ring reads as separate towns and the core as an island of stone.
- `QOLLQA`: 167 granaries in rows on both hills, round and square in turn. `VILLAS`: 420 farmsteads placed by slope, never on a road, a belt or a canal.

## 7. Lots (`LOTS`, 270) and the rules of variety
A lot: `{id, district, block, x, z, ry, w, d, y, gateY, low, high, fn, form, wall, rank, owner, hue, hue2, roof, h, state, hook, people, props, seed}`.
- **fn** one of 46 functions (`FUNCTIONS`: potter, kiln, dyer, weaver, goldsmith, furnace, khipu, school, star, beasts, shell, chuno, featherstore, armoury...). Each lists its props, its people and the forms it may take.
- **form** kancha (three or four houses round a court), royal, court, shed, yard, terrace, round, longstore, store, chullpa. **wall** fine, poly, pirca, adobe, white, painted, frieze.
- **state** lived (245), empty (12), burnt (13: along Quisquis's line of retreat).
- **hook**: one written detail from `HOOKS`, used once in the whole city, built as geometry where it is a thing and always left as an anchor with its text.
- Rules, checked by `audit()`: functions are dealt from the district's deck so that no two neighbours share function and form; no three alike within 45 m; neighbours differ in roof line and yard; terraced lots get stone retaining walls and a gate stair from `gateY`. `audit()` now returns 6 soft complaints (three weavers together in Chaquillchaca, which is what a weavers' street is).

## 8. Over the roofs (`ROOFTOPS`, 5 routes)
Nodes are `[x, y, z, move]`, move in start / climb / run / beam / leap / awning / drop / rope; beams at most 36 m, leaps 24 m (audited).
- **The Serpent** (18 nodes): Amarukancha tower, along the Intikijllu wall heads, drop into the golden garden. Stages `garden`.
- **The Lantern** (8): Kusipata awnings into the warehouses. Stages `candia_birds`.
- **The Kestrel** (16, the vantage route): Saphi quay, Qasana roof, the gap, Kiswarkancha, up the Sunturwasi: the Cross and the orbit.
- **The Masons** (9): Tococachi yards down scaffolds to the Tullumayo.
- **The Tail** (7): Coricancha terraces to the rope over the meeting of the waters.

## 9. Streaming and budgets (`CELLS`, `LOD`, `kit.createDistrictStreamer`)
- 70 `CELLS` (block wards cut to about 92 m; a palace district is one cell), 23 landmark units, and 120 m street tiles: together `kit.UNITS`.
- Three levels. **far**: `createFarCity` holds everything at lod 2 in 12 chunks (49 draws, 186k triangles for the entire city, no shadows, frustum-culled by chunk). **mid** (to 150/230/320 m by quality): lod 1, the scan carries the joints, no colliders. **near** (34/48/64 m): lod 0, stones are geometry, colliders, props, anchors for people.
- A unit shown near or mid is switched off in the far city by collapsing its vertex range, so nothing is drawn twice and nothing pops to empty.
- The streamer builds at most 6 ms a frame, nearest and most detailed first; at most 5 near cells. Landmark massing stands at lod 1 with colliders when near (one palace with every stone as geometry costs about 300k triangles: `maxMark: 1` allows it for the nearest one, default 0, since hero modules claim the palaces). `warm(x,z)` builds synchronously for loading screens and cuts.
- Hero modules **claim** a unit or a whole district: `createDistrictStreamer(root, { claim: { qasana: { enter(lod, unit), leave(unit), levels: [0], far: true } } })`. The kit then stops drawing the levels the module replaces and calls it when the player arrives.
- Measured (swiftshader, q1, terrain 384 segments, whole frame including terrain, sky and shadow passes; no people yet):
  | view | draw calls | triangles | of which streamed |
  |---|---|---|---|
  | the_hawk (middle of the square, looking at the fortress) | 126 | 390k | 79k |
  | canal (Saphi quay) | 148 | 492k | 275k |
  | lane in Carmenca | 215 | 711k | 236k |
  | squeeze | 157 | about 450k | 133k |
  Budget is 300 calls / 900k. The far city alone is 49 calls / 186k before culling; a near cell of lots is 40-60k. People, hero modules and crowds must fit in what is left: about 80-150 calls and 200-400k triangles. A hero module that claims a district should stay under 25 calls / 150k near, 6 calls / 15k mid.

## 10. For the district builders
```js
import * as P from './plan.js';
import { Mason, unitInto, unit, lotInto, massInto, PROPS, house, WALLS } from './kit.js';
const b = new Mason(0, cx, 0, cz);            // lod, origin
unitInto(b, unit('tococachi.01'));            // the planned lots of a cell, then add your own
b.at(x, y, z, ry, () => { b.wall(...); b.roof(...); PROPS.loom(b, 1, rnd, lot); b.collide({...}); b.anchor('work', 0, 0, 0, { cast: 'commoner_f' }); });
const g = b.build('name');                    // one mesh per material; g.userData = { colliders, anchors, tris }
```
Do not move a landmark, a street or a sightline without changing `plan.js` and this file: other districts aim at them.

## 11. Relation to `world/hero_cusco*.js` (first version of the level)
`hero_cusco_plan.js` uses the same origin and axes but a smaller city (square 122 x 104 m, Coricancha at z = 190..280, pass at z = -410). At assembly the hero sets keep their own local geometry and are placed on this plan's anchors: square centre (0,0); Qasana gate (-38,-104) facing +Z; Intikijllu axis x = 26, z 116..318; Coricancha centre (106,402), Intipampa (40,330); Sacsayhuaman towers (20..156,-535); overlook (-318,-452). Distances along the spine grow by about 1.6 x, which is the point.
