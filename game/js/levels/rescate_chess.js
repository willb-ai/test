// Chess for the rescate level: a complete legal-move engine (castling, en passant, promotion, check, mate, stalemate, draw by repetition
// or fifty moves), a small alpha-beta opponent with a temperament, and the table the two men sit at.
// Pure logic first (no imports needed to test it in node), the 3D board below.
// Squares: 0 = a1 ... 7 = h1 ... 63 = h8. White (Pizarro) plays up the board. Pieces: PNBRQK white, pnbrqk black, '.' empty.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const isW = p => p !== '.' && p < 'a', side = p => p === '.' ? null : p < 'a' ? 'w' : 'b', F = s => s & 7, R = s => s >> 3;
export const sq = n => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 8, name = s => String.fromCharCode(97 + F(s)) + (R(s) + 1);
export function fromFEN(fen) {
  const [pl, turn, ca, ep, half, full] = fen.split(' '), b = new Array(64).fill('.'); let r = 7, f = 0;
  for (const c of pl) { if (c === '/') { r--; f = 0; } else if (c >= '1' && c <= '8') f += +c; else b[r * 8 + f++] = c; }
  return { b, turn: turn || 'w', ca: ca && ca !== '-' ? ca : '', ep: ep && ep !== '-' ? sq(ep) : -1, half: +(half || 0), full: +(full || 1), hist: [] };
}
export function toFEN(s) { let o = ''; for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = s.b[r * 8 + f]; if (p === '.') e++; else { if (e) o += e; e = 0; o += p; } } if (e) o += e; if (r) o += '/'; } return `${o} ${s.turn} ${s.ca || '-'} ${s.ep < 0 ? '-' : name(s.ep)} ${s.half} ${s.full}`; }
const key = s => s.b.join('') + s.turn + s.ca + s.ep;
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], DI = [[1, 1], [-1, 1], [-1, -1], [1, -1]], OR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const on = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
/** is square q attacked by side `by`? */
export function attacked(b, q, by) {
  const f = F(q), r = R(q), w = by === 'w', P = w ? 'P' : 'p', N = w ? 'N' : 'n', B = w ? 'B' : 'b', Rk = w ? 'R' : 'r', Q = w ? 'Q' : 'q', K = w ? 'K' : 'k', d = w ? -1 : 1;
  for (const df of [-1, 1]) if (on(f + df, r + d) && b[(r + d) * 8 + f + df] === P) return true;
  for (const [a, c] of KN) if (on(f + a, r + c) && b[(r + c) * 8 + f + a] === N) return true;
  for (const [a, c] of KG) if (on(f + a, r + c) && b[(r + c) * 8 + f + a] === K) return true;
  for (const [a, c] of DI) { let x = f + a, y = r + c; while (on(x, y)) { const p = b[y * 8 + x]; if (p !== '.') { if (p === B || p === Q) return true; break; } x += a; y += c; } }
  for (const [a, c] of OR) { let x = f + a, y = r + c; while (on(x, y)) { const p = b[y * 8 + x]; if (p !== '.') { if (p === Rk || p === Q) return true; break; } x += a; y += c; } }
  return false;
}
const kingOf = (b, t) => b.indexOf(t === 'w' ? 'K' : 'k');
export const inCheck = (s, t = s.turn) => attacked(s.b, kingOf(s.b, t), t === 'w' ? 'b' : 'w');
function pseudo(s) {
  const { b, turn: t } = s, out = [], w = t === 'w', opp = w ? 'b' : 'w';
  const add = (from, to, x) => out.push({ from, to, piece: b[from], cap: b[to] !== '.' ? b[to] : null, ...x });
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (p === '.' || side(p) !== t) continue; const f = F(i), r = R(i), u = p.toUpperCase();
    if (u === 'P') {
      const d = w ? 1 : -1, home = w ? 1 : 6, last = w ? 7 : 0, pr = (to, x = {}) => { if (R(to) === last) for (const q of ['Q', 'N', 'R', 'B']) add(i, to, { ...x, promo: w ? q : q.toLowerCase() }); else add(i, to, x); };
      if (on(f, r + d) && b[i + 8 * d] === '.') { pr(i + 8 * d); if (r === home && b[i + 16 * d] === '.') add(i, i + 16 * d, { double: true }); }
      for (const df of [-1, 1]) if (on(f + df, r + d)) { const to = i + 8 * d + df; if (b[to] !== '.' && side(b[to]) === opp) pr(to); else if (to === s.ep) add(i, to, { ep: true, cap: w ? 'p' : 'P' }); }
    } else if (u === 'N' || u === 'K') {
      for (const [a, c] of u === 'N' ? KN : KG) if (on(f + a, r + c)) { const to = (r + c) * 8 + f + a; if (side(b[to]) !== t) add(i, to); }
      if (u === 'K' && !attacked(b, i, opp)) { const rk = w ? 0 : 56, K = w ? 'K' : 'k', Q = w ? 'Q' : 'q', rook = w ? 'R' : 'r';
        if (i === rk + 4 && s.ca.includes(K) && b[rk + 5] === '.' && b[rk + 6] === '.' && b[rk + 7] === rook && !attacked(b, rk + 5, opp)) add(i, rk + 6, { castle: 'k' });
        if (i === rk + 4 && s.ca.includes(Q) && b[rk + 3] === '.' && b[rk + 2] === '.' && b[rk + 1] === '.' && b[rk] === rook && !attacked(b, rk + 3, opp)) add(i, rk + 2, { castle: 'q' }); }
    } else for (const [a, c] of u === 'B' ? DI : u === 'R' ? OR : KG) { let x = f + a, y = r + c; while (on(x, y)) { const to = y * 8 + x; if (b[to] === '.') add(i, to); else { if (side(b[to]) !== t) add(i, to); break; } x += a; y += c; } }
  }
  return out;
}
/** returns a NEW state */
export function make(s, m, keepHist = true) {
  const b = s.b.slice(), w = s.turn === 'w'; let ca = s.ca, ep = -1; b[m.to] = m.promo || b[m.from]; b[m.from] = '.';
  if (m.ep) b[m.to + (w ? -8 : 8)] = '.'; if (m.double) ep = m.from + (w ? 8 : -8);
  if (m.castle) { const rk = w ? 0 : 56; if (m.castle === 'k') { b[rk + 5] = b[rk + 7]; b[rk + 7] = '.'; } else { b[rk + 3] = b[rk]; b[rk] = '.'; } }
  const cut = (q, ch) => { if (m.from === q || m.to === q) ca = ca.replace(ch, ''); }; if (ca) { if (m.from === 4) ca = ca.replace(/[KQ]/g, ''); if (m.from === 60) ca = ca.replace(/[kq]/g, ''); cut(0, 'Q'); cut(7, 'K'); cut(56, 'q'); cut(63, 'k'); }
  const n = { b, turn: w ? 'b' : 'w', ca, ep, half: m.cap || m.piece.toUpperCase() === 'P' ? 0 : s.half + 1, full: s.full + (w ? 0 : 1), hist: keepHist ? s.hist.concat(key(s)) : s.hist }; return n;
}
export function legal(s) { const t = s.turn; return pseudo(s).filter(m => { const n = make(s, m, false); return !attacked(n.b, kingOf(n.b, t), n.turn); }); }
/** 'play' | 'mate' | 'stalemate' | 'draw' ; for mate the loser is s.turn */
export function status(s) {
  if (!legal(s).length) return inCheck(s) ? 'mate' : 'stalemate'; if (s.half >= 100) return 'draw';
  const k = key(s); if (s.hist.filter(h => h === k).length >= 2) return 'draw';
  const rest = s.b.filter(p => p !== '.' && p !== 'K' && p !== 'k'); if (!rest.length || (rest.length === 1 && /[nbNB]/.test(rest[0]))) return 'draw'; return 'play';
}
// ---------------------------------------------------------------- judgement
const VAL = { P: 100, N: 310, B: 325, R: 500, Q: 920, K: 0 };
const CEN = [0, 1, 2, 3, 3, 2, 1, 0];
/** score from White's side, centipawns */
export function evaluate(s, style = {}) {
  let v = 0; const { b } = s, horse = style.horse || 0;
  for (let i = 0; i < 64; i++) { const p = b[i]; if (p === '.') continue; const w = isW(p), u = p.toUpperCase(), f = F(i), r = w ? R(i) : 7 - R(i); let x = VAL[u];
    if (u === 'P') x += r * r * 2.2 + CEN[f] * (r > 1 ? 5 : 0); else if (u === 'N') x += (CEN[f] + CEN[R(i)]) * 9 + (w ? 0 : horse); else if (u === 'B') x += (CEN[f] + CEN[R(i)]) * 5; else if (u === 'R') x += r === 6 ? 22 : 0; else if (u === 'Q') x += (CEN[f] + CEN[R(i)]) * 2;
    else { const end = style.end; x += end ? (CEN[f] + CEN[R(i)]) * 8 : (r === 0 ? 18 : -14 * r) + (f === 6 || f === 2 || f === 1 ? 14 : 0); }
    v += w ? x : -x; }
  return v;
}
const order = ms => ms.sort((a, c) => (c.cap ? VAL[c.cap.toUpperCase()] * 10 - VAL[c.piece.toUpperCase()] : 0) + (c.promo ? 800 : 0) - ((a.cap ? VAL[a.cap.toUpperCase()] * 10 - VAL[a.piece.toUpperCase()] : 0) + (a.promo ? 800 : 0)));
function quiesce(s, a, bt, style, q) {
  const stand = evaluate(s, style) * (s.turn === 'w' ? 1 : -1); if (q <= 0 || stand >= bt) return stand; if (stand > a) a = stand; const t = s.turn;
  const ms = order(pseudo(s).filter(m => m.cap && (!m.promo || /[qQ]/.test(m.promo)))); for (const m of ms) { const n = make(s, m, false); if (attacked(n.b, kingOf(n.b, t), n.turn)) continue; const v = -quiesce(n, -bt, -a, style, q - 1); if (v > a) a = v; if (a >= bt) break; } return a;
}
function negamax(s, d, a, bt, style, ply) {
  if (d <= 0 && !inCheck(s)) return quiesce(s, a, bt, style, 3);
  const ms = legal(s); if (!ms.length) return inCheck(s) ? -100000 + ply : 0; if (s.half >= 100) return 0; if (d < 0) return evaluate(s, style) * (s.turn === 'w' ? 1 : -1);
  order(ms); let best = -1e9; for (const m of ms) { if (m.promo && !/[qQnN]/.test(m.promo)) continue; const v = -negamax(make(s, m, false), d - 1, -bt, -a, style, ply + 1); if (v > best) best = v; if (v > a) a = v; if (a >= bt) break; } return best;
}
/** all legal moves scored for the side to move, best first. style: {depth, noise(cp), horse, bold, blind(chance to miss the best reply), rnd()} */
export function think(s, style = {}) {
  const depth = style.depth ?? 2, rnd = style.rnd || Math.random, ms = legal(s).filter(m => !m.promo || /[qQ]/.test(m.promo)), seen = new Set(s.hist), out = [];
  for (const m of ms) { const n = make(s, m, true); let v = -negamax(n, depth - 1, -1e9, 1e9, style, 1); if (seen.has(key(n)) && v > -300) v -= 40;
    if (style.bold) v += (m.cap ? style.bold : 0) + (inCheck(n) ? style.bold * .6 : 0); if (style.horse && m.piece.toUpperCase() === 'N') v += style.horse * .5; if (style.noise) v += (rnd() - .5) * 2 * style.noise;
    out.push({ ...m, score: v }); }
  out.sort((x, y) => y.score - x.score); return out;
}
export function choose(s, style = {}) { const l = think(s, style); if (!l.length) return null; const rnd = style.rnd || Math.random; if (style.blind && l.length > 1 && l[0].score < 90000 && rnd() < style.blind) return l[1 + Math.floor(rnd() * Math.min(2, l.length - 1))]; return l[0]; }
/** his temperament over the four games */
export const STYLES = {
  learner: { depth: 1, noise: 70, horse: 60, bold: 40, blind: .35 },       // first game: watches, loves the horse, grabs
  lord: { depth: 2, noise: 22, horse: 18, bold: 14, blind: .1 },           // second: quick, direct, does not retreat
  patient: { depth: 2, noise: 6, horse: 6, bold: 0, blind: 0 },            // third and last: "asks about nothing twice"
  helper: { depth: 2, noise: 0 },                                          // the assist that shows Pizarro a move
};
export const PIECE_NAME = { P: 'pawn', N: 'horse', B: 'bishop', R: 'tower', Q: 'Queen', K: 'King' };
export const describe = m => `${PIECE_NAME[m.piece.toUpperCase()]} ${m.cap ? 'takes on' : 'to'} ${name(m.to)}${m.castle ? ' (the King goes behind his tower)' : ''}`;
/** curated openings: each game starts from a real position so it takes minutes, not an hour. White to move in all of them. */
export const GAMES = {
  // 1: he has been shown the moves an hour ago. White is a rook and a queen up; mate is never more than a few moves off.
  first: { fen: '2k4r/ppp2p2/2n5/4p3/4P3/2NP1Q2/PPP2PP1/2KR4 w - - 0 1', style: 'learner' },
  // 2: an Italian game ten moves in, level. Rain on the thatch.
  second: { fen: 'r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 8', style: 'lord' },
  // 3: he has the better of a closed middle game, and knows it.
  third: { fen: 'r3r1k1/pp2qppp/2pbbn2/3p4/3P4/2NBPN2/PP2QPPP/R4RK1 w - - 0 14', style: 'patient' },
  // 4: he sets it out himself, from the beginning.
  last: { fen: START, style: 'patient' },
};

// ================================================================= the table
let T3 = null, PROPS = null, MATF = null;
async function deps() { if (!T3) { T3 = await import('three'); PROPS = await import('../world/props.js'); MATF = (await import('../render/materials.js')).mat; } }
const TYPE = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
/**
 * createBoard(L, {x,y,z, yaw, s}) -> board. yaw = direction White looks (toward Black). Static mesh + pieces that can be set from any state.
 * board.play({G, game:'first', maxMoves, onMove(async (n, who, move, state)), canLeave}) -> Promise<{result:'white'|'black'|'draw'|'adjourned', state, moves}>
 */
export async function createBoard(L, { x, y, z, yaw = 0, s = .075 } = {}) {
  await deps(); const THREE = T3, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; L.addDyn(g);
  const base = new THREE.Mesh(new THREE.BoxGeometry(s * 8 + .08, .035, s * 8 + .08), MATF({ color: '#4a1c10', rough: .5 })); base.position.y = -.0185; g.add(base);
  const sqGeo = new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), light = MATF({ color: '#f1dca8', rough: .35 }), dark = MATF({ color: '#7a1a20', rough: .35 });
  for (let i = 0; i < 64; i++) { const m = new THREE.Mesh(sqGeo, (F(i) + R(i)) % 2 ? light : dark); m.position.set((3.5 - F(i)) * s, .001, (R(i) - 3.5) * s); m.receiveShadow = true; g.add(m); }
  const P3 = i => new THREE.Vector3((3.5 - F(i)) * s, 0, (R(i) - 3.5) * s), pieces = new Map(), pool = [];
  const mk = p => { const o = PROPS.chess_piece({ type: TYPE[p.toUpperCase()], white: isW(p) }); o.scale.setScalar(s / .065); o.userData.p = p; g.add(o); return o; };
  const glow = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(s * .36, s * .5, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), glow('#ffd36a', .95)); ring.position.y = .004; ring.visible = false; g.add(ring);
  const hintM = new THREE.Mesh(new THREE.RingGeometry(s * .2, s * .5, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), glow('#3dffa8', .8)); hintM.position.y = .003; hintM.visible = false; g.add(hintM);
  const hintF = hintM.clone(); g.add(hintF); const lastM = new THREE.Mesh(sqGeo, glow('#ffb84a', .28)); lastM.position.y = .002; lastM.visible = false; g.add(lastM); const lastF = lastM.clone(); g.add(lastF);
  const dots = Array.from({ length: 28 }, () => { const d = new THREE.Mesh(new THREE.CircleGeometry(s * .16, 12).rotateX(-Math.PI / 2), glow('#ffe9a8', .85)); d.position.y = .004; d.visible = false; g.add(d); return d; });
  const B = { group: g, state: null, busy: false, cursor: 12, sel: -1 };
  /** lay the pieces out to match a state (instant) */
  B.set = st => { B.state = st; for (const o of pieces.values()) { o.visible = false; pool.push(o); } pieces.clear(); for (let i = 0; i < 64; i++) { const p = st.b[i]; if (p === '.') continue; let o; const k = pool.findIndex(q => q.userData.p === p); if (k >= 0) o = pool.splice(k, 1)[0]; else o = mk(p); o.visible = true; o.position.copy(P3(i)); pieces.set(i, o); } };
  B.clearMarks = () => { ring.visible = hintM.visible = hintF.visible = false; dots.forEach(d => d.visible = false); };
  /** animate one move, then commit the new state */
  B.move = async (m, G) => {
    const o = pieces.get(m.from), a = P3(m.from), b2 = P3(m.to), dur = .42 + a.distanceTo(b2) * 1.1, capSq = m.ep ? m.to + (isW(m.piece) ? -8 : 8) : m.to, victim = pieces.get(capSq); let t = 0;
    if (o) await L.until(() => { t += G.dt; const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k); o.position.lerpVectors(a, b2, e); o.position.y = Math.sin(e * Math.PI) * s * (m.piece.toUpperCase() === 'N' ? 1.5 : .45); return k >= 1; });
    if (victim) { victim.visible = false; pool.push(victim); pieces.delete(capSq); G.audio.sfx('coin', { vol: .35, rate: .7 }); } else G.audio.sfx('step_wood', { vol: .5, rate: 1.6 });
    B.set(make(B.state, m)); lastF.position.copy(P3(m.from)).setY(.002); lastM.position.copy(P3(m.to)).setY(.002); lastF.visible = lastM.visible = true;
  };
  const showSel = (st, ms) => { dots.forEach(d => d.visible = false); let n = 0; for (const m of ms) if (m.from === B.sel && (!m.promo || /[qQ]/.test(m.promo)) && n < dots.length) { const d = dots[n++]; d.position.copy(P3(m.to)).setY(m.cap ? s * .02 + .006 : .004); d.scale.setScalar(m.cap ? 1.7 : 1); d.visible = true; } };
  /**
   * One sitting. Resolves when the game ends, the move budget is spent, or the player leaves.
   * o: {G, game | fen, style, maxMoves (White moves), minMoves (before leaving is offered), onMove(n, who, move, state) async hook, hintAfter (s idle before the assist glows), label}
   */
  B.play = async o => {
    const G = o.G, spec = GAMES[o.game] || {}, style = { ...STYLES[o.style || spec.style || 'lord'], rnd: L.rng }, helper = { ...STYLES.helper, depth: o.helpDepth || STYLES.helper.depth, rnd: L.rng }; let st = o.state || fromFEN(o.fen || spec.fen || START), n = 0, result = null; B.set(st); B.cursor = 12; B.sel = -1;
    const end = () => { const s2 = status(st); return s2 === 'mate' ? (st.turn === 'w' ? 'black' : 'white') : s2 === 'play' ? null : 'draw'; };
    const HELP = 'Move: choose a square   {interact}: lift / set down   {jump}: ask for a move' + (o.canLeave === false ? '' : '   {dodge}: leave the board');
    while (!(result = end())) {
      if (o.maxMoves && n >= o.maxMoves) { result = 'adjourned'; break; }
      // ---- Pizarro
      const ms = legal(st); let mv = null, idle = 0, cx = F(B.cursor) + .5, cy = R(B.cursor) + .5, rep = 0, hint = null, wrong = 0; B.sel = -1; ring.visible = true; G.ui.setObjective(o.label || 'Your move', ''); G.ui.hint?.(HELP, 7);
      const getHint = () => hint || (hint = think(st, helper)[0]);
      if (G.test?.auto && !o.manual) { mv = getHint(); await L.wait(.05); }
      else await L.until(() => {
        const I = G.input, dt = G.dt; idle += dt; const ax = I.move.x, ay = I.move.y, mag = Math.hypot(ax, ay);
        if (mag > .4) { rep -= dt; if (rep <= 0) { if (Math.abs(ax) > .4) cx += Math.sign(ax); if (Math.abs(ay) > .4) cy += Math.sign(ay); rep = rep < -1 ? .26 : .13; idle = Math.min(idle, 4); } } else rep = -2;
        cx += (I.look?.x || 0) * 14; cy -= (I.look?.y || 0) * 14; cx = Math.min(7.99, Math.max(0, cx)); cy = Math.min(7.99, Math.max(0, cy)); B.cursor = Math.floor(cy) * 8 + Math.floor(cx); ring.position.copy(P3(B.cursor)).setY(.005);
        const pick = I.pressed('interact') || I.pressed('light'); if (I.pressed('interact')) I.consume('interact');
        if (pick) { idle = 0; const c = B.cursor, own = st.b[c] !== '.' && side(st.b[c]) === 'w';
          if (B.sel >= 0 && c !== B.sel) { const m = ms.find(q => q.from === B.sel && q.to === c && (!q.promo || /[qQ]/.test(q.promo))); if (m) { mv = m; return true; } if (own) { B.sel = c; showSel(st, ms); G.audio.sfx('ui_move'); } else { B.sel = -1; showSel(st, []); wrong++; G.audio.sfx('ui_back'); } }
          else if (own && ms.some(q => q.from === c)) { B.sel = B.sel === c ? -1 : c; showSel(st, B.sel < 0 ? [] : ms); G.audio.sfx('ui_move'); } else { wrong++; G.audio.sfx('ui_back'); } }
        if (I.pressed('jump') || idle > (o.hintAfter ?? 16) || wrong >= 3) { const h = getHint(); hintF.position.copy(P3(h.from)).setY(.003); hintM.position.copy(P3(h.to)).setY(.003); hintF.visible = hintM.visible = true; wrong = 0; idle = -1e9; if (I.pressed('jump')) I.consume('jump'); }
        if (o.canLeave !== false && n >= (o.minMoves || 0) && (I.pressed('dodge') || I.pressed('skip'))) { result = 'adjourned'; return true; }
        const k = .75 + .25 * Math.sin(G.time * 5); hintM.material.opacity = hintF.material.opacity = .8 * k; const so = pieces.get(B.sel); for (const [i, p] of pieces) p.position.y = i === B.sel ? s * .35 : 0; return false;
      });
      B.clearMarks(); if (!mv) break; for (const p of pieces.values()) p.position.y = 0; await B.move(mv, G); st = B.state; n++; if (o.onMove) await o.onMove(n, 'white', mv, st); if ((result = end())) break; if (o.stopBeforeReply && n >= o.stopBeforeReply) { result = 'adjourned'; break; }
      // ---- he thinks
      G.ui.setObjective('', ''); await L.wait(.5 + L.rng() * (style.depth > 2 ? 1.6 : .8)); const r = choose(st, style); if (!r) break; await B.move(r, G); st = B.state; if (o.onMove) await o.onMove(n, 'black', r, st);
    }
    B.clearMarks(); G.ui.setObjective('', ''); return { result, state: st, moves: n, score: evaluate(st) };
  };
  return B;
}
