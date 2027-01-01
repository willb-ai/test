// Puts the arts, the feast and the company's gifts into the world without anybody else having to ask for them.
// combat emits 'hit' after it has taken the blow off and before it looks to see who is dead: that is where the numbers are bent. player.js exposes its legs as fields.
// Handled here, so nobody else need ask: ally_power  ally_hp (deploy)  poise  sight  santiago_time  stamina_*  climb_cost  swim  cold  altitude  mount_*
// combat.js and combat_player.js ask for themselves: damage_*  riposte  damage_taken(_ranged)  parry_window  santiago_power  mercy  has('acero_toledo')
// For whoever writes talk: parley (bribes, persuasion) and has('lengua') (show what an answer will cost).
import { G, on, clamp } from '../core/ctx.js';
export function createBridge(party) {
  const mod = n => G.progress?.mod?.(n) ?? 1; let seenP = null, blessed = 0, cold = 0, seenH = null, poise = 0, look = 0; const told = new WeakSet();
  /** give back (k<1) or take (k>1) part of a blow that has already landed */
  const bend = (a, amount, k) => { if (k === 1 || !(amount > 0)) return; a.hp = Math.min(a.maxHp, a.hp + amount * (1 - k)); };
  on('hit', e => {
    const { target: t, from, amount } = e; if (!t) return; const P = G.player, c = party.of(t);
    if (c) { bend(t, amount, clamp(party.wardOn(t) * (mod('damage_taken') < 1 ? Math.sqrt(mod('damage_taken')) : 1), 0.3, 2)); party.struck(c, from); return; }
    if (t === P || !(amount > 0)) return; party.wake(t); let k = party.markOn(t); // combat has already counted what the Governor knows; this is what his friends add
    if (from !== P) { const f = party.of(from); if (!f) return; k *= mod('ally_power') * f.might(); }
    bend(t, amount, k);
  });
  return dt => {
    const p = G.player; if (!p) return;
    if (p !== seenP) { seenP = p; blessed = cold = 0; seenH = null; if (p.maxStamina) { p._baseStamina = p.maxStamina; }
      let thin = p.thin || 0; Object.defineProperty(p, 'thin', { configurable: true, get: () => thin, set: v => { thin = v > 0 ? v * clamp(mod('altitude'), 0.2, 1.5) : v; } }); // player.js writes it every frame
      if (p.useStamina && !p._useStamina) { const u = p._useStamina = p.useStamina; p.useStamina = a => u(a > 0 ? a * (p.state === 'climb' ? mod('climb_cost') : p.state === 'swim' ? 1 / mod('swim') : 1) * mod('stamina_cost') : a); } }
    if (p._baseStamina) { const m = p._baseStamina * mod('stamina_max'); if (Math.abs(p.maxStamina - m) > 0.5) p.maxStamina = m; }
    const rg = mod('stamina_regen'); if (rg !== 1 && p.stamina < p.maxStamina && p.stamina > (p._st ?? 1e9)) p.stamina = Math.min(p.maxStamina * (1 - 0.35 * (p.thin || 0)), Math.max(p.stamina, p.stamina + (p.stamina - p._st) * (rg - 1))); p._st = p.stamina;
    if (typeof p.coldness === 'number') { const d = p.coldness - cold; if (d > 0 && d < 0.2) p.coldness = cold + d * mod('cold'); cold = p.coldness; } // cold comes on more slowly; it leaves at its own pace
    const B = p._cb; if (B) { const d = poise - B.poise; if (d > 0) B.poise += d * (1 - 1 / Math.max(0.5, mod('poise'))); poise = B.poise; }
    if ((look -= dt) <= 0) { look = 0.8; const r = mod('sight'); if (r > 1 && G.mode === 'play' && !G.combat?.engaged) for (const q of G.L?.interacts || []) { const at = q.p; if (!at || told.has(q) || q._help || Math.hypot(at.x - p.pos.x, at.z - p.pos.z) > 16 * r) continue; told.add(q); G.fx?.ring?.({ x: at.x, y: at.y ?? p.pos.y, z: at.z }, { color: '#f0c65a', r: 1.1 }); } } // a sharper eye: things worth stopping for catch the light once
    const C = G.combat; if (C && typeof C.blessed === 'number') { if (C.blessed > blessed + 0.5) C.blessed *= mod('santiago_time'); blessed = C.blessed; }
    const m = p.horse; if (m && m !== seenH) { seenH = m; if (!m._base) m._base = { s: m.maxStamina || 100, v: m.topSpeed, t: m.turnRate || 1 }; } if (m?._base) { const b = m._base, q = b.s * mod('mount_stamina'); if (Math.abs(q - m.maxStamina) > 0.5) { m.stamina *= q / m.maxStamina; m.maxStamina = q; } if (b.v) m.topSpeed = b.v * mod('mount_speed'); m.turnRate = b.t * mod('mount_turn'); }
  };
}
