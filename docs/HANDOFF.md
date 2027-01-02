# HANDOFF: how to carry this game on from another session or account

Branch: `claude/vibrant-darwin-uyimij`. Everything that matters is in this repository. Only ONE session should build on the branch at a time.

The game runs as it is: no build step, no packages. Node is enough to serve it (`node tools/serve.mjs`); `tools/shot.mjs` also needs Playwright with Chromium.
Current look, for reference: `docs/refs/shots/`. Comments and docs mention scratch paths under `/tmp/claude-0/`: those files are gone, nothing in the game needs them.

## Read in this order
1. `docs/DIRECTION.md`: every decision the user made. Later sections override earlier ones. Keep to it.
2. `docs/TODO.md`: the open work list. 3. `docs/ENGINE.md`, `docs/STORY.md`, `docs/CHARACTERS.md`, `docs/CUSCO_PLAN.md`, `docs/api_*.md`.
STORY.md holds a secret about the ending. Never tell the user without warning, and never put it in UI, codex or hints.

## Run and look
`node tools/serve.mjs` then http://localhost:8168. Screenshots: `node tools/shot.mjs --level gallo --stage 0 --out x.png` (flags are at the top of the file). Run one browser at a time: levels are heavy and the container runs out of memory.

## State on 2 January 2027 (all workers stopped on purpose, usage nearly spent)
- Finished levels: lima, cajamarca, cusco, gallo. Interrupted: banos, sierra, puna (drafts run). Not started: rescate, vilcaconga. Brief: `docs/workflows/finish-level-authoring*.js`.
- Interrupted jobs, work saved and loading, NOT reviewed: (a) Cajamarca climax: plaza simulation + cutscenes + Kyrie + blue-clad lords + lower triangle counts; (b) hero characters round two: red cloak by default, player light, distinct Pizarro brothers, old Pizarro in Lima, varied army faces (`chars/hero/kit.js`, `heads.js` are new); (c) performance: `tools/perf.mjs`, `tools/ship.mjs`, `render/texpack.js`, `core/preload_list.js` are new.
- Not started: Cusco imperial capital, hero baths, churches and battlefields finish (briefs in `docs/workflows/`).
- Then: play every level start to finish with guidance off; about 300 draw calls / 900k triangles; asset size; Safari, Firefox, phones; real GPU frame rate; publish.

## Publish
Private claude.ai artifact, title "168: God, Gold & Glory", icon "game", from the `game/` folder. Limits per call: 256 files, 64 MB; so several calls. Leave out `game/assets/people/hero/*_src.glb` and the demo pages.

## Not in the repository (can be fetched or rebuilt)
- Blender 5 as a Python module (`pip install bpy`) and the MakeHuman CC0 data, used by `tools/blender/*`; fix the scratch paths at the top of `mhlib.py`, `hero_lib.py`, `sapa/common.py`.
- Original Mass recording: archive.org/details/MozartCMinorMass-2011 (CC0). The cut music IS in the repository.
- Target pictures of the six generated characters: `docs/refs/people/`.

## Rules
Push only to this branch. No pull request unless the user asks. History first, tasteful, never cringe. Show the user screenshots, flaws included. Never publish sources or private details.

## Target machine (user)
The user will play on a Mac (model unknown). Tune for it first: test Safari as well as Chrome, Retina resolution (cap the pixel ratio), trackpad and keyboard controls. Plan: slim down, browser link, then a Mac desktop app from the same code.

## Paused jobs, in the order to resume
Files named here are saved and load without errors, but the work was stopped partway and never reviewed.
1. **Cajamarca climax** (`levels/cajamarca*.js`, `cinema/cajamarca.js`, `game/plaza_sim*.js`, `chars/crowd*.js`; docs api_plaza, api_music, api_cinema). One sequence: procession (60-100 s), held silence, guns with the Kyrie choir, panic, crush, wall breaks, bearers replaced as they fall, player pulls the litter down, takes Atahualpa alive, empty square. Left to do: two extra thrones stand behind his (other lords' litters must look different and humbler); make the "Heave" prompt and bar far quieter; bearers as great lords in deep blue with real metal headpieces, no paper crowns; his gold, skin and fringe keep colour in the black-and-white grade; backlight the black wings; aftermath must hurt, no gore; play it start to finish in real time with sound.
2. **Hero characters** (`chars/hero/*`, `tools/blender/hero_*`). Left to check or do: the Pizarro brothers must not share faces with Francisco or Soto (new `kit.js`, `heads.js`); old Pizarro in Lima is the same man, older, in a black gown; 4-6 heads per army model; speech, pain and sorrow faces; riding a real horse; Valverde's sleeve through his cloak; dotted shadow noise up close.
3. **Performance** (`tools/perf.mjs`, `tools/ship.mjs`, `render/texpack.js`, `core/preload_list.js`). Opening shots at lowest quality measured 207-381 draw calls and 0.64-2.85M triangles; sierra, banos, rescate and puna are worst. Cut textures, memory and triangles with no visible loss; automatic quality; then `ship.mjs` to package. Target machine: 2026 MacBook Air (fanless: hold a steady frame rate for 30 minutes). Real frame rate has never been measured.
4. **Levels** banos, sierra, puna, rescate, vilcaconga: finish and wire their cutscenes (table in DIRECTION.md) and the Rome lines (docs/api_standards.md).
5. **Cusco**: the great square is too empty; it must feel like an imperial capital (docs/CUSCO_PLAN.md, docs/workflows/cusco-imperial*.js).
6. **Play the whole game with guidance off** and fix what is boring, broken, ugly or slow. Nobody has done this yet. The user's first wish was that it be FUN.

## The user's taste, in short
Villeneuve's Dune for scale, colour and menace; real history; Catholic; dramatic and dry, never cringe. Nothing that looks like Roblox, PS1 or "a cheap party city costume". No dread meter. No hand-holding text. The Kyrie only at the climax. Show pictures often and be honest about flaws. Do not deploy publicly until the user says so.
