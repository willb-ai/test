// The scans' own maps in the game's light. aMat (per vertex): r skin, g hair/beard, b metal allowed, a 1 - occlusion. Map B of the orm texture is metal, R a spare occlusion.
import * as THREE from 'three';
import { patchCinematic } from '../../render/materials.js';
import { get } from '../body/load.js';
import { heroTex, mapName } from './asset.js';
const V = v => ({ value: v });
const VP = 'attribute vec4 aMat; varying vec4 vMat; varying vec3 vHP;\n', VC = 'vMat = aMat; vHP = position;\n';
const FP = 'varying vec4 vMat; varying vec3 vHP; uniform vec3 uFlash;\n';
const COLOR = `
{ tSkinW = vMat.r; tSheenW = .0; }
`;
/** o: {model, map, double} */
export function heroMaterial(o) {
  const t = k => heroTex(mapName(o.model, o.map, k)), m = new THREE.MeshStandardMaterial({ map: t('col'), normalMap: t('nrm'), roughnessMap: t('orm'), metalnessMap: t('orm'), roughness: 1, metalness: 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  const u = m.userData.u = { uFlash: V(new THREE.Color(0, 0, 0)) };
  return patchCinematic(m, { skinned: true, skin: true, paint: 0, rim: .25, vertexPars: VP, vertexCode: VC, fragPars: FP, uniforms: u, key: 'hero1', colorCode: COLOR, lightCode: 'tOut += uFlash;\n' });
}
