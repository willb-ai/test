// Who is who. PEOPLE[id] = full appearance for createHuman; specialists register theirs with addPerson(id, spec) from their own file (see docs/CHARACTERS.md).
export const PEOPLE = {};
const DEF = { height: 1.7, sex: 'm', age: 32, skin: { sheet: 'eu_young', relief: 'young', tone: '#c69a7c' }, eyes: {}, outfit: [] };
export function addPerson(id, spec) { PEOPLE[id] = { ...DEF, ...spec, skin: { ...DEF.skin, ...spec.skin } }; }
/** id | {person:id, ...overrides} | full spec -> resolved spec. A person may carry vary(seed) -> overrides, so a whole company can share one entry */
export function person(s, seed = 1) { const id = typeof s === 'string' ? s : s.person, o = typeof s === 'string' ? {} : { ...s }; delete o.person; delete o.seed; const p = id ? PEOPLE[id] : DEF; if (!p) { console.warn('people: nobody called', id); return person({}); } const v = p.vary ? p.vary(seed) : null, r = { ...p, ...v, ...o }; delete r.vary; r.skin = { ...p.skin, ...v?.skin, ...o.skin }; return r; }
