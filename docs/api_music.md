# MUSIC: the Mass, the Kyrie, and who calls what

Mozart, Mass in C minor K. 427, St Matthew's Choir and West London Sinfonia, live, 11 June 2011, CC0. 24 MB in `game/assets/music/`.
Engine: `js/audio/mass.js` (streaming, loops, Kyrie), `js/audio/mass_map.js` (who plays where), `js/audio/mass_cues.js` (generated), `js/audio/audio.js` (the API you call).

**Levels need no change to get the new score.** Keep calling `G.audio.music(id)`. The engine looks up level and stage and answers with a movement, or with the synthesised Andean score. To change what plays, edit `mass_map.js`, not the level.

## The map

| Where | id called | Plays |
|---|---|---|
| title | `title` | Qui tollis, first part, looped (118 s) |
| credits | `credits` | Benedictus, quartet |
| gallo | `lament` in `tide` (the ship goes) | Gratias, once, then a long rest |
| gallo | `lament` elsewhere | synthesised |
| puna | `beach` in `embark` | Laudamus te |
| puna | `beach` in `sea` and later | Domine Deus |
| puna | `battle_puna` | Gloria, looped |
| sierra | `sierra_explore` in `fork` / `stair` / `puna` | Laudamus te / Gratias / Domine Deus |
| sierra | `sierra_explore` in `envoy`, `tambo`; `ride_night` | synthesised: their road, their houses |
| banos | everything until the report | silence and synthesised Andean |
| banos | `cajamarca_eve` in `return` | Et incarnatus est |
| cajamarca | `cajamarca_eve` | Et incarnatus est |
| cajamarca | `procession` | synthesised: the Sapa Inca comes to his own music |
| cajamarca | the climax | **KYRIE**, below |
| rescate | `ransom` | Quoniam, going bad stage by stage (flatter, duller, further off) |
| rescate | `trial` | Benedictus, as spoiled as the stage |
| rescate | `lament` | synthesised |
| vilcaconga | `ride_night` | Credo, looped |
| vilcaconga | `battle_sierra` | Cum Sancto Spiritu, fugue, looped |
| vilcaconga | `lament` | synthesised |
| cusco | `battle_sierra` (terraces) | fugue |
| cusco | `cusco_glory` in `entry` | Sanctus, running into the Osanna |
| cusco | `cusco_glory` in `founding` | Osanna |
| cusco | `cusco_glory` elsewhere, `sierra_explore`, `procession`, `lament` | synthesised: it is still an Inca city |
| lima | `lima_morning` | Et incarnatus est, as on the night before Cajamarca |
| lima | `last_stand` | Qui tollis, second part, to its end |
| lima | after the wound | nothing. The Mass has no Agnus Dei and no dona nobis pacem |

New ids, anywhere: `mass_quitollis mass_sedes mass_gloria mass_laudamus mass_gratias mass_domine mass_quoniam mass_fugue mass_credo mass_incarnatus mass_sanctus mass_osanna mass_benedictus`. There is no id for the Kyrie, on purpose.

Movements without a loop end, rest for 20 to 90 s, and begin again. `intensity(v)` is a fader of about 4 dB on the Mass. `duck`, stingers and `hold` work as before. A missing file falls back to the synthesised piece of the same id.

## Optional calls that would help

```js
G.audio.music('mass_sanctus', { fade: 4 });   // cusco: to have the chord fall on the gate itself, call it on the beat, not before
G.audio.music(null, { fade: 6 });             // before any vista: silence first, then the stinger
G.audio.prepare('cusco_glory');               // download ahead, so the entry is instant on a slow line
```

## THE KYRIE

Cajamarca only: every call is refused in any other level. Each returns `true` if it took effect or was already in force.

| Call | Moment | What is heard |
|---|---|---|
| `G.audio.kyrie.arm()` | the book is on the floor | strings alone, bars 1-5, round and round until somebody acts |
| `G.audio.kyrie.ready(sec)` | optional: the gun will go in `sec` seconds | the strings turn into the bar before the choir, so that it ends on the gun. Best with 2 s or more |
| `G.audio.kyrie.strike()` | the same frame as the falconet | the choir, 8 ms later |
| `G.audio.kyrie.christe()` | he breaks for the litter | on the next beat (up to 1 s), then 1.7 s of bass and the soprano |
| `G.audio.kyrie.fall()` | the litter tips | the Kyrie returns, 8 ms later |
| `G.audio.kyrie.end({ fade })` | the hand is cut | silence; the hall rings for about 2 s |

Rules
- Any order, any number of times. A beat already passed is ignored; skipping ahead lands where a watched scene would. After `end()` only `arm()` or `strike()` starts it again.
- Left alone it runs by itself: choir (102 s), soprano, two turns of her verse, the return, the quiet close, silence.
- While it sounds, other music stops, stingers are not played (`santiago` still gives the shout), and `music(null)` is ignored until `fall()`. After `fall()`, `music(null)` means `end()`.
- `music('ambush')` in cajamarca is `kyrie.strike()`.
- `fail`, a new stage other than `storm`, and another level clear it. A retry may call `kyrie.christe()` or `kyrie.strike()` directly.
- Effects step back while it sings: voices, steel and crowd by half, guns and horses by about 1 dB, with the choir's octaves left open. Do not lower them yourself.
- The pause sheet stops it and resumes it. A hidden tab freezes it.

### Lines for the climax

`js/cinema/cajamarca.js` and `js/levels/cajamarca_day.js` already call every beat through `kyrie(beat)`. Check they stay so:

```js
// play_silence, shot 1          kyrie('arm')
// play_gun, 1.6 s in            kyrie('strike')   on the line that fires C.sfx('falconet')
// play_gun, last shot / a retry kyrie('christe')
// play_fall, shot 2             kyrie('fall')
// storm, when his hand is cut   kyrie('end')
```

One improvement, for the owner of `play_gun`: as its first line in `run`, before `await C.wait(1.6)`, add

```js
kyrie('ready', 1.6);             // the last bar of the strings, ending on the gun
```

Do not play `procession`, `drum` or a stinger between `arm` and `strike`.

## Cue sheet (seconds of the source MP3s)

Found by measurement only: loudness, onsets, chroma and timbre novelty, spectrograms. Nobody has listened yet. Confidence: A clear in every measure; B clear in most; C a judgement.

| Movement | Music | Boundaries used |
|---|---|---|
| Kyrie | 4.1 - 359.3 | strings 4.1 (A); second strain, louder 16.0 (A); bar 6 23.9 (B); choir 25.85 (B: first voices enter here, full choir by 28); quiet strain 100.1 (A); bass turns to E flat 127.6 (B); soprano 129.3 (A); her return 205.4 (B); choir returns 272.95 (A); quiet close 323 (A); last chord 351 - 359.3 (A); loop 158.0 <- 239.2 (C) |
| Gloria | 4.7 - 155.6 | repeats 6.39 <- 90.67 (B) |
| Laudamus te | 2.9 - 312 | C major cadence 143.3, cut 144.15 (A) |
| Gratias | 2.6 - 74.4 | whole |
| Domine Deus | 1.7 - 165.9 | whole |
| Qui tollis | 2.0 - 318.6 | repeats 27.90 <- 115.93 (A); second part from the hush at 95.0 (A) |
| Quoniam | 1.8 - 235.0 | whole |
| Jesu Christe / Cum Sancto | 2.9 - 295.2 | fugue begins 38.7 (A); repeats 81.01 <- 176.33 (A) |
| Credo | 3.1 - 218.3 | repeats 25.68 <- 160.04 (A) |
| Et incarnatus est | 3.6 - 463.5 | repeats 110.25 <- 245.51 (A) |
| Sanctus | 2.6 - 214.4 | Osanna 92.6 (A); 112.35 <- 166.67 (B) |
| Benedictus | 3.1 - 317.3 | C major cadence 134.0, cut 135.05 (A) |

No applause on any track. Room noise, seat and page noises sit before the first note and after the last (worst after Credo 220-229, Quoniam 238-241, Et incarnatus 468-480) and are cut. All tracks carry a whistle at 15 625 Hz, from a video monitor: filtered out.

## Rebuilding and testing

```
python tools/music/master.py <wav> <master>       # see its header for the set-up
python tools/music/cut.py <master> game/assets/music game/js/audio/mass_cues.js
node tools/music/play.mjs <out> <case>            # real time, headless Chrome, records the output. Cases: play_cases.mjs
python tools/music/measure.py <out> <case> <master>/kyrie.wav
python tools/music/level.py <out> <case>
```
