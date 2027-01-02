COMBAT: finished and playable. The headless auto-fights last passed 28 of 28 on the live repo. After one last one-line edit (santiago now accepts options) I re-ran only the santiago, parry and three-maceros tests; they pass. Nothing is committed, and none of my processes are running.

READ FIRST: THE LIVE RENDERER IS THE OLD TOON ONE
- At 05:52:07, `/home/user/test/game/js/render/{pipeline,materials,sky,textures}.js` became byte-identical to `/tmp/claude-0/s/379605983975/scratchpad/old_render/`. That is the V1 look with toon shading, ink lines and cartoon cumulus, which DIRECTION "LOOK V2" forbids.
- I don't know who did it or why; the render agent comparing versions is only a guess. It was still V1 at my last check. I did not touch those files.
- A V2 copy is in `/tmp/claude-0/s/379605983975/scratchpad/menus/snap/game/js/render/`. I can't say it is the newest V2, so ask the render owner before restoring.
- My later screenshots (d, e, f and g series, sheets s3 to s6) come from a private snapshot using that V2 copy. The live game will not look like them until V2 is back.
- Under V1, an earlier and much brighter Santiago light blew the ground out to white. I then cut the light from 130 to 34, but have not looked at it under V1 since.

FILES (all in `/home/user/test/game/js/game/`)
- `combat.js`: damage, guard, parry, poise, death, rules, groups and morale, champions, projectiles
- `combat_data.js`: TYPES, matchup, moves, archetypes, champion patterns, ranged weapons
- `combat_ai.js`: enemy and ally minds, attack tokens, flanking, withdrawal, riders
- `combat_player.js`: player attacks, guard, crossbow and arquebus, lance
- `combat_fx.js`: glints, parry ring, blade arcs, projectiles, reticle
- `combat_santiago.js`: the Santiago charge
- `combat_demo.js`: arena and tests

CONTROLS
- Light: three-beat chain. Stick toward the target gives a thrust, sideways gives a sweep; against an opened enemy it is a riposte.
- Heavy: hold to charge. Mounted, hold to couch the lance.
- Block: the first 0.2 s is a parry, or 0.07 s if mashed.
- Aim + light: shoot. Reload is 6.4 s for the crossbow and 12 s for the arquebus, and only runs while aiming.
- Santiago at Faith 100: KeyG, or block + heavy.

API BEYOND THE CONTRACT (on `G.combat`)
- `champion({actor,name,title,quote,theme,yields,style:'mace'|'axe'|'steel'|'spear',arena:{x,z,r},intro,hp,type,music})` -> Promise `'death'|'yield'`. It never resolves if the level is torn down, or if the player dies and the level resets.
- `setRules({nonLethal, invincible, noAttack, noGuard, noRetreat, protect:actor, attackers:[actors], protectHits:4, saneAfter:2, onProtectLost, onPlayerDown, ranged:'crossbow'|'arquebus'|null, damageTaken, damageDealt, maxAttackers:2, callouts})`
- `santiago({force})` -> bool. `force` skips the Faith cost.
- `setLock(actor|null)`; getters `lock`, `duel`, `engaged`, `ranged`, `riposte`, `guarding {parries,hits,blocks}`
- `setRanged(kind|null,{ammo,loaded})`, `mount(actor,opts)` (puts an NPC on a horse), `retreat(groupName)`, `group(name)` (set `.noRetreat=true` to hold a line), `enlist(actor,name)`
- For staged blows: `begin(actor,moveId,{target})`, `interrupt`, `raise`, `lower`, `stagger`, `knockdown`, `trip(mount,from)`, `unhorse`, `shoot`, `slow(k,dur)`
- Brain fields: `sleep`, `hold`, `target`, `force`, `escort`, `side`, `leash`, `aggro`, `arena`, `style`
- `spec.lance` or kind `jinete` puts a lance in the player's hand when mounted. `spec.ranged:null` removes the crossbow.

EVENTS
- `hit`, `death {actor,from,nonLethal,type}`, `parry`, `evade {actor,from}` (perfect dodge; plain `dodge` stays player.js's), `riposte`, `swing`, `stagger`
- `withdraw {group,count,actors}`, `yield`, `unhorsed`, `tripped`, `bound`, `brace`, `impaled`, `alert`, `champion-phase`
- `protect-hit`, `protect-save`, `protect-calmed`, `hand-wound`
- `aim`, `shot`, `reloaded`, `combat-start`, `combat-end`, `santiago`, `santiago-end`

PROGRESS HOOKS USED
- `mod()`: parry_window, riposte, damage_light/heavy/ranged/mounted, damage_taken, damage_taken_ranged, santiago_time, santiago_power
- Also `has('acero_toledo')`, `mercy()`, `spendFe`
- Not wired by me: poise and stamina_cost (in combat), and the ally and mount mods.

TESTED
- Run: `node tools/shot.mjs --demo game/combat --q 0 --eval "return await G.combatTests(t)"`. An optional second argument takes test names, e.g. `'parry,win'`.
- Play: `?demo=game/combat&mode=arena|slingers|horse|duel|captain|protect|riders|crowd` (add `&bot` to watch it fight, `&fe=100` for Santiago).
- Three maceros kill an idle player in about 6 s. The test bot beat three in 10 to 14 s, finishing on 15 to 115 hp of 150.
- A Ciquinchara duel took the bot 10 to 18 s in recent runs. In a separate check it went through both phase changes and ended in a yield.
- In level gallo, a player death reached `L.fail` with "You fell, and the company with you."
- All balance numbers come from a bot; nobody has hand-played it.

KNOWN ISSUES
- `render/fx.js` is still a stub, so dust, sparks, blood, smoke and `fx.text` callouts do not show. My own effects do. Recheck density when fx lands.
- `audio.js` was 2 lines when I last looked, so no combat sound has been heard or checked.
- Levels are still stubs, so combat is untested on slopes or in real level geometry.
- The bot duels may be short for a human-facing boss; raise `hp` in `champion()` per level (default is at least 340).
- Sling stones are small against a bright sky. I enlarged them but did not review a close shot afterwards.
- Every page load logs two 404s. I did not trace them.
- `pipeline.flash` only fades while frames render, so headless shots taken after `t.run` look washed out. Call `G.pipeline.flash('#fff',.001)` first.

SPINE BUGS: none found beyond the renderer state above.

BEST SCREENSHOTS (`/tmp/claude-0/s/379605983975/scratchpad/combat/`)
- `f1.png`: champion intro
- `f2.png`, `e3.png`: Santiago charge
- `c3.png`, `c4.png`: parry ring and riposte (earlier pass; the ring was later made broken and dustier)
- `f3.png`, `f4.png`: unblockable telegraph and strike
- `g1.png`: lance charge
- `g3.png`, `g4.png`: line battle
- `f8.png`: crossbow aim
- `e8.png`: protecting Atahualpa
- Sheets: `s4.png`, `s5.png`, `s6.png`