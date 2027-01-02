// Both streams use the court's existing water batch. Distances in metres, local
// +X toward the spouts. There is one surface under the two different currents.
export function feedBath(water, court, toWorld) {
  const [x0, x1, z0, z1] = court.meet, middle = (z0 + z1) / 2, level = -.24;
  const lip = x1 - 1.15, y = 1.57, g = 9.81, impact = Math.sqrt(2 * (y - level) / g);
  const point = (x, h, z) => { const p = toWorld(x, z, h); return [p.x, p.y, p.z]; };
  const feeds = [
    { z: middle - 1.1, speed: 1.82, hot: 1 },
    { z: middle + 1.1, speed: 2.23, hot: 0 },
  ];
  for (const { z, speed, hot } of feeds) {
    // Cross-sections follow the changing tangent. As the fall accelerates
    // the stream narrows to conserve flux. Run it just below the waterline.
    const n = 12, sides = 9, rings = [];
    for (let i = 0; i <= n; i++) {
      const t = impact * 1.07 * i / n, v = g * t, length = Math.hypot(speed, v);
      const scale = Math.sqrt(speed / length), x = lip - speed * t, h = y - .5 * g * t * t;
      rings.push(Array.from({ length: sides }, (_, j) => {
        const a = 2 * Math.PI * j / sides, r = .082 * scale * Math.cos(a);
        return point(x - v / length * r, h + speed / length * r, z + .164 * scale * Math.sin(a));
      }));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      water.push({ p: [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]], hot, flow: [0, speed], jet: true });
    }
  }
  for (const f of feeds) {
    const q = f.z;
    water.push({ p: [point(lip, y, q + .17), point(x1, y, q + .17), point(x1, y, q - .17), point(lip, y, q - .17)], hot: f.hot, flow: [0, f.speed] });
  }
  // Two sustained disturbances, independent of the horse's finite ripple pool.
  const p = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].map(([x, z]) => point(x, level, z));
  const hits = feeds.map(f => point(lip - f.speed * impact, level, f.z));
  water.push({ p, hits, flow: [0, .28] });
}
