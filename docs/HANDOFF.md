# HANDOFF: how to carry this game on from another session or account

Branch: `claude/vibrant-darwin-uyimij`. Everything that matters is in this repository. Only ONE session should build on the branch at a time.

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
