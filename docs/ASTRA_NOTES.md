# 168 · astra-work

Based on `b4abbba` from `claude/vibrant-darwin-uyimij`. The owner expanded the scope after the initial Cajamarca review. Push only to `astra-work`. The game stays private. No public preview, release or deployment has been made.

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
