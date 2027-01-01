HUD/UI: complete and wired to menus.js. One integration is unverified: the real codex leaf inside the "page found" card (see OPEN).

FILES (all new or replaced by me, under /home/user/test/game/)
- js/ui/: ui.js, hud.js, dialogue.js, cards.js, touch.js, demo.js, hud_dom.js, hud_ink.js, hud_portrait.js, hud_art.js
- css/: ui.css, touch.css
I edited no other files and committed nothing.

CONTRACT: every `createUI` method in the contract is present with its signature unchanged.

ADDED BEYOND THE CONTRACT (on `G.ui`)
- `interlude([[who,text],...]) -> Promise`: two voices on black. Speaker `'voice'` is never named. NOTHING CALLS IT YET; the lead or the levels must play `INTERLUDES` from js/data/script/index.js through it before each level.
- `dialogue(lines, {walk:true})`: small box while the player keeps moving. Each line is `[who, text, {mood}]`. Moods: neutral anger stern fear joy smirk sorrow pain shout closed.
- `hint(text, dur)`: `{action}` in the text becomes the right key for the current device. The same works in the objective sub-line.
- `vista(name, {title, sub})`, `levelUp({title, text, sub})`
- `overlay(build, {cls, unlock})`
- `portrait(human, {mood, seed, scale}) -> canvas`, `whois(actor|castId|name)`, `posterArt(levelId, w, h) -> canvas`
- Getters: `busy`, `modal`, `inFight`, `faded`, `openScreen`, `touch`
- `layers`, `clock`, `focus`, `dom`, `sfx`
- The UI listens for these itself, so do not also call the cards: `on('codex')` opens the codex card, `on('vista')` the cross card.
- Keys M/N/P/O open map/codex/party/skills. Esc, or losing pointer lock, pauses.
- `ui.reset()` resolves pending dialogue and overlays with `undefined`, and a pending choice with `null`.

CHANGED FROM THE TASK TEXT
- No stamina ring: player_ring.js draws it in 3D.
- No companion chips: party_dom.js draws them. On touch my css moves them under the objective and makes them tappable.
- Per DIRECTION.md: the champion card is a held shot with a name instead of a VS split; there are no type labels, level numbers, stars or dread meter.
- Health and faith are hidden when full and out of combat.

CHECKED (tools/shot.mjs, software renderer, screenshots viewed)
- At 1280x720: HUD, fight, dialogue, walking dialogue, choice, chapter, champion, vista, codex card, chronicle, game over, loading, interlude, credits.
- At 740x360, 360x700 and 1720x720: a subset of those, not every state.
- The real title at 1280x720 and 360x700, pause at 960x540, the codex screen at 740x360, and level `gallo` starting with its current content.
- Keyboard, scripted: dialogue, choice, game over, chronicle and interlude advance and return the right values. Chapter, champion and `overlay()` resolve on their own. Reset clears everything, and pause then "Go on" resumes.
- `--auto 1`: dialogue, choice, game over, chronicle, credits and chapter all resolve without input.
- Touch, with synthetic events only: stick, look, jump and tap-to-advance work. The prompt is hit-testable, but I did not confirm that tapping it triggers interact.

NOT TESTED: gamepad, a real phone, real pointer lock, UI sounds by ear, map/party/skills opened through `G.ui.screen`, a full level played end to end, and frame cost on a real GPU.

OPEN
1. js/data/codex.js is still a stub and js/data/folios.js did not exist at my last check, so js/ui/codex_folio.js fails to import. Until both land, the codex card shows a drawn plant sprig and a name made from the id. Once they exist the card should use `drawFolio(..., {crop:true})`; I have never seen that path run. Check it with the command below using `show=found&id=<real id>`.
2. On a 360px-wide phone the 3D objective marker can overlap the counter at the right edge.
3. Chapter titles in the centre can cross a character's face if the establishing shot is a close-up. Frame those shots wide, or with the subject to the right.

SPINE NOTES
- main.js runs `G.director.update(raw)` while paused, so a camera move continues behind the pause menu. Pause only opens in `play` mode, so this is rarely visible.
- The index.html meta description still said "Bright cel-shaded" when I read it earlier, which no longer matches DIRECTION.md.
- `--level` takes ids (`gallo`), not numbers. A number fails with "Cannot read properties of undefined (reading 'load')".

SEE IT: `node tools/shot.mjs --demo ui/demo --auto 0 --page "show=dialogue" --run 2.5 --wait 900 --out x.png`
- `show` = hud fight dialogue walk choice chapter champion vista found chronicle over credits loading interlude
- To switch without reloading: `G.ui.demo.show(name, {who, id, mood, quote})`

BEST SCREENSHOTS
/tmp/claude-0/s/379605983975/scratchpad/hud/title.png
/tmp/claude-0/s/379605983975/scratchpad/hud/hud.png
/tmp/claude-0/s/379605983975/scratchpad/hud/dialogue.png
/tmp/claude-0/s/379605983975/scratchpad/hud/d_choice.png
/tmp/claude-0/s/379605983975/scratchpad/hud/d_champion.png
/tmp/claude-0/s/379605983975/scratchpad/hud/d_chronicle.png
/tmp/claude-0/s/379605983975/scratchpad/hud/d_loading.png
/tmp/claude-0/s/379605983975/scratchpad/hud/l_fight.png
/tmp/claude-0/s/379605983975/scratchpad/hud/p_chronicle.png