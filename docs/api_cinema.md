# CINEMA: real-time cut scenes

`game/js/game/cinema.js` is the toolkit; `game/js/cinema/<level>.js` holds the scenes. Everything runs in the real level, with the real cast, sky, crowd and sound.

## Calling a scene from a level

```js
import { play_veil } from '../cinema/banos.js';
await play_veil(L, { land: { x, z, yaw, y }, onEnd(C) { /* level truth, sync */ } });   // -> 'watched' | 'skipped' | 'instant'
```

It takes the camera, letterbox and input, and gives them back. It throws CANCEL like any `L` wait if the stage is torn down. Under `G.test.auto` it lands at once. Do not wrap it in `L.cutscene(true)`.

| ctx | |
|---|---|
| `land {x,z,yaw,y}` | where the player stands afterwards |
| `onEnd(C)` | **synchronous**; runs watched, skipped or torn down. Put everything that must be true afterwards here |
| `hide: [...]` | level actors / crowd handles / Object3D to hide while it plays |
| `black` | stay black at the end (the level fades in when it likes) |
| `force` | play even under `G.test.auto` |
| anchors | each scene's own; listed at the top of its file, defaults are the level's set |

Skip: hold skip / interact / jump / pause / light, or a finger, 0.9 s. **The end state is the same whenever it happens**: strike everything temporary, put back what was borrowed (place, yaw, stance, brain, anchor, visibility), `land`, `end(C)`.

## Scenes

See the header of each file for stage and moment. `SCENES[level][id].spec.len` is the length in seconds.

| level | opening | centrepiece | closing | also |
|---|---|---|---|---|
| gallo | `play_island` | `play_ship` | `play_fire` | `play_alone` |
| puna | `play_loading` | `play_sails` | `play_ashes` | |
| sierra | `play_mountain` | `play_fires` | `play_down` | `play_thread` |
| banos | `play_causeway` | `play_veil` | `play_fires` | `play_ranks` |
| cajamarca | `play_arrival` | `play_procession` | `play_table` | `play_silence`, `play_gun` (climax), `play_fall` |
| rescate | `play_room` | `play_gold` | `play_post` | `play_eclipse` |
| vilcaconga | `play_bridge` | `play_rivers` | `play_dawn` | `play_answer` |
| cusco | `play_manco` | `play_sunrise` | `play_one_bed` | `play_hall` |
| lima | `play_house` | `play_crossing` | `play_open` | `play_visitor` (spoiler: only between `reveal_voice` and `reveal_name`) |

## Writing one

```js
export const play_x = scene({ id: 'x', level: 'gallo', len: 40, demo: { stage: 'tide' }, defaults: { x: 0 },
  async setup(C) { C.sky({...}); C.man = C.cast('man', 'ruiz', 0, 0, PI); },
  async run(C) { await C.take({ from: [0,1.6,8], to: [0,1.6,7], look: C.man, lens: 75, dur: 6, dof: C.man, tag: 'him' }); },
  end(C) { C.a.onEnd?.(C); } });
```

Rules: make everything temporary through `C`; anything that stays is set in `end`, which may not depend on how far `run` got; only await `C` (and `C.*` promises).

**Camera** `C.shot(o)` cuts and returns; `C.take(o)` cuts and waits `hold ?? dur`.
`from`/`to` | `path:[...]` (spline) | `orbit:{c,r,r1,a0,a1,y,y1}`; `look`, `lookTo` (a list of points is a spline). A point is `[x,y,z]`, a vector, an actor (its eyes), `{of:actor|Object3D, off:[left,up,forward]}` (rides with it), `{a,b,k}` or `fn(t)`.
`lens`/`lensTo` in mm on a 36 mm gate; `ease` linear|inout|heavy|in|out|start|settle; `lag` seconds of operator weight; `hand` how much (0.35 default, 0 locked off); `frame:[x,y]`/`frameTo` puts the subject off centre (-1..1); `roll`/`rollTo` degrees; `dof` target, `range`, `blur`; `C.rack(to, dur)`; `fill`, `fillColor`, `fillSide`: the small key a face gets by default at 55 mm and longer (`fill: 0` for none); `free` skips the push out of walls and ground; `tag` names it in warnings.

**People** `C.cast(id, castId, x, z, yaw, {y, stance, hold, off, mood, anchor})`, `C.hero` (a double of the player, who is hidden), `C.rider`, `C.horse`, `C.beast`, `await C.sapa(id, castId, ...)` (the Sapa Inca with his presence, if `chars/sapa.js` has one), `C.borrow(actor|id)`, `C.hide(...)`, `C.walk`, `C.mark`, `C.look(a, target)` (`null` lets go). `at(actor, left, fwd, up)` gives a point in an actor's frame.

**World** `C.prop C.crowd C.fires C.light C.fire C.emit C.beam C.burst C.air C.sky C.skyTo C.duo C.desat C.slow`. Counts scale with quality. Sky is put back unless `end` sets it.

**Sound and words** `C.sfx C.music C.amb C.sting C.silence(fade) C.say(lines) C.card(title, sub, dur) C.black(k, dur)`. Lines spoken among the Inca appear in the second-language style. `voice` has no name plate.

## Looking at one

`node tools/shot.mjs --demo game/cinema --level banos --page "scene=veil" --run 24 --out a.png --run 9 --out b.png`
Page keys: `scene`, `t` (start there), `stage` (or `none`), `prove=1`. Then `--eval "return await G.cine.prove(9)"` runs it skipped at the start, middle and end, and watched, and compares the world afterwards.
`G.cine.skip()` skips. In the harness a scene warns when a lens had to be pushed out of something, or its subject is hidden.

## THE KYRIE (Cajamarca only)

`import { play_silence, play_gun, play_fall, kyrie } from '../cinema/cajamarca.js'`. `kyrie(beat)` calls `G.audio.kyrie[beat]()` (docs/api_music.md) and does nothing if the audio has none. The gun in `play_gun` goes 2.0 s after the cut, on `ready(2)`. No other scene or level may call it.

| moment | who | beat |
|---|---|---|
| after `S.salid`, before the "Santiago" prompt | `play_silence` | `arm`: strings under the held silence |
| first thing in `storm` (take the level's own blast, falconet, stinger and `music: 'ambush'` out of `enter`) | `play_gun` | `strike` exactly on the gun; `christe` as he steps out of the door, which is where control returns |
| after the third heave, in place of the level's own "over it goes" shot | `play_fall` | `fall` |
| `S.hand` (where the level does `music(null)`) | the level | `kyrie('end')`, then no music until supper |

Skipping any of them leaves the Mass at the same beat. Torn down (death, menu), they call `end`. No line is spoken from `strike` to `end` inside these scenes; the level should hold its barks for the first ten seconds after `christe`.
