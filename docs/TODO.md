# Open items for the final integration pass
- world/monuments_kit.js:94 `mwater` light hook is an old cartoon pool effect: delete it.
- world/props_kit.js coin material light hook now active: re-check look.
- world/terrain_water.js beach foam has hard cartoon edges (weakest part of gallo frame).
- Terrain/demo greens too saturated: move toward ochre ichu.
- Baths steam stays white at night: take colour from scene light.
- main.js preload call vs chars/human.js preloadHumans signature ("ids is not iterable").
- Script: verify the farrier/barber/tumbler (Morillo) detail against Diego de Trujillo before the Chronicle presents it as sourced.
- Hold codex folio `lima` until after the ending (spoiler).
- Roads: q2 closest paving shot 1.58M tris (budget 900k); banos hero demo 1.35M at q1: find the heavy part.
- Cusco streets need a centre water channel (roads.js gutter is side-only).
- Frame budgets: cusco stage 0 is 841 calls / 1.83M tris; cajamarca 1.32M; vilcaconga 355 / 1.2M; banos 1.08M.

## From look-dev (people), must be fixed before or at switch-over
- Hair: Quispe Sisa's temple has a bare patch; hairlines hard; black triangles under Almagro's cap. New `hair.js` is imported by nothing yet (live hair shader is in `skin.js`).
- Inca mantles: Manco's sticks out like a board; red undercloth pokes through Quispe Sisa's shawl.
- Valverde's sculpted habit covered his chin (generated Valverde replaces him); check `g_gloves` exists.
- Night: faces lost under helmets (Rumiñahui). Fire light makes skin orange.
- Size: people assets about 27 MB against a 20 MB budget; never ship `hero/*_src.glb`.
- Frame rate, q2 and new people inside any level are untested. Crowds too.

## Atahualpa (rigged, live through chars/sapa_cast.js)
- Play the Banos veil scene and the Cajamarca procession with him; he sits about 20 cm lower at Banos, adjust cameras.
- Banos: red tunic shows through the mantle from behind; face too dark against low sun, add a fill light in close-ups.
- Blink/closed lids only half shut: check before any death shot. Firelight and 100 m not seen. Mantle reads satin: give it a visible soft nap.

## Cajamarca plaza simulation (docs/api_plaza.md)
- Not hooked up: needs the one-line swap in levels/cajamarca_crowd.js once the level author is done, then play the whole climax with cinema + Kyrie.
- 2,000+ people exceed the triangle budget (1.0-1.4M): lower crowd.js near/mid caps or the plaza's 437k. Measure real cost at q0/q1/q2.
- crowd.js should get an official handle.write(k, state). No shoulder-carry pose. Aftermath image weak (sandals, feathers invisible). Entry takes 5-7 min real time: cut with `from`.

## From the cinema agent
- Sierra: the great mountain is missing when seen from the beach (appears past z 570); maybe tile selection near world/terrain.js:160.
- Gallo: createLine (levels/gallo_bits.js:69) has no normals, burns white. Vilcaconga: CALL_FROM spawn (levels/vilcaconga.js:175) is on a boulder 15 m up.
- Cajamarca: 'storm' enter must not fire its own blast on top of play_gun. Sierra fort: hat-like object floating in the sky. commoner_f looks European.
- rescate: gold room overexposed; the moon is never behind Atahualpa in play_eclipse: line the two up.

## From my review of all nine openings
- The player reads as a black silhouette from behind in nearly every level: add a player rim/fill light in the render or level presets, and give Pizarro his red cloak.
- Cajamarca square and the ransom hall floors are empty: needs wear, objects, people, light patterns.
- Every level over ~300 calls / 900k tris (table in the switch-over report): optimisation pass. People assets 47 MB against 20 MB.

## Litter
- Climax: black wings vanish against the black sky; add a backlight or shift the stopping point. Atahualpa's skin, disc and cuffs go grey under the noon grade: keep his gold gold, as litter.js does.
- His cloak corners poke through the stool. Untested: Banos, plaza arena, tipped litter in the dusk scene, feather wind in motion.

## Generated heroes
- Give Pizarro his red cloak by default as the player (h.wear('cloak', true)) and light him. Lima 1541 still uses the old sculpted body: put the hero head on it or give the hero the gown.
- Guard: scrambled checks on his back; warped checks at 20k. Soldier: one base face, fixed helmet, crowd varies only size, skin, dye. Valverde: sleeve pokes through cloak when walking.
- Dotted shadow acne on shaded cloth close up (shadow bias). Not checked: speech lips, pain/sorrow faces, riding a real horse.
- Base body jaw weights look reversed at the lips in human.hmz: check the sculpted people talking.
