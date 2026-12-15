// A small made-up MUN for trying every view. Logins: delegate / delegate, chair / chair, organiser / organiser.
import fs from 'fs';
import { all, put, putFile } from './store.js';
import { uid, hash, saveCom, makeUser, genPass, removeMun, Bad } from './logic.js';

const DAY = 864e5, read = f => fs.readFileSync(new URL('../demo/' + f, import.meta.url));
export async function makeDemo() {
  all('muns', m => m.demo).forEach(removeMun);
  for (const n of ['delegate', 'chair', 'organiser']) if (all('users', u => u.username === n).length) throw new Bad(`The username ${n} is already used by someone else.`);
  const t = Date.now(), day = n => new Date(t + n * DAY).toISOString().slice(0, 10), ago = min => t - min * 6e4, id = uid();
  const m = put('muns', { id, demo: true, status: 'live', at: t, decided: t, joinOpen: true, joinCode: '', reason: '', name: 'Demo MUN', short: 'DEMO', school: 'Example International School', country: 'qa', city: 'Doha', venue: 'Main auditorium', start: day(0), end: day(2), opens: ago(60 * 24 * 14), closes: Date.parse(day(0)) - 432e5, started: t, zone: 'Asia/Qatar', fee: 'Free', website: '', help: 'Ask at the registration desk',
    about: 'This is a made-up MUN for trying out the website. The people, schools and resolutions in it are not real.', info: 'Formal dress. Bring a charged laptop or tablet. Lunch is provided.',
    schedule: 'Day 1\n08:00 Registration\n09:00 Opening ceremony\n10:00 Lobbying and merging\n12:30 Lunch\n13:30 Committee session 1\n15:30 Resolutions due\n16:00 End of day\n\nDay 2\n08:30 Roll call\n08:45 Committee session 2\n10:30 Break\n11:00 Committee session 3\n12:30 Lunch\n13:30 Committee session 4\n16:00 End of day\n\nDay 3\n08:30 Roll call\n08:45 Final debates\n11:30 Group photos\n12:00 Closing ceremony and awards',
    contact: { name: 'Noor Example', role: 'Secretary-General', email: 'organiser@example.com', phone: '' } });
  const S = s => s.split(' ').map(k => ({ k })), mk = (name, abbr, topics, seats) => saveCom({ name, abbr, topics, seats, chairs: 1 }, m);
  const hrc = mk('Human Rights Council', 'UNHRC', ['Access to clean water in areas of conflict', 'The digital privacy of minors'], S('qa ke jp fr br in us gb za eg mx no'));
  const sc = mk('Security Council', 'UNSC', ['Protecting humanitarian workers'], S('cn fr ru gb us bh co gr pk pa')), who = mk('World Health Organization', 'WHO', ['Preparing for future pandemics'], [...S('qa in ng de br id ca kr au'), { n: 'Doctors of the World', o: true }]);
  const user = async (role, name, c, country, person, school, login) => { const u = await makeUser({ role, name, country, cid: c?.id, mid: id, person, school, password: genPass() }); const d = all('users', x => x.id === u.id)[0]; if (login) { d.username = login; d.hash = await hash(login); put('users', d); } return d.id; };
  await user('admin', 'Noor Example', null, '', '', '', 'organiser'); await user('chair', 'Layla Hassan', hrc, '', '', '', 'chair'); await user('chair', 'Omar Said', sc); await user('chair', 'Mei Tan', who);
  const A = 'Example International School', B = 'Riverside Academy', qa = await user('delegate', 'Qatar', hrc, 'qa', 'Yousef Ali', A, 'delegate'), ke = await user('delegate', 'Kenya', hrc, 'ke', 'Amina Otieno', B), jp = await user('delegate', 'Japan', hrc, 'jp', 'Haruto Mori', A), fr = await user('delegate', 'France', hrc, 'fr', 'Camille Petit', B), br = await user('delegate', 'Brazil', hrc, 'br', 'Lucas Rocha', A);
  await user('delegate', 'China', sc, 'cn', 'Li Na Chen', B); await user('delegate', 'India', who, 'in', 'Priya Nair', A);
  const file = async (name, by, c) => { const d = read(name), f = { id: uid(), name, size: d.length, type: name.split('.').pop(), by, mid: id, cid: c.id, at: t }; await putFile(f.id, d); put('files', f); return { id: f.id, name, size: f.size, type: f.type }; };
  for (const c of [hrc, sc, who]) if (c === hrc) put('docs', { id: uid(), cid: c.id, at: ago(900), title: 'Research report: clean water in conflict', file: await file('Research report.pdf', 'demo', c) });
  const reso = async (by, title, topic, f, status, co, x = {}) => put('resos', { id: uid(), cid: hrc.id, code: '', by, title, topic, co: co.map(([u, ok]) => ({ uid: u, ok })), file: await file(f, by, hrc), status, feedback: [], fwd: { org: false, uids: [] }, created: ago(300), updated: ago(60), ...x });
  const [w, p] = hrc.topics, r1 = await reso(ke, 'Protecting water systems during conflict', w, 'Water systems.pdf', 'approved', [[jp, true], [br, true], [qa, true]], { code: 'UNHRC/2', feedback: [{ by: 'Chair', text: 'Clear and well structured. Approved for debate.', at: ago(90) }] });
  const r0 = await reso(fr, 'A repair fund for damaged wells', w, 'Repair fund.docx', 'passed', [[ke, true], [jp, true], [br, true]], { code: 'UNHRC/1', updated: ago(200) });
  await reso(jp, 'Safer defaults for young users', p, 'Safer defaults.docx', 'submitted', [[fr, true], [br, true], [ke, true]], { updated: ago(20) });
  await reso(qa, 'Teaching digital privacy in schools', p, 'Digital privacy.docx', 'draft', [[jp, true], [br, null], [fr, true]], { updated: ago(10) });
  const am = (by, type, where, t_, reason, status, min) => put('amends', { id: uid(), cid: hrc.id, rid: r1.id, by, at: ago(min), status, type, where, t: t_, reason }), a = am(fr, 'modify', '2', 'Calls upon Member States to agree safe passage for repair teams within 48 hours of a request;', 'A clear time limit makes the clause easier to enforce.', 'pending', 12);
  am(br, 'add', '5', 'Encourages regional training for local repair engineers.', '', 'passed', 40);
  const elig = [qa, ke, jp, fr, br], vote = x => put('votes', { id: uid(), cid: hrc.id, kind: 'substantive', threshold: 'simple', noAbstain: false, veto: false, elig, ...x });
  vote({ title: 'UNHRC/1: A repair fund for damaged wells', ref: { t: 'reso', id: r0.id }, at: ago(210), closed: ago(200), open: false, ballots: { [qa]: 'for', [ke]: 'for', [jp]: 'for', [fr]: 'for', [br]: 'abstain' }, result: { for: 4, against: 0, abstain: 1, veto: [], pass: true } });
  vote({ title: 'Amendment by France to UNHRC/2', ref: { t: 'amend', id: a.id }, at: ago(2), open: true, ballots: { [ke]: 'for', [fr]: 'for' } });
  put('motions', { id: uid(), cid: hrc.id, from: br, at: ago(6), status: 'pending', k: 'unmod', min: 10, per: null, topic: '', text: 'We need time to merge two amendments.', seconds: [jp] });
  const note = (from, to, text, min, status = 'delivered', r = false) => put('notes', { id: uid(), cid: hrc.id, at: ago(min), from, to, text, read: r, status });
  note(ke, qa, 'Thank you for supporting our resolution. Would you speak in favour of clause 3?', 35, 'delivered', true); note(qa, ke, 'Happy to. I will focus on the repair teams.', 30, 'delivered', true); note(ke, qa, 'Great. We are up after the break.', 8); note('chair', qa, 'Please ask Brazil to confirm before you submit your resolution.', 15); note(jp, 'chair', 'Could you check our resolution before lunch?', 18); note(fr, br, 'Will you vote for our amendment?', 4, 'pending');
  hrc.roll = { [qa]: 'pv', [ke]: 'p', [jp]: 'p', [fr]: 'pv', [br]: 'p' }; hrc.now = { r: r1.id, a: a.id }; put('coms', hrc);
  const mark = (u, s, d, w_, r, n = '') => put('marks', { id: u, cid: hrc.id, s: { speaking: s, diplomacy: d, writing: w_, rules: r }, note: n }); mark(qa, 4, 4, 3, 4); mark(ke, 5, 4, 5, 4, 'Strong opening speech.'); mark(jp, 3, 5, 4, 4); mark(fr, 4, 3, 4, 5);
}
