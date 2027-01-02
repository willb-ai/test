# 168 · astra-work

Based on `b4abbba` from `claude/vibrant-darwin-uyimij`. The owner expanded the scope after the initial Cajamarca review. Push only to `astra-work`. The owner authorized the source on the public branch and requested that the compiled Mac app stay private.

## Godot 0.4 · Apple Silicon playtest

The private archive is `168-Godot-0.4.zip` (game revision `79b5488`, Godot 4.7.2). Extract the archive and open **168 God Gold and Glory.app**. The engine is included. **Begin** starts a new playthrough. Use **Chapters** to revisit unlocked scenes. This build keeps the original title art. No Three.js files changed.

### What to try

- Press **J** while Candia offers a practice pass on the beach. Watch the downswing. **K** or right click parries, **J** or left click cuts, and **Space** with a direction sidesteps. You can walk away from the invitation and head straight for the flag.
- The speech determines who steps forward first. Volunteers cross over several seconds, and a fast rescue leaves the others to finish crossing in their own time. After taking Jarén’s shoulder, hold **W** to walk and steer with **A / D**. You can still draw a second line behind him. Watch the departing boat from the fire.
- Turn around at the beginning of the high road. The rear mountain mesh used to run through the start of the road and catch character shadows. The replacement ranges stand outside the camera corridor. Curved grasses, exposed strata, snow, the processional road and watchfires give the long view its depth. Pan with **A / D** on the pass.
- The ride to the baths responds to your pace. In the square, go straight through the guard or go wide behind the horses. At Vilcaconga, defend Soto by holding out with parries or forcing both attackers back. Failure retries the encounter.
- An arc over the pass precedes the three turning wheels and six-winged figures above Cuzco. The scene leaves silence between the accounts and the full reveal.
- Reworked the lead meshes, faces, standing animations, armour and clothing for the cast. The captain’s footfalls now follow his ankles. Beach wash, dry ground, broken stone, paving and grass have separate sets of sounds, with harness movement and heavier landings.

### Release checks and limits

The archive is an ad hoc signed arm64 build without Apple notarization. Testing used Godot on Linux and the game pack extracted from the Mac export. All 30 automated routes passed on a clean run, including 187 menu assertions. Render checks included the same reverse camera in 0.3 and 0.4, the opening, the direct route through the square, the pass and the celestial sequence. The gallery mixes development captures and captures from the Mac pack. The ZIP passed unpacking and download checks in local Chromium. The private link requires the cloud workspace to remain available.

The rig and some faces are shared. Extreme poses can still overlap clothing. Melee uses timing, reach and facing, so contacts can miss exact visual alignment. Combat runs in designated encounters. This is still a compact campaign. A human pacing pass, first launch, speakers, sustained frame rate and battery use on the target MacBook Air remain unverified.

To reproduce locally, use the export requirements at the top of `tools/godot_export.sh`. Keep both output archives outside the repository.

```sh
bash tools/godot_export.sh /tmp/168-build
python3 tools/godot_apple.py /tmp/168-build/168-Mac.zip /tmp/168-Godot-0.4.zip
unzip -p /tmp/168-Godot-0.4.zip '*.pck' > /tmp/168-build/Mac.pck
bash tools/godot_playtest.sh /tmp/168-build/Mac.pck
```

## Archive · Godot 0.3 · native Mac playtest

The Apple Silicon archive is `168-Godot-0.3.zip` (game revision `ba2d1b0`). Extract it and open **168 God Gold and Glory.app**. It includes the engine. A new game begins standing on the beach with Ruiz and a flag caught in the surf. The pilot’s scale appears after the chapter title clears.

`Play.html` and port 8168 run the earlier Three.js game. Work on that version stopped when the owner selected Godot. Its illustrated portraits, wake-up scene and saves are separate. For source work, import `godot/project.godot` in Godot 4.7.2.

### Inside the Mac build

- A bearing points to the flag, Molina in the yellow coat, the bends in the path and the return to camp. It leaves the search for the sail to the player.
- The mantle now follows posed shoulders, sleeves, wrists and fingers as well as the legs. The shore shader discards almost invisible fragments before they can hide the spray. Leaves sample a slightly sharper texture mip to retain fine edges. Gallo places vegetation when building the island.
- Tafur explains the rescue letter directly. The cotton prop is gone. Tap E to draw the line and hear “On that side lies Panama. On this side lies Peru.” Walk across or tap E again. The volunteers move in staggered ranks. The nearby prompt for drawing behind Jarén takes priority over carrying him when the two overlap.

### Verification and remaining work

The build used the matching official macOS template. The private ZIP contains the arm64 executable slice and the intact game pack from the universal export. The ZIP passed a full extraction check. Linux Godot ran the pack extracted from that app with fresh saves. Three scripted keyboard runs reached the fire in 92.8, 102.1 and 105.5 seconds of simulation. They exercised the flag and powder routes, both stepping controls and both assists. These times use scripted steering and short reading pauses. Run `bash tools/godot_playtest.sh /absolute/path/to/game.pck` to include the new tap route.

Additional pack checks passed for 187 menu assertions, a delayed first input, costumes, motion, surf, eight flag approaches, chapter transitions, and six camp obstacles including both fires. Frame inspection covered the start, climb, landing, Tafur and the sword stroke. The first view at the lookout can have trees in the foreground. Sweep right with D to pick out the sail.

The app is ad hoc signed and lacks Apple notarization. Launch, frame pacing on a MacBook Air and downloading through the desktop client still need verification on that machine. Inspect billowing in a full sprint and intersections during other animation blends. Visual testing here uses Mesa software rendering. The remaining chapters are the existing condensed campaign.

## Archive · Pacific coast revision · Godot 0.2

Previous playtest from `7b803bc`. The following notes apply to those older artifacts.

### Changes since the previous playtest

- Gallo opens on a blue Pacific morning. The breaking crest, the moving edge of the wash, wet sand, footprints and hull motion share the tide. Terns scatter from the wrack. Tafur and a guard row to shore and disembark while the company comes down from camp. The sword leaves a furrow in the sand. Sand, canvas, blade and hoof sounds have separate cues.
- The staff rests against a solid rock. When the rock blocks his path, Pizarro now walks around it, bends at the knees, takes the staff in his right hand and lifts the soaked cloth. A blocked attempt returns control. A slow start no longer turns forward movement away from the beach. The yellow coat, pot, gestures and a close camera identify Alonso de Molina.
- Eyelids, eyes, brows, jaw, beards, clothing, headgear and skin have new geometry or materials. The export preserves the face and the division between hair and skin. Feet adapt to slopes and the mantle follows the crouch. Mounted motion and the marching ranks use staggered foot contacts. Manco, Ciquinchara and Felipillo have different proportions and dress. They still share a base head.
- The high road has new stone courses, gatehouses, shelters and bridge supports. In the mounted approach a shaded foothill closes a bright seam underneath the distant ridge. The royal halls and the city approach have new woven hangings and standards. Decision cameras check the speaker’s eyeline against walls and nearby characters.

### Verification and limits

Build with `bash tools/godot_export.sh /absolute/output` and run `bash tools/godot_playtest.sh /absolute/output/web/index.pck` with Godot 4.7.2, its matching templates and the dependencies in the export script. Each test uses a disposable save directory.

- All 27 test runs passed on the final game pack. The suite was split into groups with separate save locations. Coverage included 187 menu assertions, costume and motion checks, all chapter entries, both shore routes, clean and rough passages, a rescue, the mounted approaches, both plaza and chamber routes and the remaining road and city branches. The tests drive inputs and can steer and advance conversations. They do not measure an unfamiliar player’s experience.
- A test from behind the stone found a 62 cm miss as the hand took the staff. After rerouting the approach, all eight directions measured under 8 mm between the grip and palm attachment during the lift. A second test waits over 14 seconds, presses W without a camera override and uses E. Both are in the test suite.
- The surf test found no separated samples and measured 21 cm minimum dinghy rim clearance. The collision test checked six obstacles, with recoil at both fires. These are sampled results. The water is an analytic surface and the garments use fitted motion. Other angles, grades or collisions can still expose intersections.
- The Mac and Web packs match byte for byte. Launch and input in Chromium were checked on loopback during the revision. A delayed camera turn surfaced there and was corrected and retested using the final pack in Linux Godot. The software renderer was very slow. The fixed-step footage is silent and cannot demonstrate device frame rate. Native Apple hardware and Safari remain untested.
- Further work includes more distinct head sculpts, better mid-distance crowd hands and feet, tighter hoof contact, more independent playtesting of navigation and pacing, and frame-time and memory measurements on an actual Air. The campaign still compresses large passages. The older notes below describe earlier revisions.

## Godot 0.2 · private playtest

Start here for the rebuild. The original JavaScript and Three.js game is still in this branch. The root `Play.html` and port 8168 launch that earlier version. Saves are separate.

- **Mac** — Extract `168-Mac.zip` and open the app. It contains Apple silicon and Intel executables. This is an ad hoc signed development build. Apple has not notarized it and macOS may block it. The game data ran here in Godot on Linux. The Mac executable has not been launched here.
- **Browser** — The new `168.html` embeds the Godot engine, game and audio. Try a recent desktop browser with WebGL 2. If local files are restricted, put just this HTML file in its own directory and run `python3 -m http.server 8183 --bind 127.0.0.1` there. Open `http://127.0.0.1:8183/168.html`. Moving between origins may change which saves are available.
- **Project** — In Godot 4.7.2 import `godot/project.godot` from the branch or the extracted `168-Project.zip`. Let the imports finish and press F5. This version uses the full source meshes. The smaller distribution meshes are made in a separate temporary directory.

Choose **Begin**. Walk with WASD, look with the mouse or arrows, run with Shift, jump with Space, and interact with E or a click. Hold E when the prompt asks. M opens the pilot’s chart. Esc pauses during free play. On the water use A and D to steer and S to slow. On horseback use Space to brake. In the cutaway chamber move with A and D. Continue resumes at chapter entry. The chart fills in as you travel.

### What’s playable

The nine chapters form a short connected campaign. Geography, conversations and years of events are compressed. Some optional scenes and systems in the earlier game have no Godot equivalent yet.

- Gallo opens in control, with the standard washing away. Recover it or carry a powder charge. Molina wears yellow and waves by the fire. You can take food to the lookout, follow Ruiz, try the spring route, find a moving sail and race back down. Tafur holds the yarn. Cut the sand with the blade, step over it and choose whether to help a straggler. Camp props have collision and the fire reacts to approach.
- On the crossing the swell drives both the waves and the hull. Currents, a rescue and the landing lead to a footrace. The high road and mounted approach have alternate paths. At Cajamarca the book, procession, gun crew, recoil and riders move through the square. The player runs between the exchange, cannon and litter.
- The ransom chamber uses a lateral camera and separate foreground, walking, architectural and mountain layers. The clerk’s gaze matters. The later chapters include a night ride, a pursuit in Cuzco, a vision over the city and the playable final chapter.
- The title uses a render of the original vista and the original typefaces. Its camera drifts, but the horse and flag in the title plate do not animate independently. The worlds use real-time geometry, painted distant ranges, directional brushwork, soft highlights and different weather and palettes. The cast has fitted garments, changed proportions, animated faces, hands and head turns, and a mantle that follows the legs. The wool has a separate lighting model so a lifted fold no longer flashes like gilded metal. The Godot build has its own score and effects.
- Adaptive rendering scales the world separately from the menus. Economy and High are also available. Across nine fixed scenery views, clustering reduced visible primitive counts by 18.5% and shadow primitives by 26.1% on average. Draw calls went from 100 to 113. These are geometry counts on Linux. We have no Mac frame-rate measurements.

### Verification and remaining work

Use `bash tools/godot_playtest.sh` for the project or pass an exported PCK as the first argument. The script uses separate temporary save locations and keeps the logs outside the repository. It exercises menu navigation and reload, costume clearance, all chapter entries, map and pause, and individual chapter routes with alternate outcomes. These tests use fixed time steps and scripted inputs. The driver can aim the camera and advance dialogue. They do not measure how long an unfamiliar player will take or how easy the path is to find.

- All 22 runs in the packaged suite passed, along with the separately run camp collision test now included in the script. Both shore routes, the two passages and rescue at sea, the mountain and city paths, mounted stops, the plaza and chamber choices and both final timings reached their test targets. A separate collision test held forward against both fires, a barrel, the crate, a weapons rack and a shelter. All six blocked passage and only the fires produced recoil. The menu test ran 187 checks. The costume test sampled 1,056 poses. Neither checks every possible camera angle or intersection.
- A repeated Linux headless test in chapter IX once crashed in Godot with a thread notification error. Four consecutive source reruns passed, followed by five targeted passes and both routes in the full suite with the final game pack. A separate shutdown warning led to a change in the test to let audio finish before exiting. The cause of the crash remains unconfirmed.
- The two distributions use identical PCK data at game revision `bfdd71b`. Checked the Mac ZIP and its architectures and rendered scenes from the extracted game pack on Linux. Chromium loaded the single file on loopback, captured the pointer and reached the flag interaction prompt using W. Rendering through software WebGL was very slow. Direct opening in Safari, macOS launch and performance on the target Air still need testing.
- Remaining art work includes more distinct supporting faces, transitions between poses, folds near bent knees, close combat contact and crowd spacing. Review camera obstruction, terrain shortcuts and collisions outside the tested paths. A fresh player should try the initial climb and the ford without coaching. Timing, difficulty, audio balance and the late chapters still need human playtesting.

To build locally, install matching Godot 4.7.2 export templates for macOS and non-threaded Web, Node 22+, Python 3.10+ and meshoptimizer 1.3.0. Run `bash tools/godot_export.sh /absolute/output/directory`. If meshoptimizer is installed elsewhere, set `MESHOPT` to its index.js path. This generates local artifacts only.

---

# Earlier Three.js playtests

## Download fallback

If the chat app cannot save the playtest, [download the astra-work archive from GitHub](https://github.com/willb-ai/test/archive/refs/heads/astra-work.zip) while signed in. Extract the whole ZIP. Open the top-level `Play.html` in desktop Chrome and choose the adjacent `game` folder. Chrome may describe picking a folder as uploading. The launcher reads the files locally and restricts connections to blob and data URLs. Keep the game folder in place while playing. The normal Node workflow below is unchanged.

The original ZIP passed its integrity check. The app’s save dialog and opening a local file in Finder remain untested here. The launcher was tested from an isolated loopback page with the game directory supplied through the folder picker.

## Private playtest · start on the island

Run `node tools/serve.mjs` and open `http://localhost:8168`. Choose Begin. Press E to stand, use WASD to walk, move the mouse to look and press E to interact. Esc pauses. Leave Guidance off on a first visit.

- The [shore](refs/shots/astra/discovery/coastline.png) keeps the original rendering and score. Shallows, advancing foam and the dark band of wet sand now move together. Rain no longer cuts long streaks across faces. The red cloak picks up dirt and water at the hem. Moved a weapon rack that crossed the opening shot.
- Shortened the opening film. Short button taps survive between frames. Standing up, gathering during conversation, catching up to Candía, reaching the fire and changing direction while scoring the sand all have recovery paths.
- At the lookout, the camera can turn freely. Catch the sail yourself and Pizarro points it out. Stay facing the mountains and the lookout helps. Giving him the last crab changes his timing and what he says. There is no targeting reticle or failure timer.
- In [July](refs/shots/astra/discovery/july.png), watch where the men look. The light lies toward Cusco. Xerez reported a fiery sign. Its interpretation as a comet is uncertain. The Lima chessboard conversation is invented. It draws on Titu Cusi’s account of a white horse and Black defenders on a church roof and Pedro Pizarro’s recollection of the fire going out on its own. The earlier Saint James entry leaves the siege for later. [Sources and search terms](research/15-signs-and-legends.md) stay outside play.
- The portable build bundles the existing campaign, fonts, audio, models and credits into a local HTML file. Install the build dependency once with `npm install --prefix /tmp/pack168 esbuild@0.25.12` and run `NODE_PATH=/tmp/pack168/node_modules node tools/offline.mjs /tmp/168.html`. Keep generated builds outside Git. Saves depend on browser storage and can be lost when the file moves.

### Playtest scope

- All 14 Node tests passed. With the server running, `node tools/campaign.mjs gallo --walk --lookout` reached the fire by both routes and completed the chapter with movement and action inputs, choosing to carry Jarén. The three separate lookout checks start at the summit, including a checkpoint retry. Sighting took 8.4 seconds when waiting, 6.5 after sharing and 3.8 with camera input. These are simulation times. The live walk uses accelerated dialogue.
- All 14 Rescate and seven Lima checkpoints loaded in Chromium. The July scene was captured after approaching the watch. At noon in Lima, `node tools/campaign.mjs lima --knight` placed the king, clicked through all six lines and verified the return to play with the prompt cleared. The sala now has cedar trim, woven furnishings, table settings and window light.

- The standalone HTML ran on loopback in Chromium. The test clicked Begin, ran the opening, waited at the wake prompt, pressed E, walked and paused. The music worker started. No other network resources were requested. An additional run with the rendering loop active reached walking. Automated runs use accelerated time. The managed browser blocked direct file navigation, so opening the ZIP from Finder and persistent saves across launches still need a Mac check.
- Check the approach to Ruiz and the climb with a first-time player. The automated walk knows the route. Check the visibility of the sail against the storm at different display sizes. Check the July light for banding, the Lima conversation at normal speed and transitions on a continuous save. Later chapters have less coverage than the island. The software renderer here cannot measure performance on a MacBook Air.

## Finding the way

For a first visit, leave Guidance off. The opening should give you a reason to leave the surf without telling you where the expedition ends.

- A new save has a [single chapter and a compass rose](refs/shots/astra/discovery/discovery-chapters.png). The title, loading art, map, Codex and credits withhold later places and events. Completed chapters get their illustrations back. The menu demo no longer saves an unlock.
- On Gallo, try the crab beside the bed or go straight to the shelters. Candía has a basket and a story. You can follow him to Ruiz or walk past. The memory now has a clear deck, moving scales and optional cargo. One visit is enough to hear the men by the rocks. The storm updates once per frame across continuous stages.
- In Tumbes a child breaks away from the procession. The red shells by the garden can mean something more if you looked under the mat. Felipillo can lead you through the ruined town, and the sound of two conches carries the story inland. These encounters are dramatizations.
- In the Sierra there is a choice of roads. A runner can take you up a new 213 m track to look back at the column. The envoy can lead the walk through camp or take a cue from you. The account of the ride at the baths comes after the ride.
- At the last ridge an encounter among the fields can draw your eye to the pillars. The crest trigger now spans the actual road. The sky clears above the valley at the crossing. The interior views can wait until the player gets there.

### Review and remaining work

- `node --test tools/*.test.mjs` covers discovery, save handling and earlier campaign regressions. `node tools/campaign.mjs gallo --shots=/tmp/island` captures the coast at 1024 × 576 and quality 0. The earlier [lighting study](refs/shots/astra/discovery/compare.html) is archived only.
- `node tools/campaign.mjs gallo puna sierra cusco --walk` loaded all 39 checkpoint starts and walked both routes to the fire with virtual inputs. It advances dialogue automatically. Also tested the menus and the ridge crossing separately in Chromium. The comparison slider, keyboard controls and buttons worked at widths of 375 and 1280 pixels.
- Ask a new player at normal speed whether Candía is easy to follow without guidance, whether the conches and runner are distinguishable in the mix, and whether they notice the upper track. Walk the complete new route through Tumbes, including the shortcut, and check the high trail for collisions. The scripted checks do not cover all of that.
- Compare faces in close-up, the water in motion, foliage silhouettes and the transition into night before considering a wider art change. The directional lighting alone cannot unify every model or costume. Profile sustained frame time on the target MacBook Air in Safari and Chrome. No hardware performance claim comes from this test.

## Campaign pass

[Read the story through the fight in Lima](THE_STORY.md). The ending is left for the player.

- **Dialogue.** The shared level runner was flattening speaker, words and mood into three arguments that the dialogue window discarded. It now passes whole lines. The browser check reads all seven eclipse lines in order and advances each one.
- **Puná.** The raft can recover from a hard turn. Crew calls and white water help you read the crossing. Each of three broken lashings needs one repair. The last two can be fixed in either order. Repeated damage to one loose rope could previously prevent completion.
- **Sierra.** You can intercept the runner early or ride around him. The fort accepts a flank as well as the stairs. The horse can recover with or without your help. Valverde moves toward the summit, and the last vista no longer runs through two fades.
- **Baños.** Two spillways feed the baths. Ripples and steam warn of hot vents. The horse balks at dangerous ground. Cloth, guards and torchlit rocks carry the route through the gate and back.
- **Cajamarca and the company.** Pizarro now steps up to the shaft and braces with both hands. The hold only advances in position. Gonzalo has a separate face, recruits vary, the rider follows the stride, and the trumpeter raises his instrument before the note. Six guard and soldier head variants were checked at each level of detail.
- **Rescate.** The room, gold, eclipse and post sequences now play at their story beats. The amount of gold carries across the transition. The Roman comparisons now extend from Soto on the road and Xerez at Cajamarca to Xerez in the ransom chapter and Sancho at the palace wall.
- **Vilcaconga.** The bridge, mountain, answering trumpet and dawn are connected. A steady pace calms the horse. The three columns are already marching when the ridge comes into view. Riders can leave the picket behind. Each prompt waits until a call is possible. The third call gets an answer, and further calls give a bearing. Fog lifts as you crest the hollow.
- **Cusco.** Four royal households now occupy Haukaypata with shaded stations, guards, woven cloth, khipus, offerings, a pair of tall standards and crowds that change with the ceremony. Sancho's optional stop unlocks The Two Romes.

## The eclipse

The owner requested a divine point of view during the campaign. This supersedes the earlier direction to leave supernatural imagery entirely offscreen. The date and shadow come from [the research notes](research/10-inca-mind-and-sacred.md). No witness in those notes records this scene. The February moon sets dark. The August moon starts to emerge from shadow.

The game cuts from the moon above the gateway to a six-winged seraph, two four-winged cherubim and two Ophanim. The reverse shot descends into the square. The beings are real-time geometry. The feathers share buffers, the wheels turn on independent axes and cloud layers pass at different depths. No generated mosaic is used. The page's question and prayer draw on Revelation 6:12–17. The player can pray or join the calls to Mother Moon in one action. The existing music is unchanged.

## Review and verification

Start `node tools/serve.mjs`. The local review points are [the eclipse](http://localhost:8168/?level=rescate&stage=eclipse), [the trumpet](http://localhost:8168/?level=vilcaconga&stage=trumpet) and [the great square](http://localhost:8168/?level=cusco&stage=city). For the eclipse, walk outside and find Atahualpa at the gate.

- `node --test tools/*.test.mjs` passed nine checks for the litter, automatic quality and static geometry clipping.
- `node tools/campaign.mjs --films` uses one local Chromium with guidance off and compressed waits. It visits all 81 checkpoint starts in nine chapters, runs seven films on their matching sets, and reaches the eighth via actual trumpet and riding inputs. The test also holds through the litter fall. The 81 starts passed before the new sky shot. Afterward all 14 Rescate starts passed again. The browser ran the full eclipse, skipped a second run while the wings were on screen, confirmed removal of the celestial group and return to play, then displayed the seven lines. This is a smoke test. An uninterrupted playthrough is still outstanding. It uses low quality and `pack=0`.
- Use `node tools/campaign.mjs rescate --films --shots=/tmp/rescate` to repeat the sky and dialogue checks. For the other captures, use the same command with `vilcaconga cajamarca cusco banos`. The bath still uses an inspection camera.
- The final local package inventory was 663 files, 103.4 MB. Adaptive rendering starts Macs at Fine with a 2.2 megapixel budget unless the player chooses a setting. Static world meshes trim unseen triangle ranges separately for the camera and shadows. The earlier Fine profile measured 1.21M, 1.25M and 1.33M triangles on opening frames in Sierra, Baños and Cajamarca, before the last clipping pass. The profiler logged one HTTP 404. The campaign check reported no missing game files. The new profiler serves the browser's default favicon request.

## Still to do

1. Play continuously with guidance off. Pay special attention to the first crossing, the horse on the bridge, walking dialogue after the shared fix and pacing between long films. Check saves after a choice and after skipping a film.
2. Profile the final geometry on the target MacBook Air in Safari and Chrome at Retina resolution. Check fanless sustained performance, input lag, memory across chapters, trackpad and gamepad. Software Chromium cannot establish Mac frame rates.
3. Review the shot above the clouds in motion. The wing poses and heads repeat by design. Check distant shimmer, close crowd intersections, approximate hands on the raft lashings, and remaining empty space in Cusco. Listen to the full mix on speakers.

## Campaign captures

[The room](refs/shots/astra/campaign/room.png) · [Gold](refs/shots/astra/campaign/gold.png) · [Eclipse](refs/shots/astra/campaign/eclipse.png) · [Above the clouds](refs/shots/astra/campaign/watchers.png) · [Descent](refs/shots/astra/campaign/descent.png) · [The pass](refs/shots/astra/campaign/rivers.png) · [The trumpet](refs/shots/astra/campaign/answer.png) · [The baths](refs/shots/astra/campaign/spillways.png) · [Haukaypata](refs/shots/astra/campaign/haukaypata.png) · [Revised Heave](refs/shots/astra/campaign/heave.png)

---

# First Cajamarca review

## Changes

- Atahualpa has the only royal throne. Two seated nobles follow on lower timber litters with woven sides and different backs. Their passengers move with the poles and slip off as the bearers scatter.
- The bearers wear shades of indigo and rolled metal fillets over cord. A raised boss distinguishes some of the headpieces. The new instanced geometry uses fewer triangles per bearer at all three measured distances.
- The procession keeps a trace of indigo. At the guns the palette narrows again. The HDR pass uses the sign of the ambient fraction to preserve Atahualpa's skin, metal and fringe through bloom without colouring every face in the square. Black quills catch sky reflection and transmitted sunlight near the tips.
- Heave has one prompt. Its gold line and the litter's lean follow the same hold. Releasing gives ground. Touch can sustain a hold. The checkpoint after the fall now completes the simulation rewind before play resumes.
- At dusk the wind gets the first few seconds. The camera stays on one discarded headdress, a blue mantle and a sandal, then cuts wide before the trumpet. The music files and the score cues are unchanged.

## Local review

Run `node tools/serve.mjs` from the repository root. Open `http://localhost:8168/?level=cajamarca&stage=5` and press a key to enable sound. Stage 6 starts at the gun. Stage 7 starts at the empty square. Use one browser at a time.

## Checks and limits

- Chromium ran the sequence with automatic scene skipping off, scripted inputs and live Web Audio. The game clock advanced in 50 ms steps paced against wall time, with the picture rendered separately for the stills. This took 414 seconds of simulation from the procession to control at dusk. A few transitions stalled on this host. Clock readings depend on how quickly dialogue is advanced.
- The choir and crowd signal started on the same tick. The Web Audio analyser measured output during the hold, choir, Christe and fall, then silence on the Kyrie channel after the capture. This checks playback and cue order. The mix still needs listening on speakers.
- The run exposed men taking up carrying positions again after the litter had fallen. Replacements now abandon their slots when the litter falls. Only scripted strikes dislodge carriers in this level, so waiting for the player cannot exhaust the line. A second browser pass through Heave and the fall reported zero carriers afterwards. On a separate retry after the fall the litter stayed down, the simulation clock advanced and the guard objective activated. Run `node --test tools/cajamarca.test.mjs` to check replacement behaviour.
- The separate CPU simulation had people pressed against the wall before the breach and dispersing after it at 1,150, 2,400 and 6,000 agents. The rendered samples use Chromium software WebGL at low quality, 1024 × 576. Heave still reached 193 draw calls and 1,045,913 triangles in one frame. These are workload counts. Safari, Retina, sustained frame rates, physical touch and gamepad controls remain unverified.

## Still worth reviewing

- The run takes almost five minutes to reach the first Heave with these dialogue timings. There are long stretches of watching before the dash. Decide on pacing after seeing it in motion.
- In this first pass Pizarro did not plant his hands on the moving pole. The campaign pass above adds the grip. Close crowds still show repeated poses, intersections and grainy shadows. The indigo is deliberately subdued by the grade and can be hard to see. The close-up skin tone runs warm. The dropped headdress and sandal look stiff up close.
- Check the new camera cuts and the metal and skin tones on the target Mac. The selective colour mask needs an HDR render target. LDR devices retain the hue-based grade.


## Screenshots

[Procession](refs/shots/astra/procession.png) · [Court](refs/shots/astra/court.png) · [Atahualpa](refs/shots/astra/look.png) · [Heave](refs/shots/astra/heave.png) · [Fall](refs/shots/astra/fall.png) · [Headdress](refs/shots/astra/remnant.png) · [Empty square](refs/shots/astra/square.png)
