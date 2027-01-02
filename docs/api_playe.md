PLAYER / CAMERA / MOUNT: written and working in the demo course. Not tested in any finished level, because every level file is still a stub. Nothing committed, no process left running, only my own files changed.

FILES (/home/user/test/game/js/game/)
- player.js: states move|air|climb|swim|slide|ride|act; `createPlayer`; re-exports `createMount, mountRider, unseatRider`; `demo`
- player_camera.js, player_climb.js, player_mount.js, player_ring.js (gold stamina ring and breath)
- player_demo.js: test course plus 37 scripted drives. Run with `node tools/shot.mjs --demo game/player --eval "return await G.test.drive('climb')"`

WHAT WAS TESTED
- 36 drives ran twice with identical output. They report numbers that I read; there are no automatic pass/fail asserts. After the last small edits I re-ran only 9 of them: run, climb, swim, gallop, lock, drown, unseat, coyote, mount.
- Drives: run jump vault mantle climb corner lower cliff slide swim beam steps crouch dodge mount gallop hurdle refuse turn dismount whistle lock npc walkTo ledgeWalk coyote platform drown fall unseat horseDies cutWall clipLock impulse edgeHold follow (plus perf).
- Measured:
  - Run reaches 4 m/s in 0.17 s, sprint is 6.8, gallop 12.2.
  - Fall damage out of 150 hp: 3 m = 0, 6 m = 21, 9 m = 49, 14 m = 99, 30 m = death.
  - Player and camera JS cost was mostly under 0.3 ms per frame on the busy machine. One climb camera reading averaged 0.65 ms. Character animation is excluded.
- Combat demo: attack, lock-on, and mounted attack ran with no script errors. This was a short smoke test. Lance charge, trample and crossbow were not checked end to end in combat.
- 4 stage restarts while mounted: player state resets cleanly. Creating and removing players and actors does not leak.
- Not tested: gamepad, real mouse-look, real-time feel on a GPU. The interior camera was checked in one box room only.

BEYOND THE CONTRACT
Player methods:
- `impulse(vec | yaw, power)`, `dodge(yaw)`, `crouch(bool)`, `lock(actor|null|undefined)`, `switchTarget(dir)`, `aimDir(out)`, `useStamina(n)`
- `mount(m,{instant})`, `dismount({instant,fall})`, `unseat(from)`, `whistle()`
- `draw(quiet)`, `sheathe(on)`, `stow(bool)`
- `respawn(hp)`, `freeze(bool)`, `resetCamera(yaw,pitch)`
- `setPlatform(obj|null,{w,d,y,x,z,rail})`: rides a moving raft or boat deck
Player fields levels can set:
- canClimb, canSwim, canSprint, canAim, canLock, canMount, fallDamage, noJump, moveScale, speedCap, climbSpeed, restStance, autoSheathe
- `coldness` 0-1 and `altitude{on,level}`: only affect stamina and visible breath
Player fields to read: state, action, mounted, horse, crouching, aiming, balancing, hidden, noise, surface, grade, stamina, exhausted
Camera: `setCameraMode(name,opts)` returns a Promise
- vista `{yaw|look,pitch,dist,fov,side,height,orbit,pace,hold,ease,cut}`: player keeps control. Default pace caps walking at 3.4; `pace:null` removes the cap. Negative pitch looks up at monuments.
- boat `{target,dist,pitch,fov,yaw,lag,height,sway}`
- fixed `{pos,look,track,fov,cut}`
- interior `{tight,dist}`: follow mode also tightens by itself under roofs
- follow
Mount: `createMount(spec)` returns an Actor with
- `drive(dt,yaw|null,want,{brake})`, `halt()`, `rear()`, `jump(power)`, `come(who)`, `carry(actor)`, `setRideable(bool)`, `clip(name)`
- fields v, gait, stamina, winded, speedCap, topSpeed, calm, rider
- `mountRider(actor,m)`, `unseatRider(actor,{clip,side})`; `actor.moveTo` works for mounted NPCs
Events:
- footstep{actor,foot,surface,speed,quiet,hoof?}, land, dodge, crouch, lock, exhausted, fell, whistle, mounted, dismounted, unseated, player-state{from,to}, player-move{kind}
- trample{mount,rider,target,speed,foe,handled}, mount-rear, mount-jump, mount-refuse{why}, mount-arrived
Keys:
- C: dodge when moving or locked on; crouch or lower over an edge when still; hold to crouch; slide at a downhill sprint
- X or Z: crouch. T: sheathe. H: mount, dismount, whistle. Jump on a standing horse: rear.
Set `G.ui.ownsStamina = true` to hide my ring if the UI draws its own.

KNOWN ISSUES
- On slopes steeper than about 45 degrees the slide camera sits high, and the near ground can hide his feet.
- The breath effect is faint against bright ground; not checked against snow.
- In the swim pose the sword scabbard shows above the water.
- The cape clips slightly through the dagger hilt at rest.

SPINE / OTHER AGENTS' FILES (I did not touch these)
- Restarting a stage leaks 1 geometry and 1 texture each time in the stub level, even with no mount or extra actor. Source not found; it is not player or actor creation.
- input.js has no crouch or sheathe binding, so I add `BINDINGS.crouch` and `BINDINGS.sheathe` at runtime. PAD is not exported, so gamepad crouch is hold B.
- `Actor` stuck-nudge uses Math.random, which can break repeatable runs for NPCs.
- `Actor.sync` only sets rotation.y, so I override it for slope tilt.
- Files missing when last checked, causing the 404s: ui/codex_art2.js, ui/codex_art3.js, ui/codex_art4.js, data/folios.js, ui/map.js, ui/codex_screen.js. The last runs had no 404s, so some have probably landed since.

BEST SCREENSHOTS (/tmp/claude-0/s/379605983975/scratchpad/player/)
- w2.png horse jumping the log; w8.png five riders; z1.png rearing; v0.png vista; v5.png crossbow aim
- f5.png climbing the cliff top; b5.png slope climb from the side; k.png combat and mounted combat sheet; w.png and v.png mode sheets
- w*, v*, b* predate the final slope-camera change. No final-build shots of those views were taken.