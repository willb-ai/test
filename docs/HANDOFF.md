# HANDOFF: how to carry this game on from another session or account

Branch: `claude/vibrant-darwin-uyimij`. Everything that matters is in this repository. Only ONE session should build on the branch at a time.

## Read in this order
1. `docs/DIRECTION.md`: every decision the user made. Later sections override earlier ones. Keep to it.
2. `docs/TODO.md`: the open work list. 3. `docs/ENGINE.md`, `docs/STORY.md`, `docs/CHARACTERS.md`, `docs/CUSCO_PLAN.md`, `docs/api_*.md`.
STORY.md holds a secret about the ending. Never tell the user without warning, and never put it in UI, codex or hints.

## Run and look
`node tools/serve.mjs` then http://localhost:8168. Screenshots: `node tools/shot.mjs --level gallo --stage 0 --out x.png` (flags are at the top of the file). Run one browser at a time: levels are heavy and the container runs out of memory.

## State on 1 January 2027
- Done: engine, renderer, roads, flora, animals, combat, party, menus, codex, 37 cutscenes, Mozart's Mass as score (Kyrie at Cajamarca only), plaza crowd simulation, new people in every level, rigged Atahualpa, no-hand-holding HUD, Lima level.
- In progress: rigging of the generated Pizarro, guard, soldier, Soto, Valverde (`game/js/chars/hero/`, `tools/blender/hero_*`); new golden litter; people review; Spain as the new Rome (standards, lines, codex leaf); levels cajamarca, cusco, gallo.
- Not started: final authoring of banos, sierra, puna, rescate, vilcaconga (order as in `docs/workflows/finish-level-authoring*.js`); Cusco imperial capital; hero sets for baths and Cusco; churches and battlefields finish. Their briefs are the scripts in `docs/workflows/` (paths inside point to an old scratch folder).
- Then: hook the plaza simulation into Cajamarca; play every level start to finish with guidance off; optimise to about 300 draw calls / 900k triangles; cut asset size; test Safari, Firefox, phones; measure frame rate on a real GPU.

## Publish
Private claude.ai artifact, title "168: God, Gold & Glory", icon "game", from the `game/` folder. Limits per call: 256 files, 64 MB; so several calls. Leave out `game/assets/people/hero/*_src.glb` and the demo pages.

## Not in the repository (can be fetched or rebuilt)
- Blender 5 as a Python module (`pip install bpy`) and the MakeHuman CC0 data, used by `tools/blender/*`; fix the scratch paths at the top of `mhlib.py`, `hero_lib.py`, `sapa/common.py`.
- Original Mass recording: archive.org/details/MozartCMinorMass-2011 (CC0). The cut music IS in the repository.
- Target pictures of the six generated characters: `docs/refs/people/`.

## Rules
Push only to this branch. No pull request unless the user asks. History first, tasteful, never cringe. Show the user screenshots, flaws included. Never publish sources or private details.
