// What the eye needs to read a fight: sun on a raised edge before it falls, the path of the blade, the ring a parry leaves in the air, stones with weight.
// All of it is light and dust. No arrows, no icons, no numbers.
import * as THREE from 'three';
import { G, clamp, damp, smooth } from '../core/ctx.js';
import { mat } from '../render/materials.js';
import { createWeapon } from '../chars/weapons.js';
const v = new THREE.Vector3(), w = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
const additive = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false, ...o });
function paint(s, fn) { const c = document.createElement('canvas'); c.width = c.height = s; fn(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glintTex = () => paint(128, (g, s) => { const h = s / 2; let r = g.createRadialGradient(h, h, 0, h, h, h * .34); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(255,255,255,.35)'); r.addColorStop(.4, 'rgba(255,255,255,.05)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); g.globalCompositeOperation = 'lighter'; for (const [x, y] of [[1, .016], [.02, .5]]) { g.save(); g.translate(h, h); g.scale(x, y); r = g.createRadialGradient(0, 0, 0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-h, -h, s, s); g.restore(); } });
const ringTex = () => paint(512, (g, s) => { const h = s / 2; g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = i / 150 * 6.2832, k = .12 + .88 * Math.pow(Math.abs(Math.sin(a * 1.5 + .7) * .6 + Math.sin(a * 2.5 + 2.1) * .4), 1.6); for (const [lw, o] of [[13, .035], [6, .1], [1.7, 1]]) { g.strokeStyle = `rgba(255,255,255,${o * k})`; g.lineWidth = lw; g.beginPath(); g.arc(h, h, h * (.93 + .012 * Math.sin(a * 5)), a, a + .0421); g.stroke(); } } }); // light caught in dust, never a perfect circle
const shadowTex = () => paint(128, (g, s) => { const h = s / 2, r = g.createRadialGradient(h, h, 0, h, h, h); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.5, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });

const H = 14, SUB = 5, N = (H - 1) * SUB + 1; // blade-path: remembered samples, drawn points between them
const crom = (o, p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t, a = -.5 * t3 + t2 - .5 * t, b = 1.5 * t3 - 2.5 * t2 + 1, c = -1.5 * t3 + 2 * t2 + .5 * t, d = .5 * t3 - .5 * t2; return o.set(p0.x * a + p1.x * b + p2.x * c + p3.x * d, p0.y * a + p1.y * b + p2.y * c + p3.y * d, p0.z * a + p1.z * b + p2.z * c + p3.z * d); };
export function createCombatFx() {
  const root = new THREE.Group(); root.name = 'combat-fx'; G.scene.add(root); const glT = glintTex(), rgT = ringTex(), shT = shadowTex(), plane = new THREE.PlaneGeometry(1, 1);
  const sprites = [], swishes = [], shots = [];
  // ---------------------------------------------------------------- billboards: glints and rings, pooled
  function sprite(map) { let s = sprites.find(s => !s.on && s.map === map); if (!s) { const m = new THREE.Mesh(plane, additive({ map })); m.renderOrder = 12; m.frustumCulled = false; root.add(m); sprites.push(s = { m, map }); } s.on = true; s.t = 0; s.roll = 0; s.follow = null; s.flat = false; s.spin = 0; s.m.visible = true; s.m.material.depthTest = true; return s; }
  /** world position of the business end of whatever is in a hand */
  function tip(actor, out, k = 1) { const o = actor.human?.held?.R || actor.human?.held?.L; if (!o) { actor.human?.bones?.handR ? actor.human.bones.handR.getWorldPosition(out) : out.copy(actor.pos).setY(actor.pos.y + 1.4); return out; } o.updateWorldMatrix(true, false); return out.copy(o.userData.tip || Y).multiplyScalar(k).applyMatrix4(o.matrixWorld); }
  const F = {
    root, tip,
    /** the sun finds the edge: pale gold can be answered with steel, ember red cannot */
    glint(actor, { danger = false, dur = 0.34, size = 1 } = {}) { const s = sprite(glT); s.kind = 'glint'; s.dur = dur; s.size = (danger ? 1.45 : 1.2) * size; s.follow = actor; s.r = danger ? [4.2, .62, .1] : [2.6, 2.05, 1.15]; s.spin = 0; return s; },
    /** a parry: one thin circle of light leaving the point of contact */
    parry(pos, k = 1) { for (let i = 0; i < 2; i++) { const s = sprite(rgT); s.kind = 'ring'; s.dur = 0.42 + i * .2; s.size = (1.9 + i * 1.5) * k; s.r = i ? [.5, .4, .24] : [2.6, 2.05, 1.2]; s.roll = Math.random() * 6.28; s.m.position.copy(pos); s.delay = i * .05; } const g = sprite(glT); g.kind = 'pop'; g.dur = .16; g.size = 2.6 * k; g.r = [4, 3.4, 2.3]; g.m.position.copy(pos); G.fx.burst('spark', pos, { n: 22 }); G.fx.ring?.(pos, { color: '#ffe2a0', r: 1.2 * k }); },
    /** steel stopped by wood or steel */
    clash(pos, k = 1) { const g = sprite(glT); g.kind = 'pop'; g.dur = .1; g.size = 1.2 * k; g.r = [2.4, 1.8, 1]; g.m.position.copy(pos); G.fx.burst('spark', pos, { n: 8 }); },
    /** the man is open: a slow circle closing on his breast, gone when the chance is */
    opening(actor, dur) { const s = sprite(rgT); s.kind = 'open'; s.dur = dur; s.size = 1; s.r = [.8, .66, .4]; s.roll = Math.random() * 6.28; s.follow = actor; s.m.material.depthTest = false; return s; },
    hit(pos, dir, heavy) { const g = sprite(glT); g.kind = 'pop'; g.dur = .09; g.size = heavy ? 1.3 : .75; g.r = [1.3, 1.1, .8]; g.m.position.copy(pos); G.fx.burst('dust', pos, { n: heavy ? 9 : 4, dir }); G.fx.burst('blood', pos, { n: heavy ? 5 : 3, dir }); },
    // ---------------------------------------------------------------- the path of the blade
    swish(actor, move, side = 'R') {
      const o = actor.human?.held?.[side]; if (!o || o.userData.dangle) return null; let s = swishes.find(s => !s.on);
      if (!s) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < N - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix); const m = new THREE.Mesh(g, additive({ vertexColors: true })); m.frustumCulled = false; m.renderOrder = 9; root.add(m); swishes.push(s = { m, p: Array.from({ length: H }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 9 })) }); }
      s.on = true; s.o = o; s.live = true; s.n = 0; s.life = move.heavy ? .2 : .14; s.hot = move.unblockable ? [.8, .17, .06] : move.riposte ? [.5, .42, .27] : [.15, .135, .115]; s.m.visible = true; return s;
    },
    // ---------------------------------------------------------------- things in the air
    /** o: {kind:'stone'|'bolt'|'ball'|'bolas'|'spear', from, vel, grav, owner, r, life, test(shot,prev,pos,dt)->bool stop, land(shot,pos,hit)} */
    shot(o) {
      const g = new THREE.Group(); let m; if (o.kind === 'stone') { m = new THREE.Mesh(STONE ||= new THREE.IcosahedronGeometry(.062, 1), mat({ color: '#6d675f', rough: .9 })); } else if (o.kind === 'bolt') { m = new THREE.Mesh(BOLT ||= new THREE.CylinderGeometry(.006, .009, .36, 6).rotateX(Math.PI / 2), mat({ color: '#8a6a44' })); } else if (o.kind === 'ball') m = new THREE.Mesh(BALL ||= new THREE.SphereGeometry(.02, 8, 6), mat({ color: '#33302c' })); else { m = createWeapon(o.kind === 'spear' ? 'javelin' : 'bolas'); }
      m.castShadow = true; g.add(m); const st = new THREE.Mesh(STREAK ||= new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0, 0), additive({ map: glT, opacity: 1 })); st.renderOrder = 10; st.frustumCulled = false; root.add(st); g.position.copy(o.from); root.add(g);
      let sh = null; if (o.kind === 'stone' && o.shadow) { sh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, toneMapped: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4 })); sh.rotation.x = -Math.PI / 2; sh.renderOrder = 3; root.add(sh); }
      const s = { grav: 9.8, r: .12, life: 4, ...o, g, m, st, sh, pos: o.from.clone(), prev: o.from.clone(), vel: o.vel.clone(), t: 0 }; shots.push(s); return s;
    },
    shots,
    clear() { for (const s of sprites) { s.on = false; s.m.visible = false; } for (const s of swishes) { s.on = false; s.m.visible = false; } for (const s of [...shots]) drop(s); },
    update(dt) {
      const cam = G.camera; if (root.parent !== G.scene) G.scene.add(root);
      for (const s of sprites) { if (!s.on) continue; if (s.delay > 0) { s.delay -= dt; s.m.visible = false; continue; } s.m.visible = true; s.t += dt; const k = s.t / s.dur, f = s.follow; if (k >= 1 || (f && (f.removed || (f.dead && s.kind === 'open')))) { s.on = false; s.m.visible = false; continue; }
        let i = 1, sz = s.size; if (s.kind === 'glint') { tip(f, s.m.position, .96); i = Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 1.5; sz *= .35 + .75 * i; } else if (s.kind === 'ring') { const e = 1 - (1 - k) ** 3; sz *= .18 + e * .9; i = (1 - k) ** 1.6; } else if (s.kind === 'pop') { i = 1 - k; sz *= .5 + k * .6; } else if (s.kind === 'open') { const B = f.human?.bones?.chest; B ? B.getWorldPosition(s.m.position) : s.m.position.copy(f.pos).setY(f.pos.y + 1.25); sz = 1.15 - k * .75; i = .9 * smooth(0, .12, k) * (1 - smooth(.85, 1, k)); }
        v.copy(cam.position).sub(s.m.position); const d = v.length(); if (s.kind === 'glint' || s.kind === 'pop') { sz *= clamp(d / 6, .8, 2.6); s.m.position.addScaledVector(v, .12 / Math.max(d, .1)); } s.m.quaternion.copy(cam.quaternion); if (s.roll) s.m.rotateZ(s.roll + s.t * .8); s.m.scale.setScalar(Math.max(.001, sz)); s.m.material.color.setRGB(s.r[0] * i, s.r[1] * i, s.r[2] * i); }
      for (const s of swishes) { if (!s.on) continue; for (const p of s.p) p.t += dt; if (s.live && s.o.parent) { s.o.updateWorldMatrix(true, false); const p = s.p.pop(); const L = s.o.userData.tip?.y || .8; p.b.set(0, L, 0).applyMatrix4(s.o.matrixWorld); p.a.set(0, L * .42, 0).applyMatrix4(s.o.matrixWorld); p.t = 0; if (s.n === 0) for (const z of s.p) { z.a.copy(p.a); z.b.copy(p.b); z.t = 9; } s.p.unshift(p); s.n++; }
        const P = s.m.geometry.attributes.position, C = s.m.geometry.attributes.color, Q = s.p; let any = s.live, end = 0; for (let i = 0; i < H; i++) { if (Q[i].t < s.life) { any = true; end = i; } } const last = Math.min(H - 1, end + 1);
        for (let j = 0; j < N; j++) { const u = Math.min(last, j / SUB), i = Math.min(H - 2, Math.floor(u)), f = u - i, p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(H - 1, i + 2)]; crom(a, p0.a, p1.a, p2.a, p3.a, f); crom(b, p0.b, p1.b, p2.b, p3.b, f); P.setXYZ(j * 2, a.x, a.y, a.z); P.setXYZ(j * 2 + 1, b.x, b.y, b.z); const e = Math.max(0, 1 - (p1.t + (p2.t - p1.t) * f) / s.life), k = e * e * smooth(0, 2, s.n); C.setXYZ(j * 2, 0, 0, 0); C.setXYZ(j * 2 + 1, s.hot[0] * k, s.hot[1] * k, s.hot[2] * k); }
        P.needsUpdate = C.needsUpdate = true; if (!any) { s.on = false; s.m.visible = false; } }
      for (const s of [...shots]) { s.t += dt; s.prev.copy(s.pos); s.vel.y -= s.grav * dt; s.pos.addScaledVector(s.vel, dt); const end = s.test(s, s.prev, s.pos, dt); s.g.position.copy(s.pos); const sp = s.vel.length(); if (s.kind === 'bolas') { s.m.rotation.set(0, 0, 0); s.g.rotation.set(0, s.t * 21, .2); } else if (s.kind === 'spear') { s.g.quaternion.setFromUnitVectors(Z, v.copy(s.vel).multiplyScalar(1 / sp)); } else s.g.quaternion.setFromUnitVectors(Z, v.copy(s.vel).multiplyScalar(1 / sp));
        // streak: a thin sliver of sky along the flight line, always turned to the lens
        const L = clamp(sp * (s.kind === 'ball' ? .05 : .035), .25, 5); v.copy(s.vel).multiplyScalar(1 / sp); w.copy(cam.position).sub(s.pos).normalize(); a.crossVectors(w, v); if (a.lengthSq() > 1e-4) { a.normalize(); b.crossVectors(v, a).normalize(); M.makeBasis(v, a, b); s.st.quaternion.setFromRotationMatrix(M); s.st.position.copy(s.pos).addScaledVector(v, -L * .42); s.st.scale.set(L, s.kind === 'bolas' ? .5 : .26, 1); const c = s.kind === 'ball' ? [5, 2.4, .8] : s.tone || [.5, .46, .4]; s.st.material.color.setRGB(c[0], c[1], c[2]); }
        if (s.sh) { const tt = timeDown(s), x = s.pos.x + s.vel.x * tt, z = s.pos.z + s.vel.z * tt; s.sh.position.set(x, G.world.groundY(x, z, s.pos.y) + .03, z); const k = clamp(1 - tt / 1.3); s.sh.scale.setScalar(1.5 - k * .8); s.sh.material.opacity = .15 + .6 * k; }
        if (end || s.t > s.life) drop(s); }
    },
  };
  let STONE, BOLT, BALL, STREAK; const Z = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4();
  function timeDown(s) { const g = G.world.terrainAt(s.pos.x, s.pos.z), h = s.pos.y - g, vy = s.vel.y; return Math.max(0, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * s.grav * h))) / s.grav); }
  function drop(s) { const i = shots.indexOf(s); if (i < 0) return; shots.splice(i, 1); root.remove(s.g, s.st); s.st.material.dispose(); if (s.sh) { root.remove(s.sh); s.sh.material.dispose(); } }
  return F;
}

// -------------------------------------------------------------------- the sight: four hairlines and a slow arc while the weapon is being made ready
export function createSight() {
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .18s;z-index:4';
  el.innerHTML = `<svg width="120" height="120" viewBox="-60 -60 120 120" style="position:absolute;left:-60px;top:-60px;overflow:visible;filter:drop-shadow(0 0 1px rgba(0,0,0,.75))"><g stroke="#fff6e2" stroke-width="1.5" stroke-linecap="round"><path data-h d="M-20 0h10M10 0h10M0 10v12"/></g><circle r="1.3" fill="#fff6e2"/><circle r="30" fill="none" stroke="#fff6e2" stroke-opacity=".18" stroke-width="2"/><circle data-a r="30" fill="none" stroke="#e9b44c" stroke-width="2.4" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="0 999"/></svg>`;
  const arc = el.querySelector('[data-a]'), hair = el.querySelector('[data-h]'), ring = el.querySelectorAll('circle')[1], C = 2 * Math.PI * 30; let shown = false, sp = 0;
  return { el, update(on, load, steady, dt) { if (!el.parentNode) document.getElementById('ui')?.appendChild(el); if (on !== shown) { shown = on; el.style.opacity = on ? 1 : 0; } if (!on) return; const ready = load >= 1; arc.setAttribute('stroke-dasharray', ready ? '0 999' : `${C * load} 999`); ring.style.opacity = ready ? 0 : 1; sp = damp(sp, steady ? 0 : 9, 9, dt); hair.setAttribute('d', `M${-20 - sp} 0h10M${10 + sp} 0h10M0 ${10 + sp}v12`); hair.parentNode.style.opacity = ready ? 1 : .35; } };
}
