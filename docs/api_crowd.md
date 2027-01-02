CROWD SYSTEM: complete and working. ONE THING NEEDS YOUR DECISION FIRST (render tree, below).

## ACTION FOR LEAD: LOOK V2 renderer is not in the live tree
- At 05:52:07 UTC, `game/js/render/{materials,sky,textures,pipeline}.js` were all overwritten in the same second. Live `materials.js` is now byte-identical to `/tmp/claude-0/s/379605983975/scratchpad/old_render/materials.js` (the old toon version, 20,529 bytes). It was still that version at my last check, about 05:59.
- It may be a deliberate before/after comparison by the render agent. I don't know who did it. I did not touch or restore those files.
- As it stands, the live game renders in the cancelled toon look.
- Newest V2 copies I found (materials.js 32,606 bytes):
  - `/tmp/claude-0/s/379605983975/scratchpad/wk/game/js/render/` (looks newest, owner unknown)
  - `/tmp/claude-0/s/379605983975/scratchpad/human/snap/game/js/render/`
  - my own older 05:47 copy: `/tmp/claude-0/s/379605983975/scratchpad/crowd/render_v2_backup/`
- Ask the render agent before restoring.
- The crowd compiles on both versions (it fills in missing PBR helpers), but it is tuned for V2.

## FILES (all in /home/user/test/game/js/chars/, nothing committed)
crowd.js, crowd_geo.js, crowd_glsl.js, crowd_dress.js, crowd_fires.js, crowd_demo.js

## DEMO
`?demo=chars/crowd&scene=ranks|night|mountain|camp|court|procession|panic|close|lineup|anims|horses` plus `time= n= c= night=1`.
`panic` stands still until you call `G.demoP.scatterFrom(0,-50,{speed:5})`.

## CONTRACT
All ENGINE.md signatures are kept. Additions:
- **Kinds:** inca_sweeper aclla commoner_f gold_bearer puna_warrior rider
- **add(o) extras:** yaw drill|sync livery weapon shields torches banners ground y gaze scale spacing jitter seed mask slopeMax markTime
- **area forms:** {x,z,r} | {x,z,r0,r} | {x0,z0,x1,z1} | {x,z,w,d,yaw} | {path,w} | {poly}; plus files ranks dx dz blocks gap jitter lane mask slopeMax grid
- **crowd:**
  - `bowWave(x,z,speed=18,{hold,kind:'bow'|'kneel'|'prostrate',groups,radius,ragged})->{duration,rise}`
  - `rise(x,z,speed,{groups,radius})`
  - `part(target|path,width=4,{speed,run,squeeze,face,groups})->{close()}`
  - `gaze(target|null,{radius,amount})`
  - `fires({positions|area,count,size,lit,light,glow,glowRadius,hearth})->{setIntensity,ignite({from,speed,duration,delay,spread}),douse,level,remove,count,positions}`
  - `tentLight layout(area,count,opts) dispose() total groups stats ANIM KINDS root`
- **handle:**
  - `setAnim(name,{spread,from,speed,fade,who})`
  - `moveTo(fn|{dx,dz}|{x,z,yaw}|heading,speed,{stagger,yaw,strafe})->Promise`
  - `scatterFrom(x,z,{speed,radius,calm,exits,vanish,bounds,block,duration,spread,panic})`
  - `flow(path,speed,{width,files,gap,onEnd:'stop'|'loop'|'vanish'|'fill',start,ceremonial,...})`
  - `stop face set(k,{x,z,y,yaw,anim,hide}) nearest moving hidden bowWave rise part gaze torches setVisible setCount remove`

## CHECKED
- **Confirmed by position or image:** moveTo (promise resolves), scatterFrom, stop, flow, set; part (people in the lane 115 -> 0); setCount, remove, clear; prostrate wave; horses galloping; camp by day and night with lit fires.
- **Only checked that the call doesn't throw:** face, rise, lane close(), torches() on moving people, ignite, douse, gaze(null).
- **Not tested:** the player or actors pushing through a crowd; use inside any real level (no level uses the crowd yet); real GPU frame rate (software renderer only).
- **CPU, about 20,600 people in this container:** idle ~0 ms; cull 1-2 ms when the camera moves; whole army marching 1.7-3 ms average with spikes to 15 ms; fleeing 0.2-0.5 ms average, spikes to 15 ms.
- **Triangles / draw calls, whole frame incl. ~97k demo terrain and shadows:** ranks q0 497k, q1 600-621k, q2 960k; worst q1 views 883k (high view over the blocks) and 798k (panic close-up). 20-36 draw calls.

## KNOWN ISSUES
- **Triangle budget:** at q1 a 20,000-person high view nearly fills the 900k budget on its own. In levels with heavy scenery, use fewer people or lower `TIER` caps (crowd.js).
- **Close-up quality:** figures are crowd-grade. Within about 4 m, sleeves look puffy, hands are mitten-like and the round shield edge is faceted. Use `human.js` for anyone in a close-up.
- **Distant spears:** some still look broken against the sky at 960x540. Far pikes are thinned out on purpose, otherwise blocks merged into solid slabs.
- **part() on a flowing group:** most people were still in the lane afterwards (372 of 400). Stop the group first.

## OUTSIDE MY FILES
- **Imports with no file yet (05:59):** ui/codex_folio.js -> codex_art2.js, codex_art3.js, codex_art4.js, data/folios.js; ui/menus.js -> map.js, codex_screen.js. Probably still being written.
- **404s:** in the live tree shot.mjs reports 404s and exits 1 even when the crowd renders. Likely those imports; I didn't trace the URLs.
- **Older V2 materials.js:** zero-length normals gave NaN (white figures). The newer 32,606-byte version already guards against it, so restore that one.

## SCREENSHOTS
On V2 unless noted, in /tmp/claude-0/s/379605983975/scratchpad/crowd/. The tighter caps, pike thinning and metal fix came after some of these.
- Current or near-current:
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/r1.png (20,000 in blocks, lane, three riders: best)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/r2.png (from above)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/c1.png (ranks at eye level)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/l2.png (costumes)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/p2.png (procession)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/n1.png (night with fires)
- Slightly earlier:
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/mt.png (mountain of torches)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/t2.png (night camp close)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/t3.png (day camp)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/x1.png (panic from above)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/x3.png (panic at eye level)
  - /tmp/claude-0/s/379605983975/scratchpad/crowd/x4.png (lane opening)
- Live tree, old toon renderer: /tmp/claude-0/s/379605983975/scratchpad/crowd/real.png