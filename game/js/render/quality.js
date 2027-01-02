// Fine keeps the same lighting passes as Full without the cost of a 4x MSAA HDR scene.
// Safari can mask the GPU name. Use the platform as a fallback on Retina Macs.
export function initialQuality(renderer, nav, width) {
  if (/swift|llvmpipe|basic/i.test(renderer)) return 0;
  if (/Mobi|Android|iPhone|iPad/i.test(nav.userAgent) || (nav.maxTouchPoints > 2 && width < 1200)) return 0;
  if (/intel|uhd|iris|mali|adreno|apple/i.test(renderer) || /Macintosh/.test(nav.userAgent)) return 1;
  return 2;
}

const pixels = [0.95e6, 2.2e6, 4.4e6], maxRatio = [2, 1.25, 1.75];
export function pixelRatio(q, width, height, dpr) {
  return Math.min(dpr, maxRatio[q], Math.sqrt(pixels[q] / Math.max(1, width * height)));
}

// Measure sustained pressure in seconds. Counting frames punished fast displays and took
// longest to react on the slowest machines. Keep frame gaps separate from simulation dt.
export function frameBudget() {
  let ms, slow, fast;
  function reset() { ms = 1000 / 60; slow = fast = 0; }
  reset();
  return {
    reset,
    get ms() { return ms; },
    // +1 trim one step, -1 restore one. A single shader compile shouldn't change resolution.
    sample(seconds) {
      if (!(seconds > 0) || seconds > 0.5) { reset(); return 0; }
      const dt = Math.min(seconds, 0.08);
      ms += (dt * 1000 - ms) * (1 - Math.exp(-dt / 0.35));
      slow = ms > 20.5 ? slow + dt : Math.max(0, slow - dt * 2);
      fast = ms < 17.6 ? fast + dt : 0;
      if (slow >= (ms >= 32 ? 0.9 : 1.8)) { reset(); return 1; }
      if (fast >= 15) { fast = 0; return -1; }
      return 0;
    },
  };
}
