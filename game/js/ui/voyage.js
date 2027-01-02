// A compass rose in gold leaf, before there is anything to put on the chart.
export function voyagePlate(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), tau = Math.PI * 2;
  const sky = g.createLinearGradient(0, 0, 0, h);
  for (const [t, col] of [[0, '#091325'], [.48, '#203d50'], [.59, '#99513c'], [.6, '#e49b51'], [.603, '#172539'], [1, '#070915']]) sky.addColorStop(t, col);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  let seed = 168;
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#ffdf94';
  for (let i = 0; i < 1100; i++) {
    g.globalAlpha = roll() ** 3 * .73;
    const x = roll() * w, y = roll() * h, r = .6 + roll() * 1.6;
    if (y < .52 * h) g.fillRect(x, y, r, r);
    if (y > .603 * h) g.fillRect(x, y, r * 24, .75);
  }
  const radius = Math.min(w, h) * .29;
  g.translate(w * (w > h * 1.25 ? .7 : .5), h * .41);
  g.scale(radius, radius);
  g.strokeStyle = '#f7ce80'; g.lineWidth = .004; g.globalAlpha = .65;
  for (const r of [.18, .53, .55, .85, .92, .94]) {
    g.beginPath(); g.arc(0, 0, r, 0, tau); g.stroke();
  }
  for (let i = 0; i < 128; i++) {
    g.rotate(tau / 128);
    g.beginPath(); g.moveTo(0, -.92); g.lineTo(0, i % 4 ? -.885 : -.85); g.stroke();
  }
  g.globalAlpha = .96;
  for (let i = 0; i < 16; i++) {
    const tip = i % 2 ? .49 : i % 4 ? .76 : 1.08;
    for (const d of [-1, 1]) {
      g.beginPath(); g.moveTo(0, -.12); g.lineTo(d * .065, -.14); g.lineTo(0, -tip); g.closePath();
      g.fillStyle = d > 0 ? '#f7ce80' : '#241c25'; g.fill(); g.stroke();
    }
    g.rotate(tau / 16);
  }
  g.fillStyle = '#981c21'; g.beginPath(); g.arc(0, 0, .14, 0, tau); g.fill(); g.stroke();
  g.fillStyle = '#f7ce80'; g.beginPath(); g.arc(0, 0, .065, 0, tau); g.fill();
  return c;
}
