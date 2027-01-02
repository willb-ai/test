# Plaza simulation: Cajamarca, 16 November 1532

`game/js/game/plaza_sim.js` (API, hooks, demo) + `plaza_sim_core.js` (the simulation: typed arrays, no THREE, deterministic) + `plaza_sim_fx.js` (figures through `chars/crowd.js`, dust, debris, worn ground).
Every person is an agent (position, velocity, role, state, and a little memory: how long he has been stuck, how long he has been pressed, who hurt him). Nothing is a canned animation except the drill of the entry, which is a drill.

## Hook-up (the level files are not touched by this module)

**Smallest change, one line.** `levels/cajamarca_crowd.js` already says the sim can take its place. Replace its body with:
```js
export { createPlazaCrowd } from '../game/plaza_sim.js';
```
`createPlazaCrowd()` returns the same object the level uses today: `stand() show(on) lane(path,w)->{close()} panic() closeUp() recoil() press(x,z) breach(x,z)`, ticks itself through `G.L.tick`, and carries the full simulation as `.sim` (also `G.plaza`). In this mode the level keeps its own litter, its own men under the poles (`carry:false`) and its own wall (`autoBreach:false`): `breach()` opens the wall in the simulation at the moment the level knocks it down.
Mapping: `stand` = form + still | `panic` = signal | `closeUp` = the roar | `recoil` = litter toppled (the lords let go and run) | `press` = make sure the crush has built (fast-forwards 25 s if panic was never called) | `breach` = wall open now | `lane` = nothing to do, the axis is already an open street.

**Full use, beat by beat** (what the cinema scenes and the Kyrie can wait on). World coordinates throughout; the plaza is assumed at the world origin unless `origin` is given.
```js
import { createPlazaSim } from '../game/plaza_sim.js';
const sim = createPlazaSim({ plaza: W.plaza, litter: lit /* world/inca.js litter({grand:true}); its userData.bearers anchors are used */, autoBreach: false });
const off = L.tick(dt => sim.update(dt));           // once; sim.dispose() on level exit (it also disposes itself if the level wipes G.crowd)

sim.enter({ duration: 420 });                        // AWE: the procession. Cut ahead with enter({ duration: 420, from: 0.45 }) (litter at the gate) or from: 0.9
await sim.until('formed');                           // or simply sim.still() to cut straight to the formed square
sim.still();                                         // the held silence: every figure to attention. Strings of the Kyrie start here
sim.parley(valverde);                                // heads follow the friar.   sim.roar() = the one great shout (Trujillo only)
sim.signal({ x: gun.x, z: gun.z });                  // guns: choir enters. Flinch wave at the speed of sound, panic behind it, cavalry out of four doors
await sim.until('crush');                            // pressure at the wall has passed strainMin: camera to the wall
// while the player fights toward the litter:   sim.litter.bearers / .pool / .sag / .roll ;  sim.litter.strike(2) when a Spaniard's blow lands
sim.litter.topple();                                 // "seven or eight men heave it over": the returning Kyrie. Emits 'litter-down'
sim.breach(3.5);                                     // wall leans 3.5 s then opens ('wall-strain' now, 'breach' when open). With autoBreach:true the sim decides
await sim.until('breach');  CW.setBreach(true);      // or pass onBreach(sim){...} / plaza (its userData.breach() is called for you)
sim.aftermath();                                     // the living run out; riders leave by the gate.  aftermath({clear:true}) for a hard cut to the emptied plaza
await sim.until('empty');                            // silence
```
Events arrive three ways: `sim.on(type, fn)` (`'*'` for all), `await sim.until(type)`, and globally `on('plaza', e => ...)` with `e = {type, t, ...}`. `sim.beats[type]` is the sim time each first happened.
Types: `enter formed still parley roar signal crush wall-strain breach bearer-fell bearer-replaced litter-down aftermath empty`.

## API
`createPlazaSim(opts)`: `count` (default by `G.quality`: 2400 / 6000 / 8000), `seed` 1532, `origin {x,y,z,ry}`, `litter`, `driveLitter`, `carry`, `plaza` | `onBreach`, `autoBreach`, `auto` (player, mounts and actors displace the crowd on their own), `hostileActors`, `kinds`, `riders`, `dust|debris|wear:false`, tuning `lethality strainMin strainLimit breachDelay bearerGrit enterFiles minCarriers`.

| | |
|---|---|
| `enter({duration, from})` `form()` `still()` `parley(target)` `roar()` `signal({x,z,riders})` `breach(delay)` `aftermath({clear})` | phases |
| `update(dt)` | fixed 30 Hz steps inside (at most 3 per call); the GPU extrapolates between steps |
| `warp(seconds, until?)` | run the simulation forward without drawing (cuts, retries, tests) |
| `nearest(x,z,r)` | `{i,x,z,d,role,state,vx,vz}` or null |
| `pressureAt(x,z)` | 0 open ground, about .3 shoulder to shoulder, above .6 dangerous |
| `flowAt(x,z)` | `{density (people/m2), pressure, speed, vx, vz, slow}`: `slow` (0.25..1) is the factor to apply to the player's speed; `vx,vz` the drift of the crowd to add to him. Soft resistance only; the sim never adds colliders |
| `push(x,z,r,force,{hostile,vx,vz,fear})` | displace people for the coming step; call each frame. With `vx,vz` they are thrown to the sides, which cuts a lane. `hostile`: people flee it and bearers within reach fall |
| `litter` | `{pos, yaw, bearers, places, pool, upright, sag, roll, moving, topple(), strike(k)}` |
| `stats()` | counts by state, `simMs`, `simMsMax`, `writeMs`, `strain`, `load`, `escaped`, `down`, `calls`, `tris` |
| `hash()` `setVisible(b)` `dispose()` `core` | `core` exposes the raw arrays (`x z vx vz st role ...`, plaza frame) |

Civilians are never targets: the sim exposes no damage call for the player. People fall to horses, to the press, and to `hostile` repulsors, which the player never is.

## Swapping the figures
All drawing of people is `createFigures()` in `plaza_sim_fx.js`; the table `FIGURES` maps each part of the procession to a `chars/crowd.js` kind id (`sweeper singer dancer singer3 guard plate bearer lord rear rider`). When the sculpted instanced LODs land as crowd kinds, change the ids there or pass `kinds: { guard: { kind: 'hero_inca_guard' }, rider: { kind: 'hero_jinete' } }`.
**Noted, as asked:** crowd.js has no per-instance hook, so the sim writes its state straight into the crowd's instance texture (`G.crowd.shared.uA`, slot = `handle.index + k`, layout as documented at the top of `crowd_glsl.js`). It relies on `crowd.shared`, `handle.index`, `handle.setVisible` and that layout staying as they are. A `handle.write(k, state)` in crowd.js would make this official.

## What the simulation does
- **Entry** in the attested order: sweepers, three squadrons singing and dancing, chequered ranks, men with plates and crowns, the litter (its bearers in blue), two lords' litters, further squadrons. Files of 8 through the east gate, down the axis, each man to his own place; blocks with streets; the axis stays open. In step.
- **Signal**: everyone ducks as the sound reaches them (340 m/s), panic follows outward from the guns and the litter. Flow fields lead to the gate; two thirds of the east half run from the horses to the far wall instead. A man stuck for some seconds changes his mind (gate to wall, wall to gate).
- **Physics**: personal space, speed falling with local density, following neighbours (streams), keeping right against oncoming people (lanes), pressure from overlap and from walls, spreading toward thinner places, tripping at speed in a press, lying still, getting up, a fifth of the people stopping to pull someone up, death by long pressure or under hooves (shown as a fallen figure and a dropped cloak, nothing else).
- **The wall**: `strain` is the summed pressure of the people against that stretch; above `strainMin` it accumulates into `load`; past `strainLimit` the wall goes ('wall-strain', then 'breach' after `breachDelay`), the flow fields are rebuilt and the crowd floods onto the plain.
- **Cavalry**: riders burst from four hall doors and ride seeded courses; each is a moving repulsor that throws people to its sides.
- **The litter**: bearers stay under the poles; lords (plates-and-crowns men and spare bearers) pack round it; when a bearer falls the nearest lord runs into his place; the litter sags and lists with the hands missing. It does not come down until the pool is spent or `topple()`.
- **Left behind**: cloaks, sandals, feathers, standards (one instanced mesh), a worn-ground decal that darkens where the stampede went, dust raised by density x speed.

## Attested / guesswork
- Attested (docs/research/03-cajamarca.md): order of the procession; sweepers in chequered livery; singing and dancing squadrons; plates and crowns; bearers replaced as they fell and the litter staying up (P. Pizarro); heaved over by seven or eight men; no Inca raised a weapon; flight, the crush, a stretch of wall breaking (Xerez, P. Pizarro, Trujillo, Betanzos); most deaths by crushing (Trujillo); horses with bells.
- Single source: eighty lords in blue (anonymous Relacion); the roar (Trujillo).
- Guesswork: every number in the model. Counts per squadron, 8 files, block layout, the 42 s or so between guns and breach at default settings, how many die (about 15 to 20 % at `lethality:1`; the sources run from a third to more than all of them), the riders' courses, the fifth who help, which way anyone runs. The breach is at the level design's place (north-east corner), not a surveyed one. The simulated wall obeys the monument's colliders (gate about 13 m wide), not the research's 5 m gate.

## Demo
`?demo=game/plaza_sim&phase=enter|still|signal|crush|breach|after&t=seconds&n=count&cam=eye|usnu|top|gate|wall|litter|high|plain&seed=` (`dur`, `from` for enter). `window.__sim` is the sim, `__sim.log` the events.
`node tools/shot.mjs --demo game/plaza_sim --page "phase=crush&cam=usnu" --out x.png`
