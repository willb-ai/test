// Geometry kit, museum atlases and interior light for churches.js. Owner: churches.
//
// Interior light. A painted nave lit by a few small windows and candles is mostly bounced light with soft direction, which neither the sky nor three point lights give.
// Every surface inside a church therefore uses CHLIGHT: windows as area lights, the sun patch on the floor as a warm bounce, up to 8 candle clusters, and reflections traced
// against the room box so that gold, silver and mirrors really see the windows. All of it in the church's own space, so a church may stand anywhere, turned any way.
import * as THREE from 'three';
import { G } from '../core/ctx.js';
import { mat, U } from '../render/materials.js';
import { M, preloadMaterials } from './matlib.js';
import { PICS } from './churches_pics.js';
export { M, PICS, preloadMaterials };
const PI = Math.PI, S = Math.sin, K = Math.cos, BASE = new URL('../../assets/church/', import.meta.url);
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cc = new Map(); export const C = (h, k = 1) => { const q = h + k; if (!cc.has(q)) { const c = new THREE.Color(h); cc.set(q, [c.r * k, c.g * k, c.b * k]); } return cc.get(q); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---------------------------------------------------------------- textures
const T = new Map(), waits = [];
export function ctex(file, srgb, px = [128, 128, 255, 255]) {
  if (T.has(file)) return T.get(file); const t = new THREE.Texture(), c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = `rgba(${px[0]},${px[1]},${px[2]},${px[3] / 255})`; x.fillRect(0, 0, 1, 1); t.image = c; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = [2, 6, 8][G.quality ?? 1] || 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; T.set(file, t);
  const p = fetch(new URL(file, BASE)).then(r => { if (!r.ok) throw new Error(file + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(im => { t.dispose(); t.image = im; t.needsUpdate = true; }).catch(e => console.warn('churches:', String(e))); waits.push(p); return t;
}
/** everything asked for so far is on the GPU's doorstep */
export const texturesReady = () => Promise.all(waits);
const wallCol = [176, 96, 70, 255];

// ---------------------------------------------------------------- light
const NW = 6, NC = 8;
/** one per church: windows, candles, room box. Shared by reference with all its materials */
export class RoomLight {
  constructor() {
    const v3 = (n, d = 0) => Array.from({ length: n }, () => new THREE.Vector3(d, d, d)), v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
    this.u = { uChW: { value: v4(NW) }, uChN: { value: v4(NW) }, uChC: { value: v4(NC) }, uChDay: { value: new THREE.Vector3(1, .95, .88) }, uChAmb: { value: new THREE.Vector3() }, uChR: { value: new THREE.Vector4(1, 0, 0, 1) }, uChO: { value: new THREE.Vector3() }, uChLo: { value: new THREE.Vector3(-4, 0, -12) }, uChHi: { value: new THREE.Vector3(4, 8, 12) }, uChP: { value: v4(2) }, uChPc: { value: new THREE.Vector3(1, .7, .4) } };
    this.win = []; this.can = []; this.day = 1; this.candle = 1; this.auto = true; this.tint = null; this.amb = 1;
  }
  window(x, y, z, nx, ny, nz, w, h, k = 1) { if (this.win.length < NW) { this.win.push({ x, y, z, n: [nx, ny, nz], w, h, k }); this.u.uChN.value[this.win.length - 1].set(nx, ny, nz, Math.sqrt(w * h)); } }
  candles(x, y, z, k = 1) { if (this.can.length < NC) this.can.push({ x, y, z, k, s: this.can.length * 2.4 }); }
  room(a, b) { this.u.uChLo.value.set(...a); this.u.uChHi.value.set(...b); }
  /** called by onBeforeRender of any of the church's meshes, once per frame */
  sync(obj) {
    const f = G.renderer?.info?.render?.frame ?? 0; if (this.f === f) return; this.f = f; const e = obj.matrixWorld.elements, u = this.u, c = e[10], s = e[8], t = U.time.value, st = G.sky?.state || {}, night = st.night ?? 0;
    u.uChR.value.set(c, s, t, this.candle); u.uChO.value.set(e[12], e[13], e[14]); const day = this.day * (this.auto ? lerp(1, .035, night) : 1), dc = u.uChDay.value; if (this.tint) dc.set(...this.tint); else { dc.set(1, .93, .82); if (night > .5) dc.set(.55, .7, 1.1); } dc.multiplyScalar(day);
    let A = 0; this.win.forEach((w, i) => { u.uChW.value[i].set(w.x, w.y, w.z, w.w * w.h * w.k); A += w.w * w.h * w.k; }); this.can.forEach((q, i) => { const fl = .86 + .14 * S(t * 9.1 + q.s) * S(t * 5.3 + q.s * 2) + .05 * S(t * 23 + q.s); u.uChC.value[i].set(q.x, q.y, q.z, q.k * fl * this.candle); });
    u.uChAmb.value.set(.030, .024, .018).multiplyScalar(this.amb * day * Math.min(1.6, .35 + A * .12)); let ck = 0; for (const q of this.can) ck += q.k; u.uChAmb.value.x += .0042 * ck * this.candle; u.uChAmb.value.y += .0021 * ck * this.candle; u.uChAmb.value.z += .0008 * ck * this.candle;
    // where the sun comes through: the patch on floor or wall glows back into the room
    const D = U.sunDir.value, dx = D.x * c - D.z * s, dz = D.x * s + D.z * c, dy = D.y, P = u.uChP.value, lo = u.uChLo.value, hi = u.uChHi.value, I = (G.sky?.sun?.intensity ?? 1) / 3; let n = 0; P[0].set(0, 0, 0, 0); P[1].set(0, 0, 0, 0);
    for (const w of this.win) { if (n > 1) break; const fac = -(dx * w.n[0] + dz * w.n[2] + dy * w.n[1]); if (fac < .12 || dy < .05) continue; let k = w.y / dy; for (const [a, d, l, h] of [[w.x, dx, lo.x, hi.x], [w.z, dz, lo.z, hi.z]]) if (Math.abs(d) > 1e-3) { const q = d > 0 ? (a - l) / d : (a - h) / d; if (q > 0) k = Math.min(k, q); } P[n++].set(w.x - dx * k * .97, Math.max(.15, w.y - dy * k * .97), w.z - dz * k * .97, fac * w.w * w.h * I); }
    const sc = G.sky?.sun?.color; if (sc) u.uChPc.value.set(sc.r, sc.g * .82, sc.b * .62);
  }
}
const PARS = `uniform vec4 uChW[${NW}], uChN[${NW}], uChC[${NC}], uChP[2]; uniform vec3 uChDay, uChAmb, uChO, uChLo, uChHi, uChPc; uniform vec4 uChR;
vec3 chL(vec3 w){ return vec3(w.x*uChR.x - w.z*uChR.y, w.y, w.x*uChR.y + w.z*uChR.x); }
vec3 chIrr(vec3 P, vec3 N){
  vec3 E = uChAmb * (.75 + .25*N.y + .5*step(.5,-N.y));
  for(int i=0;i<${NW};i++){ vec4 W=uChW[i]; if(W.w<=0.) continue; vec3 d=W.xyz-P; float r2=dot(d,d); d*=inversesqrt(r2+1e-4); float cw=max(0.,-dot(uChN[i].xyz,d)), cp=clamp((dot(N,d)+.12)/1.12,0.,1.); E += uChDay*(W.w*(cw*.85+.15*step(.0,-dot(uChN[i].xyz,d)))*cp/(r2*.62+W.w*.9)); }
  for(int i=0;i<2;i++){ if(uChP[i].w<=0.) continue; vec3 d=uChP[i].xyz-P; float r2=dot(d,d); d*=inversesqrt(r2+1e-4); E += uChPc*(uChP[i].w*clamp((dot(N,d)+.35)/1.35,0.,1.)/(r2*3.2+5.)); }
  for(int i=0;i<${NC};i++){ if(uChC[i].w<=0.) continue; vec3 d=uChC[i].xyz-P; float r2=dot(d,d); d*=inversesqrt(r2+1e-4); E += vec3(1.,.50,.17)*(uChC[i].w*clamp((dot(N,d)+.18)/1.18,0.,1.)/(r2*2.3+.22)); }
  return E; }
// what a ray sees in the room: walls by height, ceiling, floor, the windows themselves, the sun patch
vec3 chEnv(vec3 P, vec3 R, float a){
  vec3 iv=1./(R+vec3(1e-5)), t3=max((uChLo-P)*iv,(uChHi-P)*iv); float t=min(t3.x,min(t3.y,t3.z)); vec3 H=P+R*max(t,0.); vec3 Nh=t==t3.y?vec3(0.,-sign(R.y),0.):t==t3.x?vec3(-sign(R.x),0.,0.):vec3(0.,0.,-sign(R.z));
  float h=H.y/uChHi.y; vec3 al=t==t3.y?(R.y<0.?vec3(.26,.10,.05):vec3(.20,.09,.05)):mix(vec3(.38,.15,.07),mix(vec3(.30,.14,.09),vec3(.22,.06,.04),smoothstep(.72,.8,h)),smoothstep(.24,.3,h)); vec3 c=al*chIrr(H-R*.4,Nh)*1.5;
  for(int i=0;i<${NW};i++){ if(uChW[i].w<=0.) continue; vec3 n=uChN[i].xyz; float dn=dot(R,n); if(dn>-.02) continue; float q=dot(uChW[i].xyz-P,n)/dn; if(q<0.) continue; float s=uChN[i].w*.5, r=length(P+R*q-uChW[i].xyz), w=s*.25+q*(a*.9+.02); c+=uChDay*(4.2*smoothstep(s+w,max(0.,s-w),r)*(s*s)/(s*s+w*w*.7)); }
  for(int i=0;i<2;i++){ if(uChP[i].w<=0.) continue; vec3 d=uChP[i].xyz-P; float l=length(d), w=.9+l*a*.9; c+=uChPc*(uChP[i].w*.55*exp(-pow(length(cross(R,d))/w,2.))*step(0.,dot(R,d))/(1.+w)); }
  return c; }
`;
const light = (gold, o) => `{
  vec3 P=chL(tWP-uChO), N=chL(tWN), Vv=chL(normalize(cameraPosition-tWP)), R=reflect(-Vv,N); float g=${gold}; vec3 E=chIrr(P,N)*tAO; vec3 dif=tAlb*E, dir=tAlb*tDir*${o.sun ?? '1.'}; float a=max(tRough*tRough,.02), F=toonF5(tNV);
  vec3 f0=mix(vec3(.04),clamp(tAlb*1.45,0.,1.)${o.f0 ? '*' + o.f0 : ''},g); vec3 sp=chEnv(P,R,a)*(f0+(1.-f0)*F*(1.-tRough)*${o.fres ?? '.7'})*mix(1.,tAO,.6);
  for(int i=0;i<${NC};i++){ if(uChC[i].w<=0.) continue; vec3 L=uChC[i].xyz-P; float r2=dot(L,L); L*=inversesqrt(r2+1e-4); sp+=f0*vec3(1.,.50,.17)*(uChC[i].w*min(toonGGX(N,Vv,L,max(a,.05)),7.)/(r2*2.3+.4)); }
  sp+=f0*tSunC*tShadow*min(toonGGX(tN,tV,tSunL,max(a,.05)),8.); tOut=mix(dif+dir,(dif+dir)*.22,g)+sp; ${o.add || ''}
  tSunPart=clamp(dot(dir+sp*.6,vec3(.33))/max(dot(tOut,vec3(.33)),1e-4),0.,1.); }`;

// ---------------------------------------------------------------- materials
const GOLD = { goldA: '#ffffff' };
/** material for a bucket key inside church lighting `L` (RoomLight) */
function make(key, L) {
  const ch = (o, gold = '0.', lo = {}) => { const m = mat({ vertexColors: true, unique: true, rim: 0, key: 'ch|' + key, ...o, uniforms: { ...L.u, ...o.uniforms }, fragPars: PARS + (o.fragPars || ''), lightCode: light(gold, lo) }); return m; };
  const mm = (id, o = {}, lo = {}) => M(id, { vertexColors: true, unique: true, rim: 0, key: 'ch|' + key, ...o, uniforms: { ...L.u, ...o.uniforms }, fragPars: PARS, lightCode: light('0.', lo) });
  const atlas = (f, o = {}) => ({ map: ctex(f + '.webp', true, wallCol), ...o }), gm = 'float chG=clamp((diffuseColor.a-.6)*2.5,0.,1.); diffuseColor.a=1.;';
  const nt = (f, rough) => { const t = ctex(f, false, [128, 128, 255, 128]); if (rough) t.userData.rough = 1; return t; };
  switch (key) {
    case 'wall': return ch(atlas('wall', { surf: 'sand', detail: .55, rough: .9, paint: .1 }));
    case 'roads': return ch(atlas('roads', { surf: 'sand', detail: .55, rough: .9, paint: .1 }));
    case 'motif': return ch(atlas('motifs', { surf: 'sand', detail: .5, rough: .88, paint: .1 }));
    case 'ceil': return ch(atlas('ceiling', { normalMap: nt('ceiling_n.webp'), surf: 'wood', detail: .3, rough: .72 }));
    case 'orn': return ch({ map: ctex('orn_c.webp', true, [205, 150, 60, 255]), normalMap: nt('orn_n.webp', 1), normalScale: 1.25, surf: 'none', rough: .42, colorCode: gm + ' diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,.99,.86),chG);' }, 'chG');
    case 'silver': return ch({ map: ctex('orn_c.webp', true, [205, 150, 60, 255]), normalMap: nt('orn_n.webp', 1), normalScale: 1.25, surf: 'none', rough: .36, colorCode: gm + ' { float l=dot(diffuseColor.rgb,vec3(.4,.5,.1)); diffuseColor.rgb=vec3(.80,.79,.75)*mix(.22,1.15,smoothstep(.05,.42,l)); } chG=1.;' }, 'chG');
    case 'canvases': case 'panels': case 'cloth': return ch(atlas(key, { surf: 'cloth', detail: key === 'cloth' ? .5 : .22, rough: key === 'cloth' ? .8 : .42, double: key === 'cloth', paint: 0, colorCode: 'diffuseColor.rgb*=1.12;' }), '0.', { fres: key === 'cloth' ? '.4' : '1.' });
    case 'saints': case 'saints2': return ch(atlas(key, { normalMap: nt(key + '_n.webp'), normalScale: 1.1, surf: 'none', rough: .46, paint: 0, alphaTest: .3, uniforms: { uChH: { value: ctex(key + '_h.webp', false, [0, 0, 0, 255]) } }, vertexPars: 'attribute float aD; uniform sampler2D uChH;', vertexCode: 'transformed += objectNormal*(textureLod(uChH,uv,0.).r*aD);', colorCode: 'if(diffuseColor.a<.45) discard; ' + gm + ' diffuseColor.rgb*=1.1;' }), 'chG*.85', { fres: '1.' });
    case 'floor': return Object.assign(ch({ map: ctex('floor_c.webp', true, [150, 88, 60, 255]), normalMap: nt('floor_n.webp', 1), surf: 'sand', detail: .25, rough: .5, paint: .25, colorCode: 'diffuseColor.rgb*=vec3(1.05,.92,.84);' }, '0.', { fres: '1.0' }), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 });
    case 'lime': return mm('plaster', { rough: 0 }); case 'iadobe': return mm('adobe'); case 'istone': return mm('sandstone'); case 'iwood': return mm('wood', {}, { fres: '.9' }); case 'iplank': return mm('planks'); case 'linen': return mm('linen', { double: true }); case 'paintwood': return mm('wood', { norm: 1, bump: .6, rough: -.1 }, { fres: '.9' });
    case 'mirror': return ch({ color: '#ffffff', surf: 'none', rough: .12, fragPars: '', colorCode: '' }, '1.', { add: 'tOut=chEnv(P,R,.012)*vec3(.80,.84,.80)*(.55+.45*smoothstep(.25,.6,texture2D(uNoise,tWP.xy*.9+tWP.zy*.3).r))+vec3(.012,.012,.010);' });
    case 'sky': return ch({ color: '#ffffff', surf: 'none', emissive: '#000000' }, '0.', { add: 'tOut=tAlb*uChDay*(1.55+.5*N.y); tSunPart=1.;' });
    case 'wax': return ch({ color: '#ffffff', surf: 'none', rough: .5 }, '0.', { add: 'tOut+=tAlb*vec3(.9,.42,.12)*uChR.w*smoothstep(.0,1.,vColor.r)*.35;' });
    case 'dark': return ch({ color: '#ffffff', surf: 'wood', rough: .8 });
  } throw new Error('churches: material ' + key);
}
/** surfaces that belong to the open air use the scanned library and the sky's own light */
const OUT = {
  adobe: () => M('adobe', { vertexColors: true, norm: 1 }), limewash: () => M('plaster', { vertexColors: true, norm: .7, bump: 1.8, dust: .2, key: 'lw' }), oldlime: () => M('plaster_flaking', { vertexColors: true, norm: .8 }), plaster: () => M('plaster', { vertexColors: true }), ashlar: () => M('ashlar', { vertexColors: true, uv: 0 }), granite: () => M('granite', { vertexColors: true, norm: 1 }), sandstone: () => M('sandstone', { vertexColors: true }), blocks: () => M('ashlar_big', { vertexColors: true, norm: .9 }), fieldstone: () => M('fieldstone', { vertexColors: true }), flag: () => M('flagstone', { vertexColors: true }), cobble: () => M('cobble', { vertexColors: true }),
  wood: () => M('wood', { vertexColors: true, norm: .9 }), plank: () => M('planks', { vertexColors: true, norm: .9 }), tile: () => M('roof_tile', { vertexColors: true, norm: .85 }), canvas_o: () => M('linen', { vertexColors: true, double: true, norm: 1, translucent: .7, scale: 2.5, key: 'cv' }), thatch: () => M('thatch', { vertexColors: true, double: true }), cloth_o: () => M('linen', { vertexColors: true, double: true, norm: 1, translucent: .5 }), wool_o: () => M('wool', { vertexColors: true, double: true, norm: 1 }), bronze: () => M('steel', { vertexColors: true, norm: 1, metal: 'bronze' }), iron: () => M('steel', { vertexColors: true, norm: 1 }), gold_o: () => M('gold', { vertexColors: true, metal: 'gold' }), silver_o: () => M('silver', { vertexColors: true, metal: 'steel' }), andesite: () => M('granite', { vertexColors: true, norm: 1, scale: .55, key: 'a' }), grass: () => M('grass_alpine', { vertexColors: true }), dirt: () => M('dirt', { vertexColors: true, norm: .5 }), wattle: () => M('thatch', { vertexColors: true, double: true, norm: .8, flow: 'x', scale: .8 }),
  pcanvas: () => mat({ map: ctex('canvases.webp', true, wallCol), vertexColors: true, surf: 'cloth', detail: .2, rough: .5 }), ppanel: () => mat({ map: ctex('panels.webp', true, wallCol), vertexColors: true, surf: 'wood', detail: .2, rough: .5 }), pcloth: () => mat({ map: ctex('cloth.webp', true, wallCol), vertexColors: true, surf: 'cloth', double: true }), pmotif: () => mat({ map: ctex('motifs.webp', true, wallCol), vertexColors: true, surf: 'sand', detail: .5, rough: .9 }), pwall: () => mat({ map: ctex('wall.webp', true, wallCol), vertexColors: true, surf: 'sand', detail: .5, rough: .9 }), proads: () => mat({ map: ctex('roads.webp', true, wallCol), vertexColors: true, surf: 'sand', detail: .5, rough: .9 }), pceil: () => mat({ map: ctex('ceiling.webp', true, wallCol), vertexColors: true, normalMap: ctex('ceiling_n.webp', false), surf: 'wood', detail: .3, rough: .75 }),
  psaints: () => mat({ map: ctex('saints.webp', true, wallCol), vertexColors: true, normalMap: ctex('saints_n.webp', false), surf: 'none', rough: .55, alphaTest: .3, uniforms: { uChH: { value: ctex('saints_h.webp', false, [0, 0, 0, 255]) } }, vertexPars: 'attribute float aD; uniform sampler2D uChH;', vertexCode: 'transformed += objectNormal*(textureLod(uChH,uv,0.).r*aD);', colorCode: 'if(diffuseColor.a<.45) discard; diffuseColor.a=1.;' }), psaints2: () => mat({ map: ctex('saints2.webp', true, wallCol), vertexColors: true, normalMap: ctex('saints2_n.webp', false), surf: 'none', rough: .55, alphaTest: .3, uniforms: { uChH: { value: ctex('saints2_h.webp', false, [0, 0, 0, 255]) } }, vertexPars: 'attribute float aD; uniform sampler2D uChH;', vertexCode: 'transformed += objectNormal*(textureLod(uChH,uv,0.).r*aD);', colorCode: 'if(diffuseColor.a<.45) discard; diffuseColor.a=1.;' }),
};
const outM = new Map(), OUTM = k => { if (!outM.has(k)) outM.set(k, OUT[k]()); return outM.get(k); };
const NOCAST = new Set('canvases panels floor mirror sky wax silver saints saints2 istone'.split(' '));   // inward-facing walls and ceilings DO cast: seen from the sun they are the back faces that close the building

// ---------------------------------------------------------------- candle flames
const FV = `attribute vec4 iA; varying vec2 vU; varying float vS; uniform float uTime; void main(){ vU=position.xy; vS=iA.x*7.1+iA.z*3.7+iA.y; vec3 c=(modelMatrix*vec4(iA.xyz,1.)).xyz; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float w=sin(uTime*7.+vS)*.12+sin(uTime*13.+vS*2.)*.06; gl_Position=projectionMatrix*viewMatrix*vec4(c+r*(position.x+w*max(0.,position.y))*iA.w+vec3(0.,position.y*iA.w*1.5,0.),1.); }`;
const FF = `varying vec2 vU; varying float vS; uniform float uTime, uK; void main(){ vec2 p=vU; float y=p.y*.5+.5; float fl=.93+.07*sin(uTime*11.+vS*3.); vec2 q=vec2(p.x, (p.y-.12)*.62/fl); float w=.20*sqrt(clamp(1.-abs(q.y)*1.6,0.,1.))*(1.-.75*smoothstep(-.1,.62,q.y)); float core=smoothstep(w,w*.35,abs(q.x))*smoothstep(-.34,-.22,q.y)*smoothstep(.62,.4,q.y); float g=exp(-dot(p,p)*3.2); vec3 c=mix(vec3(3.,1.35,.32),vec3(4.2,3.1,1.7),smoothstep(-.1,.25,q.y)*smoothstep(w,0.,abs(q.x)))*core+vec3(1.,.42,.1)*g*.42; gl_FragColor=vec4(c*uK*smoothstep(1.,.7,length(p)),1.); }`;
/** [x,y,z,size] teardrop candle flames with their glow: one draw call */
export function candleFlames(a) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = a.length; g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a.flat()), 4)); const b = new THREE.Box3(); for (const p of a) b.expandByPoint(new THREE.Vector3(p[0], p[1], p[2])); b.expandByScalar(.6); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uTime: U.time, uK: { value: 1 } }, vertexShader: FV, fragmentShader: FF })); m.renderOrder = 6; m.name = 'candles'; return m;
}

// ---------------------------------------------------------------- geometry
class B { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.d = null; } }
const _v = new THREE.Vector3(), _m = new THREE.Matrix3();
const V0 = { arab: [0, .5], rinceau: [.505, .715], egg: [.722, .818], rope: [.822, .908], plain: [.93, .985] };
export class Kit {
  constructor(seed = 1) { this.b = new Map(); this.st = [new THREE.Matrix4()]; this.r = rng(seed * 7919 + 3); this.cols = []; this.anch = {}; this.fl = []; this.L = new RoomLight(); this.extra = []; this.shade = null; }
  get m() { return this.st[this.st.length - 1]; }
  at(x, y, z, rot, fn) { const e = Array.isArray(rot) ? new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ') : new THREE.Euler(0, rot || 0, 0); this.st.push(this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z))); try { fn(this); } finally { this.st.pop(); } return this; }
  w(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.m); return [v.x, v.y, v.z]; }
  yaw() { const e = this.m.elements; return Math.atan2(e[8], e[10]); }
  mark(n, x, y, z, more) { const [a, b, c] = this.w(x, y, z), p = { x: a, y: b, z: c, ...more }; if (more?.yaw != null) p.yaw = more.yaw + this.yaw(); const o = this.anch[n]; this.anch[n] = o ? [].concat(o, p) : p; }
  col(o) { const [x, y, z] = this.w(o.x || 0, o.y || 0, o.z || 0); this.cols.push({ type: 'box', ...o, x, y, z, ry: (o.ry || 0) + this.yaw() }); }
  cyl(x, z, r, h, o = {}) { const [a, b, c] = this.w(x, o.y || 0, z); this.cols.push({ type: 'cyl', r, h, ...o, x: a, y: b, z: c }); }
  candle(x, y, z, s = .09) { this.fl.push([...this.w(x, y, z), s]); }
  bk(k) { let b = this.b.get(k); if (!b) this.b.set(k, b = new B()); return b; }
  vtx(b, p, n, u, c) { _v.set(p[0], p[1], p[2]).applyMatrix4(this.m); const s = this.shade ? this.shade(p, n) : 1; b.p.push(_v.x, _v.y, _v.z); _v.set(n[0], n[1], n[2]).applyMatrix3(_m.setFromMatrix4(this.m)).normalize(); b.n.push(_v.x, _v.y, _v.z); b.u.push(u[0], u[1]); b.c.push(c[0] * s, c[1] * s, c[2] * s); }
  tri(k, P, N, Q, Cc) { const b = this.bk(k); for (let i = 0; i < 3; i++) this.vtx(b, P[i], N[i], Q[i], Cc[i]); }
  /** planar polygon, counter-clockwise seen from outside. uv: array | fn(p,n) | none (metres). c: rgb | fn(p,n) */
  face(k, P, c = [1, 1, 1], uv = null, n = null) {
    n ||= norm(cross(sub(P[1], P[0]), sub(P[P.length - 1], P[0]))); if (!(Math.hypot(...n) > .5)) n = norm(cross(sub(P[2], P[1]), sub(P[0], P[1]))); const f = typeof c === 'function', q = P.map(p => f ? c(p, n) : c), t = typeof uv === 'function' ? P.map(p => uv(p, n)) : uv || P.map(p => this.muv(p, n));
    for (let i = 1; i < P.length - 1; i++) this.tri(k, [P[0], P[i], P[i + 1]], [n, n, n], [t[0], t[i], t[i + 1]], [q[0], q[i], q[i + 1]]);
  }
  muv(p, n) { if (Math.abs(n[1]) > .75) return [p[0] / 2, p[2] / 2]; const h = Math.hypot(n[0], n[2]); return [(p[0] * n[2] - p[2] * n[0]) / h / 2, p[1] / 2]; }
  /** grid surface f(u,v)->[x,y,z]; normals by differences. uv(u,v), c rgb | fn(u,v,p) */
  grid(k, nu, nv, f, { c = [1, 1, 1], uv = null, flip = false, wrap = false, d = null, n: nf = null } = {}) {
    const P = [], N = [], Q = [], Cc = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); let n; if (nf) n = nf(u, v); else { const a = f(wrap ? u - e : Math.max(0, u - e), v), b = f(wrap ? u + e : Math.min(1, u + e), v), q = f(u, Math.max(0, v - e)), r = f(u, Math.min(1, v + e)); n = norm(cross(sub(b, a), sub(r, q))); if (flip) n = n.map(x => -x); } P.push(p); N.push(n); Q.push(uv ? uv(u, v, p) : this.muv(p, n)); Cc.push(typeof c === 'function' ? c(u, v, p) : c); }
    const w = nu + 1, b = this.bk(k); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, q = flip ? [a, a + w, a + w + 1, a, a + w + 1, a + 1] : [a, a + 1, a + w + 1, a, a + w + 1, a + w]; for (const t of q) this.vtx(b, P[t], N[t], Q[t], Cc[t]); } if (d != null) { b.d ||= []; while (b.d.length < b.p.length / 3) b.d.push(d); }
  }
  /** box centred on x,z standing on y. o.strip: ornament strip wrapped round the sides; o.b bevel */
  box(k, w, h, d, x, y, z, c = [1, 1, 1], o = {}) {
    const X = w / 2, Z = d / 2, b = Math.min(o.b || 0, w / 3, d / 3, h / 3), sv = V0[o.strip || (k === 'orn' || k === 'silver' ? 'plain' : '')], us = sv ? (sv[1] - sv[0]) / h : 0;
    this.at(x, y, z, o.ry || 0, q => {
      const side = (P, L) => q.face(k, P, c, sv ? [[0, sv[0]], [L * us, sv[0]], [L * us, sv[1]], [0, sv[1]]] : null), x0 = -X + b, x1 = X - b, z0 = -Z + b, z1 = Z - b, pl = sv ? p => [p[0] * .5 + p[2] * .13, lerp(...V0.plain, clamp(p[2] / d + .5))] : null;
      side([[x0, b, Z], [x1, b, Z], [x1, h - b, Z], [x0, h - b, Z]], w); side([[X, b, z1], [X, b, z0], [X, h - b, z0], [X, h - b, z1]], d); side([[x1, b, -Z], [x0, b, -Z], [x0, h - b, -Z], [x1, h - b, -Z]], w); side([[-X, b, z0], [-X, b, z1], [-X, h - b, z1], [-X, h - b, z0]], d); if (!o.notop) q.face(k, [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], c, pl); if (o.bot) q.face(k, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], c, pl);
      if (b) { const t = (P, n) => q.face(k, P, c, sv ? P.map(p => [p[0] * .5, .95]) : null, norm(n)); t([[x0, h - b, Z], [x1, h - b, Z], [x1, h, z1], [x0, h, z1]], [0, 1, 1]); t([[X, h - b, z1], [X, h - b, z0], [x1, h, z0], [x1, h, z1]], [1, 1, 0]); t([[x1, h - b, -Z], [x0, h - b, -Z], [x0, h, z0], [x1, h, z0]], [0, 1, -1]); t([[-X, h - b, z0], [-X, h - b, z1], [x0, h, z1], [x0, h, z0]], [-1, 1, 0]); t([[x1, b, Z], [X, b, z1], [X, h - b, z1], [x1, h - b, Z]], [1, 0, 1]); t([[X, b, z0], [x1, b, -Z], [x1, h - b, -Z], [X, h - b, z0]], [1, 0, -1]); t([[x0, b, -Z], [-X, b, z0], [-X, h - b, z0], [x0, h - b, -Z]], [-1, 0, -1]); t([[-X, b, z1], [x0, b, Z], [x0, h - b, Z], [-X, h - b, z1]], [-1, 0, 1]); }
    }); if (o.col) this.col({ x, y, z, w, h, d, ry: o.ry || 0, ...(o.col === true ? {} : o.col) });
  }
  /** solid of revolution. prof: [[r,y],...] bottom to top. strip: ornament along its height */
  lathe(k, prof, x, y, z, c = [1, 1, 1], { seg = 16, strip = null, rep = 3, a0 = 0, a1 = 2 * PI } = {}) {
    const n = prof.length - 1, sv = V0[strip || (k === 'orn' || k === 'silver' ? 'plain' : '')], H = prof[n][1] - prof[0][1] || 1, nr = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n, i + 1)], l = Math.hypot(b[1] - a[1], a[0] - b[0]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), b = this.bk(k);
    this.at(x, y, z, 0, q => { for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const P = [], N = [], Q = []; for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const t = (i + di) / seg, a = lerp(a0, a1, t), [r, yy] = prof[j + dj], [nx, ny] = nr[j + dj]; P.push([S(a) * r, yy, K(a) * r]); N.push([S(a) * nx, ny, K(a) * nx]); Q.push(sv ? [t * rep, lerp(sv[0], sv[1], clamp((yy - prof[0][1]) / H))] : [t * r * 3, yy / 2]); } for (const t of [0, 1, 2, 0, 2, 3]) q.vtx(b, P[t], N[t], Q[t], typeof c === 'function' ? c(P[t]) : c); } });
  }
  /** tube along points; r number | fn(t) */
  tube(k, pts, r, c = [1, 1, 1], { seg = 8, strip = null, rep = 1, cap = false } = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .5), n = pts.length - 1, L = cv.getLength(), sv = V0[strip || (k === 'orn' || k === 'silver' ? 'plain' : '')], R = typeof r === 'function' ? r : () => r, fr = []; let up = new THREE.Vector3(.01, .02, 1).normalize(); for (let i = 0; i <= n; i++) { const t = i / n, T_ = new THREE.Vector3(...pts[Math.min(n, i + 1)]).sub(new THREE.Vector3(...pts[Math.max(0, i - 1)])).normalize(), s = new THREE.Vector3().crossVectors(up, T_); if (s.lengthSq() < .01) s.crossVectors(new THREE.Vector3(1, 0, 0), T_); s.normalize(); up = new THREE.Vector3().crossVectors(T_, s); fr.push([s, up.clone()]); }
    const b = this.bk(k); for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const P = [], N = [], Q = []; for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const a = (i + di) / seg * 2 * PI, t = (j + dj) / n, [s, u] = fr[j + dj], q = R(t), o = pts[j + dj], nn = [s.x * K(a) + u.x * S(a), s.y * K(a) + u.y * S(a), s.z * K(a) + u.z * S(a)]; P.push([o[0] + nn[0] * q, o[1] + nn[1] * q, o[2] + nn[2] * q]); N.push(nn); const v = (i + di) / seg; Q.push(sv ? [t * L * rep, lerp(sv[0], sv[1], 1 - Math.abs(v * 2 - 1))] : [v, t * L / 2]); } for (const t of [0, 1, 2, 0, 2, 3]) this.vtx(b, P[t], N[t], Q[t], typeof c === 'function' ? c(P[t], j / n) : c); }
  }
  /** moulding swept round a closed or open path in the xy plane (or any plane: dirs). path [[x,y]..], prof [[out, z, v]..] with v = ornament v */
  mold(k, path, prof, c = [1, 1, 1], { closed = true, z = 0, us = 1 } = {}) {
    const n = path.length, O = []; let L = [0]; for (let i = 0; i < n; i++) { const p = path[i], a = closed || i ? path[(i + n - 1) % n] : null, b = closed || i < n - 1 ? path[(i + 1) % n] : null, d1 = a ? norm([p[0] - a[0], p[1] - a[1], 0]) : null, d2 = b ? norm([b[0] - p[0], b[1] - p[1], 0]) : null, n1 = d1 && [d1[1], -d1[0]], n2 = d2 && [d2[1], -d2[0]]; let m = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : n1 || n2; if (n1 && n2) { const l = Math.hypot(...m) || 1, k_ = 1 / Math.max(.35, (m[0] * n1[0] + m[1] * n1[1]) / l); m = [m[0] / l * k_, m[1] / l * k_]; } O.push(m); if (i) L.push(L[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])); } if (closed) L.push(L[n - 1] + Math.hypot(path[0][0] - path[n - 1][0], path[0][1] - path[n - 1][1]));
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = path[i], b = path[(i + 1) % n], oa = O[i], ob = O[(i + 1) % n]; for (let j = 0; j < prof.length - 1; j++) { const [p0, z0, v0] = prof[j], [p1, z1, v1] = prof[j + 1], P = [[a[0] + oa[0] * p0, a[1] + oa[1] * p0, z + z0], [a[0] + oa[0] * p1, a[1] + oa[1] * p1, z + z1], [b[0] + ob[0] * p1, b[1] + ob[1] * p1, z + z1], [b[0] + ob[0] * p0, b[1] + ob[1] * p0, z + z0]]; this.face(k, P, c, [[L[i] * us, v0], [L[i] * us, v1], [L[i + 1] * us, v1], [L[i + 1] * us, v0]]); } }
  }
  /** wall rectangle with rectangular holes. map(u,v)->[x,y,z] in metres, uv(u,v) */
  holed(k, U0, U1, V0_, V1, holes, map, { uv = null, c = [1, 1, 1], cell = 1.3, flip = false } = {}) {
    const cut = (a, b, xs) => { const s = [...new Set([a, b, ...xs.filter(x => x > a && x < b)].map(x => +x.toFixed(4)))].sort((p, q) => p - q), o = [s[0]]; for (let i = 1; i < s.length; i++) { const n = Math.ceil((s[i] - s[i - 1]) / cell - 1e-6); for (let j = 1; j <= n; j++) o.push(lerp(s[i - 1], s[i], j / n)); } return o; }, xs = cut(U0, U1, holes.flatMap(h => [h[0], h[2]])), ys = cut(V0_, V1, holes.flatMap(h => [h[1], h[3]]));
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue; let q = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]; if (flip) q = [q[1], q[0], q[3], q[2]]; this.face(k, q.map(p => map(...p)), typeof c === 'function' ? q.map(p => c(...p)) && ((p, n) => c(p, n)) : c, uv ? q.map(p => uv(...p)) : null); }
  }
  /** wall plate with a round- or pointed-headed opening: fills rect minus arch. Local xy plane at z, facing +z. pointed: 0 semicircle .. 1 */
  archPlate(k, x0, x1, y0, y1, cx, w, spring, { z = 0, c = [1, 1, 1], uv = null, pointed = 0, flip = false, seg = 16, below = true } = {}) {
    const A = this.arc(cx, w, spring, pointed, seg), F = (P) => this.face(k, (flip ? P.slice().reverse() : P).map(p => [p[0], p[1], z]), c, uv ? (flip ? P.slice().reverse() : P).map(p => uv(...p)) : null), top = y1; if (below) { F([[x0, y0], [cx - w / 2, y0], [cx - w / 2, spring], [x0, spring]]); F([[cx + w / 2, y0], [x1, y0], [x1, spring], [cx + w / 2, spring]]); }
    const n = A.length - 1; for (let i = 0; i < n; i++) { const a = A[i], b = A[i + 1]; F([a, b, [b[0], top], [a[0], top]].filter((p, j, q) => j === 0 || Math.hypot(p[0] - q[j - 1][0], p[1] - q[j - 1][1]) > 1e-4)); } F([[x0, spring], [cx - w / 2, spring], [cx - w / 2, top], [x0, top]]); F([[cx + w / 2, spring], [x1, spring], [x1, top], [cx + w / 2, top]]);
  }
  /** points of the arch curve from left springing to right */
  arc(cx, w, y, pointed = 0, seg = 16) { const r = w / 2; if (!pointed) return Array.from({ length: seg + 1 }, (_, i) => { const a = PI - i / seg * PI; return [cx + K(a) * r, y + S(a) * r]; }); const R = r * (1 + pointed), e = R - r, top = Math.acos(e / R), o = [], h = seg / 2; for (let i = 0; i <= h; i++) { const a = PI - top * i / h; o.push([cx + e + K(a) * R, y + S(a) * R]); } for (let i = 1; i <= h; i++) { const a = top * (1 - i / h); o.push([cx - e + K(a) * R, y + S(a) * R]); } return o; }
  /** soffit of an arch (and its jambs) running from z0 to z1. w1: width at z1 for splays */
  reveal(k, cx, w, y0, spring, z0, z1, { c = [1, 1, 1], uv = null, pointed = 0, seg = 16, k1 = 1, out = false } = {}) {
    const A = [[cx - w / 2, y0], ...this.arc(cx, w, spring, pointed, seg), [cx + w / 2, y0]]; let L = 0; for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = p => [cx + (p[0] - cx) * k1, y0 + (p[1] - y0) * (1 + (k1 - 1) * .5)], a1 = e(a), b1 = e(b); let P = [[a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0], [a[0], a[1], z0]]; if (k1 !== 1) P = [[a1[0], a1[1], z1], [b1[0], b1[1], z1], [b[0], b[1], z0], [a[0], a[1], z0]]; let q = uv ? [uv(L, 1), uv(L + l, 1), uv(L + l, 0), uv(L, 0)] : null; if (out) { P.reverse(); q?.reverse(); } this.face(k, P, c, q); L += l; }
  }
  /** picture from an atlas on a quad: centre x,y in the local xy plane, width w (height follows), crop keeps the middle */
  pic(name, x, y, z, w, h = null, pre = '', c = [1, 1, 1]) { const [a, u0, v0, u1, v1, asp] = PICS[name]; h ??= w / asp; let U0 = u0, U1 = u1, W0 = v0, W1 = v1; const q = w / h; if (q < asp) { const k = (1 - q / asp) / 2; U0 = lerp(u0, u1, k); U1 = lerp(u0, u1, 1 - k); } else { const k = (1 - asp / q) / 2; W0 = lerp(v0, v1, k); W1 = lerp(v0, v1, 1 - k); } const X = w / 2, Y = h / 2; this.face(pre ? { canvases: 'pcanvas', panels: 'ppanel', cloth: 'pcloth' }[a] : a, [[x - X, y - Y, z], [x + X, y - Y, z], [x + X, y + Y, z], [x - X, y + Y, z]], c, [[U0, W0], [U1, W0], [U1, W1], [U0, W1]]); return h; }
  /** polychrome figure: a displaced relief cut out of its photograph, standing on y. h height, d relief depth */
  saint(name, x, y, z, h, d = .28, pre = '', c = [1, 1, 1]) { const [a, u0, v0, u1, v1, asp] = PICS[name], w = h * asp, nu = Math.max(10, Math.round(22 * Math.min(1.4, asp * 1.6))), nv = 34; this.grid((pre ? 'p' : '') + a, nu, nv, (u, v) => [x + (u - .5) * w, y + v * h, z], { c, uv: (u, v) => [lerp(u0, u1, u), lerp(v0, v1, v)], d: d * h, n: () => [0, 0, 1] }); }
  /** carved gilt frame round an opening w x h centred at x,y */
  frame(x, y, z, w, h, fw = .18, d = .09, k = 'orn', strip = 'rinceau', c = [1, 1, 1]) { const X = w / 2, Y = h / 2, s = V0[strip], e = V0.egg, r = V0.rope; this.mold(k, [[x - X, y - Y], [x + X, y - Y], [x + X, y + Y], [x - X, y + Y]], [[-.01, .0, e[0]], [fw * .16, d * .55, e[1]], [fw * .2, d * .42, s[0]], [fw * .8, d * .8, s[1]], [fw * .84, d, r[0]], [fw, d * .8, r[1]], [fw * 1.02, 0, r[1]]], c, { z, us: (s[1] - s[0]) / (fw * .6) }); }
  build(name = 'church') {
    const g = new THREE.Group(); g.name = name; let tris = 0; const L = this.L;
    for (const [k, b] of this.b) { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (b.d) ge.setAttribute('aD', new THREE.Float32BufferAttribute(b.d, 1)); tris += b.p.length / 9; const ins = !OUT[k], m = new THREE.Mesh(ge, ins ? make(k, L) : OUTM(k)); m.name = k; m.castShadow = !NOCAST.has(k); m.receiveShadow = true; if (ins) m.onBeforeRender = () => L.sync(m); g.add(m); }
    if (this.fl.length) { const f = candleFlames(this.fl); g.add(f); g.userData.flames = f; } for (const e of this.extra) g.add(e); Object.assign(g.userData, { colliders: this.cols, anchors: this.anch, fires: this.fl.filter((_, i) => i % 6 === 0).map(f => ({ x: f[0], y: f[1], z: f[2], s: f[3] })), tris, room: L });
    /** day: window light multiplier (auto-dims at night unless auto:false); candle 0..2; tint rgb of the daylight; amb bounce */
    g.userData.setLight = (o = {}) => { for (const k of ['day', 'candle', 'tint', 'amb', 'auto']) if (o[k] !== undefined) L[k] = o[k]; if (g.userData.flames) { g.userData.flames.material.uniforms.uK.value = Math.min(1, L.candle * 1.2); g.userData.flames.visible = L.candle > .01; } }; return g;
  }
}
export { V0 as STRIP };
