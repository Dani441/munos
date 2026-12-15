// Two made-up MUNs for trying every view: one under way and one with signups open.
// Codes: DELEGATE, CHAIR, SCHOOL (a MUN director), ORGANISER, and SCHOOL2 and ORGANISER2 for the second MUN.
import fs from 'fs';
import { all, put, putFile } from './store.js';
import { uid, saveCom, makeUser, removeMun } from './logic.js';

const DAY = 864e5, read = f => fs.readFileSync(new URL('../demo/' + f, import.meta.url));
export async function makeDemo() {
  all('muns', m => m.demo).forEach(removeMun);
  all('users', u => ['DELEGATE', 'CHAIR', 'SCHOOL', 'ORGANISER', 'SCHOOL2', 'ORGANISER2'].includes(u.code)).forEach(u => { throw new Error(`The code ${u.code} is in use.`); });
  const t = Date.now(), day = n => new Date(t + n * DAY).toISOString().slice(0, 10), ago = min => t - min * 6e4, id = uid();
  const m = put('muns', { id, demo: true, status: 'live', at: t, decided: t, joinOpen: true, joinCode: '', reason: '', name: 'Demo MUN', short: 'DEMO', school: 'Palm Bay School', country: 'qa', city: 'Doha', venue: 'Main auditorium', start: day(0), end: day(2), opens: ago(60 * 24 * 14), closes: Date.parse(day(0)) - 432e5, started: ago(190), vet: true, who: 'both', pick: 'schools', max: 30, zone: 'Asia/Qatar', fee: 'Free', website: '', help: 'Ask at the registration desk',
    about: 'This is a made-up MUN for trying out the website. The people, schools and resolutions in it are not real.', info: 'Formal dress. Bring a charged laptop or tablet. Lunch is provided.',
    schedule: 'Day 1\n08:00 Registration\n09:00 Opening ceremony\n10:00 Lobbying and merging\n12:30 Lunch\n13:30 Committee session 1\n15:30 Resolutions due\n16:00 End of day\n\nDay 2\n08:30 Roll call\n08:45 Committee session 2\n10:30 Break\n11:00 Committee session 3\n12:30 Lunch\n13:30 Committee session 4\n16:00 End of day\n\nDay 3\n08:30 Roll call\n08:45 Final debates\n11:30 Group photos\n12:00 Closing ceremony and awards',
    contact: { name: 'Noor Example', role: 'Secretary-General', email: 'organiser@example.com', phone: '' } });
  const S = s => s.split(' ').map(k => ({ k })), mk = (name, abbr, topics, seats) => saveCom({ name, abbr, topics, seats, chairs: 1 }, m);
  const hrc = mk('UNESCO General Conference', 'UNESCO', ['Protecting cultural heritage in armed conflict', 'Artificial intelligence in the classroom'], S('qa ke jp fr br in us gb za eg mx no'));
  const sc = mk('Security Council', 'UNSC', ['Keeping shipping routes safe'], S('cn fr ru gb us bh co gr pk pa')), who = mk('World Health Organization', 'WHO', ['Clean air in growing cities'], [...S('qa in ng de br id ca kr au'), { n: 'Doctors of the World', o: true }]);
  const A = 'Palm Bay School', B = 'Northgate Academy', seat = (c, k) => c.seats.find(x => x.k === k);
  const user = (role, name, c, x = {}) => makeUser({ role, name, cid: c?.id, mid: id, ...x }).id;
  const team = (mid, school, name, email, size, x = {}) => put('teams', { id: uid(), mid, school, name, email, size, note: '', ok: true, at: t - 9 * DAY, ...x });
  const ta = team(id, A, 'Dana Khoury', 'director@example.com', 7), tb = team(id, B, 'Peter Lang', 'mun@northgate.example', 6);
  const give = (c, tm, k) => { seat(c, k).t = tm.id; put('coms', c); }, stu = (c, tm, k, person, code) => { give(c, tm, k); const x = seat(c, k); return makeUser({ role: 'delegate', name: x.n, country: k, cid: c.id, mid: c.mid, tid: tm.id, person, school: tm.school, code }).id; };
  user('admin', 'Noor Example', null, { code: 'ORGANISER' }); user('chair', 'Maya Suleiman', hrc, { code: 'CHAIR' }); user('chair', 'Adam Reyes', sc); user('chair', 'Sofia Lindqvist', who);
  user('director', A, null, { person: 'Dana Khoury', school: A, tid: ta.id, code: 'SCHOOL' }); user('director', B, null, { person: 'Peter Lang', school: B, tid: tb.id });
  const qa = stu(hrc, ta, 'qa', 'Karim Nasser', 'DELEGATE'), jp = stu(hrc, ta, 'jp', 'Ren Takeda'), br = stu(hrc, ta, 'br', 'Bruno Lima'), ke = stu(hrc, tb, 'ke', 'Zawadi Njoroge'), fr = stu(hrc, tb, 'fr', 'Elise Laurent');
  const in_ = makeUser({ role: 'delegate', name: 'India', country: 'in', cid: hrc.id, mid: id, person: 'Arjun Rao', school: 'Came alone' }).id;
  stu(sc, ta, 'fr', 'Salma Aziz'); const cn = stu(sc, tb, 'cn', 'Wei Zhang'), gb = stu(sc, tb, 'gb', 'Harry Cole'), gr = stu(sc, ta, 'gr', 'Nikos Pappas'); stu(who, ta, 'de', 'Lena Vogt'); stu(who, tb, 'ng', 'Ngozi Eze'); give(who, ta, 'ca');
  const file = async (name, by, c) => { const d = read(name), f = { id: uid(), name, size: d.length, type: name.split('.').pop(), by, mid: id, cid: c.id, at: t }; await putFile(f.id, d); put('files', f); return { id: f.id, name, size: f.size, type: f.type }; };
  for (const c of [hrc, sc, who]) if (c === hrc) put('docs', { id: uid(), cid: c.id, at: ago(900), title: 'Research report: heritage in conflict', file: await file('Research report.pdf', 'demo', c) });
  const reso = async (by, title, topic, f, status, co, x = {}) => put('resos', { id: uid(), cid: hrc.id, code: '', by, title, topic, co: co.map(([u, ok]) => ({ uid: u, ok })), file: await file(f, by, hrc), status, feedback: [], fwd: { org: false, uids: [] }, created: ago(300), updated: ago(60), ...x });
  const [w, p] = hrc.topics, r1 = await reso(ke, 'Keeping heritage sites safe in conflict', w, 'Heritage sites.pdf', 'approved', [[jp, true], [br, true], [qa, true]], { code: 'UNESCO/2', feedback: [{ by: 'Chair', text: 'Clear and well structured. Approved for debate.', at: ago(90) }] });
  const r0 = await reso(fr, 'A safe storage fund for museums at risk', w, 'Safe storage fund.docx', 'passed', [[ke, true], [jp, true], [br, true]], { code: 'UNESCO/1', updated: ago(200) });
  await reso(jp, 'Clear classroom rules for using AI', p, 'Clear rules.docx', 'submitted', [[fr, true], [br, true], [ke, true]], { updated: ago(20) });
  await reso(qa, 'Training teachers to work with AI', p, 'Teacher training.docx', 'draft', [[jp, true], [br, null], [fr, true]], { updated: ago(10) });
  const am = (by, type, where, t_, reason, status, min) => put('amends', { id: uid(), cid: hrc.id, rid: r1.id, by, at: ago(min), status, type, where, t: t_, reason }), a = am(fr, 'modify', '2', 'Calls upon Member States to train local teams to record and protect collections within one year;', 'A clear time limit makes the clause easier to enforce.', 'pending', 12);
  am(br, 'add', '5', 'Encourages museums to keep digital copies of their records.', '', 'passed', 40);
  const elig = [qa, ke, jp, fr, br, in_], vote = x => put('votes', { id: uid(), cid: hrc.id, kind: 'substantive', threshold: 'simple', noAbstain: false, veto: false, elig, ...x });
  vote({ title: 'UNESCO/1: A safe storage fund for museums at risk', ref: { t: 'reso', id: r0.id }, at: ago(210), closed: ago(200), open: false, ballots: { [qa]: 'for', [ke]: 'for', [jp]: 'for', [fr]: 'for', [br]: 'abstain' }, result: { for: 4, against: 0, abstain: 1, veto: [], pass: true } });
  vote({ title: 'Amendment by France to UNESCO/2', ref: { t: 'amend', id: a.id }, at: ago(2), open: true, ballots: { [ke]: 'for', [fr]: 'for' } });
  put('motions', { id: uid(), cid: hrc.id, from: br, at: ago(6), status: 'pending', k: 'unmod', min: 10, per: null, topic: '', text: 'We need time to merge two amendments.', seconds: [jp] });
  const note = (from, to, text, min, status = 'delivered', r = false) => put('notes', { id: uid(), cid: hrc.id, at: ago(min), from, to, text, read: r, status });
  note(ke, qa, 'Thank you for supporting our resolution. Would you speak in favour of clause 3?', 35, 'delivered', true); note(qa, ke, 'Happy to. I will focus on sharing lists of sites.', 30, 'delivered', true); note(ke, qa, 'Great. We are up after the break.', 8); note('chair', qa, 'Please ask Brazil to confirm before you submit your resolution.', 15); note(jp, 'chair', 'Could you check our resolution before lunch?', 18); note(fr, br, 'Will you vote for our amendment?', 4, 'pending');
  hrc.roll = { [qa]: 'pv', [ke]: 'p', [jp]: 'p', [fr]: 'pv', [br]: 'p', [in_]: 'a' }; hrc.now = { r: r1.id, a: a.id }; put('coms', hrc);
  // points given so far. Resolutions and amendments add their own.
  const pt = (u, k, v, min) => put('points', { id: uid(), cid: hrc.id, uid: u, k, v, at: ago(min) });
  [[ke, 'speech', 3, 130], [ke, 'question', 1, 95], [ke, 'team', 2, 150], [qa, 'speech', 2, 120], [qa, 'question', 2, 88], [fr, 'speech', 2, 110], [fr, 'question', 1, 84], [fr, 'question', 1, 60], [jp, 'speech', 1, 105], [jp, 'writing', 2, 70], [br, 'question', 1, 92], [br, 'warn', -1, 40]].forEach(x => pt(...x)); put('marks', { id: ke, cid: hrc.id, note: 'Strong opening speech.' });
  sc.award = { win: cn, run: [gb, gr], stage: 0, at: ago(5) }; put('coms', sc);

  // The second MUN: next month, signups open, one school waiting to be confirmed and one part-way through choosing.
  const id2 = uid(), m2 = put('muns', { id: id2, demo: true, status: 'live', at: t + 1, decided: t, started: null, joinOpen: true, joinCode: '', reason: '', who: 'both', pick: 'schools', vet: true, max: 12, name: 'Demo Spring MUN', short: 'SPRING', school: 'Cedar Hill School', country: 'qa', city: 'Al Wakrah', venue: 'School theatre', start: day(45), end: day(46), opens: ago(60 * 24 * 5), closes: t + 38 * DAY, zone: 'Asia/Qatar', fee: 'QAR 50', website: '', help: 'Ask at the front desk',
    about: 'A made-up MUN with signups open, so you can try signing up a school or a student. Nobody in it is real.', info: 'Formal dress. Lunch is included.', schedule: 'Day 1\n08:00 Registration\n09:00 Opening ceremony\n10:00 Lobbying\n13:00 Debate\n\nDay 2\n08:30 Debate\n13:00 Awards', contact: { name: 'Hana Example', role: 'MUN director', email: 'hana@example.com', phone: '' } });
  const mk2 = (name, abbr, topics, seats) => saveCom({ name, abbr, topics, seats, chairs: 1 }, m2), e2 = mk2('Economic and Social Council', 'ECOSOC', ['Fair pay for young workers'], S('qa us gb fr de br in za eg jp ke mx')), u2 = mk2('Environment Assembly', 'UNEA', ['Plastic in the oceans'], S('qa us gb fr de br in za no id ph cl')), l2 = mk2('Arab League', 'LAS', ['Water security'], S('qa sa ae eg jo kw bh om ma'));
  for (const [c, n] of [[e2, 'Tariq Saeed'], [u2, 'Chloe Wong'], [l2, 'Huda Amin']]) makeUser({ role: 'chair', name: n, cid: c.id, mid: id2 });
  makeUser({ role: 'admin', name: 'Hana Example', mid: id2, code: 'ORGANISER2' });
  const t1 = team(id2, A, 'Dana Khoury', 'director@example.com', 8), t2 = team(id2, 'Harbour View School', 'Julia Stone', 'mun@harbourview.example', 10, { ok: false, note: 'We would love a permanent member if one is free.', at: ago(50) });
  makeUser({ role: 'director', name: A, person: 'Dana Khoury', school: A, mid: id2, tid: t1.id, code: 'SCHOOL2' }); makeUser({ role: 'director', name: 'Harbour View School', person: 'Julia Stone', school: 'Harbour View School', mid: id2, tid: t2.id });
  stu(e2, t1, 'jp', 'Ren Takeda'); stu(u2, t1, 'no', 'Karim Nasser'); stu(l2, t1, 'qa', 'Bruno Lima'); give(e2, t1, 'ke'); give(u2, t1, 'ph');
}
