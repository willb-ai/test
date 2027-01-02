// RESCATE staging kit: stage wrapper (each stage is its own day: black, date, play, black), small verbs, the sky objects
// (eclipsed moon, comet), the signing of the paper. Owner: level rescate.
import * as THREE from 'three';
import { noise2 } from '../core/noise.js';
import { G, clamp, lerp, smooth } from '../core/ctx.js';
import { PRESETS } from '../render/sky.js';
import { createPlayer } from '../game/player.js';
import { disposeTree } from '../core/level.js';
import { SCRIPT, INTERLUDES, reply } from '../data/script/index.js';
import { W, FL } from './rescate_world.js';

export const S = SCRIPT.rescate, PI = Math.PI, V3 = THREE.Vector3;
const R = PRESETS.rescate, NIGHT = PRESETS.cajamarca_night || R;
/** the level's skies: gold in darkness, emerald in the shade */
export const SK = {
  dusk: R,
  late: { ...R, time: 16.4, sunEl: 24 },
  morning: { ...R, time: 8.4, sunEl: 22, dust: .35 },
  noon: { ...R, time: 12.4, sunEl: 66, dust: .3, sunI: 1.25 },
  rain: { ...R, time: 17.2, sunEl: 9, weather: 'rain', cloud: .92, sunI: .5, ambI: .8 },
  night: { ...NIGHT, grade: 'rescate', time: 22.5, moonEl: 34, starShift: 3.6, ambSky: '#1c5a58', ambGround: '#2a1c0c', horizon: '#1c4a44', glow: '#3a7a60', ambI: .9 },
  stars: { ...NIGHT, grade: 'rescate', time: 0.5, moon: 0, moonEl: -20, starShift: 14, stars: 1.6, ambSky: '#16485a', ambGround: '#22180c', ambI: .75, cloud: .05 },
  eclipse: { ...NIGHT, grade: 'rescate', time: 4.4, moon: 0, moonEl: -20, starShift: 6.5, stars: 1.5, ambSky: '#3a2420', ambGround: '#2a140c', horizon: '#3a1c14', glow: '#5a2a1c', ambI: .85, cloud: .1 },
  coast: { ...R, time: 16.8, sunEl: 13, sunAz: 318, zenith: '#0a3a3c', mid: '#3a8a70', horizon: '#ffb040', glow: '#ffd060', aerial: '#c89a50', ambSky: '#4a9a88', ambGround: '#a86a2a', ambI: .8, sunI: 1.3, dust: .7, dustH: 30, fogNear: 60, fogFar: 2600, sunSize: 2, cloud: .2 },
  sunset: { ...R, time: 18.1, sunEl: 4, sunI: .9, ambI: .6, dust: .8, stars: .1 },
  moonrise: { ...NIGHT, grade: 'rescate', time: 18.9, moon: 0, moonEl: -20, starShift: 20.8, stars: .8, ambSky: '#2a4a48', ambGround: '#2a1a0c', horizon: '#5a3a1c', glow: '#7a4a20', ambI: .9, cloud: .15 },
};
export const st = () => G.L.state;
let FX = [], OFF = [];
export const fire = (x, y, z, o = {}) => { try { const f = G.fx.fire(new V3(x, y, z), { size: .4, light: 1, smoke: 0, sparks: .3, ...o }); FX.push(f); return f; } catch (e) { return null; } };
export const keep = h => { if (h) FX.push(h); return h; };
/** per-frame callback that dies with the stage */
export const tick = (L, fn) => { const off = L.tick(fn); OFF.push(off); return off; };
function wipe(L) {
  for (const a of [...G.actors]) if (a !== G.player && a !== G.player?.horse) a.remove(); disposeTree(L.dyn); L.dyn.clear(); G.crowd?.clear();
  for (const f of FX) { try { (f.remove || f.stop || f.dispose)?.call(f, true); } catch (e) { } } FX = []; for (const o of OFF) o(); OFF = []; L.interacts.length = 0; L.objective('', null); G.ui.counter?.('resc', null); skyObj(null); signOff(); nativeTongue(false);
}
/**
 * One day of the captivity. o: {at:[x,z,yaw], cast, mounted, sky, fill, line, forges, music, amb, date, setup(L), run(L)}
 */
export function stage(id, o) {
  return {
    id,
    async enter(L, { fresh }) {
      if (fresh) {
        FX = []; OFF = []; skyObj(null); signOff();
        // These live on the shared sky and HUD, outside the stage's scene tree.
        L.subs.push(() => { skyObj(null); signOff(); nativeTongue(false); });
      } else wipe(L);
      const cast = o.cast || 'pizarro_gala', [x, z, yaw] = o.at; let p = G.player;
      if (p && (p.spec?.cast !== cast || !!p.mounted !== !!o.mounted)) { try { p.horse?.remove?.(); } catch (e) { } p.remove(); G.player = p = null; }
      const y = o.y ?? (z < 400 ? FL : undefined);
      if (!p) p = createPlayer({ cast, x, z, yaw, y, mounted: !!o.mounted }); else { unseat(); p.place(x, z, yaw, y); }
      p.canLock = false; p.canAim = false; p.autoSheathe = true; try { p.sheathe?.(true); } catch (e) { }
      G.sky.set({ reset: true, ...(o.sky || SK.dusk) }); W.setFill(o.fill ?? 0); W.showLine(o.line !== false); W.setForges(!!o.forges);
      G.audio.music(o.music === undefined ? 'ransom' : o.music, { fade: 3 }); G.audio.ambience(o.amb || 'court');
      await o.setup?.(L); p.resetCamera?.(yaw);
    },
    async run(L) {
      if (o.intro && !st().intro) { st().intro = true; G.ui.fade(true, 0); await L.guard(G.ui.interlude(INTERLUDES.rescate)); await L.guard(G.ui.chapter(G.level.meta)); }
      G.ui.fade(false, 1.4); if (o.date) caption(o.date); await o.run(L); G.ui.setObjective('', ''); G.ui.marker(null); await L.fade(true, 1.3);
    },
  };
}
// ---------------------------------------------------------------- small verbs
export const caption = t => G.ui.toast(t, { dur: 6.5, kind: 'date' });
export const N = (L, id, cast, x, z, yaw = 0, o = {}) => L.ensure(id, { cast, x, z, yaw, ...o, y: o.y ?? (z < 400 ? FL : undefined) });
export const sit = a => { try { a.anim?.setStance?.('sit'); } catch (e) { } return a; };
export const stance = (a, s) => { try { a.anim?.setStance?.(s); } catch (e) { } return a; };
export function seat(x, z, yaw) { const p = G.player; p.place(x, z, yaw, z < 400 ? FL : undefined); p.freeze?.(true); p.restStance = 'sit'; stance(p, 'sit'); p.resetCamera?.(yaw); }
export function unseat() { const p = G.player; if (!p) return; p.restStance = null; stance(p, 'relaxed'); p.freeze?.(false); }
export const beat = (L, k, a = 0, b = 99) => L.say(...(S[k] || []).slice(a, b));
export async function ask(L, id) { const pick = await L.choice(S.choices[id]); await L.say(...reply(S, id, pick)); return pick; }
/** objective + wait until the player uses the target */
export async function use(L, text, target, label, r = 2.3) { L.objective(text, target); await L.useOnce(target, label, { r }); }
/** objective + wait until the player stands there */
export async function go(L, text, x, z, r = 2.5) { L.objective(text, { x, y: G.world.groundY(x, z), z }); await L.reach(x, z, r); }
/** something the player may do or not; returns handle. done flags land in st().opt */
export function optional(L, key, target, label, fn, r = 2.2) { return L.interact(target, label, async () => { (st().opt ||= {})[key] = true; await fn(); }, { r, once: true }); }
/** a talk with the camera on the speakers; the player is given back after */
export async function scene(L, shot, fn) { L.cutscene(true); try { shot?.(); await fn(); } finally { L.cutscene(false); } }
export const two = (a, b, o) => () => { G.director.twoShot(a, b, { dur: 14, dist: 3.2, ...o }); };
export const close = (a, o) => () => { G.director.closeup(a, { dur: 12, dist: 1.5, push: .2, ...o }); };
export const shot = o => () => { G.director.shot({ dur: 10, fov: 40, ...o }); };
export const anim = (a, clip, o) => { try { return a.play?.(clip, o) || a.playRaw?.(clip, o); } catch (e) { return null; } };
export const pAnim = (clip, o) => { try { return G.player.playRaw(clip, o); } catch (e) { return null; } };
export const vista = (o, hold = 6) => { try { return G.player.setCameraMode('vista', { hold, ease: 2, ...o }); } catch (e) { return null; } };
export const follow = () => { try { G.player.setCameraMode('follow'); } catch (e) { } };
export const sfx = (id, o) => G.audio.sfx(id, o);
export const bark = (who, text, dur) => G.ui.bark(who, text, dur);
/** lines in his own tongue: a second colour, italic. The Spaniards on screen do not react. */
let styleEl = null;
export function nativeTongue(on) {
  if (typeof document === 'undefined') return; if (on && !styleEl) { styleEl = document.createElement('style'); styleEl.textContent = '#ui.tongue .dlg-text{font-style:italic;color:#9fe8c4}#ui.tongue .dlg-name::after{content:"  (in his own tongue)";font:italic 400 .55em var(--body);opacity:.7}'; document.head.append(styleEl); }
  (G.ui.el || document.getElementById('ui'))?.classList?.toggle('tongue', !!on);
}
// ---------------------------------------------------------------- things in the sky: the moon in the earth's shadow, the comet
let sky = null;
const dirOf = (az, el) => { const a = az * PI / 180, e = el * PI / 180; return new V3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
function disc(draw, size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// Resolve maria and highland relief once, rather than sampling noise in the sky pass.
const moonTex = () => disc((g, s) => {
  const img = g.createImageData(s, s), data = img.data;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const x = 2 * (i + .5) / s - 1, y = 2 * (j + .5) / s - 1, r = Math.hypot(x, y);
    if (r >= .985) continue;
    const z = Math.sqrt(1 - r * r);
    const grain = noise2(25*x, 25*y, 8) * .6 + noise2(72*x, 72*y, 2) * .4;
    const relief = noise2(3*x, 3*y, 9) + .45 * noise2(9*x, 9*y, 3) + .23 * grain;
    const maria = smooth(-.2, .22, relief - .38*y - .12);
    const v = (228 - 70*maria + 28*grain) * (.6 + .43*z - .07*y);
    const k = 4 * (j * s + i);
    data[k] = data[k+1] = data[k+2] = v;
    data[k+3] = 255 * (1 - smooth(.965, .985, r));
  }
  g.putImageData(img, 0, 0);
});

// The umbra is wider than the moon. Its curved edge enters on one side,
// covers the disc in copper, then leaves on the other after the dialogue.
function eclipseShadow(material) {
  const phase = { value: -1 };
  material.onBeforeCompile = shader => {
    shader.uniforms.uPhase = phase;
    shader.fragmentShader = 'uniform float uPhase;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p = vMapUv * 2. - 1.;
      float d = length(p - vec2(uPhase * 4.2, .83 + uPhase * .45));
      float light = smoothstep(2.35, 2.95, d);
      vec3 copper = mix(vec3(.069, .008, .003), vec3(.52, .081, .019), smoothstep(.18, 2.68, d));
      diffuseColor.rgb *= mix(copper, vec3(1.42, 1.36, 1.21), light);
    `);
  };
  return v => { phase.value = v; };
}

// Bake the light once on the cut to July. A tiny hot core, a broad curved
// veil of dust and a much fainter straight strand. Stars show through both.
function cometTex() {
  const w = 384, h = 160, pixels = new Uint8Array(w * h * 4);
  const fall = x => Math.exp(-x * x);
  for (let i = 0; i < w; i++) {
    const x = (i + .5) / w - .2, t = Math.max(0, x);
    const light = smooth(-.012, .018, x) * Math.exp(-4.2 * t) * (1 - smooth(.47, .78, t));
    const width = .008 + .115 * t, bend = .22 * t * t;
    if (!light && x < -.13) continue;
    for (let j = 0; j < h; j++) {
      const y = (j + .5 - h / 2) / w, d2 = x * x + y * y;
      if (d2 > .016 && (y < -bend - 2.5 * width || y > 2.5 * width)) continue;
      const nucleus = Math.exp(-d2 / .000046);
      const haze = .35 * Math.exp(-d2 / .00054) + .10 * Math.exp(-d2 / .0038);
      const v = (y + bend) / width;
      const dust = light * (.35 * fall(v) + .12 * fall((v + .68) * 3) + .08 * fall((v - .33) * 5));
      const thread = light * .19 * fall((y - .092 * t) / (.004 + .013 * t));
      const warm = haze + dust, k = 4 * (j * w + i);
      // Encode intensity in alpha to preserve the dim outer wisps in RGBA8.
      const r = nucleus + warm + .55 * thread, g = .94 * nucleus + .46 * warm + .78 * thread, b = .76 * nucleus + .16 * warm + thread;
      const peak = Math.max(r, g, b);
      if (peak < .002) continue;
      pixels[k] = 255 * r / peak; pixels[k + 1] = 255 * g / peak;
      pixels[k + 2] = 255 * b / peak; pixels[k + 3] = Math.round(255 * Math.min(1, peak));
    }
  }
  const map = new THREE.DataTexture(pixels, w, h);
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}
/**
 * skyObj({kind:'moon'|'comet', az, el, size(deg), color}) puts one thing in the sky; skyObj(null) removes it. returns {mesh, color(hex, k), set({az,el})}
 * A real eclipse: the moon goes the colour of a scab, it is not hidden. Nothing here is supernatural.
 */
export function skyObj(o) {
  if (sky) { G.scene.remove(sky.mesh); sky.mesh.material.map?.dispose(); sky.mesh.material.dispose(); sky.mesh.geometry.dispose(); sky.off?.(); sky = null; } if (!o) return null;
  const comet = o.kind === 'comet', D = 1500, rad = Math.tan((o.size || 2.2) * PI / 360) * D * 2;
  const geom = new THREE.PlaneGeometry(comet ? rad * 2.4 : rad, rad);
  if (comet) geom.translate(rad * 2.4 * .3, 0, 0); // pivot on the nucleus
  const m = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
    map: comet ? cometTex() : moonTex(), transparent: true, depthWrite: false, fog: false,
    toneMapped: false, blending: comet ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  m.renderOrder = -5; m.frustumCulled = false; m.name = 'skyObj'; G.scene.add(m); const d = dirOf(o.az, o.el), h = { mesh: m, dir: d, k: o.k ?? 1 };
  h.color = (hex, k = 1) => { m.material.color.set(hex).multiplyScalar(k); }; h.set = q => { h.dir.copy(dirOf(q.az, q.el)); }; h.color(o.color || '#ffffff', h.k);
  if (o.eclipse) h.phase = eclipseShadow(m.material);
  h.off = G.L.tick(() => {
    m.position.copy(G.camera.position).addScaledVector(h.dir, D);
    // Fix the tail against the stars even while the player turns.
    if (comet) { m.lookAt(G.camera.position); m.rotateZ(o.roll ?? .8); }
    else m.quaternion.copy(G.camera.quaternion);
  }); sky = h; return h;
}
// ---------------------------------------------------------------- the paper: two flourishes and a space
let paper = null;
export function signOff() { paper?.remove(); paper = null; }
/** He cannot write. He makes his two rubrics; the secretary writes the name between them. Resolves when both strokes are made. */
export async function sign(L) {
  signOff(); const host = G.ui.el || document.getElementById('ui') || document.body; paper = document.createElement('div'); paper.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:40;opacity:0;transition:opacity .8s';
  const c = document.createElement('canvas'); c.width = 900; c.height = 300; c.style.cssText = 'width:min(78vw,900px);height:auto;filter:drop-shadow(0 18px 40px rgba(0,0,0,.7))'; paper.append(c); host.append(paper); requestAnimationFrame(() => { if (paper) paper.style.opacity = 1; });
  const g = c.getContext('2d'), rub = (k, x0) => { const pts = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * PI * 5.2; pts.push([x0 + Math.sin(a) * (58 - 30 * t) + t * 34 * k, 150 + Math.cos(a * .92) * (44 - 8 * t) + t * 46]); } return pts; }, A = rub(1, 170), B = rub(-1, 730);
  const draw = (ka, kb, kn) => {
    g.fillStyle = '#e9d9b4'; g.fillRect(0, 0, 900, 300); g.fillStyle = 'rgba(120,80,30,.09)'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 900, (i * 53) % 300, 60, 2);
    g.fillStyle = 'rgba(60,40,20,.55)'; g.font = 'italic 19px serif'; for (let i = 0; i < 4; i++) g.fillText('~ ~~~ ~~ ~~~~ ~ ~~~ ~~ ~~~~~ ~~ ~ ~~~ ~~~~ ~~ ~~~ ~ ~~~~ ~~ ~~~ ~ ~~ ~~~~ ~~~ ~ ~~'.slice(i * 3), 40, 36 + i * 22);
    g.strokeStyle = '#20140a'; g.lineCap = 'round'; for (const [P, k] of [[A, ka], [B, kb]]) { g.beginPath(); const n = Math.floor(P.length * k); for (let i = 0; i < n; i++) { g.lineWidth = 2.2 + 2.4 * Math.sin(i * .21) ** 2; i ? g.lineTo(P[i][0], P[i][1]) : g.moveTo(P[i][0], P[i][1]); } g.stroke(); }
    if (kn > 0) { g.save(); g.beginPath(); g.rect(250, 100, 400 * kn, 120); g.clip(); g.fillStyle = '#20140a'; g.font = 'italic 44px "Palatino Linotype", Palatino, serif'; g.textAlign = 'center'; g.fillText('Franco piçarro', 450, 176); g.restore(); }
  };
  let ka = 0, kb = 0, kn = 0, phase = 0; draw(0, 0, 0); G.ui.hint?.('{interact}: make your mark', 6); st().press = true;
  await L.until(() => { const dt = G.dt, hit = G.input.pressed('interact') || G.input.pressed('light'); if (G.input.pressed('interact')) G.input.consume('interact');
    if (phase === 0 && hit) { phase = 1; sfx('quill'); } else if (phase === 1) { ka = Math.min(1, ka + dt / 1.3); if (ka >= 1) phase = 2; } else if (phase === 2 && hit) { phase = 3; sfx('quill'); } else if (phase === 3) { kb = Math.min(1, kb + dt / 1.3); if (kb >= 1) { phase = 4; sfx('quill', { rate: 1.3 }); } } else if (phase === 4) { kn = Math.min(1, kn + dt / 2.2); if (kn >= 1) phase = 5; }
    draw(ka, kb, kn); return phase === 5; });
  st().press = false; await L.wait(2.2); if (paper) paper.style.opacity = 0; await L.wait(.8); signOff();
}
// ---------------------------------------------------------------- crowd helpers (the crowd module may still be arriving)
export const crowd = o => { try { return G.crowd.add(o); } catch (e) { console.warn('rescate crowd', e.message); return null; } };
export const pulse = (L, every, fn) => { let t = every * .4; tick(L, dt => { if ((t -= dt) <= 0) { t = every * (.7 + L.rng() * .6); fn(); } }); };
export { FL, W, clamp, lerp };
