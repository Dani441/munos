// Made-up people for showing a real MUN to someone: schools, their MUN directors and named delegates.
// SEED_MUN=<mun id> adds them once. UNSEED_MUN=<mun id> removes them again. Everything added is marked dummy: true.
import { all, get, put, del } from './store.js';
import { uid, makeUser, endSessions } from './logic.js';

const SCHOOLS = [
  ['Doha College', 'Sarah Whitfield', ['Layla Haddad', 'Omar Farouk', 'Priya Nair', 'Daniel Okafor', 'Mariam Al-Kuwari', 'Ethan Brooks', 'Yasmin Saleh']],
  ['Al Bidda International School', 'Khalid Mansour', ['Fatima Al-Thani', 'Rayan Qureshi', 'Sofia Marquez', 'Hamad Al-Sulaiti', 'Chloe Bennett', 'Aditya Menon']],
  ['Pearl Coast Academy', 'Rebecca Hall', ['Noah Fischer', 'Aisha Rahman', 'Lucas Moreau', 'Zara Iqbal', 'Tomás Herrera', 'Hana Yusuf']],
  ['West Bay British School', 'Imran Siddiqui', ['Grace Adeyemi', 'Youssef Benali', 'Mia Kowalski', 'Ali Hassan', 'Ella Thompson']],
];

export function seedMun(mid) {
  const m = get('muns', mid); if (!m) return console.error('seed: no MUN', mid);
  if (get('meta', 'seed-' + mid)) return;
  const coms = all('coms', c => c.mid === mid).sort((a, b) => a.at - b.at);
  const free = coms.flatMap(c => c.seats.filter(s => !s.t && !s.o).map(s => [c, s]));
  let n = 0;
  for (const [i, [school, director, kids]] of SCHOOLS.entries()) {
    if (all('teams', t => t.mid === mid && t.school === school).length) continue;
    const t = put('teams', { id: uid(), mid, school, name: director, email: 'mun@' + school.toLowerCase().replace(/[^a-z]+/g, '') + '.example', size: kids.length, note: '', ok: true, at: Date.now() - (9 - i) * 864e5, dummy: true });
    put('users', { ...get('users', makeUser({ role: 'director', name: school, person: director, school, mid, tid: t.id }).id), dummy: true });
    for (const person of kids) {
      const x = free[n++]; if (!x) break; const [c, s] = x;
      s.t = t.id; put('coms', c);
      put('users', { ...get('users', makeUser({ role: 'delegate', name: s.n, country: s.k, cid: c.id, mid, tid: t.id, person, school }).id), dummy: true });
    }
  }
  put('meta', { id: 'seed-' + mid, at: Date.now() });
  console.log(`Added made-up people to ${m.name}: ${n} delegates in ${SCHOOLS.length} schools`);
}

export function unseedMun(mid) {
  const teams = new Set(all('teams', t => t.mid === mid && t.dummy).map(t => t.id));
  all('users', u => u.mid === mid && u.dummy).forEach(u => { del('users', u.id); endSessions(u.id); del('marks', u.id); all('points', p => p.uid === u.id).forEach(p => del('points', p.id)); });
  all('coms', c => c.mid === mid).forEach(c => { let ch = false; for (const s of c.seats) if (teams.has(s.t)) { delete s.t; ch = true; } for (const k of Object.keys(c.roll || {})) if (!get('users', k)) { delete c.roll[k]; ch = true; } if (ch) put('coms', c); });
  teams.forEach(id => del('teams', id)); del('meta', 'seed-' + mid);
  if (teams.size) console.log('Removed the made-up people from', get('muns', mid)?.name);
}
