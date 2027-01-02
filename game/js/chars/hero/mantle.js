// Tailored mantle in the actor's frame, +Z forward. Its lining has to stay
// behind BOTH sleeves, even in the middle of a stride or a cut to a new pose.
// Keep a height field over the back and sweep each limb into it as a capsule.
import * as THREE from 'three';

const NX = 48, NY = 36, N = (NX + 1) * (NY + 1);
const sat = t => Math.min(1, Math.max(0, t));
const mix = (a, b, t) => a + (b - a) * t;

export function createMantle(bones, root, k, material) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(3 * N);
  const uv = new Float32Array(2 * N), ix = [], push = new Float32Array(N);
  for (let j = 0, n = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, n++) {
    uv[2 * n] = i / NX;
    uv[2 * n + 1] = j / NY;
    if (i < NX && j < NY) ix.push(n, n + 1, n + NX + 1, n + 1, n + NX + 2, n + NX + 1);
  }
  geo.setIndex(ix);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(4 * N), 4));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * N), 3).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, -.3), 1.4);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'cloak';
  mesh.scale.setScalar(k);
  mesh.castShadow = mesh.receiveShadow = true;

  const inv = new THREE.Matrix4(), points = {}, limbs = [];
  const point = name => points[name] ||= new THREE.Vector3();
  const span = (a, b, r) => limbs.push({ a: point(a), b: point(b), r });
  const collar = point('neck'), hip = point('hips');
  for (const side of 'LR') {
    span('upperArm' + side, 'foreArm' + side, .135);
    span('foreArm' + side, 'hand' + side, .126);
    span('hand' + side, 'md3' + side, .072);
    span('thigh' + side, 'shin' + side, .124);
    span('shin' + side, 'foot' + side, .089);
  }
  span('upperArmR', 'upperArmL', .171);
  const names = Object.keys(points);
  let time = 0, windPhase = 0, gust = 0, swing = 0, yaw;
  function update(dt, anim) {
    bones.hips.updateWorldMatrix(true, true);
    inv.copy(root.matrixWorld).invert();
    for (const name of names) points[name].setFromMatrixPosition(bones[name].matrixWorld).applyMatrix4(inv).divideScalar(k);
    const a = root.rotation.y, turn = a - (yaw ?? a);
    yaw = a;
    time += dt;
    swing = THREE.MathUtils.clamp((swing + .29 * Math.sin(turn)) * Math.exp(-5 * dt), -.32, .32);
    gust += (sat(anim.speed / 5.8) - gust) * (1 - Math.exp(-6 * dt));
    windPhase += dt * (2.2 + gust * 2);
    const release = Math.exp(-8 * dt);
    const roll = (points.upperArmL.y - points.upperArmR.y) * .42;
    const twist = (points.upperArmL.z - points.upperArmR.z) * .48;
    for (let j = 0, n = 0; j <= NY; j++) {
      const v = j / NY, tail = v * v, back = sat(v / .46), gather = 1 - Math.exp(-18 * v);
      const wind = windPhase - 6 * v;
      const drift = tail * (swing + .055 * Math.sin(wind) + .026 * Math.sin(time * 1.3 - 4 * v));
      const width = .172 + .068 * gather + .137 * tail + gust * .035 * v;
      const cx = mix(collar.x, hip.x, back) + drift;
      const cy = mix(collar.y, hip.y, back) - Math.max(0, v - .46) * 1.13 + tail * (.155 * gust + .017 * Math.cos(wind));
      const cz = mix(collar.z, hip.z, back) - .092 - .093 * gather - .085 * v - .415 * gust * v * Math.sqrt(v);
      for (let i = 0; i <= NX; i++, n++) {
        const u = 2 * i / NX - 1, edge = u * u;
        const x = cx + width * u;
        const y = Math.max(.035, cy + (roll * u - .035 * edge) * (1 - back) + tail * (.053 * edge + .012 * Math.sin(wind + 7 * u)));
        const pleat = 17 * u + .58 * Math.sin(8 * u + 2 * v) + tail * .7 * Math.sin(wind + 3 * u);
        let z = cz + twist * u * (1 - back) + edge * (.018 + gather * .038 + .022 * Math.sin(wind + u) * v);
        z += (.008 + .026 * v) * (Math.sin(pleat) + .24 * Math.sin(2 * pleat));
        z += tail * (.027 + .025 * gust) * Math.sin(wind + 4 * u);
        // Inflate by a cloth allowance and feather the displacement out over
        // the adjacent folds. Yield on contact, settle back over several frames.
        let pressure = push[n] * release;
        for (let l = 0; l < limbs.length; l++) {
          const { a, b, r } = limbs[l], dx = b.x - a.x, dy = b.y - a.y;
          const t = sat(((x - a.x) * dx + (y - a.y) * dy - (b.z - a.z) * r / .94) / (dx * dx + dy * dy + 1e-6));
          const ex = x - mix(a.x, b.x, t), ey = y - mix(a.y, b.y, t);
          const d2 = ex * ex + ey * ey;
          if (d2 > .25) continue;

          const overlap = z - mix(a.z, b.z, t) + r - .47 * d2 / r;
          pressure = Math.max(pressure, overlap);
        }
        push[n] = pressure;
        pos[3 * n] = x;
        pos[3 * n + 1] = y;
        pos[3 * n + 2] = z - pressure * sat(v * 36);
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  update(0, { speed: 0 });
  return { mesh, update };
}
