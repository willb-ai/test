# Cajamarca review · astra-work

Based on `b4abbba` from `claude/vibrant-darwin-uyimij`. Only the first paused job is in scope. Push only to `astra-work`. Stop for screenshot review before any other job.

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
- Pizarro does not plant his hands on the moving pole. The response comes from the lean, recovery and camera jolt. Close crowds still show repeated poses, intersections and grainy shadows. The indigo is deliberately subdued by the grade and can be hard to see. The close-up skin tone runs warm. The dropped headdress and sandal look stiff up close.
- Check the new camera cuts and the metal and skin tones on the target Mac. The selective colour mask needs an HDR render target. LDR devices retain the hue-based grade.


## Screenshots

[Procession](refs/shots/astra/procession.png) · [Court](refs/shots/astra/court.png) · [Atahualpa](refs/shots/astra/look.png) · [Heave](refs/shots/astra/heave.png) · [Fall](refs/shots/astra/fall.png) · [Headdress](refs/shots/astra/remnant.png) · [Empty square](refs/shots/astra/square.png)
