// MONUMENTS: colossal, otherworldly sets in Inca vocabulary. See docs/DIRECTION.md "SETS AND BUILDINGS".
// Every function (opts)->Object3D, origin at base y=0, front +Z, userData:{colliders,anchors,fires,size,...}.
// put(L,obj,x,z,ry,y) places object + colliders. anchor(obj,'name',i) gives a world position for a named spot.
export { putLocal as put, putLocal, anchor, attach, beamMesh, flameMesh, steamMesh, poolMesh, K, C, ST, GLYPHS } from './monuments_kit.js';
export { sunGate, colossalWall, steppedSunPyramid, gnomon, sunkenCircles, sunkenHeight, sunkenSpec, carvedOutcrop, zigzagRampart, cliffFortress, bannerColossal, clothSheet, bannerTex, featherCanopy, fireBowl, chasmBridgeTowers, blindDoor } from './monuments_open.js';
export const demo = async (G, q) => (await import('./monuments_demo.js')).demo(G, q);
export { kallankaGrand, usnuGrand, cajamarcaPlaza, throneHall, bathsCourt, ransomVault, goldenSun, mummyHall, goldGarden, corichanchaGold } from './monuments_halls.js';
export { adobeWall, adobeHouse, adobeCitadel, paintedPalace, tumbesRuins, pachacamacTemple } from './monuments_adobe.js';
export { cuscoBlock, cuscoSkyline, limaPalaceShell } from './monuments_city.js';
