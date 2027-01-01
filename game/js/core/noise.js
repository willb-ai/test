// Fast seeded 2D value/gradient noise for terrain and scatter.
const P = new Uint8Array(512);
{ let s = 1337; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const gx = [1, -1, 1, -1, 1.4142, -1.4142, 0, 0], gz = [1, 1, -1, -1, 0, 0, 1.4142, -1.4142];
const f = t => t * t * t * (t * (t * 6 - 15) + 10);
/** gradient noise, roughly -1..1 */
export function noise2(x, z, seed = 0) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, X = (xi + seed * 57) & 255, Z = (zi + seed * 131) & 255;
  const u = f(xf), v = f(zf), h = (a, b, dx, dz) => { const k = P[P[a & 255] + (b & 255)] & 7; return gx[k] * dx + gz[k] * dz; };
  const a = h(X, Z, xf, zf), b = h(X + 1, Z, xf - 1, zf), c = h(X, Z + 1, xf, zf - 1), d = h(X + 1, Z + 1, xf - 1, zf - 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
/** fractal sum, roughly -1..1 */
export function fbm(x, z, oct = 5, lac = 2, gain = 0.5, seed = 0) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x, z, seed + i); n += a; a *= gain; x *= lac; z *= lac; } return s / n; }
/** sharp mountain ridges 0..1 */
export function ridged(x, z, oct = 5, seed = 0) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise2(x, z, seed + i)); n *= n * w; w = Math.min(1, Math.max(0, n * 2)); s += n * a; a *= 0.5; x *= 2.03; z *= 2.03; } return s; }
