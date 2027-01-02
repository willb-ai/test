// Haukaypata on the playable hero_cusco grid. The royal households brought
// their own attendants, cloth and vessels. The stations and dyes are imagined.
// Leave the usnu stair, lines of ancestors, founding post and bridge axes clear.
import { G, rng } from '../../core/ctx.js';
import { Kit, C, mul } from '../inca_kit.js';

const PI = Math.PI;
const houses = [
  // x, z, facing, half-span, height, dye, edge, goods
  [-18, 36, PI, 5.6, 5.4, '#671829', '#dfa956', 'cloth'],
  [39, 32, PI + .23, 6.8, 4.5, '#24303c', '#d4b477', 'jars'],
  [9, -33, -.12, 7.1, 5.8, '#a44a22', '#422028', 'cords'],
  [51, 16, -PI / 2, 4.6, 4.1, '#305555', '#e4cd99', 'bowls'],
];

function pavilion(K, w, h, dye, border) {
  const pole = C('#583924'), band = C(border), wool = C(dye), gold = C('#dea957');
  // The higher pair of uprights faces the square. The warp hangs in a catenary
  // between them, lifting in the middle at the ridge stitched down its length.
  const sail = (u, v) => {
    const r = 2 * u - 1, belly = (1 - r * r) * (.73 + .045 * Math.cos(30 * u + v));
    return [r * w, h - .93 * (1 - v) - belly + .18 * Math.sin(PI * v), 4 * v - 2];
  };
  for (const x of [-w, w]) {
    for (const z of [-2, 2]) {
      const y = z < 0 ? h - .93 : h;
      K.tube('paint', [[x, 0, z], [x, y + .34, z]], t => .131 - .048 * t, pole);
      K.tube('gold', [[x, y + .1, z], [x, y + .39, z]], .102, gold);
      K.ball('gold', x, y + .42, z, .15, gold, { sides: 8, rings: 3 });
      K.cyl(x, 0, z, .14, y, { cam: false });
    }
    K.tube('paint', [[x, h - .95, -2], [x, h - .02, 2]], .067, pole);
  }
  K.grid('cloth', 40, 7, sail, (u, v) => {
    const stripe = u < .07 || u > .93 || v === 0;
    return stripe ? band : mul(wool, 1 + .12 * Math.sin(u * 33));
  }, { out: [0, 1, 0] });
  // Banded valance with alternating stepped teeth, cut on the same seam as the roof.
  for (const [a, b, c] of [[0, .28, wool], [.28, .34, band], [.34, .43, wool], [.43, .64, band]]) {
    K.grid('sway', 40, 1, (u, v) => {
      const [x, y] = sail(u, 1), d = a + (b - a) * v;
      return [x, y - d - (b === .64 ? v * (.084 * Math.cos(20 * PI * u)) : 0), 2 + d * (.13 + .08 * Math.cos(42 * u))];
    }, c, { out: [0, 0, 1], w: (u, v) => a + (b - a) * v });
  }
}

// The secretary counts, the weavers bring their mantles, one room sends
// water, another the worked metal that will be weighed out of the city.
function goods(K, what, dye, border) {
  const dark = C('#321e1b'), wood = C('#815336'), ochre = C('#bb683b'), cream = C('#dcc390');
  const yarn = [C(dye), cream, C(border), C('#392534')];
  K.block('cloth', 0, 0, 0, 5.3, .028, 2.4, mul(yarn[0], .72));
  for (const s of [-1, 1]) K.block('cloth', s * 2.32, .027, 0, .18, .009, 2.36, yarn[2]);
  if (what === 'cords') {
    for (const x of [-1.9, 1.9]) K.tube('paint', [[x, 0, 0], [x, 2.56, 0]], .075, wood);
    K.tube('paint', [[-2.1, 2.38, 0], [2.1, 2.38, 0]], .065, dark);
    for (let i = 0; i < 35; i++) {
      const x = (i - 17) * .1, low = .42 + K.r() * 1.23;
      const c = yarn[Math.floor(i / 5) % 4];
      K.tube('cloth', [[x, 2.38, .036], [x, low + .21, .02], [x + .025, low, 0]], .016, c, { sides: 3 });
      K.tube('cloth', [[x, low + .2, .02], [x, low + .32, .02]], .031, c, { sides: 4 });
    }
    K.col(0, 0, 0, 3.9, 2.42, .15, { cam: false });
    return;
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 1.04, z = .19 * Math.sin(4 * i);
    K.at(x, .03, z, (K.r() - .5) * .2, () => {
      if (what === 'cloth') {
        for (let j = 0; j < 3 + i; j++) {
          K.block('cloth', .04 * Math.sin(j), j * .14, 0, .95, .143, .77, yarn[(i + j) % 4], { bev: .05 });
        }
      } else if (what === 'jars') {
        const h = 1.06 + K.r() * .43;
        K.lathe('paint', [[.18, 0], [.42, .42], [.43, .62], [.39, .74], [.14, h - .32], [.106, h - .08], [.2, h], [.14, h], [.086, h - .11]],
          [dark, ochre, cream, dark, ochre, ochre, cream, dark, dark], { sides: 12 });
        for (const s of [-1, 1]) K.tube('paint', [[s * .39, .5, 0], [s * .49, .47, 0], [s * .49, .69, 0], [s * .4, .65, 0]], .033, ochre);
      } else {
        K.block('paint', 0, 0, 0, .8, .28, .84, wood);
        for (let j = 0; j < i + 1; j++) {
          const y = .28 + j * .073;
          K.lathe('gold', [[.15, y], [.28, y + .1], [.32, y + .19], [.29, y + .19], [.12, y + .032], [0, y + .032]], C('#d7a552'), { sides: 12 });
        }
      }
    });
  }
  K.col(0, 0, 0, 4.06, what === 'jars' ? 1.32 : .55, 1.02, { cam: false });
}

export function buildHouseholds(L, thrift) {
  const roofs = new Kit(1533), tables = new Kit(1534);
  for (const [x, z, yaw, w, h, dye, border, what] of houses) {
    roofs.at(x, .03, z, yaw, () => pavilion(roofs, w, h, dye, border));
    tables.at(x, .03, z, yaw, () => goods(tables, what, dye, border));
  }
  const sets = [];
  for (const [K, name, range] of [[roofs, 'household awnings', 220], [tables, 'household offerings', 68]]) {
    const group = K.build(name);
    for (const c of group.userData.colliders) c.type === 'cyl' ? G.world.addCyl(c) : G.world.addBox(c);
    for (const m of group.children) m.castShadow = m.userData.surf === 'cloth' && K === roofs;
    L.group.add(group); thrift.near(group, range); sets.push(group);
  }
  return sets;
}

// Crowd handles are owned by the stage. Filing the delegations with the
// square makes the same people answer the entry and sit at the crier's call.
export function receiveHouseholds(city, phase) {
  if (!['entry', 'day', 'noon', 'coronation', 'night'].includes(phase)) return;
  const rand = rng(1533), regular = phase === 'day', dark = phase === 'night';
  const guards = [], hands = [], guests = [], witnesses = [[], [], []];
  const add = (kind, positions, anim, extra = {}) => {
    if (positions.length) return G.crowd.add({ kind, positions, ground: .03, anim, ...extra });
  };
  for (const [x, z, yaw, w, , , , what] of houses) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (u, v, a = 0) => ({ x: x + c * u + s * v, z: z + c * v - s * u, y: .03, yaw: yaw + a });
    guards.push(at(w - .72, 2.4, -.44));
    if (dark) continue;
    guards.push(at(.72 - w, 2.4, .44));
    for (const side of [-1, 1]) {
      hands.push(at(1.3 * side, -1.03, -.25 * side), at(2.72 * side, -.13, -side * 1.52));
      guests.push(at(3.51 * side, 1.15, -side * .94));
    }
    if (what === 'cords') guests.push(at(-.8, 1, PI), at(.87, 1.13, -2.62));
    if (what === 'cloth') hands.push(at(.4, 1.43, PI));
  }
  add('inca_guard', guards, 'guard', { banners: 0, weapon: 'spear', torches: dark ? 1 : 0 });
  if (dark) return;
  add('aclla', hands, regular ? 'kneel' : 'sit');
  (city.people.nobles ||= []).push(add('inca_noble', guests, regular ? 'talk' : 'idle', { crown: 0 }));
  // Households arrive by different roads. Form shallow arcs with openings
  // towards the bridge, the throne room, the usnu and the Street of the Sun.
  const files = [
    [-51, 10, -50, -14, 1, 0], [-27, -42, -13, -42, 0, -1],
    [-28, 28, -14, 28, 0, 1], [25, 22, 44, 22, 0, 1],
    [30, -29, 18, -29, 0, -1], [2, -27, -6, -27, 0, -1],
  ];
  for (const [ax, az, bx, bz, dx, dz] of files) {
    if (phase === 'entry' && ax < -24 && az < 15) continue; // the banks of the welcoming lane
    const rows = regular ? 2 : [3, 5, 7][G.quality], count = Math.floor(Math.hypot(bx - ax, bz - az) / 1.13);
    for (let i = 0; i < count; i++) for (let j = 0; j < rows; j++) {
      if (rand() < (regular ? .33 : .09)) continue;
      const t = (i + rand() * .33) / count, d = j * 1.02 + Math.sin(PI * t) * 1.15;
      const x = ax + (bx - ax) * t + d * dx + rand() * .23, z = az + (bz - az) * t + d * dz + rand() * .23;
      if (houses.some(([cx, cz, angle, w]) => {
        const c = Math.cos(angle), s = Math.sin(angle);
        return Math.abs((x - cx) * c - (z - cz) * s) < w + .4 &&
          Math.abs((x - cx) * s + (z - cz) * c) < 2.96;
      })) continue;
      const target = phase === 'entry' ? [-45, -31] : [-18, -6];
      const yaw = Math.atan2(target[0] - x, target[1] - z) + (rand() - .5) * (regular ? 1.7 : .51);
      witnesses[j === 0 && i % 5 === 0 ? 2 : (i + j) % 2].push({ x, z, y: .03, yaw });
    }
  }
  ['commoner_f', 'commoner', 'inca_servant'].forEach((kind, i) => {
    const group = add(kind, witnesses[i], regular ? ['sit', 'talk', 'idle'][i] : 'idle', i === 2 ? { livery: 'court_ochre' } : {});
    if (group) (city.people.square ||= []).push(group);
  });
}
