PARTY / PROGRESS: written and run headless; not committed. No spine files were edited.

## FILES (all under /home/user/test/game)
- js/game/progress.js: save, renown, faith, 18 arts, feast calendar, prayer
- js/game/party.js: companions on the ground, following, orders, trust
- js/game/party_roster.js: 18 companions (16 people, the mastiff Moro, the horse Zaino), 72 orders
- js/game/party_bridge.js: applies skill, feast and gift multipliers to player, mounts and allies
- js/game/party_demo.js
- js/ui/party_screen.js: buildPartyScreen, buildSkillsScreen
- js/ui/party_dom.js: join card, order ring, prayer caption, company strip
- js/ui/party_studio.js: renders each companion as a lit 3D figure to a canvas
- css/party.css: injected automatically

Demo: `node tools/shot.mjs --demo game/party --page "ids=candia,soto,moro&lv=5&foes=5"`. Other params: `mounted=1`, `screen=party|skills`, `sel=id`, `skills=a,b`, `fama=n`, `time=h`.

## FOR LEVEL AUTHORS
- No level calls `G.party` yet. Call `G.party.deploy(L,{x,z,yaw})` in each stage's `enter()`, after the player exists. Without it nobody appears.
  - It uses the player's chosen three, or the default trio for that level.
  - `ids:[..]` forces who comes. `mounted:true` horses them. An actor already on stage with the same id is adopted.
- `await G.party.recruit('chilche')` shows the join card once. `{quiet:true}` skips it. Anyone whose entry level has been reached is put on the roll at each checkpoint, so any level can start cold.
- Ids: candia ruiz hernando juan gonzalo soto pedro xerez valverde felipillo martinillo almagro quispe_sisa guacrapaucar chilche manco moro zaino.
- `G.party.freeze(true/false)` keeps companions still in a staged scene.
- `stow()` releases them to the level and leaves the actors in place.

## ADDED BEYOND THE CONTRACT: G.party
- Read: `roster`, `active`, `members`, `busy`, `holding`, `frozen`, `available(level?)`, `status(id)`, `near(r)`, `slots()`, `modOf(name)`
- Act: `adopt(actor,id,mounted?)`, `stow()`, `hold(bool?)`, `freeze(bool)`, `raise(frac)`, `buff({mods,dur})`, `allyCommand(n 1..4, moveId?)`
- Save: `autoJoin(level)`, `serialize()`, `hydrate(d)`, `wipe()`
- `G.party.strip = false` hides my company strip if the HUD wants its own; `slots()` has the data.
- Events: `party-join party-bond party-trust party-order party-hold party-active party-mark party-seek party-find party-down party-up trumpet`

## ADDED BEYOND THE CONTRACT: G.progress
- Arts: `has(id)`, `why(id)`, `buy(id)`, `mod(name,def=1)`
- Calendar: `feast`, `date`, `setDate('YYYY-MM-DD')`, `feastOn(date)`
- Faith: `fe` (0..100, settable), `spendFe(n)`, `mercy()`, `pray({text:[latin,english],by,dur,fill,heal}) -> Promise`, `praying`
- Renown: `free`
- `hasSave()` is a function, not a property.
- Skill ids (also at the top of progress.js):
  - ESPADA: rodela_alta estocada escaupil acero_toledo jineta hombro_con_hombro
  - FE: ave_maria confesion misa cruz_cumbre salve voto_santiago
  - FORTUNA: baquiano coca rancho veedor lengua capitan

**Who applies which modifier:**
- party_bridge.js handles ally_power, poise, sight, santiago_time, stamina_*, climb_cost, swim, cold, altitude and mount_*. ally_hp is applied in `deploy`. Do not multiply these again elsewhere.
- combat already reads damage_*, riposte, damage_taken*, parry_window, santiago_power, mercy and acero_toledo.
- **Nobody reads these yet:** `parley`, and `has('lengua')` (meant to show what a dialogue answer will cost). Until dialogue or the levels use them, the art "An Ear for the Tongue" and a few interpreter orders have no effect.

## CONTROLS
- Keys 1 to 3: tap and he does what is sensible; hold for a ring of four orders in slow motion. Key 4: stay here / to me. The pad has only ally1 and ally2.
- The pause menu in js/ui/menus.js already opens both screens.

## DIRECTION
- No type labels, level numbers, stat blocks or versus splash. Trust shows as a word ("Willing", "Steady").
- No morale or dread mechanic.
- Companions never die. They go down, then get up by themselves or when helped.

## CHECKED
- All 72 orders ran without an exception. 68 fired in the sweep. Zaino's two failed on a real bug, since fixed and re-run. Candia's "voz" and Felipillo's "rumor" returned false; I think no enemy was left in range but did not isolate it.
- Following round walls, holding, returning, mounted riding, going down and getting up.
- Save reload, one corrupt file (restores the backup), both corrupt, and garbage data.
- Keyboard on both screens, and a phone-sized 844x390 layout.

## NOT TESTED / KNOWN ISSUES
- My last re-run of the order sweep, on the live tree with the new render and fx files, could not boot: BOOT SyntaxError, `./flora_atlas.js` does not export `atlasRect`. It failed again after 45 s. I assume the flora owner is mid-edit. **If it persists, every level fails to boot.** The fight demo did run with the new fx files before that.
- Not tested: a physical gamepad, real touch, portrait orientation, companions swimming, and the guide and seek orders against real level objectives (only one synthetic target).
- Figures take about 2 s each in this software renderer, on first view only. I have not timed it on a GPU.

## SPINE / NEIGHBOUR NOTES
- No bugs found in the spine files.
- combat_ai.js `giveBrain` and its target changes call `setStance('relaxed'|'combat')` even on mounted actors, so a rider mounted before getting a brain stands on the saddle. I guard my companions; the combat owner should check mounted NPCs.

## BEST SCREENSHOTS
- /tmp/claude-0/s/379605983975/scratchpad/party/final_company.png
- /tmp/claude-0/s/379605983975/scratchpad/party/final_arts.png
- /tmp/claude-0/s/379605983975/scratchpad/party/p3.png (Manco Inca)
- /tmp/claude-0/s/379605983975/scratchpad/party/f1.png and f2.png (ten portraits)
- /tmp/claude-0/s/379605983975/scratchpad/party/fight.png
- /tmp/claude-0/s/379605983975/scratchpad/party/w5.png (order ring, before I widened it)
- /tmp/claude-0/s/379605983975/scratchpad/party/w6.png (join card)
- /tmp/claude-0/s/379605983975/scratchpad/party/w7.png (prayer)
- /tmp/claude-0/s/379605983975/scratchpad/party/l1.png (in the puna level)