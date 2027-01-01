// The breath of the man: a thin ring of gold that appears beside his shoulder only while he is spending himself, and the white of his breath when the air is cold or thin.
import * as THREE from 'three';
import { G, clamp, damp } from '../core/ctx.js';
const N = 72; let puffTex = null;
function arc(r0, r1) { const g = new THREE.RingGeometry(r0, r1, N, 1, Math.PI / 2, -Math.PI * 2); g.userData.shared = true; return g; }
const flat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
export function createRing(p) {
  const g = new THREE.Group(), back = new THREE.Mesh(arc(0.074, 0.112), flat('#101418', 0.5)), fore = new THREE.Mesh(arc(0.081, 0.105), flat('#ffe9a8', 1)); back.renderOrder = 998; fore.renderOrder = 999; for (const m of [back, fore]) { m.frustumCulled = false; m.userData.noOutline = true; m.castShadow = m.receiveShadow = false; g.add(m); }
  g.visible = false; G.scene.add(g); const OK = new THREE.Color('#ffe7a0'), LOW = new THREE.Color('#ff5a3c'), OUT = new THREE.Color('#9a3a30'), v = new THREE.Vector3(), r = new THREE.Vector3(); let a = 0, shown = 1, full = 9;
  const puffs = []; function breath() {
    if (!puffTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); puffTex = new THREE.CanvasTexture(c); }
    let s = puffs.find(q => q.life <= 0); if (!s) { if (puffs.length > 5) return; s = { o: new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })), v: new THREE.Vector3(), life: 0 }; s.o.userData.noOutline = true; G.scene.add(s.o); puffs.push(s); }
    p.human.headPos?.(s.o.position); const y = p.yaw; s.o.position.x += Math.sin(y) * 0.13; s.o.position.z += Math.cos(y) * 0.13; s.o.position.y -= 0.115; s.v.set(Math.sin(y) * 0.45 + p.vel.x * 0.5, 0.12, Math.cos(y) * 0.45 + p.vel.z * 0.5); s.life = s.max = 1.3; }
  return {
    enabled: true, group: g, breath,
    update(dt) {
      const H = p.state === 'ride' && p.horse ? p.horse : p, k = clamp(H.stamina / H.maxStamina), tired = H === p ? p.exhausted : H.winded; full = k > 0.995 ? full + dt : 0; a = damp(a, this.enabled && full < 0.45 && G.mode === 'play' && !p.dead ? 1 : 0, full > 0 ? 7 : 16, dt); g.visible = a > 0.02; for (const s of puffs) if (s.life > 0) { s.life -= dt; const u = 1 - s.life / s.max; s.o.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-2.2 * dt)); const z = 0.13 + 0.42 * u; s.o.scale.set(z, z, z); s.o.material.opacity = 0.85 * Math.sin(Math.min(1, u * 4) * Math.PI / 2) * (1 - u); s.o.visible = s.life > 0; }
      if (!g.visible) return; shown = damp(shown, k, 18, dt); const n = Math.round(shown * N); fore.geometry.setDrawRange(0, n * 6); fore.material.color.copy(tired ? OUT : OK).lerp(LOW, tired ? (0.5 + 0.5 * Math.sin(G.time * 9)) * 0.7 : clamp(1 - k / 0.25)); back.material.opacity = 0.42 * a; fore.material.opacity = a;
    },
    place(cam) { if (!g.visible) return; p.human.headPos ? p.human.headPos(v) : v.copy(p.pos).setY(p.pos.y + 1.6); r.set(1, 0, 0).applyQuaternion(cam.quaternion); v.addScaledVector(r, p.state === 'ride' ? 0.55 : 0.44); v.y += 0.06; g.position.copy(v); g.quaternion.copy(cam.quaternion); const d = v.distanceTo(cam.position), s = clamp(d / 4.6, 0.45, 2.4) * (cam.fov / 56); g.scale.setScalar(s); },
    dispose() { G.scene.remove(g); for (const s of puffs) { G.scene.remove(s.o); s.o.material.dispose(); } back.material.dispose(); fore.material.dispose(); back.geometry.dispose(); fore.geometry.dispose(); },
  };
}
