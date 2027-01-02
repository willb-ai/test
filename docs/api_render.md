# Renderer (LOOK V2) quick reference for level authors
- Level: `sky: { preset: '<id>' }`; in stages `G.sky.set({ reset:true, preset:'banos', sunAz:120 })`; `G.sky.tween({...}, dur)`.
- Presets: title gallo puna puna_night sierra sierra_day sierra_dusk banos cajamarca_night cajamarca_noon cajamarca_dusk rescate vilcaconga cusco lima. Grade only: `G.pipeline.setGrade(name, fade)`.
- Sky options: time cloud dust dustH dustY shafts deck cirrus bands bounce fogHeight sunEl sunAz indoor(0..1, light with fires) weather wet snow.
- Pipeline: duotone({keep:['red','gold']}), setDof({focus}), flash, vignette, desat, speedlines; resetFx runs on each stage event.
- Materials: `mat({color,map,rough,metal,surf:'stone|cloth|steel|skin|wood|sand|hide|hammered',detail,sheen})`; GLB/MeshStandard: `patchCinematic(materialOrScene, opts)` (see top of render/materials.js).
- Effects: see header of render/fx.js (burst, emitter, fire, light, shaft, weather, ambient, flag, projectile, decal).
