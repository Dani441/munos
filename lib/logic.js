// Every rule about who can see what and who can do what lives here.
import crypto from 'crypto';
import { get, all, put, del, delFile, persistent } from './store.js';
import { MOTIONS, P5, RESO_STATUS, motionVote } from '../public/rules.js';
import { CNAME } from '../public/countries.js';
import { makeDemo } from './demo.js';
import { zoneFor, midnight } from './zones.js';
import { hostActions, ownerView, sweepReqs } from './hosts.js';

export class Bad extends Error {}
export const need = (x, m) => { if (!x) throw new Bad(m); return x; };
export const uid = () => crypto.randomBytes(8).toString('hex');
const now = () => Date.now();
export const str = (v, max, name, req = true) => {
  v = String(v ?? '').replace(/\r/g, '').trim();
  if (req && !v) throw new Bad(`${name} is empty.`);
  if (v.length > max) throw new Bad(`${name} is too long (${max} characters at most).`);
  return v;
};
const int = (v, lo, hi, name) => { v = Math.round(Number(v)); if (!(v >= lo && v <= hi)) throw new Bad(`${name} must be between ${lo} and ${hi}.`); return v; };
const one = (v, set, name) => need((Array.isArray(set) ? set.includes(v) : typeof v === 'string' && Object.hasOwn(set, v)) && v, `${name} is not valid.`);

/* ---------- passwords ---------- */
const WORDS = 'amber anchor april arrow atlas basil beacon birch breeze canyon cedar cobalt comet copper coral crane delta desert eagle ember falcon fern fjord forest garnet glacier harbor hazel heron island ivory jade jasmine juniper lagoon lark lemon lotus maple marble meadow mint monsoon nectar ocean olive onyx opal orchid pearl pebble pine prairie quartz raven reef river saffron sage silver summit tiger topaz tulip valley velvet willow zephyr'.split(' ');
export const genPass = () => { const w = () => WORDS[crypto.randomInt(WORDS.length)]; return `${w()}-${w()}-${crypto.randomInt(100, 1000)}`; };
const scrypt = (p, s) => new Promise((ok, no) => crypto.scrypt(p, s, 32, { N: 4096 }, (e, k) => e ? no(e) : ok(k)));
export const hash = async p => { const s = crypto.randomBytes(12); return s.toString('hex') + ':' + (await scrypt(p, s)).toString('hex'); };
export const check = async (p, h) => { const [s, k] = h.split(':'); return crypto.timingSafeEqual(await scrypt(String(p), Buffer.from(s, 'hex')), Buffer.from(k, 'hex')); };

/* ---------- helpers ---------- */
export const isAdm = u => ['admin', 'host', 'owner'].includes(u.role);
// The MUN an account is working on. Owners can open any, "hosts" (schools with an organiser account) only their own.
export const munOf = (u, id) => { if (u.role === 'owner') return get('muns', id); if (u.role !== 'host') return get('muns', u.mid); const l = all('muns', m => m.host === u.id); return l.find(m => m.id === id) || (l.length === 1 ? l[0] : undefined); };
const DAY = 864e5;
const zone = m => m.zone || zoneFor(m.country);
const begins = m => midnight(m.start, zone(m));
export const isOver = m => now() >= midnight(m.end, zone(m), 1); // the last day runs until 11:59 pm where the MUN is
export const deleteAt = m => midnight(m.end, zone(m), 2);        // one full day after that
// An MUN is ongoing once its organiser presses Start. Nobody can join after that, or once the first day has come.
export const ongoing = m => !!m.started && !isOver(m);
export const signup = m => m.started || now() >= begins(m) || m.joinOpen === false || m.closes && now() >= m.closes ? 'closed' : m.opens && now() < m.opens ? 'soon' : 'open';
// MUNs from before the Start button existed: those already under way count as started.
export const upgrade = () => all('muns', m => m.started === undefined).forEach(m => { const { tz, ...x } = m; x.zone = zoneFor(m.country); x.started = m.demo || now() >= begins(x) ? now() : null; put('muns', x); });
const nm = id => { const u = get('users', id); return u ? u.name : 'Former delegation'; };
const dels = cid => all('users', u => u.role === 'delegate' && u.cid === cid);
const DEFCFG = { minCo: 3, notes: 'moderated', resos: true, amends: true, motions: true, veto: false };
const inCom = (c, id) => { const u = get('users', id); return need(u && u.cid === c.id && u.role === 'delegate' && u, 'That delegation is not in this committee.'); };
const mine = (coll, id, c) => { const d = get(coll, id); return need(d && d.cid === c.id && d, 'That item no longer exists.'); };
const isChair = u => u.role !== 'delegate';
const author = u => isChair(u) ? 'chair' : u.id;
const onRes = (r, id) => r.by === id || r.co.some(x => x.uid === id && x.ok !== false);
export const seesReso = (u, r) => isChair(u) || onRes(r, u.id) || ['approved', 'passed', 'failed'].includes(r.status) || r.fwd.uids.includes(u.id);
export const dropFile = id => { del('files', id); delFile(id).catch(() => {}); };
// Puts a resolution (and perhaps one amendment) on the projector.
const show = (c, r, a) => { c.now = { r: r || null, a: a || null }; put('coms', c); };
function nextCode(c) { let n = 1; while (all('resos', r => r.cid === c.id && r.code === `${c.abbr}/${n}`).length) n++; return `${c.abbr}/${n}`; }
export function tally(v) {
  const n = { for: 0, against: 0, abstain: 0 }, veto = [];
  for (const [id, b] of Object.entries(v.ballots)) { n[b]++; if (v.veto && b === 'against' && P5.includes(get('users', id)?.country)) veto.push(id); }
  return { ...n, veto, pass: !veto.length && (v.threshold === 'twothirds' ? n.for > 0 && n.for >= 2 * n.against : n.for > n.against) };
}
function openVote(c, v) {
  need(!all('votes', x => x.cid === c.id && x.open).length, 'Close the vote that is already open first.');
  const elig = dels(c.id).filter(u => c.roll[u.id] !== 'a' && (v.kind === 'procedural' || !u.observer)).map(u => u.id); need(elig.length, 'No delegations are present to vote.');
  put('votes', { id: uid(), cid: c.id, at: now(), open: true, ballots: {}, elig, veto: false, noAbstain: v.kind === 'procedural', ...v });
}
const slug = t => t.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const taken = x => all('users', u => u.username === x).length > 0;
// "guard" runs at the last moment, so two people cannot take the same seat at once.
export async function makeUser({ role, name, country, cid, mid, observer, username, password, person, school, fresh }, guard) {
  if (username) username = need(/^[a-z0-9._-]{3,50}$/i.test(username) && username.toLowerCase(), 'Usernames need 3 to 50 letters, numbers, dots or dashes.');
  if (password) need(String(password).length >= 6 && String(password).length <= 100, 'Passwords need at least 6 characters.');
  password = password ? String(password) : genPass();
  const h = await hash(password); guard?.();
  const m = get('muns', mid), c = get('coms', cid);
  if (username) need(!taken(username), `The username ${username} is taken.`);
  else {
    const base = [m && slug(m.short), c && slug(c.abbr), slug(name) || 'user'].filter(Boolean).join('-').slice(0, 44).replace(/-$/, '');
    username = base; for (let i = 2; taken(username); i++) username = `${base}-${i}`;
  }
  const u = put('users', { id: uid(), role, username, hash: h, name, country: country || '', cid: cid || null, mid: mid || null, observer: !!observer, ...(person ? { person, school } : {}), ...(fresh ? { fresh } : {}) });
  return cred(u, password);
}
const cred = (u, password) => ({ id: u.id, name: u.name, role: u.role, username: u.username, password, country: u.country, committee: get('coms', u.cid)?.abbr || '', mun: get('muns', u.mid)?.name || '' });
async function renew(u) { const p = genPass(); u.hash = await hash(p); delete u.def; delete u.fresh; put('users', u); endSessions(u.id); return cred(u, p); }
export const endSessions = (id, keep) => all('sess', s => s.uid === id && s.id !== keep).forEach(s => del('sess', s.id));
// Someone who leaves a committee also leaves any vote that is still open.
const leaveVotes = u => all('votes', v => v.open && v.cid === u.cid && v.elig.includes(u.id)).forEach(v => { v.elig = v.elig.filter(x => x !== u.id); delete v.ballots[u.id]; put('votes', v); });
function removeUser(u) {
  leaveVotes(u);
  del('users', u.id); del('marks', u.id); endSessions(u.id);
  const c = get('coms', u.cid); if (c?.roll[u.id]) { delete c.roll[u.id]; put('coms', c); }
  all('resos', r => r.co.some(x => x.uid === u.id)).forEach(r => { r.co = r.co.filter(x => x.uid !== u.id); put('resos', r); });
}

const PARTS = ['motions', 'notes', 'resos', 'amends', 'votes', 'docs', 'marks'];
function removeCom(c) {
  all('users', x => x.cid === c.id).forEach(u => { del('users', u.id); endSessions(u.id); });
  for (const k of PARTS) all(k, d => d.cid === c.id).forEach(d => { if (d.file) dropFile(d.file.id); del(k, d.id); });
  del('coms', c.id);
}
export function removeMun(m) {
  all('coms', c => c.mid === m.id).forEach(removeCom);
  all('users', u => u.mid === m.id).forEach(u => { del('users', u.id); endSessions(u.id); });
  all('files', f => f.mid === m.id).forEach(f => dropFile(f.id));
  del('muns', m.id);
}
// Keeps the free database small: finished MUNs, old rejected requests and abandoned uploads.
export function sweep() {
  const gone = all('muns', m => now() >= deleteAt(m) || m.status === 'rejected' && now() - m.decided > 14 * DAY || m.status === 'pending' && now() - m.at > 60 * DAY);
  gone.forEach(removeMun);
  const used = new Set([...all('resos'), ...all('docs')].map(d => d.file?.id));
  all('files', f => !used.has(f.id) && now() - f.at > DAY).forEach(f => dropFile(f.id));
  sweepReqs(); all('sess', s => now() - s.at > 14 * DAY).forEach(s => del('sess', s.id));
  return gone.map(m => m.name);
}

/* ---------- MUNs: applications, seats, registration ---------- */
const MAX = { coms: 20, seats: 200, mb: 60 };
const date = (v, name) => need(/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v) && v, `${name} is not a valid date.`);
function readMun(b, m) {
  if (m.host) b = { ...b, school: get('users', m.host)?.school || b.school }; // the school that was checked
  const o = { name: str(b.name, 100, 'The MUN’s name'), short: str(b.short, 10, 'The short name').replace(/[^\p{L}\p{N}]/gu, '') || need(null, 'The short name needs letters or numbers.'), school: str(b.school, 120, 'The school or organisation'),
    country: need(CNAME[b.country] && !['un', 'eu'].includes(b.country) && b.country, 'Choose the country the MUN is in.'), city: str(b.city, 60, 'The city'), venue: str(b.venue, 120, 'The venue', false), start: date(b.start, 'The first day'), end: date(b.end, 'The last day'),
    about: str(b.about, 3000, 'The description', false), schedule: str(b.schedule, 4000, 'The schedule', false), info: str(b.info, 4000, 'Important information', false), fee: str(b.fee, 60, 'The fee', false), help: str(b.help, 200, 'The contact for delegates', false), website: str(b.website, 200, 'The website', false),
    contact: { name: str(b.contact?.name, 80, 'Your name'), role: str(b.contact?.role, 80, 'Your role'), email: str(b.contact?.email, 120, 'Your email'), phone: str(b.contact?.phone, 40, 'Your phone number', false) } };
  need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.contact.email), 'That email address does not look right.');
  if (o.website) { if (!/^https?:\/\//i.test(o.website)) o.website = 'https://' + o.website; need(URL.canParse(o.website), 'The website address does not look right.'); }
  const a = Date.parse(o.start), z = Date.parse(o.end);
  need(z >= a, 'The last day is before the first day.'); need(z - a <= 13 * DAY, 'A MUN can last 14 days at most.'); o.zone = zoneFor(o.country, b.zone || m.zone); need(!isOver(o), 'Those dates have already passed.'); need(a < now() + 550 * DAY, 'That is too far ahead. Register within 18 months of the MUN.');
  const t0 = begins(o);
  o.opens = b.opens ? int(b.opens, 1e12, 1e13, 'The time signups open') : m.opens || now(); o.closes = b.closes ? int(b.closes, 1e12, 1e13, 'The time signups close') : t0;
  if (o.closes > t0 && o.closes - t0 < DAY) o.closes = t0; // the organiser's device may be in another time zone
  if (now() >= t0) { o.closes = Math.min(o.closes, t0); o.opens = Math.min(o.opens, o.closes - 36e5); } // the first day has come, so signups are over
  need(o.closes > o.opens, 'Signups must close after they open.'); need(o.closes <= t0, 'Signups must close before the first day starts.');
  return Object.assign(m, o, { joinOpen: true });
}
function readSeats(list) {
  const seen = new Set(), out = [];
  for (const x of (Array.isArray(list) ? list : []).slice(0, 400)) { const k = CNAME[x?.k] && x.k !== 'un' ? x.k : '', n = k ? CNAME[k] : str(x?.n, 60, 'A delegation name', false), id = n.toLowerCase(); if (n && !seen.has(id)) { seen.add(id); out.push({ k, n, o: !k && !!x.o }); } }
  need(out.length <= MAX.seats, `A committee can have ${MAX.seats} delegations at most.`); return out;
}
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const seatTaken = (c, n) => dels(c.id).some(u => sameName(u.name, n));
export function saveCom(b, m, c) {
  const name = str(b.name, 120, 'Committee name'), abbr = str(b.abbr, 12, 'Committee short name').replace(/[^\p{L}\p{N}-]/gu, '') || need(null, 'The committee’s short name needs letters or numbers.');
  const sib = all('coms', x => x.mid === m.id && x.id !== c?.id);
  need(c || sib.length < MAX.coms, `A MUN can have ${MAX.coms} committees at most.`); need(!sib.some(x => sameName(x.abbr, abbr)), `Two committees are called ${abbr}.`);
  const topics = (Array.isArray(b.topics) ? b.topics : []).map(t => str(t, 300, 'Topic', false)).filter(Boolean).slice(0, 12), seats = b.seats || !c ? readSeats(b.seats) : c.seats;
  if (c) for (const u of dels(c.id)) need(seats.some(x => sameName(x.n, u.name)), `${u.name} is already registered. Delete that account before you remove the seat.`);
  if (!c) { c = { id: uid(), mid: m.id, style: 'thimun', cfg: { ...DEFCFG }, roll: {}, muted: [], now: { r: null, a: null }, at: now() + sib.length }; if (/security council/i.test(name) || /^unsc$/i.test(abbr)) c.cfg.veto = true; }
  Object.assign(c, { name, abbr, topics, seats }); if (b.style) c.style = one(b.style, ['thimun', 'una'], 'Procedure'); if (b.chairs !== undefined) c.chairs = int(b.chairs, 1, 8, 'The number of chairs');
  return put('coms', c);
}
async function makeChairs(c, fresh = true) {
  const creds = []; for (let i = all('users', u => u.role === 'chair' && u.cid === c.id).length + 1; i <= (c.chairs || 1); i++) creds.push(await makeUser({ role: 'chair', name: c.chairs > 1 ? `Chair ${i}` : 'Chair', cid: c.id, mid: c.mid, fresh }));
  return creds;
}
// Organisers with a checked account put their MUN straight on the site, and get the chair logins at once.
export async function createMun(u, b) {
  need(all('muns', m => m.host === u.id).length < 6, 'You can have 6 MUNs at a time. Delete one first.');
  const m = readMun({ ...b, contact: { name: u.name, role: u.title || 'Organiser', email: u.email, phone: '' } }, { id: uid(), host: u.id, status: 'live', at: now(), decided: now(), started: null, joinCode: '', reason: '' }), list = Array.isArray(b.coms) ? b.coms : [];
  need(list.length, 'Add at least one committee.'); need(list.length <= MAX.coms, `A MUN can have ${MAX.coms} committees at most.`);
  put('muns', m);
  try { const creds = [], cs = []; for (const x of list) { const c = saveCom(x, m); need(c.seats.length, `Choose the countries in ${c.abbr}.`); cs.push(c); } for (const c of cs) creds.push(...await makeChairs(c, false)); return { id: m.id, creds }; } catch (e) { removeMun(m); throw e; }
}
export const pubMun = m => { const cs = all('coms', c => c.mid === m.id).sort((a, b) => a.at - b.at); return { id: m.id, name: m.name, short: m.short, school: m.school, country: m.country, city: m.city, start: m.start, end: m.end, fee: m.fee, signup: signup(m), on: ongoing(m), today: now() >= begins(m), opens: m.opens || null, closes: Math.min(m.closes || Infinity, begins(m)), coms: cs.map(c => c.abbr), seats: cs.reduce((n, c) => n + c.seats.length, 0), taken: cs.reduce((n, c) => n + dels(c.id).length, 0) }; };
export const listed = () => all('muns', m => m.status === 'live' && !isOver(m)).sort((a, b) => a.start.localeCompare(b.start));
export function munPage(id) {
  const m = get('muns', id); if (!m || m.status !== 'live' || isOver(m)) return null;
  return { ...pubMun(m), venue: m.venue, about: m.about, schedule: m.schedule, info: m.info, help: m.help, website: m.website, code: !!m.joinCode, coms: all('coms', c => c.mid === m.id).sort((a, b) => a.at - b.at).map(c => ({ id: c.id, name: c.name, abbr: c.abbr, topics: c.topics, style: c.style, seats: c.seats.map(x => ({ ...x, t: seatTaken(c, x.n) })) })) };
}
export async function joinMun(b) {
  const c = need(get('coms', b.com), 'That committee is no longer available.'), m = get('muns', c.mid);
  const ok = () => { need(m?.status === 'live' && !isOver(m), 'This MUN is not open any more.'); need(!ongoing(m), 'This MUN has already started, so signups are closed.'); need(signup(m) !== 'soon', 'Signups have not opened yet.'); need(signup(m) === 'open', 'Signups for this MUN are closed.'); need(c.seats.some(x => x.n === b.seat), 'Choose a delegation from the list.'); need(!seatTaken(c, b.seat), `${b.seat} has just been taken. Choose another delegation.`); };
  ok(); const person = str(b.person, 80, 'Your name'), school = str(b.school, 120, 'Your school');
  if (m.joinCode) need(String(b.code || '').trim().toLowerCase() === m.joinCode.toLowerCase(), 'That registration code is wrong. Ask the organisers for it.');
  const x = c.seats.find(x => x.n === b.seat);
  return makeUser({ role: 'delegate', name: x.n, country: x.k, observer: x.o, cid: c.id, mid: m.id, person, school }, ok);
}
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// One readable file with everything worth keeping, because the MUN itself is deleted after it ends.
export function archive(m) {
  const body = all('coms', c => c.mid === m.id).sort((a, b) => a.at - b.at).map(c => {
    const rs = all('resos', r => r.cid === c.id && r.status !== 'draft').sort((a, b) => (a.code || 'z').localeCompare(b.code || 'z', 'en', { numeric: true })), vs = all('votes', v => v.cid === c.id && !v.open).sort((a, b) => a.at - b.at);
    return `<section><h2>${esc(c.name)}</h2><p>${c.topics.map(esc).join('; ')}</p><h3>Delegations</h3><table><tr><th>Delegation<th>Delegate<th>School</tr>${dels(c.id).sort((a, b) => a.name.localeCompare(b.name)).map(u => `<tr><td>${esc(u.name)}<td>${esc(u.person)}<td>${esc(u.school)}</tr>`).join('')}</table>${rs.map(r => `<article><h3>${esc(r.code)} ${esc(r.title)}</h3><p>${RESO_STATUS[r.status]}. Question of: ${esc(r.topic)}<br>Main submitter: ${esc(nm(r.by))}<br>Co-submitters: ${r.co.filter(x => x.ok).map(x => esc(nm(x.uid))).join(', ')}</p>${r.file ? `<p>File: ${esc(r.file.name)}</p>` : ''}${all('amends', a => a.rid === r.id && a.status === 'passed').map(a => `<p>Adopted amendment by ${esc(nm(a.by))}: ${esc(a.type)} clause ${esc(a.where)}. ${esc(a.t)}</p>`).join('')}</article>`).join('')}${vs.length ? `<h3>Votes</h3><ul>${vs.map(v => `<li>${esc(v.title)}: ${v.result.pass ? 'passed' : 'failed'}, ${v.result.for} for, ${v.result.against} against, ${v.result.abstain} abstaining</li>`).join('')}</ul>` : ''}</section>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.name)}</title><style>body{font:17px/1.55 Georgia,serif;max-width:800px;margin:40px auto;padding:0 20px;color:#0c1e42}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.2}h2{border-top:8px solid #1257d6;padding-top:20px;margin-top:50px}table{border-collapse:collapse;width:100%;font:15px system-ui}td,th{text-align:left;border-bottom:1px solid #ccdbf3;padding:6px}li{margin:8px 0}</style><h1>${esc(m.name)}</h1><p>${esc(m.school)}, ${esc(m.city)}, ${m.start} to ${m.end}</p>${body}</html>`;
}

/* ---------- actions: [role, fn(user, body, committee, mun), flag] ----------
   flag "nocom": works without a committee. "pre": also works before the MUN is approved. */
const D = 'delegate', C = 'chair', X = 'any', ADM = 'admin', OWN = 'owner';
export const actions = {
  ...hostActions,
  /* Notes */
  'note.send': [X, (u, b, c) => {
    const from = author(u), text = str(b.text, 2000, 'Your note'), tos = [...new Set([].concat(b.to))].slice(0, 200);
    need(tos.length, 'Choose who gets the note.');
    if (!isChair(u)) { need(!c.muted.includes(u.id), 'The chair has paused notes from your delegation.'); need(tos.length === 1, 'Send one note at a time.'); }
    for (const to of tos) {
      if (to === 'chair') need(from !== 'chair', 'Choose a delegation.');
      else { inCom(c, to); need(to !== u.id, 'You cannot send a note to yourself.'); if (!isChair(u)) need(c.cfg.notes !== 'off', 'Notes between delegations are off. You can still write to the chair.'); }
    }
    for (const to of tos) put('notes', { id: uid(), cid: c.id, at: now(), from, to, text, read: false, status: from === 'chair' || to === 'chair' || c.cfg.notes === 'direct' ? 'delivered' : 'pending' });
  }],
  'note.read': [X, (u, b, c) => { for (const id of [].concat(b.ids).slice(0, 200)) { const n = get('notes', id); if (n && n.cid === c.id && n.to === author(u) && !n.read) { n.read = true; put('notes', n); } } }],
  'note.act': [C, (u, b, c) => { for (const id of [].concat(b.ids).slice(0, 300)) { const n = mine('notes', id, c); if (n.status === 'pending') { n.status = one(b.act, ['delivered', 'blocked'], 'That action'); put('notes', n); } } }],
  'note.mute': [C, (u, b, c) => { inCom(c, b.uid); c.muted = c.muted.filter(x => x !== b.uid); if (b.on) c.muted.push(b.uid); put('coms', c); }],
  /* Resolutions: a file, a title and the allied countries */
  'reso.save': [X, (u, b, c) => {
    let r = b.id ? mine('resos', b.id, c) : null;
    if (r) need(isChair(u) || r.by === u.id && ['draft', 'changes'].includes(r.status), r.by === u.id ? 'It has been submitted, so it can no longer be changed. Ask the chair to send it back.' : 'Only the main submitter can change this resolution.');
    else { need(!isChair(u), 'Resolutions are started by delegates.'); need(get('muns', c.mid).started, 'You can upload resolutions once the organiser starts the MUN.'); need(!u.observer, 'Observers cannot submit resolutions.'); need(all('resos', x => x.by === u.id).length < 15, 'You have too many resolutions. Delete one first.'); r = { id: uid(), cid: c.id, code: '', by: u.id, co: [], file: null, status: 'draft', feedback: [], fwd: { org: false, uids: [] }, created: now() }; }
    const title = str(b.title, 160, 'Title'), topic = str(b.topic, 300, 'Topic', false), f = need(get('files', b.file), 'Attach the resolution file.');
    need(f.id === r.file?.id || f.by === u.id, 'That file was not uploaded by you.'); const co = [...new Set(b.co || [])].filter(x => x !== r.by).map(id => { inCom(c, id); return r.co.find(x => x.uid === id) || { uid: id, ok: null }; });
    if (r.file && r.file.id !== f.id) dropFile(r.file.id);
    Object.assign(r, { title, topic, co, file: { id: f.id, name: f.name, size: f.size, type: f.type }, updated: now() }); put('resos', r); return { id: r.id };
  }],
  'reso.submit': [D, (u, b, c) => {
    const r = mine('resos', b.id, c); need(r.by === u.id && ['draft', 'changes'].includes(r.status), 'This resolution cannot be submitted.'); need(get('muns', c.mid).started, 'You can submit resolutions once the organiser starts the MUN.'); need(c.cfg.resos, 'The chair is not accepting resolutions right now.'); need(!c.cfg.due || now() < c.cfg.due, 'The deadline has passed. Ask the chair.');
    const ok = r.co.filter(x => x.ok).length; need(ok >= c.cfg.minCo, `You need ${c.cfg.minCo} allied countries to agree. ${ok} ${ok === 1 ? 'has' : 'have'} so far.`);
    r.co = r.co.filter(x => x.ok); r.status = 'submitted'; r.updated = now(); put('resos', r);
  }],
  'reso.co': [D, (u, b, c) => { const r = mine('resos', b.id, c), x = need(r.co.find(x => x.uid === u.id), 'You were not asked to co-submit this.'); need(['draft', 'changes', 'submitted'].includes(r.status), 'It is too late to change this.'); x.ok = !!b.ok; put('resos', r); }],
  'reso.withdraw': [D, (u, b, c) => { const r = mine('resos', b.id, c); need(r.by === u.id && ['submitted', 'approved'].includes(r.status), 'This resolution cannot be withdrawn now.'); need(!all('votes', v => v.open && v.ref?.id === r.id).length, 'Voting on it has started.'); r.status = 'withdrawn'; r.updated = now(); put('resos', r); if (c.now.r === r.id) show(c); }],
  'reso.delete': [X, (u, b, c) => { const r = mine('resos', b.id, c); need(isChair(u) || r.by === u.id && ['draft', 'withdrawn', 'rejected'].includes(r.status), 'Only drafts can be deleted.'); need(!all('votes', v => v.open && v.ref?.id === r.id).length, 'Close the vote on it first.'); if (r.file) dropFile(r.file.id); del('resos', r.id); all('amends', a => a.rid === r.id).forEach(a => del('amends', a.id)); if (c.now.r === r.id) show(c); }],
  'reso.act': [C, (u, b, c) => {
    const r = mine('resos', b.id, c), act = one(b.act, ['approve', 'changes', 'reject', 'reopen', 'comment', 'fwd-org', 'fwd-uids'], 'That action'), note = str(b.text, 3000, 'Comment', ['changes', 'comment'].includes(act));
    if (note) r.feedback.push({ by: isAdm(u) ? 'Organisers' : 'Chair', text: note, at: now() });
    if (act === 'approve' || act === 'reopen') { r.status = 'approved'; r.code ||= nextCode(c); }
    if (act === 'changes') r.status = 'changes'; if (act === 'reject') r.status = 'rejected';
    if (['approve', 'changes', 'reject'].includes(act)) r.fwd.org = false;
    if (act === 'fwd-org') r.fwd.org = !r.fwd.org;
    if (act === 'fwd-uids') r.fwd.uids = [...new Set(b.uids || [])].map(x => inCom(c, x).id);
    if (r.status !== 'approved' && c.now.r === r.id) show(c); r.updated = now(); put('resos', r);
  }],
  'show': [C, (u, b, c) => { const a = b.am ? mine('amends', b.am, c) : null, r = a ? a.rid : b.r; if (r) mine('resos', r, c); show(c, r, a?.id); }],
  /* Amendments */
  'amend.send': [D, (u, b, c) => {
    const r = mine('resos', b.rid, c); need(c.cfg.amends, 'The chair is not accepting amendments right now.'); need(r.status === 'approved', 'Only approved resolutions can be amended.'); need(!u.observer, 'Observers cannot submit amendments.');
    const type = one(b.type, ['add', 'strike', 'modify'], 'Amendment type'); put('amends', { id: uid(), cid: c.id, rid: r.id, by: u.id, at: now(), status: 'pending', type, where: str(b.where, 40, 'The clause number'), t: type === 'strike' ? '' : str(b.t, 4000, 'The new wording'), reason: str(b.reason, 1000, 'Reason', false) });
  }],
  'amend.withdraw': [D, (u, b, c) => { const a = mine('amends', b.id, c); need(a.by === u.id && a.status === 'pending' && !all('votes', v => v.open && v.ref?.id === a.id).length, 'It can no longer be withdrawn.'); a.status = 'withdrawn'; put('amends', a); if (c.now.a === a.id) show(c, a.rid); }],
  'amend.act': [C, (u, b, c) => { const a = mine('amends', b.id, c); need(a.status === 'pending', 'That amendment is already settled.'); need(!all('votes', v => v.open && v.ref?.id === a.id).length, 'Close the vote on it first.'); a.status = one(b.act, ['passed', 'rejected'], 'That action'); put('amends', a); if (c.now.a === a.id) show(c, a.rid); }],
  /* Motions */
  'motion.send': [D, (u, b, c) => {
    need(c.cfg.motions, 'The chair is not taking motions right now.'); need(all('motions', m => m.from === u.id && m.status === 'pending').length < 3, 'You already have 3 motions waiting.');
    const k = one(b.k, MOTIONS, 'That motion'), f = MOTIONS[k].f || []; put('motions', { id: uid(), cid: c.id, from: u.id, at: now(), status: 'pending', k, min: f.includes('total') ? int(b.min, 1, 180, 'Minutes') : null, per: f.includes('per') ? int(b.per, 10, 600, 'Seconds per speaker') : null, topic: f.includes('topic') ? str(b.topic, 200, 'Topic') : '', text: str(b.text, 500, 'Reason', false), seconds: [] });
  }],
  'motion.second': [D, (u, b, c) => { const m = mine('motions', b.id, c); need(m.status === 'pending' && m.from !== u.id, 'That motion is closed.'); m.seconds = m.seconds.includes(u.id) ? m.seconds.filter(x => x !== u.id) : [...m.seconds, u.id]; put('motions', m); }],
  'motion.withdraw': [D, (u, b, c) => { const m = mine('motions', b.id, c); need(m.from === u.id && m.status === 'pending', 'It has already been dealt with.'); del('motions', m.id); }],
  'motion.act': [C, (u, b, c) => {
    const m = mine('motions', b.id, c), act = one(b.act, ['accepted', 'rejected', 'vote'], 'That action'); need(m.status === 'pending', 'That motion is already settled.');
    if (act === 'vote') { openVote(c, { title: 'Motion: ' + MOTIONS[m.k].name.toLowerCase(), kind: 'procedural', threshold: motionVote(m.k, c.style) === 'twothirds' ? 'twothirds' : 'simple', ref: { t: 'motion', id: m.id } }); m.status = 'voting'; } else m.status = act;
    put('motions', m);
  }],
  /* Voting */
  'vote.open': [C, (u, b, c) => {
    const v = { kind: one(b.kind, ['substantive', 'procedural'], 'Vote type'), threshold: one(b.threshold || 'simple', ['simple', 'twothirds'], 'Majority'), ref: null }; let r, a;
    if (b.rid) { r = mine('resos', b.rid, c); need(r.status === 'approved', 'That resolution is not ready for a vote.'); Object.assign(v, { title: `${r.code}: ${r.title}`, ref: { t: 'reso', id: r.id }, veto: c.cfg.veto }); }
    else if (b.aid) { a = mine('amends', b.aid, c); need(a.status === 'pending', 'That amendment is already settled.'); r = get('resos', a.rid); Object.assign(v, { title: `Amendment by ${nm(a.by)} to ${r.code}`, ref: { t: 'amend', id: a.id }, veto: c.cfg.veto }); }
    else v.title = str(b.title, 200, 'Question');
    v.noAbstain = v.kind === 'procedural' || !!b.noAbstain; openVote(c, v); if (r) show(c, r.id, a?.id);
  }],
  'vote.cast': [X, (u, b, c) => {
    const v = mine('votes', b.id, c), who = isChair(u) ? inCom(c, b.uid).id : u.id; need(v.open, 'Voting has closed.'); need(v.elig.includes(who), isChair(u) ? 'That delegation cannot vote on this.' : 'Your delegation cannot vote on this.');
    if (b.v === null && isChair(u)) delete v.ballots[who];
    else { one(b.v, ['for', 'against', 'abstain'], 'Vote'); if (b.v === 'abstain') { need(!v.noAbstain, 'You cannot abstain on this vote.'); need(c.roll[who] !== 'pv', 'A delegation that is present and voting cannot abstain.'); } v.ballots[who] = b.v; }
    put('votes', v);
  }],
  'vote.close': [C, (u, b, c) => {
    const v = mine('votes', b.id, c), ref = (t, coll) => v.ref?.t === t ? get(coll, v.ref.id) : null, m = ref('motion', 'motions'), r = ref('reso', 'resos'), a = ref('amend', 'amends'); need(v.open, 'Voting has already closed.');
    if (b.cancel) { if (m) { m.status = 'pending'; put('motions', m); } return del('votes', v.id); }
    need(Object.keys(v.ballots).length, 'Nobody has voted yet.'); v.open = false; v.closed = now(); v.result = tally(v); put('votes', v); const pass = v.result.pass;
    if (r) { r.status = pass ? 'passed' : 'failed'; r.updated = now(); put('resos', r); } if (a) { a.status = pass ? 'passed' : 'failed'; put('amends', a); show(c, a.rid); } if (m) { m.status = pass ? 'accepted' : 'rejected'; put('motions', m); }
  }],
  /* Roll call, marking, settings */
  'roll': [C, (u, b, c) => { for (const id of b.all ? dels(c.id).map(x => x.id) : [inCom(c, b.uid).id]) if (b.v) c.roll[id] = one(b.v, ['p', 'pv', 'a'], 'Roll call'); else delete c.roll[id]; put('coms', c); }],
  'mark': [C, (u, b, c) => { inCom(c, b.uid); const m = get('marks', b.uid) || { id: b.uid, cid: c.id, s: {}, note: '' }; if (b.k) { one(b.k, ['speaking', 'diplomacy', 'writing', 'rules'], 'Category'); if (b.v === null) delete m.s[b.k]; else m.s[b.k] = int(b.v, 0, 5, 'Mark'); } if (b.note !== undefined) m.note = str(b.note, 2000, 'Note', false); put('marks', m); }],
  'cfg': [C, (u, b, c) => { const g = c.cfg; if (b.minCo !== undefined) g.minCo = int(b.minCo, 0, 100, 'Allied countries needed'); if (b.due !== undefined) g.due = b.due ? int(b.due, 1e12, 1e13, 'The deadline') : null; if (b.notes !== undefined) g.notes = one(b.notes, ['moderated', 'direct', 'off'], 'Notes setting'); for (const k of ['resos', 'amends', 'motions', 'veto']) if (b[k] !== undefined) g[k] = !!b[k]; if (b.style !== undefined) c.style = one(b.style, ['thimun', 'una'], 'Procedure'); put('coms', c); }],
  /* Research reports */
  'doc.add': [C, (u, b, c) => { const f = need(get('files', b.file), 'Choose a file first.'); need(f.by === u.id, 'That file was not uploaded by you.'); need(all('docs', d => d.cid === c.id).length < 30, 'This committee has too many reports.'); put('docs', { id: uid(), cid: c.id, at: now(), title: str(b.title || f.name, 160, 'Title'), file: { id: f.id, name: f.name, size: f.size, type: f.type } }); }],
  'doc.delete': [C, (u, b, c) => { const d = mine('docs', b.id, c); dropFile(d.file.id); del('docs', d.id); }],
  'user.reset': [C, async (u, b, c, m) => { const t = need(get('users', b.id), 'That account no longer exists.'); need(t.id !== u.id, 'Use “Password” under your name for your own account.'); need(t.mid === m.id && t.role !== 'owner' && (isAdm(u) || t.role === 'delegate' && t.cid === u.cid), 'You can only reset delegates in your committee.'); return { creds: [await renew(t)] }; }, 'nocom'],
  /* Organisers (and the owner, for any MUN) */
  'mun.set': [ADM, (u, b, c, m) => { const t = structuredClone(m); readMun(b, t); if (b.joinCode !== undefined) t.joinCode = str(b.joinCode, 30, 'The registration code', false); put('muns', t); }, 'pre'],
  'mun.start': [ADM, (u, b, c, m) => { if (b.undo) { need(m.started, 'It has not been started.'); m.started = null; } else { need(!isOver(m), 'This MUN is over.'); need(!m.started, 'It has already been started.'); m.started = now(); } put('muns', m); }, 'nocom'],
  'mun.issue': [ADM, async (u, b, c, m) => { const l = all('users', x => x.mid === m.id && x.fresh); l.forEach(x => { delete x.fresh; }); const creds = []; for (const x of l) creds.push(await renew(x)); return { creds }; }, 'nocom'],
  'com.save': [ADM, async (u, b, c, m) => { let x = b.id ? need(get('coms', b.id), 'That committee no longer exists.') : null; need(!x || x.mid === m.id, 'That committee is in another MUN.'); const nu = !x; x = saveCom(b, m, x); if (m.status !== 'live') return { id: x.id }; const creds = await makeChairs(x, false); return creds.length ? { id: x.id, creds } : { id: x.id, nu }; }, 'pre'],
  'com.delete': [ADM, (u, b, c, m) => { const x = need(get('coms', b.id), 'Already deleted.'); need(x.mid === m.id, 'That committee is in another MUN.'); removeCom(x); }, 'pre'],
  'user.add': [ADM, async (u, b, c, m) => {
    const rows = [].concat(b.rows || []); need(rows.length && rows.length <= 250, 'Add between 1 and 250 accounts at a time.');
    let clean = rows.map(r => { need(r && typeof r === 'object', 'That list could not be read.'); const role = one(r.role, ['delegate', 'chair', 'admin'], 'Role'), x = role === 'admin' ? null : get('coms', r.cid); need(role === 'admin' || x?.mid === m.id, 'Choose a committee.'); const country = r.country && CNAME[r.country] ? r.country : ''; return { role, cid: x?.id, mid: m.id, country, observer: r.observer, username: r.username, password: r.password, name: str(r.name || CNAME[country], 80, 'Name') }; });
    clean = clean.filter(r => r.role !== 'delegate' || !seatTaken(get('coms', r.cid), r.name)); need(clean.length, 'All of those delegations already have an account in this committee.');
    const creds = []; for (const r of clean) { creds.push(await makeUser(r, r.role === 'delegate' ? () => need(!seatTaken(get('coms', r.cid), r.name), `${r.name} has just been taken.`) : null)); if (r.role === 'delegate') seatFor(get('coms', r.cid), r); } return { creds, skipped: rows.length - clean.length };
  }, 'nocom'],
  'user.save': [ADM, (u, b, c, m) => {
    const t = need(get('users', b.id), 'That account no longer exists.'); need(t.mid === m.id && t.role !== 'owner', 'That account is in another MUN.'); const name = str(b.name, 80, 'Name'), n = String(b.username ?? t.username).toLowerCase(); need(/^[a-z0-9._-]{3,50}$/.test(n), 'Usernames need 3 to 50 letters, numbers, dots or dashes.'); need(!all('users', x => x.id !== t.id && x.username === n).length, 'That username is taken.');
    const to = t.role === 'admin' ? null : b.cid || t.cid; if (to) need(get('coms', to)?.mid === m.id, 'Choose a committee.');
    if (t.role === 'delegate') {
      need(!dels(to).some(x => x.id !== t.id && sameName(x.name, name)), `${name} already has an account in that committee.`);
      if (to !== t.cid) { need(!all('resos', r => r.by === t.id).length, 'This delegation has resolutions in its committee. Delete them first.'); leaveCom(t); }
      else if (!sameName(t.name, name)) { const x = get('coms', t.cid); x.seats = x.seats.filter(y => !sameName(y.n, t.name)); put('coms', x); }
      t.country = CNAME[b.country] ? b.country : ''; t.observer = !!b.observer; t.person = str(b.person, 80, 'Delegate', false); t.school = str(b.school, 120, 'School', false);
    }
    t.name = name; t.username = n; if (to) t.cid = to; put('users', t); if (t.role === 'delegate') seatFor(get('coms', to), t);
  }, 'nocom'],
  'user.delete': [ADM, (u, b, c, m) => { for (const id of [].concat(b.ids).slice(0, 500)) { const t = get('users', id); if (!t) continue; need(t.id !== u.id, 'You cannot delete your own account.'); need(t.mid === m.id && t.role !== 'owner', 'That account is in another MUN.'); removeUser(t); } }, 'nocom'],
  'user.resetall': [ADM, async (u, b, c, m) => { const x = need(get('coms', b.cid), 'Choose a committee.'); need(x.mid === m.id, 'That committee is in another MUN.'); const creds = []; for (const t of all('users', y => y.cid === x.id && (b.role !== 'chair' || y.role === 'chair')).sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name))) creds.push(await renew(t)); need(creds.length, 'There are no accounts yet.'); return { creds }; }, 'nocom'],
  /* The owner of the site */
  'demo': [OWN, () => makeDemo(), 'nocom'],
  'mun.decide': [OWN, async (u, b) => {
    const m = need(get('muns', b.id), 'That MUN no longer exists.'), act = one(b.act, ['approve', 'pause', 'resume', 'delete'], 'That action');
    if (act === 'delete') return removeMun(m);
    if (act === 'pause') { need(m.status === 'live', 'This MUN is not live.'); m.status = 'paused'; return put('muns', m); }
    need(m.status === (act === 'resume' ? 'paused' : 'pending'), 'This MUN is already live.'); need(!m.held, 'Unblock the school’s account instead.');
    m.status = 'live'; m.reason = ''; m.decided = now(); put('muns', m); if (act === 'approve') for (const c of all('coms', c => c.mid === m.id)) await makeChairs(c);
  }, 'nocom']
};
function seatFor(c, u) { if (!c.seats.some(x => sameName(x.n, u.name))) { c.seats.push({ k: u.country || '', n: u.name, o: !!u.observer }); put('coms', c); } }
function leaveCom(t) {
  leaveVotes(t);
  const c = get('coms', t.cid); if (c) { delete c.roll[t.id]; c.muted = c.muted.filter(x => x !== t.id); put('coms', c); } del('marks', t.id);
  all('resos', r => r.co.some(x => x.uid === t.id)).forEach(r => { r.co = r.co.filter(x => x.uid !== t.id); put('resos', r); });
}

/* ---------- what each person sees ---------- */
export function view(u, cid, mid) {
  const o = {}, chair = isChair(u), own = u.role === 'owner', adm = isAdm(u), m = munOf(u, mid); let c = get('coms', cid); if (c && c.mid !== m?.id) c = null;
  o.me = { id: u.id, role: u.role, name: u.name, username: u.username, country: u.country, observer: u.observer, person: u.person, cid: c?.id || null, mid: m?.id || null, def: !!u.def, temp: own && !persistent, ...(u.role === 'host' ? { email: u.email, school: u.school, land: u.land } : {}) };
  if (own) Object.assign(o, ownerView());
  const pub = x => ({ id: x.id, role: x.role, name: x.name, country: x.country, observer: x.observer });
  if (own || u.role === 'host') for (const x of all('muns', x => own || x.host === u.id)) o['muns/' + x.id] = { ...x, deleteAt: deleteAt(x), coms: all('coms', y => y.mid === x.id).sort((a, b) => a.at - b.at).map(y => ({ name: y.name, abbr: y.abbr, topics: y.topics, chairs: y.chairs, seats: y.seats.map(s => s.n), taken: dels(y.id).length })) };
  if (!m) return o;
  const { contact, reason, joinCode, ...open } = m; o.mun = { ...(adm ? m : open), deleteAt: deleteAt(m), over: isOver(m), on: ongoing(m), today: now() >= begins(m), signup: signup(m) };
  if (adm) {
    for (const x of all('coms', x => x.mid === m.id)) o['coms/' + x.id] = { id: x.id, name: x.name, abbr: x.abbr, topics: x.topics, style: x.style, at: x.at, seats: x.seats, chairs: x.chairs || 1, dels: dels(x.id).length, docs: all('docs', d => d.cid === x.id).length, resos: all('resos', r => r.cid === x.id && r.status !== 'draft').length, wait: all('resos', r => r.cid === x.id && r.status === 'submitted').length };
    for (const x of all('users', x => x.mid === m.id)) o['users/' + x.id] = { ...pub(x), username: x.username, cid: x.cid, person: x.person, school: x.school, fresh: !!x.fresh };
    for (const r of all('resos', r => r.fwd.org && get('coms', r.cid)?.mid === m.id)) o['panel/' + r.id] = { id: r.id, cid: r.cid, title: r.title, by: nm(r.by) };
  }
  if (!c || !own && m.status !== 'live') return o;
  cid = c.id; o.com = chair ? c : { ...c, muted: c.muted.filter(x => x === u.id), roll: c.roll[u.id] ? { [u.id]: c.roll[u.id] } : {} };
  const put_ = (k, f, map = x => x) => { for (const x of all(k, x => x.cid === cid)) if (chair || f(x)) o[k + '/' + x.id] = map(x); };
  for (const x of all('users', x => x.cid === cid)) o['people/' + x.id] = { ...pub(x), ...(chair ? { username: x.username, person: x.person, school: x.school } : {}) };
  put_('notes', n => n.from === u.id || n.to === u.id && n.status === 'delivered');
  put_('resos', r => seesReso(u, r), r => chair || onRes(r, u.id) ? r : { ...r, feedback: [], co: r.co.filter(x => x.ok), fwd: { org: false, uids: [] } });
  put_('amends', a => a.by === u.id || a.status === 'passed' || a.status === 'failed' || c.now.a === a.id);
  put_('motions', x => x.from === u.id || ['pending', 'voting', 'accepted'].includes(x.status));
  put_('votes', () => true, v => chair || !v.open ? v : { ...v, ballots: v.ballots[u.id] ? { [u.id]: v.ballots[u.id] } : {}, count: Object.keys(v.ballots).length });
  put_('docs', () => true); if (chair) put_('marks', () => true);
  return o;
}
