# 168 · astra-work

Based on `b4abbba` from `claude/vibrant-darwin-uyimij`. The owner expanded the scope after the initial Cajamarca review. Push only to `astra-work`. The game stays private. No public preview, release or deployment has been made.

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
