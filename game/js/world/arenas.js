// BATTLE ARENAS: complete combat settings. Every fight in the game happens in one of these. Owner: arenas.
//
//   const plan = arenaFortStair.plan({x, y, z, ry});          // before the terrain: pure functions
//   terrain: {...plan.terrain}                                 // the arena IS the map, or merge it into a bigger one:
//   terrain: { height:(x,z)=>plan.height(x,z,base(x,z)), splat:(x,z,h,s,n)=>plan.splat(x,z,h,s,n,mySplat(x,z,h,s,n)) }
//   sky: plan.sky
//   const A = await arenaFortStair(L, {plan});                 // in build(L): scenery, colliders, anchors, air
//   A.enter(L);                                                // in EVERY stage enter() that uses it: rebuilds crowds and fires, resets events, starts its clock
//   A.at('start') -> {x,y,z,yaw} world | A.anchors | A.cover [{x,y,z,r,h}] | A.crowds | A.bounds | A.W(lx,lz,ly) local->world | A.after(s, fn) | events as methods (see each file)
export { arenaPunaNight } from './arenas_puna.js';
export { arenaFortStair } from './arenas_fort.js';
export { arenaCajamarcaPlaza } from './arenas_plaza.js';
export { arenaVilcacongaRidge } from './arenas_ridge.js';
export { arenaCuscoTerraces } from './arenas_terraces.js';
export { Arena } from './arenas_kit.js';
export const demo = async (G, q) => (await import('./arenas_demo.js')).demo(G, q);
