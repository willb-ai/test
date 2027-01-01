// What the campaign remembers: renown, gold, faith, learned arts, pages found, the calendar, the save.
//
// ---- FOR COMBAT / PLAYER / LEVELS ---------------------------------------------------------------------------------
// G.progress.has(id)            id is one of:
//   ESPADA   rodela_alta  estocada  acero_toledo  escaupil  jineta  hombro_con_hombro
//   FE       ave_maria  confesion  misa  cruz_cumbre  salve  voto_santiago
//   FORTUNA  baquiano  coca  rancho  veedor  lengua  capitan
// G.progress.mod(name, def=1)   -> number: def multiplied by every learned art, the day's feast, and the company's gifts and orders. Names:
//   parry_window  riposte  damage_light  damage_heavy  damage_ranged  damage_mounted  damage_taken  damage_taken_ranged
//   poise  stamina_max  stamina_cost  stamina_regen  climb_cost  cold  altitude  heal  mount_speed  mount_stamina  mount_turn
//   fe_gain  prayer  santiago_time  santiago_power  ally_cooldown  ally_power  ally_hp  oro_gain  fama_gain  sight  parley  swim
//   (costs, cold, altitude, *_taken, *_cooldown: below 1 is good. Everything else: above 1 is good.)
// has('acero_toledo')  heavy blows also break a held guard.        has('estocada')  a blow within 1 s of a parry is a thrust; use mod('riposte').
// G.progress.mercy()   combat: call when a blow would kill the player; true at most once a stage (Confession). Leave him on 1 hp, invulnerable for a second.
// G.progress.fe        0..100, settable. add({fe:n}) applies fe_gain. spendFe(n) -> bool. pray({text,by,dur,fill}) -> Promise (kneels, heals the heart, fills fe).
// G.progress.feast     {name, native, text, prayer, mods} for today; setDate('1533-07-25') moves the calendar. feastOn(date) for any Julian date.
// -------------------------------------------------------------------------------------------------------------------
import { G, on, emit, clamp } from '../core/ctx.js';
import { prayerCaption } from '../ui/party_dom.js';

// ------------------------------------------------------------------------------------------------ the three branches
/** tier 1..4 (diamond: 1, 2, 2, 1). `needs`: any one of these must be learned first. cost in renown. `mods` feed mod(); `say` is the plain effect. */
export const SKILLS = {
  rodela_alta: { branch: 'espada', tier: 1, needs: [], cost: 90, name: 'The High Rodela', native: 'Rodela alta', text: 'The shield goes out to meet the blow, not back to wait for it.', say: 'The moment for a parry is a third longer.', mods: { parry_window: 1.35 } },
  estocada: { branch: 'espada', tier: 2, needs: ['rodela_alta'], cost: 140, name: 'Estocada', native: 'The thrust', text: 'An edge frightens. A point finishes. The Italians wrote books about it; you learned it from a sergeant in a ditch.', say: 'The blow you strike after a parry is a thrust, and does half as much again.', mods: { riposte: 1.5 } },
  escaupil: { branch: 'espada', tier: 2, needs: ['rodela_alta'], cost: 140, name: 'Quilted Cotton', native: 'Escaupil', text: 'Three fingers of cotton, sewn hard. Steel rusts in this country and a sling stone dents it. This only coughs.', say: 'Stones and darts do a third less; every blow a little less.', mods: { damage_taken_ranged: 0.67, damage_taken: 0.94 } },
  acero_toledo: { branch: 'espada', tier: 3, needs: ['estocada', 'escaupil'], cost: 220, name: 'Steel of Toledo', native: 'Acero de Toledo', text: 'They have bronze, and it is good bronze. Lean on the blade and it will tell you which of you is older.', say: 'Heavy blows do a quarter more and break a raised shield.', mods: { damage_heavy: 1.25 } },
  jineta: { branch: 'espada', tier: 3, needs: ['estocada', 'escaupil'], cost: 220, name: 'A la Jineta', native: 'The Moorish seat', text: 'Short stirrups, bent knees, a light hand. The Moors of the frontier rode like this. Castile spent some centuries learning why.', say: 'Your horse turns tighter and tires later, and blows from the saddle land harder.', mods: { mount_stamina: 1.35, mount_turn: 1.15, damage_mounted: 1.2 } },
  hombro_con_hombro: { branch: 'espada', tier: 4, needs: ['acero_toledo', 'jineta'], cost: 320, name: 'Shoulder to Shoulder', native: 'Hombro con hombro', text: 'One of us is a dead man. Four of us, close enough to smell, is a wall with swords in it.', say: 'With a companion near you, you take less harm. Your companions stand a quarter longer.', mods: { ally_hp: 1.25 }, near: { damage_taken: 0.84 } },

  ave_maria: { branch: 'fe', tier: 1, needs: [], cost: 90, name: 'Ave María', native: 'The one prayer you know', text: 'You were never taught letters. Your mother taught you this, over pigs, and it has crossed an ocean without a page to keep it on.', say: 'Prayer fills you half as much again, and closes small wounds.', mods: { prayer: 1.5 } },
  confesion: { branch: 'fe', tier: 2, needs: ['ave_maria'], cost: 140, name: 'Confession', native: 'Ego te absolvo', text: 'A man with a clean account does not fall down so easily. He is not in such a hurry to be excused.', say: 'Once in each passage of the story, a blow that would kill you leaves you standing.', mods: {} },
  misa: { branch: 'fe', tier: 2, needs: ['ave_maria'], cost: 140, name: 'Mass before the March', native: 'Ite, missa est', text: 'A folding altar, a cup the size of an egg, a hundred and sixty men with their heads uncovered and the horses quiet.', say: 'You never begin with less than a third of your faith.', mods: { fe_gain: 1.1 } },
  cruz_cumbre: { branch: 'fe', tier: 3, needs: ['confesion', 'misa'], cost: 220, name: 'The Cross on the Height', native: 'Cruz de cumbre', text: 'Two spars and a rope. From below it will look as if it grew there.', say: 'Raising a Cross on a summit fills your faith, and your renown travels further.', mods: { sight: 1.25 } },
  salve: { branch: 'fe', tier: 3, needs: ['confesion', 'misa'], cost: 220, name: 'Salve Regina', native: 'What sailors sing at dusk', text: 'They sing it out of tune and nobody has ever minded, least of all her.', say: 'When you call on Santiago, your companions rise and everyone near you is mended.', mods: { prayer: 1.15 } },
  voto_santiago: { branch: 'fe', tier: 4, needs: ['cruz_cumbre', 'salve'], cost: 320, name: 'The Vow to Santiago', native: 'Voto a Santiago', text: 'The red cross on the habit is a sword. They gave it to a swineherd. You intend that they should not regret it.', say: 'The cry to Santiago lasts a third longer and carries further.', mods: { santiago_time: 1.33, santiago_power: 1.2 } },

  baquiano: { branch: 'fortuna', tier: 1, needs: [], cost: 90, name: 'Old Hand', native: 'Baquiano', text: 'Twenty years in the Indies. You know which root is a step, which cloud is an hour, and which silence is somebody.', say: 'Climbing costs a quarter less, and cold bites more slowly.', mods: { climb_cost: 0.75, cold: 0.72 } },
  coca: { branch: 'fortuna', tier: 2, needs: ['baquiano'], cost: 140, name: 'The Leaf', native: 'Kuka', text: 'They offer it before they offer their names. Bitter, then nothing, then the hill is shorter than it was.', say: 'Thin air troubles you less, and your breath returns sooner.', mods: { altitude: 0.6, stamina_regen: 1.25 } },
  rancho: { branch: 'fortuna', tier: 2, needs: ['baquiano'], cost: 140, name: 'The Common Pot', native: 'El rancho', text: 'Maize, guinea pig, chilli, and a boot if it comes to that. Captain and groom from one pot, and you eat last.', say: 'Food and dressings restore a third more, and your companions eat with you.', mods: { heal: 1.35 } },
  veedor: { branch: 'fortuna', tier: 3, needs: ['coca', 'rancho'], cost: 220, name: 'The Assayer’s Eye', native: 'Veedor', text: 'The King keeps a man to weigh his fifth. It is as well to have weighed it first.', say: 'You find a quarter more gold, and notice things from further off.', mods: { oro_gain: 1.25, sight: 1.3 } },
  lengua: { branch: 'fortuna', tier: 3, needs: ['coca', 'rancho'], cost: 220, name: 'An Ear for the Tongue', native: 'Lengua', text: 'Not the words. The place where the interpreter stops to breathe, and what he looks at while he does it.', say: 'In talk you sense what an answer will cost, and parley goes further.', mods: { parley: 1.35 } },
  capitan: { branch: 'fortuna', tier: 4, needs: ['veedor', 'lengua'], cost: 320, name: 'Captain of Men', native: 'Capitán', text: 'You have never once raised your voice to them. They have all noticed.', say: 'Your companions answer orders a third sooner, and put more into them.', mods: { ally_cooldown: 0.68, ally_power: 1.15 } },
};
for (const id in SKILLS) SKILLS[id].id = id;
export const BRANCHES = {
  espada: { name: 'Espada', line: 'What the hand knows' },
  fe: { name: 'Fe', line: 'What the heart is fed' },
  fortuna: { name: 'Fortuna', line: 'What the road teaches' },
};

// ------------------------------------------------------------------------------------------------ the calendar (Julian, as they counted it)
export const DATES = { gallo: '1527-08-15', puna: '1531-05-08', sierra: '1532-11-11', banos: '1532-11-15', cajamarca: '1532-11-16', rescate: '1533-01-06', vilcaconga: '1533-11-08', cusco: '1533-11-15', lima: '1541-06-26' };
const jdn = (y, m, d) => { const a = (14 - m) / 12 | 0, Y = y + 4800 - a, M = m + 12 * a - 3; return d + ((153 * M + 2) / 5 | 0) + 365 * Y + (Y / 4 | 0) - 32083; };
const easter = y => { const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, n = d + e + 114; return jdn(y, n / 31 | 0, n % 31 + 1); };
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const P = { // prayers and antiphons of the time, in the words of the time
  ave: ['Ave María, gratia plena, Dominus tecum.', 'Hail Mary, full of grace, the Lord is with thee.'],
  salve: ['Salve, Regina, mater misericordiae: vita, dulcedo, et spes nostra, salve.', 'Hail, Queen, mother of mercy: our life, our sweetness and our hope, hail.'],
  pater: ['Pater noster, qui es in caelis, sanctificetur nomen tuum.', 'Our Father, who art in heaven, hallowed be thy name.'],
  exsurge: ['Exsurge, Domine, et iudica causam tuam.', 'Arise, O Lord, and judge thine own cause.'],
  nonnobis: ['Non nobis, Domine, non nobis, sed nomini tuo da gloriam.', 'Not to us, O Lord, not to us, but to thy name give the glory.'],
  tedeum: ['Te Deum laudamus: te Dominum confitemur.', 'We praise thee, O God: we acknowledge thee to be the Lord.'],
  michael: ['Sancte Michael Archangele, defende nos in proelio.', 'Saint Michael the Archangel, defend us in battle.'],
  martin: ['Domine, si adhuc populo tuo sum necessarius, non recuso laborem.', 'Lord, if thy people still have need of me, I do not refuse the work.'],
  cruz: ['Adoramus te, Christe, et benedicimus tibi.', 'We adore thee, O Christ, and we bless thee.'],
  iacobe: ['O lux et decus Hispaniae, sanctissime Iacobe.', 'O light and honour of Spain, most holy James.'],
  saba: ['Omnes de Saba venient, aurum et thus deferentes.', 'All they from Saba shall come, bringing gold and frankincense.'],
  assumpta: ['Assumpta est Maria in caelum: gaudent angeli.', 'Mary is taken up into heaven: the angels rejoice.'],
  sancti: ['Gaudent in caelis animae sanctorum, qui Christi vestigia sunt secuti.', 'The souls of the saints rejoice in heaven, who followed in the footsteps of Christ.'],
  olivae: ['Isti sunt duae olivae, et duo candelabra lucentia ante Dominum.', 'These are two olive trees, and two candlesticks shining before the Lord.'],
  kyrie: ['Kyrie, eleison. Christe, eleison. Kyrie, eleison.', 'Lord, have mercy. Christ, have mercy. Lord, have mercy.'],
  requiem: ['Requiem aeternam dona eis, Domine, et lux perpetua luceat eis.', 'Eternal rest grant them, O Lord, and let perpetual light shine upon them.'],
  victimae: ['Mors et vita duello conflixere mirando.', 'Death and life have fought a wondrous duel.'],
  veni: ['Veni, Creator Spiritus, mentes tuorum visita.', 'Come, Creator Spirit, visit the minds of thy people.'],
  puer: ['Puer natus est nobis, et filius datus est nobis.', 'Unto us a child is born, and unto us a son is given.'],
};
export const PRAYERS = P;
const f = (name, native, text, prayer, mods) => ({ name, native, text, prayer: P[prayer], mods });
const FIXED = { // month-day
  '01-01': f('The Circumcision of the Lord', 'La Circuncisión', 'The year’s first Mass. Debts are remembered.', 'puer', { fama_gain: 1.1 }),
  '01-06': f('The Epiphany', 'Los Reyes', 'Three kings brought gold to a stable. You have read no more of the verse than that.', 'saba', { oro_gain: 1.25 }),
  '01-20': f('Saint Sebastian', 'San Sebastián', 'They shot him full of arrows and he got up.', 'kyrie', { damage_taken_ranged: 0.8 }),
  '02-02': f('Candlemas', 'La Candelaria', 'Every man carries a light, and every man’s light is the same size.', 'ave', { fe_gain: 1.2 }),
  '03-25': f('The Annunciation', 'La Encarnación', 'Everything turned on one person saying yes.', 'ave', { parley: 1.2 }),
  '04-25': f('Saint Mark', 'San Marcos', 'The litanies are sung round the fields, or where fields ought to be.', 'kyrie', { heal: 1.2 }),
  '05-03': f('The Finding of the Cross', 'La Santa Cruz', 'A day for raising crosses on high places.', 'cruz', { fe_gain: 1.2, climb_cost: 0.9 }),
  '05-08': f('The Apparition of Saint Michael', 'San Miguel', 'The soldier among angels. The men say he was seen over Puná. They founded their first town in his name.', 'michael', { damage_light: 1.1, parry_window: 1.1 }),
  '06-11': f('Saint Barnabas', 'San Bernabé', 'The companion of a greater man, and the better company.', 'pater', { ally_cooldown: 0.85 }),
  '06-24': f('The Birth of Saint John', 'San Juan', 'Fires on every hill in Spain tonight. Here the fires are for somebody else.', 'kyrie', { cold: 0.8 }),
  '06-26': f('Saints John and Paul, Martyrs', 'San Juan y San Pablo, mártires', 'Two brothers, soldiers once, killed quietly in their own house in Rome by men who came in at the door.', 'olivae', { ally_hp: 1.15, parry_window: 1.15 }),
  '06-29': f('Saints Peter and Paul', 'San Pedro y San Pablo', 'The fisherman and the traveller. The pilots keep this one hard.', 'pater', { swim: 1.2, stamina_regen: 1.1 }),
  '07-22': f('Mary Magdalene', 'La Magdalena', 'For those who have a good deal to be forgiven.', 'kyrie', { prayer: 1.25 }),
  '07-25': f('Saint James the Great', 'Santiago', 'The patron of Spain, his day. The trumpets are allowed before breakfast.', 'iacobe', { santiago_time: 1.25, santiago_power: 1.15, damage_mounted: 1.1 }),
  '08-10': f('Saint Lawrence', 'San Lorenzo', 'The stars fall on his night. The men call them his tears.', 'requiem', { damage_taken: 0.95 }),
  '08-15': f('The Assumption of Our Lady', 'La Asunción', 'In Extremadura they will be carrying her round the square. Here there is a log, and a candle end, and the rain.', 'assumpta', { heal: 1.2, stamina_regen: 1.1 }),
  '08-29': f('The Beheading of Saint John', 'San Juan Degollado', 'A king gave a promise at supper, and was held to it.', 'requiem', { parley: 1.1 }),
  '09-08': f('The Birth of Our Lady', 'La Natividad de la Virgen', 'The Virgin of Guadalupe’s own day. Half the company were baptised in sight of her.', 'salve', { heal: 1.2 }),
  '09-14': f('The Exaltation of the Cross', 'La Exaltación de la Cruz', 'It was lost to an emperor of the Persians, and carried home barefoot.', 'cruz', { fe_gain: 1.2 }),
  '09-29': f('Saint Michael the Archangel', 'San Miguel', 'The soldier among angels, his great day.', 'michael', { damage_light: 1.1, parry_window: 1.1 }),
  '10-04': f('Saint Francis', 'San Francisco', 'Your own name-day. He had nothing either, and did not want it back.', 'pater', { fama_gain: 1.1, mount_stamina: 1.1 }),
  '11-01': f('All Saints', 'Todos los Santos', 'The named and the nameless.', 'sancti', { fe_gain: 1.15 }),
  '11-02': f('All Souls', 'Ánimas', 'The bell is rung for the dead until midnight. There is no bell. Somebody beats a pan.', 'requiem', { ally_power: 1.15 }),
  '11-08': f('The Octave of All Saints', 'La octava de Todos los Santos', 'The last of eight days for the dead. Somewhere up the pass there may be more of them.', 'sancti', { ally_hp: 1.15, mount_stamina: 1.15 }),
  '11-11': f('Saint Martin of Tours', 'San Martín', 'A horseman at a city gate cut his cloak in two with his sword, and gave half to a man who was freezing.', 'martin', { cold: 0.7, mount_stamina: 1.1 }),
  '11-30': f('Saint Andrew', 'San Andrés', 'His cross is the ragged one on your banner.', 'cruz', { damage_heavy: 1.1 }),
  '12-08': f('The Conception of Our Lady', 'La Concepción', 'The theologians are still arguing. The soldiers are not.', 'ave', { heal: 1.15 }),
  '12-25': f('The Nativity', 'Navidad', 'Far from any stable you know.', 'puer', { heal: 1.15, fe_gain: 1.15 }),
  '12-28': f('The Holy Innocents', 'Los Inocentes', 'Nothing is begun today.', 'requiem', { damage_taken: 0.95 }),
};
const MOVABLE = { // days from Easter
  '-46': f('Ash Wednesday', 'Miércoles de Ceniza', 'Remember that you are dust. There is no shortage of reminders.', 'kyrie', { prayer: 1.25 }),
  '-7': f('Palm Sunday', 'Domingo de Ramos', 'A king rides into a city, and the city sings.', 'kyrie', { mount_turn: 1.1, parley: 1.1 }),
  '-2': f('Good Friday', 'Viernes Santo', 'No bells from now until the Vigil.', 'cruz', { damage_taken: 0.9 }),
  0: f('Easter Day', 'La Pascua', 'He is not here. That was the whole message.', 'victimae', { prayer: 1.3, heal: 1.2 }),
  39: f('The Ascension', 'La Ascensión', 'A day for looking up.', 'tedeum', { climb_cost: 0.85 }),
  49: f('Pentecost', 'Pascua de Pentecostés', 'Every man heard it in his own tongue. An interpreter’s feast, if ever there was one.', 'veni', { parley: 1.25 }),
  60: f('Corpus Christi', 'Corpus Christi', 'He is carried through the street under a canopy, and everyone kneels as he passes.', 'tedeum', { fe_gain: 1.25 }),
};
const OWN = { '1533-11-15': f('A Saturday of Our Lady', 'Sábado de Nuestra Señora', 'A year to the day since the baths. The city at the navel of the world, and you have come in by the front.', 'tedeum', { fama_gain: 1.15, oro_gain: 1.15 }), '1532-11-16': f('A Saturday of Our Lady', 'Sábado de Nuestra Señora', 'Her day of the week. The Salve was sung last night with the fires of an army for candles.', 'salve', { damage_taken: 0.92, santiago_time: 1.1 }), '1532-11-15': f('A Friday', 'Viernes, día de la Cruz', 'The day of the Cross. No meat, and no drink offered by kings. Say that you are fasting; it is even true.', 'cruz', { parley: 1.2, mount_turn: 1.1 }) };
/** feastOn('1532-11-16') -> {date, label, weekday, name, native, text, prayer:[latin, english], mods}. Ordinary days get their weekday's devotion. */
export function feastOn(date) {
  const [y, m, d] = String(date).split('-').map(Number), j = jdn(y, m, d), w = WEEK[j % 7], md = date.slice(5);
  const F = OWN[date] || MOVABLE[j - easter(y)] || FIXED[md] || (w === 'Sunday' ? f('A Sunday', 'Domingo', 'Mass, and mending.', 'pater', { heal: 1.1 }) : w === 'Saturday' ? f('A Saturday of Our Lady', 'Sábado de Nuestra Señora', 'Her day of the week. The Salve at dusk.', 'salve', { heal: 1.1 }) : w === 'Friday' ? f('A Friday', 'Viernes', 'The day of the Cross. No meat.', 'cruz', { prayer: 1.15 }) : f('An ordinary day', 'De feria', 'No saint in particular. All of them in general.', 'pater', { stamina_regen: 1.05 }));
  return { ...F, date, weekday: w, label: `${w}, ${d} ${MONTH[m - 1]} ${y}` };
}

// ------------------------------------------------------------------------------------------------ the keeper
const KEY = '168.save', BAK = '168.save.bak', VERSION = 2;
const num = (v, d = 0, a = -1e9, b = 1e9) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, strs = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length < 80) : [];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };

export function createProgress() {
  let fe = 0, dirty = false, timer = 0, mercyUsed = false, failed = false, snap = null, quiet = false, kneeling = null, modCache = new Map(), feast = feastOn(DATES.gallo), started = false;
  const touch = () => { dirty = true; if (!timer) timer = setTimeout(() => { timer = 0; if (dirty) p.save(); }, 400); };
  const watch = (o, fn) => new Proxy(o, { set(t, k, v) { if (t[k] !== v) { t[k] = v; fn?.(k, v); touch(); } return true; }, deleteProperty(t, k) { delete t[k]; touch(); return true; } });
  const p = {
    SKILLS, BRANCHES,
    settings: watch({}), choices: watch({}), codex: new Set(), skills: new Set(), results: {}, fama: 0, spent: 0, oro: 0, unlocked: 0, last: null, finished: false, roster: null,
    /** 0..100 */
    get fe() { return fe; }, set fe(v) { const o = fe; fe = clamp(+v || 0, 0, 100); if (Math.floor(o) !== Math.floor(fe)) emit('fe', { value: fe, delta: fe - o }); },
    /** renown not yet spent on an art */
    get free() { return Math.max(0, p.fama - p.spent); },
    get feast() { return feast; }, get date() { return feast.date; },
    setDate(d) { if (d && d !== feast.date) { feast = feastOn(d); modCache.clear(); emit('feast', feast); } return feast; }, feastOn,

    add({ fama = 0, oro = 0, fe: f = 0 } = {}) {
      if (fama) { const n = Math.round(fama * (fama > 0 ? p.mod('fama_gain') : 1)); p.fama = Math.max(0, p.fama + n); quiet = true; emit('fama', n); quiet = false; }
      if (oro) { const n = Math.round(oro * (oro > 0 ? p.mod('oro_gain') : 1)); p.oro = Math.max(0, p.oro + n); emit('oro', n); }
      if (f) p.fe += f * (f > 0 ? p.mod('fe_gain') : 1); if (fama || oro) touch(); return p;
    },
    spendFe(n) { if (fe + 1e-6 < n) return false; p.fe -= n; return true; },
    /** a page found. Renown comes with it, once. */
    unlock(id) { if (!id || p.codex.has(id)) return false; p.codex.add(id); emit('codex', id); p.add({ fama: 12 }); touch(); return true; },

    // ---- arts
    has: id => p.skills.has(id),
    /** '' if it can be learned now, otherwise why not: 'known' | 'needs' | 'renown' */
    why(id) { const s = SKILLS[id]; return !s || p.skills.has(id) ? 'known' : s.needs.length && !s.needs.some(n => p.skills.has(n)) ? 'needs' : p.free < s.cost ? 'renown' : ''; },
    buy(id) { if (p.why(id)) return false; p.skills.add(id); p.spent += SKILLS[id].cost; modCache.clear(); G.audio?.stinger?.('levelup'); emit('skill', id); p.save(); return true; },
    mod(name, def = 1) {
      let v = modCache.get(name); if (v === undefined) { v = 1; for (const id of p.skills) v *= SKILLS[id]?.mods[name] ?? 1; v *= feast.mods[name] ?? 1; modCache.set(name, v); }
      if (p.skills.has('hombro_con_hombro') && SKILLS.hombro_con_hombro.near[name] && G.party?.near?.(6)) v *= SKILLS.hombro_con_hombro.near[name];
      return def * v * (G.party?.modOf?.(name) ?? 1);
    },
    mercy() { if (mercyUsed || !p.has('confesion')) return false; mercyUsed = true; emit('mercy'); return true; },

    // ---- prayer. Reverent and short: he kneels, it is quiet, he gets up.
    /** {text: key of PRAYERS or [latin, english] (default: today's), by: actor who leads, dur, fill, heal} */
    pray({ text, by = null, dur = 5, fill = 40, heal = 0 } = {}) {
      if (kneeling) return kneeling.promise; const a = G.player, words = (typeof text === 'string' ? P[text] : text) || feast.prayer; if (!a || a.dead) return Promise.resolve(false);
      const k = kneeling = { t: 0, dur: G.test?.auto ? Math.min(dur, 1) : dur, rate: fill * p.mod('prayer'), hp: (heal || (p.has('ave_maria') ? 0.3 : 0)) * a.maxHp, a, cap: prayerCaption(words, dur), frozen: !!a.freeze };
      k.promise = new Promise(r => k.done = r); a.vel?.set(0, 0, 0); a.freeze?.(true); if (by) a.face?.(by); a.play?.('kneel_pray', { fade: 0.35 }); by?.play?.('pray', { upper: true }); G.audio?.sfx?.('pray'); G.audio?.duck?.(true); emit('pray', { actor: a, by }); return k.promise;
    },
    get praying() { return !!kneeling; },
    update(dt) { const k = kneeling; if (k) { const d = Math.min(dt, k.dur - k.t); k.t += dt; if (k.a.removed || k.a.dead) return endPrayer(false); p.fe += k.rate * d / k.dur; if (k.hp) k.a.hp = Math.min(k.a.maxHp, k.a.hp + k.hp * d / k.dur); if (k.t >= k.dur) endPrayer(true); } },

    // ---- where we are
    /** the runner calls this as each stage begins */
    checkpoint(level, stage) {
      const same = p.last && p.last.level === level && p.last.stage === stage; mercyUsed = false; if (!same || !snap) snap = { fe, oro: p.oro }; if (failed && same) { fe = snap.fe; p.oro = snap.oro; } failed = false; if (p.has('misa')) fe = Math.max(fe, 35);
      if (p.last?.level !== level || !started) { const id = G.level?.meta?.id; if (DATES[id]) p.setDate(DATES[id]); } started = true;
      p.last = { level, stage, at: Date.now() }; p.unlocked = Math.max(p.unlocked, level); G.party?.autoJoin?.(level); p.save();
    },
    complete(level, score = {}) {
      const r = p.results[level], time = Math.max(0, Math.round(G.time - (score.start || 0))), n = { time, deaths: score.deaths | 0, hits: score.hits | 0, kills: score.kills | 0, times: (r?.times || 0) + 1 };
      p.add({ fama: (r ? 60 : 220) + (n.deaths ? 0 : 60) }); p.results[level] = r ? { ...n, time: Math.min(r.time, time), deaths: Math.min(r.deaths, n.deaths), hits: Math.min(r.hits, n.hits), kills: Math.max(r.kills, n.kills) } : n;
      p.unlocked = Math.max(p.unlocked, level + 1); if (level >= 8) { p.finished = true; p.last = null; p.unlocked = 8; } else p.last = { level: level + 1, stage: 0, at: Date.now() }; p.save();
    },

    // ---- the save
    save() {
      dirty = false; const d = { v: VERSION, at: Date.now(), settings: { ...p.settings }, choices: { ...p.choices }, codex: [...p.codex], skills: [...p.skills], fama: p.fama, oro: p.oro, fe, unlocked: p.unlocked, last: p.last, results: p.results, finished: p.finished, party: G.party?.serialize?.() ?? p.roster };
      let s; try { s = JSON.stringify(d); } catch (e) { console.warn('save', e); return false; } const old = store.get(KEY); if (old && old !== s && parse(old)) store.set(BAK, old); return store.set(KEY, s);
    },
    /** is there a campaign to continue? */
    hasSave: () => !!(p.last || p.finished || p.unlocked > 0),
    /** a new campaign. Settings survive. */
    reset() { clearTimeout(timer); timer = 0; for (const k of Object.keys(p.choices)) delete p.choices[k]; p.codex.clear(); p.skills.clear(); Object.assign(p, { results: {}, fama: 0, spent: 0, oro: 0, unlocked: 0, last: null, finished: false, roster: null }); fe = 0; snap = null; failed = mercyUsed = started = false; modCache.clear(); G.party?.wipe?.(); p.setDate(DATES.gallo); p.save(); },
    load() { const d = parse(store.get(KEY)) || parse(store.get(BAK)); if (!d) return false; adopt(d); return true; },
  };
  function endPrayer(ok) { const k = kneeling; kneeling = null; k.cap.remove(); if (!k.a.removed) { k.a.anim?.stop?.(0.4); k.a.freeze?.(false); } G.audio?.duck?.(false); k.done(ok); }
  function parse(s) { if (!s) return null; try { const d = JSON.parse(s); return d && typeof d === 'object' && num(d.v, 0) >= 1 ? d : null; } catch { return null; } }
  function adopt(d) { // trust nothing: an old, edited or half-written save must never stop the game from starting
    Object.assign(p.settings, obj(d.settings)); for (const [k, v] of Object.entries(obj(d.choices))) if (typeof v === 'string') p.choices[k] = v; strs(d.codex).forEach(i => p.codex.add(i));
    p.fama = num(d.fama, 0, 0, 1e6) | 0; p.oro = num(d.oro, 0, 0, 1e9) | 0; fe = num(d.fe, 0, 0, 100); p.unlocked = num(d.unlocked, 0, 0, 8) | 0; p.finished = !!d.finished; p.results = {}; for (const [k, r] of Object.entries(obj(d.results))) if (/^[0-8]$/.test(k)) { const o = obj(r); p.results[k] = { time: num(o.time), deaths: num(o.deaths), hits: num(o.hits), kills: num(o.kills), times: num(o.times, 1) }; }
    for (const i of strs(d.skills)) if (SKILLS[i]) { p.skills.add(i); } p.spent = [...p.skills].reduce((n, i) => n + SKILLS[i].cost, 0); const l = obj(d.last); p.last = Number.isInteger(l.level) && l.level >= 0 && l.level < 9 ? { level: l.level, stage: Math.max(0, l.stage | 0), at: num(l.at) } : null; p.roster = obj(d.party); modCache.clear(); clearTimeout(timer); timer = 0; dirty = false;
  }
  try { p.load(); } catch (e) { console.warn('save unreadable, starting clean', e); }
  if (p.last) { const ids = Object.keys(DATES); feast = feastOn(DATES[ids[p.last.level]]); }
  on('level-loaded', m => { if (DATES[m?.id]) p.setDate(DATES[m.id]); });
  on('fama', n => { if (!quiet && typeof n === 'number' && n) { p.fama = Math.max(0, p.fama + Math.round(n)); touch(); } }); // levels may simply emit('fama', 20)
  on('fail', () => { failed = true; if (kneeling) endPrayer(false); });
  on('vista', () => { if (p.has('cruz_cumbre')) { p.fe = 100; p.add({ fama: 30 }); } else p.add({ fama: 20, fe: 25 }); });
  on('santiago', () => { if (!p.has('salve')) return; const a = G.player; if (a && !a.dead) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.4); G.party?.raise?.(0.6); });
  const flush = () => { if (dirty) { clearTimeout(timer); timer = 0; p.save(); } }; addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  return p;
}
