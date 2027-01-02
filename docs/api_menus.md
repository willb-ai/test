MENUS, TITLE, MAP, CODEX SCREEN: written. All screens render and the keyboard/click flows pass. One blocker outside my files is breaking terrain in the live tree right now (see BUGS 1).

FILES (/home/user/test/game)
- js/ui/menus.js: title, pause, chapters, settings, controls, credits, confirm dialog
- js/ui/menus_kit.js: shared focus/navigation and widgets
- js/ui/menus_art.js: nine chapter posters
- js/ui/map.js
- js/ui/codex_screen.js
- js/ui/title_scene.js
- css/menus.css (link injected automatically)
Nothing committed.

EXPORTS
- menus.js: `buildTitle`, `buildPause`, `buildScreens`, `applySettings`, `demo`. The builders accept both the contract form `(el, done)` / `(name, el, done)` and the HUD's `(ui, {host, name}) -> Promise`.
  - Demo: `?demo=ui/menus&screen=title|pause|map|codex|settings|controls|chapters|party|skills|credits&all=1`
- The title calls `G.RUN.load(index, stage)` itself and removes its DOM and scene first.
- Party and skills screens reuse `ui/party_screen.js`; credits reuse `G.ui.credits()`.

BEYOND THE CONTRACT
- map.js:
  - `buildMap(el, done, {view:'world'|'place', chapter})`
  - `mapMark({x,z,label,kind:'place'|'vista'|'huaca'|'camp'|'chapel'|'road',r}) -> {remove()}`
  - `mapReveal(x,z,r)`
  - `mapRoad([[x,z],...])` draws a real road on the level map. Level authors should call this; no roads appear on "This place" until they do.
  - It listens to `emit('vista', id)` or `emit('vista', {id,name,x,z,r})`: uncovers 170 m and plants a cross. Explored ground is not saved and resets when a level loads.
- codex_screen.js: `buildCodex(el, done, {id, cat})`, `CATS`. Read leaves are kept in localStorage key `168.leaves`.
- menus_art.js: `poster(id)`, `posterLocked(id)`, `HUES`.
- title_scene.js: `createTitleScene() -> {ready, dispose(), skipIntro(), ...}`.
- Settings keys on `G.progress.settings`: quality, master, music, sfx, sens, invertY, difficulty ('peon'|'hidalgo'|'conquistador'), subs (0|1|2, CSS var `--subs` on #ui), unlockAll. Changes emit `settings`.

DEPARTURES FROM THE TASK TEXT (following the user's notes in DIRECTION.md)
- The Codex is a bound illuminated book, not a Pokedex grid, and has no rarity stars.
- With data/folios.js present its tabs are the book's own parts, not people/beasts/etc. Those categories are used only if folios.js is missing.
- Unearned leaves are ruled pages with the drawing showing through backwards.

TESTED
- Most runs used a snapshot copy of the game, refreshed from the tree several times, because neighbours' modules were mid-edit. Later runs used the real HUD ui.js.
- New game, pause, leave for title, continue, and chapter select all load the right level with no leftover title scene, DOM or paused state.
- Pause > map > Escape > Escape returns to play. That run was Gallo; the in-level map was also opened in Sierra.
- Codex checked against the real 78 folios: index, tabs, page turn, one entry, and Escape back. Zoom was checked earlier with placeholder folios and the real art.
- Viewed at 960x540, 1280x720 and 450x900. Not every screen at every size.
- Title costs about 750k triangles at q1 (before the last sky/terrain refresh) and 946k at q2, which is slightly over a 900k budget.

NOT TESTED
- Gamepad, real touch gestures (pinch, swipe) and mouse drag/wheel: code is there, never exercised.
- Frame rate on real hardware.
- The 4.6 s first-time ink-drawing animation: one still frame seen, motion never watched.
- After my last caption-width CSS edit, only the codex index was re-shot.

KNOWN ISSUES
- At 1280 wide and below, the last codex tab runs off the edge; the row scrolls to the selected tab.
- Titles of unearned leaves are faintly legible in mirror writing. If any folio title or picture gives away "the Voice" before lima, that needs a guard. I did not audit the folio text for this.

BUGS FOR OTHER OWNERS
1. BLOCKER, terrain/flora: `world/terrain.js` line 26 imports `atlasRect` from `./flora_atlas.js`, which does not export it. In the live tree the title therefore loads with no terrain, and any level using terrain.js should fail too. Possibly just mid-edit; still broken at my last check.
2. `data/codex.js` is still the empty stub. My screen works from folios.js without it, but anything else reading `CODEX` gets nothing.
3. render/sky.js: earlier I saw a vertical seam in the sky due north (-Z), from `atan(rd.x, rd.z)*.48` into a tiled texture. I turned the title scene to avoid it. sky.js has since been rewritten and I have not rechecked.

BEST SCREENSHOTS
- /tmp/claude-0/s/379605983975/scratchpad/menus/final_title.png (snapshot run, terrain working)
- /tmp/claude-0/s/379605983975/scratchpad/menus/final_codex.png (live tree)
- /tmp/claude-0/s/379605983975/scratchpad/menus/final_folio.png
- /tmp/claude-0/s/379605983975/scratchpad/menus/final_chapters.png
- /tmp/claude-0/s/379605983975/scratchpad/menus/final_map.png