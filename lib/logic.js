// Every rule about who can see what and who can do what lives here.
import crypto from 'crypto';
import { get, all, put, del, delFile, persistent } from './store.js';
import { MODES, POINTS, MOTIONS, P5, RESO_STATUS, motionVote } from '../public/rules.js';
import { CNAME } from '../public/countries.js';

export class Bad extends Error {}
const need = (x, m) => { if (!x) throw new Bad(m); return x; };
export const uid = () => crypto.randomBytes(8).toString('hex');
const now = () => Date.now();
const str = (v, max, name, req = true) => {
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
export const isAdm = u => u.role === 'admin' || u.role === 'owner';
export const munOf = u => u.role === 'owner' ? null : get('muns', u.mid);
const DAY = 864e5;
export const isOver = m => now() >= Date.parse(m.end) + DAY; // the last day has finished
export const deleteAt = m => Date.parse(m.end) + 2 * DAY;    // one full day after that
const nm = id => { const u = get('users', id); return u ? u.name : 'Former delegation'; };
const dels = cid => all('users', u => u.role === 'delegate' && u.cid === cid);
const log = (c, text) => {
  put('log', { id: uid(), cid: c.id, at: now(), text });
  const l = all('log', x => x.cid === c.id); if (l.length > 400) l.sort((a, b) => a.at - b.at).slice(0, 50).forEach(x => del('log', x.id));
};
const newClock = s => ({ total: s, left: s, end: null });
const left = k => k.end ? (k.end - now()) / 1000 : k.left;
const newSession = () => ({ mode: 'closed', topic: '', label: '', per: null, roll: {}, queue: [], queueOpen: false, placards: [], speaker: null, clock: newClock(600), sp: newClock(90), resoId: null, amendId: null, pointId: null });
const DEFCFG = { speechSec: 90, minCo: 3, maxCo: 0, notes: 'moderated', points: true, resos: true, amends: true, autostart: true, veto: false, quorum: 'third', houseRules: '' };
const voters = (c, kind) => dels(c.id).filter(u => c.session.roll[u.id] !== 'a' && (kind === 'procedural' || !u.observer));
const inCom = (c, id) => { const u = get('users', id); return need(u && u.cid === c.id && u.role === 'delegate' && u, 'That delegation is not in this committee.'); };
const mine = (coll, id, c) => { const d = get(coll, id); return need(d && d.cid === c.id && d, 'That item no longer exists.'); };
const hist = (r, u, what) => { r.history.push({ at: now(), by: u.role === 'delegate' ? u.name : 'Chair', what }); r.updated = now(); };
const isChair = u => u.role !== 'delegate';
const author = u => isChair(u) ? 'chair' : u.id;

function endSpeech(c) {
  const s = c.session; if (!s.speaker) return;
  const sec = Math.round(s.sp.total - left(s.sp));
  if (sec >= 3) put('speech', { id: uid(), cid: c.id, uid: s.speaker.uid, sec, at: now(), mode: s.mode });
  s.speaker = null; s.sp = newClock(s.per || c.cfg.speechSec);
}
function setMode(c, mode) {
  const s = c.session; s.mode = mode;
  if (!['mod', 'unmod'].includes(mode)) { s.label = ''; s.per = null; if (!s.speaker) s.sp = newClock(c.cfg.speechSec); }
  if (mode === 'voting' || mode === 'closed') { s.queueOpen = false; s.placards = []; }
  if (mode === 'closed') { endSpeech(c); s.clock.left = Math.max(0, left(s.clock)); s.clock.end = null; }
}
function applyMotion(c, p) {
  const s = c.session, m = MOTIONS[p.motion.k], f = p.motion;
  if (m.fx === 'extend') { s.clock.total += f.total; if (s.clock.end) s.clock.end = Math.max(s.clock.end, now()) + f.total * 1000; else s.clock.left += f.total; }
  else if (m.fx === 'speaktime') { c.cfg.speechSec = f.per; if (!s.speaker) s.sp = newClock(f.per); }
  else if (m.fx === 'topic') s.topic = f.topic;
  else if (m.fx) {
    if (m.fx !== 'closed') endSpeech(c);
    setMode(c, m.fx);
    if (m.fx === 'mod') { s.label = f.topic; s.per = f.per; s.sp = newClock(f.per); s.queue = []; }
    if (f.total) s.clock = { total: f.total, left: f.total, end: now() + f.total * 1000 };
  }
}
/* Resolutions and amendments */
const PUBLIC = ['approved', 'floor', 'passed', 'failed', 'tabled'];
const onRes = (r, id) => r.by === id || r.co.some(x => x.uid === id && x.ok !== false);
export const seesReso = (u, r) => isChair(u) || onRes(r, u.id) || PUBLIC.includes(r.status) || r.fwd.house || r.fwd.uids.includes(u.id);
const clause = (o, i) => ({ id: typeof o.id === 'string' && /^\w{1,20}$/.test(o.id) ? o.id : uid(), p: str(o.p, 60, 'Opening phrase', false), t: str(o.t, 4000, `Clause ${i + 1}`, false) });
function readReso(c, b, r) {
  r.title = str(b.title, 160, 'Title'); r.topic = str(b.topic, 300, 'Topic', false);
  r.pre = (b.pre || []).slice(0, 40).map(clause).filter(x => x.p || x.t);
  r.op = (b.op || []).slice(0, 60).map(clause).filter(x => x.p || x.t);
  const co = [...new Set(b.co || [])].filter(x => x !== r.by);
  if (c.cfg.maxCo && co.length > c.cfg.maxCo) throw new Bad(`This committee allows at most ${c.cfg.maxCo} co-submitters.`);
  r.co = co.map(id => { inCom(c, id); return r.co.find(x => x.uid === id) || { uid: id, ok: null }; });
  const f = b.file ? need(get('files', b.file), 'That file was not uploaded.') : null;
  if (f && f.id !== r.file?.id && f.by !== b.me) throw new Bad('That file was not uploaded by you.');
  if (r.file && r.file.id !== f?.id) dropFile(r.file.id);
  r.file = f && { id: f.id, name: f.name, size: f.size, type: f.type, text: f.hasText };
}
export const dropFile = id => { del('files', id); del('ftext', id); delFile(id).catch(() => {}); };
function nextCode(c) {
  let n = all('resos', r => r.cid === c.id && r.code).length + 1;
  while (all('resos', r => r.cid === c.id && r.code === `${c.abbr}/${n}`).length) n++;
  return `${c.abbr}/${n}`;
}
function toFloor(c, r) {
  all('resos', x => x.cid === c.id && x.status === 'floor' && x.id !== r?.id).forEach(x => { x.status = 'approved'; put('resos', x); });
  c.session.resoId = r ? r.id : null; c.session.amendId = null;
  if (r) { r.status = 'floor'; if (!r.code) r.code = nextCode(c); if (r.topic) c.session.topic = r.topic; }
}
function finishReso(c, r, pass, u) {
  r.status = pass ? 'passed' : 'failed'; hist(r, u, pass ? 'Passed' : 'Failed'); put('resos', r);
  if (c.session.resoId === r.id) { c.session.resoId = null; c.session.amendId = null; }
  log(c, `${r.code || r.title} ${pass ? 'passed' : 'failed'}`);
}
function finishAmend(c, a, pass, u) {
  a.status = pass ? 'passed' : 'failed'; put('amends', a);
  if (c.session.amendId === a.id) { c.session.amendId = null; if (c.session.mode === 'amend') setMode(c, c.style === 'una' ? 'gsl' : 'open'); }
  if (a.parent && !pass) { const p = get('amends', a.parent); if (p && ['accepted', 'floor'].includes(p.status)) { p.status = 'floor'; put('amends', p); c.session.amendId = p.id; setMode(c, 'amend'); } }
  if (!pass) return;
  if (a.parent) {
    const p = get('amends', a.parent);
    if (p && !['passed', 'failed'].includes(p.status)) { p.type = a.type === 'strike' ? p.type : p.type; if (a.type !== 'strike') { p.p = a.p; p.t = a.t; } finishAmend(c, p, true, u); }
    return;
  }
  const r = get('resos', a.rid); if (!r) return;
  const i = r.op.findIndex(x => x.id === a.clause);
  if (a.type === 'add') r.op.splice(i < 0 ? r.op.length : i + 1, 0, { id: uid(), p: a.p, t: a.t, am: true });
  else if (i >= 0 && a.type === 'strike') r.op.splice(i, 1);
  else if (i >= 0) r.op[i] = { id: r.op[i].id, p: a.p, t: a.t, am: true };
  hist(r, u, `Amendment by ${nm(a.by)} adopted`); put('resos', r);
}
export function tally(v, c) {
  const n = { for: 0, against: 0, abstain: 0 }; let veto = [];
  for (const [id, b] of Object.entries(v.ballots)) { n[b]++; if (v.veto && b === 'against' && P5.includes(get('users', id)?.country)) veto.push(id); }
  const pass = !veto.length && (v.threshold === 'twothirds' ? n.for > 0 && n.for >= 2 * n.against : v.threshold === 'unanimous' ? n.for > 0 && !n.against : n.for > n.against);
  return { ...n, veto, pass };
}
function openVote(c, v) {
  if (all('votes', x => x.cid === c.id && x.open).length) throw new Bad('Close the vote that is already open first.');
  const elig = voters(c, v.kind).map(u => u.id);
  if (!elig.length) throw new Bad('No delegations are present to vote.');
  c.session.queueOpen = false;
  put('votes', { id: uid(), cid: c.id, at: now(), open: true, ballots: {}, elig, veto: false, noAbstain: v.kind === 'procedural', ...v });
  log(c, `Vote opened: ${v.title}`);
}
const slug = t => t.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const taken = x => all('users', u => u.username === x).length > 0;
// "guard" runs at the last moment, so two people cannot take the same seat at once.
async function makeUser({ role, name, country, cid, mid, observer, username, password, person, school, fresh }, guard) {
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
function removeUser(u) {
  del('users', u.id); del('marks', u.id); endSessions(u.id);
  const c = get('coms', u.cid);
  if (c) { const s = c.session; s.queue = s.queue.filter(x => x !== u.id); s.placards = s.placards.filter(x => x !== u.id); delete s.roll[u.id]; if (s.speaker?.uid === u.id) s.speaker = null; put('coms', c); }
  all('resos', r => r.co.some(x => x.uid === u.id)).forEach(r => { r.co = r.co.filter(x => x.uid !== u.id); put('resos', r); });
}

const PARTS = ['points', 'notes', 'resos', 'amends', 'votes', 'docs', 'anns', 'marks', 'speech', 'log'];
function removeCom(c) {
  all('users', x => x.cid === c.id).forEach(u => { del('users', u.id); endSessions(u.id); });
  for (const k of PARTS) all(k, d => d.cid === c.id).forEach(d => { if (d.file) dropFile(d.file.id); del(k, d.id); });
  del('coms', c.id);
}
export function removeMun(m) {
  all('coms', c => c.mid === m.id).forEach(removeCom);
  all('users', u => u.mid === m.id).forEach(u => { del('users', u.id); endSessions(u.id); });
  all('anns', a => a.mid === m.id).forEach(a => del('anns', a.id)); all('files', f => f.mid === m.id).forEach(f => dropFile(f.id));
  del('muns', m.id);
}
// Keeps the free database small: finished MUNs, old rejected requests and abandoned uploads.
export function sweep() {
  const gone = all('muns', m => now() >= deleteAt(m) || m.status === 'rejected' && now() - m.decided > 14 * DAY || m.status === 'pending' && now() - m.at > 60 * DAY);
  gone.forEach(removeMun);
  const used = new Set([...all('resos'), ...all('docs')].map(d => d.file?.id));
  all('files', f => !used.has(f.id) && now() - f.at > DAY).forEach(f => dropFile(f.id));
  all('sess', s => now() - s.at > 14 * DAY).forEach(s => del('sess', s.id));
  return gone.map(m => m.name);
}

/* ---------- MUNs: applications, seats, registration ---------- */
const MAX = { coms: 20, seats: 200, mb: 60 };
const date = (v, name) => need(/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v) && v, `${name} is not a valid date.`);
function readMun(b, m) {
  const o = { name: str(b.name, 100, 'The MUN’s name'), short: str(b.short, 10, 'The short name').replace(/[^\p{L}\p{N}]/gu, '') || need(null, 'The short name needs letters or numbers.'), school: str(b.school, 120, 'The school or organisation'),
    country: need(CNAME[b.country] && !['un', 'eu'].includes(b.country) && b.country, 'Choose the country the MUN is in.'), city: str(b.city, 60, 'The city'), venue: str(b.venue, 120, 'The venue', false), start: date(b.start, 'The first day'), end: date(b.end, 'The last day'),
    about: str(b.about, 3000, 'The description', false), schedule: str(b.schedule, 4000, 'The schedule', false), info: str(b.info, 4000, 'Important information', false), fee: str(b.fee, 60, 'The fee', false), help: str(b.help, 200, 'The contact for delegates', false), website: str(b.website, 200, 'The website', false),
    contact: { name: str(b.contact?.name, 80, 'Your name'), role: str(b.contact?.role, 80, 'Your role'), email: str(b.contact?.email, 120, 'Your email'), phone: str(b.contact?.phone, 40, 'Your phone number', false) } };
  need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.contact.email), 'That email address does not look right.');
  if (o.website) { if (!/^https?:\/\//i.test(o.website)) o.website = 'https://' + o.website; need(URL.canParse(o.website), 'The website address does not look right.'); }
  const a = Date.parse(o.start), z = Date.parse(o.end);
  need(z >= a, 'The last day is before the first day.'); need(z - a <= 13 * DAY, 'A MUN can last 14 days at most.'); need(z + DAY > now(), 'Those dates have already passed.'); need(a < now() + 550 * DAY, 'That is too far ahead. Register within 18 months of the MUN.');
  return Object.assign(m, o);
}
function readSeats(list) {
  const seen = new Set(), out = [];
  for (const x of (Array.isArray(list) ? list : []).slice(0, 400)) { const k = CNAME[x?.k] && x.k !== 'un' ? x.k : '', n = k ? CNAME[k] : str(x?.n, 60, 'A delegation name', false), id = n.toLowerCase(); if (n && !seen.has(id)) { seen.add(id); out.push({ k, n, o: !k && !!x.o }); } }
  need(out.length <= MAX.seats, `A committee can have ${MAX.seats} delegations at most.`); return out;
}
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const seatTaken = (c, n) => dels(c.id).some(u => sameName(u.name, n));
function saveCom(b, m, c) {
  const name = str(b.name, 120, 'Committee name'), abbr = str(b.abbr, 12, 'Committee short name').replace(/[^\p{L}\p{N}-]/gu, '') || need(null, 'The committee’s short name needs letters or numbers.');
  const sib = all('coms', x => x.mid === m.id && x.id !== c?.id);
  need(c || sib.length < MAX.coms, `A MUN can have ${MAX.coms} committees at most.`); need(!sib.some(x => sameName(x.abbr, abbr)), `Two committees are called ${abbr}.`);
  const topics = (Array.isArray(b.topics) ? b.topics : []).map(t => str(t, 300, 'Topic', false)).filter(Boolean).slice(0, 12), seats = b.seats || !c ? readSeats(b.seats) : c.seats;
  if (c) for (const u of dels(c.id)) need(seats.some(x => sameName(x.n, u.name)), `${u.name} is already registered. Delete that account before you remove the seat.`);
  if (!c) { c = { id: uid(), mid: m.id, style: 'thimun', cfg: { ...DEFCFG }, session: newSession(), at: now() + sib.length }; if (/security council/i.test(name) || /^unsc$/i.test(abbr)) c.cfg.veto = true; }
  Object.assign(c, { name, abbr, topics, seats }); if (b.style) c.style = one(b.style, ['thimun', 'una'], 'Procedure'); if (b.chairs !== undefined) c.chairs = int(b.chairs, 1, 8, 'The number of chairs');
  if (!c.session.topic) c.session.topic = topics[0] || '';
  return put('coms', c);
}
async function makeChairs(c) {
  const creds = []; for (let i = all('users', u => u.role === 'chair' && u.cid === c.id).length + 1; i <= (c.chairs || 1); i++) creds.push(await makeUser({ role: 'chair', name: c.chairs > 1 ? `Chair ${i}` : 'Chair', cid: c.id, mid: c.mid, fresh: true }));
  return creds;
}
export async function applyMun(b) {
  need(all('muns', m => m.status === 'pending').length < 150, 'Too many requests are waiting right now. Please try again tomorrow.');
  const m = readMun(b, { id: uid(), status: 'pending', at: now(), joinOpen: true, joinCode: '', reason: '' }), list = Array.isArray(b.coms) ? b.coms : [];
  need(list.length, 'Add at least one committee.'); need(list.length <= MAX.coms, `A MUN can have ${MAX.coms} committees at most.`);
  put('muns', m); try { for (const x of list) { const c = saveCom(x, m); need(c.seats.length, `Choose the countries in ${c.abbr}.`); } return await makeUser({ role: 'admin', name: m.contact.name, mid: m.id }); } catch (e) { removeMun(m); throw e; }
}
export const pubMun = m => { const cs = all('coms', c => c.mid === m.id).sort((a, b) => a.at - b.at); return { id: m.id, name: m.name, short: m.short, school: m.school, country: m.country, city: m.city, start: m.start, end: m.end, fee: m.fee, open: m.joinOpen, coms: cs.map(c => c.abbr), seats: cs.reduce((n, c) => n + c.seats.length, 0), taken: cs.reduce((n, c) => n + dels(c.id).length, 0) }; };
export const listed = () => all('muns', m => m.status === 'live' && !isOver(m)).sort((a, b) => a.start.localeCompare(b.start));
export function munPage(id) {
  const m = get('muns', id); if (!m || m.status !== 'live' || isOver(m)) return null;
  return { ...pubMun(m), venue: m.venue, about: m.about, schedule: m.schedule, info: m.info, help: m.help, website: m.website, code: !!m.joinCode, coms: all('coms', c => c.mid === m.id).sort((a, b) => a.at - b.at).map(c => ({ id: c.id, name: c.name, abbr: c.abbr, topics: c.topics, style: c.style, seats: c.seats.map(x => ({ ...x, t: seatTaken(c, x.n) })) })) };
}
export async function joinMun(b) {
  const c = need(get('coms', b.com), 'That committee is no longer available.'), m = get('muns', c.mid);
  const ok = () => { need(m?.status === 'live' && !isOver(m), 'This MUN is not open any more.'); need(m.joinOpen, 'Registration for this MUN is closed.'); need(c.seats.some(x => x.n === b.seat), 'Choose a delegation from the list.'); need(!seatTaken(c, b.seat), `${b.seat} has just been taken. Choose another delegation.`); };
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
    return `<section><h2>${esc(c.name)}</h2><p>${c.topics.map(esc).join('; ')}</p><h3>Delegations</h3><table><tr><th>Delegation<th>Delegate<th>School<th>Speeches</tr>${dels(c.id).sort((a, b) => a.name.localeCompare(b.name)).map(u => `<tr><td>${esc(u.name)}<td>${esc(u.person)}<td>${esc(u.school)}<td>${all('speech', s => s.uid === u.id).length}</tr>`).join('')}</table>${rs.map(r => `<article><h3>${esc(r.code)} ${esc(r.title)}</h3><p>${RESO_STATUS[r.status]}. Question of: ${esc(r.topic)}<br>Main submitter: ${esc(nm(r.by))}<br>Co-submitters: ${r.co.filter(x => x.ok).map(x => esc(nm(x.uid))).join(', ')}</p>${r.file ? `<p>Attached file: ${esc(r.file.name)}</p>` : ''}${r.pre.map(x => `<p><i>${esc(x.p)}</i> ${esc(x.t).replace(/\n/g, '<br>')},</p>`).join('')}<ol>${r.op.map(x => `<li><u>${esc(x.p)}</u> ${esc(x.t).replace(/\n/g, '<br>')}</li>`).join('')}</ol></article>`).join('')}${vs.length ? `<h3>Votes</h3><ul>${vs.map(v => `<li>${esc(v.title)}: ${v.result.pass ? 'passed' : 'failed'}, ${v.result.for} for, ${v.result.against} against, ${v.result.abstain} abstaining</li>`).join('')}</ul>` : ''}</section>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.name)}</title><style>body{font:17px/1.55 Georgia,serif;max-width:800px;margin:40px auto;padding:0 20px;color:#0c1e42}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.2}h2{border-top:8px solid #1257d6;padding-top:20px;margin-top:50px}table{border-collapse:collapse;width:100%;font:15px system-ui}td,th{text-align:left;border-bottom:1px solid #ccdbf3;padding:6px}li{margin:8px 0}</style><h1>${esc(m.name)}</h1><p>${esc(m.school)}, ${esc(m.city)}, ${m.start} to ${m.end}</p>${body}</html>`;
}

/* ---------- actions: [role, fn(user, body, committee, mun), flag] ----------
   flag "nocom": works without a committee. "pre": also works before the MUN is approved. */
const D = 'delegate', C = 'chair', X = 'any', ADM = 'admin', OWN = 'owner';
export const actions = {
  /* Delegate: the floor */
  'queue.join': [D, (u, b, c) => { const s = c.session; need(s.queueOpen, 'The speakers’ list is closed.'); need(!s.queue.includes(u.id), 'You are already on the list.'); s.queue.push(u.id); put('coms', c); }],
  'queue.leave': [D, (u, b, c) => { c.session.queue = c.session.queue.filter(x => x !== u.id); put('coms', c); }],
  'placard': [D, (u, b, c) => { const s = c.session; need(b.up === false || !['closed', 'voting'].includes(s.mode), 'Placards are down right now.'); s.placards = s.placards.filter(x => x !== u.id); if (b.up) s.placards.push(u.id); put('coms', c); }],
  'speaker.pois': [X, (u, b, c) => { const s = c.session; need(s.speaker && (isChair(u) || s.speaker.uid === u.id), 'You do not have the floor.'); s.speaker.pois = one(b.v, ['any', '1', '2', '3', 'none'], 'That choice'); put('coms', c); }],
  /* Points and motions */
  'point.send': [D, (u, b, c) => {
    const s = c.session; need(c.cfg.points, 'The chair has paused points and motions.');
    need(s.mode !== 'closed', 'The committee is not in session.');
    need(all('points', p => p.from === u.id && p.status === 'pending').length < 8, 'You already have 8 waiting. Let the chair catch up.');
    const p = { id: uid(), cid: c.id, from: u.id, at: now(), status: 'pending', type: b.type, text: '', to: 'chair', motion: null, seconds: [], objections: [], fwd: null, reply: '', answer: '' };
    if (b.type === 'motion') {
      const k = one(b.k, MOTIONS, 'That motion'), m = MOTIONS[k], f = m.f || []; p.motion = { k };
      if (f.includes('total')) p.motion.total = int(b.total, 1, 180, 'Minutes') * 60;
      if (f.includes('per')) p.motion.per = int(b.per, 10, 600, 'Speaking time in seconds');
      if (f.includes('topic')) p.motion.topic = str(b.topic, 200, 'Topic');
      if (p.motion.total && p.motion.per) need(p.motion.per <= p.motion.total, 'The speaking time is longer than the caucus.');
      p.text = str(b.text, 500, 'Reason', false);
    } else {
      one(b.type, POINTS, 'That point');
      p.text = str(b.text, 1000, 'Your point', b.type !== 'privilege');
      if (b.type === 'poi') {
        if (b.to === 'speaker') { need(s.speaker, 'Nobody has the floor right now.'); need(s.speaker.pois !== 'none', 'The speaker is not open to points of information.'); p.to = s.speaker.uid; p.speaker = true; }
        else p.to = inCom(c, b.to).id;
        need(p.to !== u.id, 'You cannot send a point to yourself.');
      }
      if (b.type === 'privilege') p.urgent = !!b.urgent;
    }
    put('points', p); log(c, `${u.name}: ${b.type === 'motion' ? 'motion, ' + MOTIONS[b.k].name.toLowerCase() : POINTS[b.type].name.toLowerCase()}`);
  }],
  'point.withdraw': [D, (u, b, c) => { const p = mine('points', b.id, c); need(p.from === u.id && p.status === 'pending', 'It has already been dealt with.'); p.status = 'withdrawn'; put('points', p); }],
  'point.second': [D, (u, b, c) => { const p = mine('points', b.id, c); need(p.motion && p.status === 'pending' && p.from !== u.id, 'That motion is closed.'); for (const k of ['seconds', 'objections']) { const had = p[k].includes(u.id); p[k] = p[k].filter(x => x !== u.id); if (!had && k === (b.object ? 'objections' : 'seconds')) p[k].push(u.id); } put('points', p); }],
  'point.reply': [D, (u, b, c) => { const p = mine('points', b.id, c); need((p.fwd || p.to) === u.id && ['accepted', 'forwarded'].includes(p.status), 'You cannot answer this point.'); p.reply = str(b.text, 2000, 'Your answer'); p.replyBy = u.id; p.status = 'answered'; p.done = now(); put('points', p); log(c, `${u.name} answered a point from ${nm(p.from)}`); }],
  'point.act': [C, (u, b, c) => {
    const p = mine('points', b.id, c); const act = one(b.act, ['accept', 'forward', 'answer', 'reject', 'done', 'screen', 'vote'], 'That action');
    if (act === 'screen') { c.session.pointId = c.session.pointId === p.id ? null : p.id; return put('coms', c); }
    need(p.status !== 'withdrawn', 'The delegate withdrew this.');
    if (act === 'accept') {
      p.status = 'accepted';
      if (p.motion) { if (b.apply !== false) { applyMotion(c, p); put('coms', c); } p.done = now(); log(c, `Motion accepted: ${MOTIONS[p.motion.k].name}`); }
    }
    if (act === 'forward') { p.fwd = inCom(c, b.to).id; need(p.fwd !== p.from, 'That delegation wrote this point.'); p.status = 'forwarded'; }
    if (act === 'answer') { p.answer = str(b.text, 2000, 'Your answer'); p.status = 'answered'; p.done = now(); }
    if (act === 'reject') { p.status = 'rejected'; p.answer = str(b.text, 500, 'Reason', false); p.done = now(); }
    if (act === 'done') { p.status = 'done'; p.done = now(); if (c.session.pointId === p.id) { c.session.pointId = null; put('coms', c); } }
    if (act === 'vote') { need(p.motion, 'Only motions are voted on.'); const t = motionVote(p.motion.k, c.style); openVote(c, { title: 'Motion: ' + MOTIONS[p.motion.k].name, kind: 'procedural', threshold: t === 'chair' ? 'simple' : t, ref: { t: 'motion', id: p.id } }); p.status = 'voting'; put('coms', c); }
    put('points', p);
  }],
  'points.clear': [C, (u, b, c) => { all('points', p => p.cid === c.id && p.status === 'pending' && (b.kind === 'motion') === !!p.motion).forEach(p => { p.status = 'rejected'; p.done = now(); put('points', p); }); }],
  /* Notes */
  'note.send': [X, (u, b, c) => {
    const from = author(u), text = str(b.text, 2000, 'Your note'), tos = [...new Set([].concat(b.to))].slice(0, 80);
    need(tos.length, 'Choose who gets the note.');
    if (!isChair(u)) { need(!c.session.noNotes?.includes(u.id), 'The chair has paused notes from your delegation.'); need(tos.length === 1, 'Send one note at a time.'); }
    for (const to of tos) {
      if (to === 'chair') need(from !== 'chair', 'Choose a delegation.');
      else { inCom(c, to); need(to !== u.id, 'You cannot send a note to yourself.'); if (!isChair(u)) { need(c.cfg.notes !== 'off', 'Notes between delegations are off. You can still write to the chair.'); need(c.session.mode !== 'voting', 'No notes during voting procedure.'); } }
      put('notes', { id: uid(), cid: c.id, at: now(), from, to, text, by: u.id, read: false, status: from === 'chair' || to === 'chair' || c.cfg.notes === 'direct' ? 'delivered' : 'pending' });
    }
  }],
  'note.read': [X, (u, b, c) => { for (const id of [].concat(b.ids).slice(0, 200)) { const n = get('notes', id); if (n && n.cid === c.id && n.to === author(u) && !n.read) { n.read = true; put('notes', n); } } }],
  'note.act': [C, (u, b, c) => { for (const id of [].concat(b.ids).slice(0, 300)) { const n = mine('notes', id, c); if (n.status === 'pending') { n.status = one(b.act, ['delivered', 'blocked'], 'That action'); n.seen = now(); put('notes', n); } } }],
  'note.mute': [C, (u, b, c) => { inCom(c, b.uid); const s = c.session; s.noNotes = (s.noNotes || []).filter(x => x !== b.uid); if (b.on) s.noNotes.push(b.uid); put('coms', c); }],
  /* Resolutions */
  'reso.save': [X, (u, b, c) => {
    let r = b.id ? mine('resos', b.id, c) : null; b.me = u.id;
    if (r) { if (!isChair(u)) { need(r.by === u.id, 'Only the main submitter can edit this resolution.'); need(['draft', 'changes'].includes(r.status), 'It has been submitted, so it can no longer be edited. Ask the chair to send it back.'); } }
    else { need(!isChair(u), 'Resolutions are started by delegates.'); need(all('resos', x => x.by === u.id).length < 15, 'You have too many resolutions. Delete a draft first.'); r = { id: uid(), cid: c.id, code: '', by: u.id, co: [], file: null, status: 'draft', feedback: [], fwd: { sec: null, house: false, uids: [] }, history: [], created: now() }; hist(r, u, 'Draft started'); }
    readReso(c, b, r); r.updated = now(); if (isChair(u)) hist(r, u, 'Edited by the chair'); put('resos', r); return { id: r.id };
  }],
  'reso.submit': [D, (u, b, c) => {
    const r = mine('resos', b.id, c); need(r.by === u.id && ['draft', 'changes'].includes(r.status), 'This resolution cannot be submitted.');
    need(c.cfg.resos, 'The chair is not accepting resolutions right now.');
    need(r.op.length || r.file, 'Write at least one operative clause or attach a file first.');
    const ok = r.co.filter(x => x.ok).length;
    need(ok >= c.cfg.minCo, `You need ${c.cfg.minCo} confirmed co-submitters. You have ${ok}.`);
    r.co = r.co.filter(x => x.ok); r.status = 'submitted'; hist(r, u, 'Submitted'); put('resos', r); log(c, `${u.name} submitted “${r.title}”`);
  }],
  'reso.co': [D, (u, b, c) => { const r = mine('resos', b.id, c), x = need(r.co.find(x => x.uid === u.id), 'You were not asked to co-submit this.'); need(['draft', 'changes', 'submitted', 'review'].includes(r.status), 'It is too late to change this.'); x.ok = !!b.ok; hist(r, u, b.ok ? 'Agreed to co-submit' : 'Declined to co-submit'); put('resos', r); }],
  'reso.withdraw': [D, (u, b, c) => { const r = mine('resos', b.id, c); need(r.by === u.id && ['submitted', 'review', 'approved', 'changes'].includes(r.status), 'This resolution cannot be withdrawn now.'); r.status = 'withdrawn'; hist(r, u, 'Withdrawn'); put('resos', r); log(c, `${u.name} withdrew “${r.title}”`); }],
  'reso.delete': [X, (u, b, c) => { const r = mine('resos', b.id, c); need(isChair(u) || r.by === u.id && ['draft', 'withdrawn', 'rejected'].includes(r.status), 'Only drafts can be deleted.'); if (r.file) dropFile(r.file.id); del('resos', r.id); all('amends', a => a.rid === r.id).forEach(a => del('amends', a.id)); if (c.session.resoId === r.id) { toFloor(c, null); put('coms', c); } }],
  'reso.act': [C, (u, b, c) => {
    const r = mine('resos', b.id, c), act = one(b.act, ['review', 'approve', 'changes', 'reject', 'floor', 'unfloor', 'table', 'pass', 'fail', 'reopen', 'code', 'comment', 'fwd-sec', 'fwd-house', 'fwd-uids'], 'That action');
    const note = str(b.text, 3000, 'Comment', ['changes', 'comment'].includes(act));
    if (note) r.feedback.push({ by: isAdm(u) ? 'Secretariat' : 'Chair', text: note, at: now() });
    if (act === 'review') { r.status = 'review'; hist(r, u, 'Under review'); }
    if (act === 'approve') { r.status = 'approved'; if (!r.code) r.code = nextCode(c); if (r.fwd.sec) r.fwd.sec = 'done'; hist(r, u, `Approved as ${r.code}`); log(c, `${r.code} approved`); }
    if (act === 'changes') { r.status = 'changes'; if (r.fwd.sec) r.fwd.sec = 'done'; hist(r, u, 'Changes requested'); }
    if (act === 'reject') { r.status = 'rejected'; if (r.fwd.sec) r.fwd.sec = 'done'; hist(r, u, 'Rejected'); }
    if (act === 'floor') { toFloor(c, r); hist(r, u, 'Brought to the floor'); log(c, `${r.code} brought to the floor`); }
    if (act === 'unfloor') { toFloor(c, null); r.status = 'approved'; hist(r, u, 'Taken off the floor'); }
    if (act === 'table') { if (c.session.resoId === r.id) toFloor(c, null); r.status = 'tabled'; hist(r, u, 'Tabled'); }
    if (act === 'pass' || act === 'fail') finishReso(c, r, act === 'pass', u);
    if (act === 'reopen') { r.status = 'approved'; hist(r, u, 'Reopened'); }
    if (act === 'code') { const code = str(b.code, 24, 'Number'); need(!all('resos', x => x.cid === c.id && x.id !== r.id && x.code === code).length, 'Another resolution has that number.'); r.code = code; }
    if (act === 'fwd-sec') { r.fwd.sec = r.fwd.sec === 'waiting' ? null : 'waiting'; if (r.fwd.sec && r.status === 'submitted') r.status = 'review'; hist(r, u, r.fwd.sec ? 'Forwarded to the approval panel' : 'Recalled from the approval panel'); }
    if (act === 'fwd-house') { r.fwd.house = !r.fwd.house; hist(r, u, r.fwd.house ? 'Shared with the whole committee' : 'No longer shared with the committee'); }
    if (act === 'fwd-uids') { r.fwd.uids = [...new Set(b.uids || [])].map(x => inCom(c, x).id); hist(r, u, r.fwd.uids.length ? 'Forwarded to ' + r.fwd.uids.map(nm).join(', ') : 'No longer forwarded to delegations'); }
    put('resos', r); put('coms', c);
  }],
  /* Amendments */
  'amend.send': [D, (u, b, c) => {
    const r = mine('resos', b.rid, c); need(c.cfg.amends, 'The chair is not accepting amendments right now.');
    need(['approved', 'floor'].includes(r.status), 'Only approved resolutions can be amended.');
    need(!u.observer, 'Observers cannot submit amendments.');
    const a = { id: uid(), cid: c.id, rid: r.id, by: u.id, at: now(), status: 'pending', type: one(b.type, ['add', 'strike', 'modify'], 'Amendment type'), clause: '', parent: null, p: '', t: '', reason: str(b.reason, 1000, 'Reason', false), friendly: r.by === u.id };
    if (b.parent) { const p = mine('amends', b.parent, c); need(p.rid === r.id && !p.parent && ['accepted', 'floor'].includes(p.status), 'That amendment is not open to changes.'); need(b.type === 'modify', 'A second-degree amendment changes the wording of the first.'); a.parent = p.id; a.clause = p.clause; }
    else if (r.op.length) { if (a.type !== 'add' || b.clause) need(r.op.some(x => x.id === b.clause), 'Choose a clause.'); a.clause = b.clause || ''; }
    else a.where = str(b.where, 80, 'Clause number', a.type !== 'add');
    if (a.type !== 'strike') { a.p = str(b.p, 60, 'Opening phrase', false); a.t = str(b.t, 4000, 'New text'); }
    put('amends', a); log(c, `${u.name} sent an amendment to ${r.code || r.title}`);
  }],
  'amend.withdraw': [D, (u, b, c) => { const a = mine('amends', b.id, c); need(a.by === u.id && ['pending', 'accepted'].includes(a.status), 'It can no longer be withdrawn.'); a.status = 'withdrawn'; put('amends', a); }],
  'amend.act': [C, (u, b, c) => {
    const a = mine('amends', b.id, c), act = one(b.act, ['accept', 'reject', 'floor', 'unfloor', 'pass', 'fail'], 'That action');
    need(!['passed', 'failed', 'withdrawn'].includes(a.status), 'That amendment is already settled.');
    if (act === 'accept') a.status = 'accepted';
    if (act === 'reject') { a.status = 'rejected'; a.note = str(b.text, 500, 'Reason', false); if (c.session.amendId === a.id) c.session.amendId = null; }
    if (act === 'floor') { const r = mine('resos', a.rid, c); if (c.session.resoId !== r.id) { toFloor(c, r); put('resos', r); } all('amends', x => x.cid === c.id && x.status === 'floor').forEach(x => { x.status = 'accepted'; put('amends', x); }); a.status = 'floor'; c.session.amendId = a.id; setMode(c, 'amend'); log(c, `Amendment by ${nm(a.by)} on the floor`); }
    if (act === 'unfloor') { a.status = 'accepted'; c.session.amendId = null; }
    put('amends', a);
    if (act === 'pass' || act === 'fail') finishAmend(c, a, act === 'pass', u);
    put('coms', c);
  }],
  /* Voting */
  'vote.open': [C, (u, b, c) => {
    let v = { kind: one(b.kind, ['substantive', 'procedural'], 'Vote type'), threshold: one(b.threshold || 'simple', ['simple', 'twothirds', 'unanimous'], 'Majority'), ref: null };
    if (b.rid) { const r = mine('resos', b.rid, c); need(['floor', 'approved'].includes(r.status), 'That resolution is not ready for a vote.'); if (r.status !== 'floor') { toFloor(c, r); put('resos', r); } v.title = `${r.code}: ${r.title}`; v.ref = { t: 'reso', id: r.id }; v.veto = c.cfg.veto; }
    else if (b.aid) { const a = mine('amends', b.aid, c); need(['accepted', 'floor'].includes(a.status), 'That amendment is not ready for a vote.'); v.title = `Amendment by ${nm(a.by)}`; v.ref = { t: 'amend', id: a.id }; v.veto = c.cfg.veto; }
    else v.title = str(b.title, 200, 'Question');
    v.noAbstain = v.kind === 'procedural' || !!b.noAbstain;
    openVote(c, v); put('coms', c);
  }],
  'vote.cast': [X, (u, b, c) => {
    const v = mine('votes', b.id, c), who = isChair(u) ? inCom(c, b.uid).id : u.id; need(v.open, 'Voting has closed.');
    need(v.elig.includes(who), isChair(u) ? 'That delegation cannot vote on this.' : 'Your delegation cannot vote on this.');
    if (b.v === null && isChair(u)) delete v.ballots[who];
    else { one(b.v, ['for', 'against', 'abstain'], 'Vote'); if (b.v === 'abstain') { need(!v.noAbstain, 'You cannot abstain on this vote.'); need(c.session.roll[who] !== 'pv', 'A delegation that is present and voting cannot abstain.'); } v.ballots[who] = b.v; }
    put('votes', v);
  }],
  'vote.close': [C, (u, b, c) => {
    const v = mine('votes', b.id, c); need(v.open, 'Voting has already closed.');
    if (b.cancel) { if (v.ref?.t === 'motion') { const p = get('points', v.ref.id); if (p) { p.status = 'pending'; put('points', p); } } del('votes', v.id); return log(c, `Vote cancelled: ${v.title}`); }
    need(Object.keys(v.ballots).length, 'Nobody has voted yet.');
    v.open = false; v.closed = now(); v.result = tally(v, c); put('votes', v);
    const pass = v.result.pass;
    if (v.ref?.t === 'reso') { const r = get('resos', v.ref.id); if (r) finishReso(c, r, pass, u); }
    if (v.ref?.t === 'amend') { const a = get('amends', v.ref.id); if (a) finishAmend(c, a, pass, u); }
    if (v.ref?.t === 'motion') { const p = get('points', v.ref.id); if (p) { p.status = pass ? 'accepted' : 'rejected'; p.done = now(); if (pass) applyMotion(c, p); put('points', p); } }
    log(c, `Vote closed: ${v.title}. ${pass ? 'Passed' : 'Failed'} ${v.result.for} for, ${v.result.against} against, ${v.result.abstain} abstaining`); put('coms', c);
  }],
  /* Chair: running the session */
  'session.set': [C, (u, b, c) => { const s = c.session; if (b.mode) { setMode(c, one(b.mode, MODES, 'Stage')); log(c, MODES[b.mode]); } if (b.topic !== undefined) s.topic = str(b.topic, 300, 'Topic', false); if (b.label !== undefined) s.label = str(b.label, 200, 'Label', false); if (b.queueOpen !== undefined) s.queueOpen = !!b.queueOpen; put('coms', c); }],
  'clock': [C, (u, b, c) => {
    const s = c.session, w = one(b.w, ['clock', 'sp'], 'Clock'), k = s[w], t = now();
    if (b.op === 'start') { if (left(k) <= 0) k.left = k.total; if (!k.end) k.end = t + k.left * 1000; }
    else if (b.op === 'pause') { k.left = Math.max(0, left(k)); k.end = null; }
    else if (b.op === 'reset') { k.left = k.total; k.end = null; }
    else if (b.op === 'set') { const n = int(b.sec, 5, 6 * 3600, 'Time'); s[w] = newClock(n); if (b.go) s[w].end = t + n * 1000; }
    else if (b.op === 'add') { const n = int(b.sec, -3600, 3600, 'Time'); k.total = Math.max(5, k.total + n); if (k.end) k.end = Math.max(t, k.end) + n * 1000; else k.left = Math.max(0, k.left + n); }
    else throw new Bad('Unknown clock action.');
    put('coms', c);
  }],
  'roll': [C, (u, b, c) => { const ids = b.all ? dels(c.id).map(x => x.id) : [inCom(c, b.uid).id]; for (const id of ids) if (b.v) c.session.roll[id] = one(b.v, ['p', 'pv', 'a'], 'Roll call'); else delete c.session.roll[id]; put('coms', c); }],
  'queue': [C, (u, b, c) => {
    const s = c.session, op = one(b.op, ['add', 'remove', 'up', 'down', 'top', 'clear'], 'That action');
    if (op === 'clear') s.queue = [];
    else { inCom(c, b.uid); const i = s.queue.indexOf(b.uid);
      if (op === 'add') { if (i < 0) s.queue.push(b.uid); s.placards = s.placards.filter(x => x !== b.uid); }
      else if (i >= 0) { s.queue.splice(i, 1); const j = op === 'up' ? i - 1 : op === 'down' ? i + 1 : 0; if (op !== 'remove') s.queue.splice(Math.max(0, j), 0, b.uid); } }
    put('coms', c);
  }],
  'placards.clear': [C, (u, b, c) => { c.session.placards = []; put('coms', c); }],
  'speaker': [C, (u, b, c) => {
    const s = c.session; endSpeech(c);
    if (b.end) return put('coms', c);
    const id = b.uid ? inCom(c, b.uid).id : s.queue[0]; need(id, 'The speakers’ list is empty.');
    s.queue = s.queue.filter(x => x !== id); s.placards = s.placards.filter(x => x !== id);
    s.speaker = { uid: id, pois: 'any' }; const n = s.per || c.cfg.speechSec; s.sp = newClock(n); if (c.cfg.autostart) s.sp.end = now() + n * 1000;
    put('coms', c); log(c, `${nm(id)} has the floor`);
  }],
  'cfg': [C, (u, b, c) => {
    const g = c.cfg;
    if (b.speechSec !== undefined) { g.speechSec = int(b.speechSec, 10, 1200, 'Speaking time'); if (!c.session.speaker) c.session.sp = newClock(g.speechSec); }
    if (b.minCo !== undefined) g.minCo = int(b.minCo, 0, 100, 'Minimum co-submitters'); if (b.maxCo !== undefined) g.maxCo = int(b.maxCo, 0, 200, 'Maximum co-submitters');
    if (b.notes !== undefined) g.notes = one(b.notes, ['moderated', 'direct', 'off'], 'Notes setting'); if (b.quorum !== undefined) g.quorum = one(b.quorum, ['quarter', 'third', 'half'], 'Quorum');
    for (const k of ['points', 'resos', 'amends', 'autostart', 'veto']) if (b[k] !== undefined) g[k] = !!b[k];
    if (b.style !== undefined) c.style = one(b.style, ['thimun', 'una'], 'Procedure'); if (b.houseRules !== undefined) g.houseRules = str(b.houseRules, 8000, 'House rules', false);
    put('coms', c);
  }],
  'mark': [C, (u, b, c) => { inCom(c, b.uid); const m = get('marks', b.uid) || { id: b.uid, cid: c.id, s: {}, note: '' }; if (b.k) m.s[one(b.k, ['speaking', 'diplomacy', 'writing', 'rules'], 'Category')] = int(b.v, 0, 5, 'Mark'); if (b.note !== undefined) m.note = str(b.note, 2000, 'Note', false); m.cid = c.id; put('marks', m); }],
  'ann.send': [C, (u, b, c, m) => { put('anns', { id: uid(), mid: m.id, cid: b.all && isAdm(u) ? null : c?.id || need(null, 'Choose a committee.'), at: now(), by: isAdm(u) ? 'Secretariat' : u.name, kind: one(b.kind, ['info', 'urgent', 'crisis'], 'Type'), text: str(b.text, 1500, 'Announcement') }); }, 'nocom'],
  'ann.delete': [C, (u, b, c, m) => { const a = need(get('anns', b.id), 'Already deleted.'); need(a.mid === m.id && isAdm(u) || a.cid === u.cid, 'Only the secretariat can delete this.'); del('anns', a.id); }, 'nocom'],
  'session.reset': [C, (u, b, c) => { const roll = b.roll ? {} : c.session.roll; c.session = { ...newSession(), roll }; all('votes', v => v.cid === c.id && v.open).forEach(v => del('votes', v.id)); all('resos', r => r.cid === c.id && r.status === 'floor').forEach(r => { r.status = 'approved'; put('resos', r); }); all('amends', r => r.cid === c.id && r.status === 'floor').forEach(r => { r.status = 'accepted'; put('amends', r); }); c.session.sp = newClock(c.cfg.speechSec); put('coms', c); }],
  /* Documents */
  'doc.add': [X, (u, b, c) => { const f = need(get('files', b.file), 'Choose a file first.'); need(f.by === u.id, 'That file was not uploaded by you.'); need(all('docs', d => d.by === u.id).length < 30, 'You have too many documents.'); put('docs', { id: uid(), cid: c.id, by: u.id, from: author(u), at: now(), title: str(b.title || f.name, 160, 'Title'), kind: isChair(u) ? one(b.kind || 'guide', ['guide', 'other'], 'Type') : one(b.kind || 'position', ['position', 'other'], 'Type'), file: { id: f.id, name: f.name, size: f.size, type: f.type, text: f.hasText }, shared: isChair(u), feedback: '' }); }],
  'doc.delete': [X, (u, b, c) => { const d = mine('docs', b.id, c); need(isChair(u) || d.by === u.id, 'That is not your document.'); dropFile(d.file.id); del('docs', d.id); }],
  'doc.act': [C, (u, b, c) => { const d = mine('docs', b.id, c); if (b.shared !== undefined) d.shared = !!b.shared; if (b.feedback !== undefined) d.feedback = str(b.feedback, 2000, 'Feedback', false); put('docs', d); }],
  'user.reset': [C, async (u, b, c, m) => { const t = need(get('users', b.id), 'That account no longer exists.'); need(t.id !== u.id, 'Use “Password” under your name for your own account.'); need(t.mid === m.id && t.role !== 'owner' && (isAdm(u) || t.role === 'delegate' && t.cid === u.cid), 'You can only reset delegates in your committee.'); return { creds: [await renew(t)] }; }, 'nocom'],
  /* Organisers (and the owner, for any MUN) */
  'mun.set': [ADM, (u, b, c, m) => { const t = structuredClone(m); readMun(b, t); if (b.joinCode !== undefined) t.joinCode = str(b.joinCode, 30, 'The registration code', false); put('muns', t); }, 'pre'],
  'mun.join': [ADM, (u, b, c, m) => { m.joinOpen = !!b.open; put('muns', m); }, 'nocom'],
  'mun.resubmit': [ADM, (u, b, c, m) => { need(m.status === 'rejected', 'This request is already waiting.'); need(all('coms', x => x.mid === m.id).length, 'Add at least one committee.'); m.status = 'pending'; m.at = now(); put('muns', m); }, 'pre'],
  'mun.issue': [ADM, async (u, b, c, m) => { const l = all('users', x => x.mid === m.id && x.fresh); l.forEach(x => { delete x.fresh; }); const creds = []; for (const x of l) creds.push(await renew(x)); return { creds }; }, 'nocom'],
  'com.save': [ADM, async (u, b, c, m) => { let x = b.id ? need(get('coms', b.id), 'That committee no longer exists.') : null; need(!x || x.mid === m.id, 'That committee is in another MUN.'); const nu = !x; x = saveCom(b, m, x); if (m.status !== 'live') return { id: x.id }; const l = await makeChairs(x), creds = []; for (const y of l) creds.push(await renew(get('users', y.id))); return creds.length ? { id: x.id, creds } : { id: x.id, nu }; }, 'pre'],
  'com.delete': [ADM, (u, b, c, m) => { const x = need(get('coms', b.id), 'Already deleted.'); need(x.mid === m.id, 'That committee is in another MUN.'); removeCom(x); }, 'pre'],
  'user.add': [ADM, async (u, b, c, m) => {
    const rows = [].concat(b.rows || []); need(rows.length && rows.length <= 250, 'Add between 1 and 250 accounts at a time.');
    let clean = rows.map(r => { const role = one(r.role, ['delegate', 'chair', 'admin'], 'Role'), x = role === 'admin' ? null : get('coms', r.cid); need(role === 'admin' || x?.mid === m.id, 'Choose a committee.'); const country = r.country && CNAME[r.country] ? r.country : ''; return { role, cid: x?.id, mid: m.id, country, observer: r.observer, username: r.username, password: r.password, name: str(r.name || CNAME[country], 80, 'Name') }; });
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
  'mun.decide': [OWN, async (u, b) => {
    const m = need(get('muns', b.id), 'That MUN no longer exists.'), act = one(b.act, ['approve', 'reject', 'pause', 'resume', 'delete'], 'That action');
    if (act === 'delete') return removeMun(m);
    if (act === 'reject') { need(m.status === 'pending', 'This request has already been decided.'); m.reason = str(b.text, 1000, 'Reason', false); m.status = 'rejected'; m.decided = now(); return put('muns', m); }
    if (act === 'pause') { need(m.status === 'live', 'This MUN is not live.'); m.status = 'paused'; return put('muns', m); }
    need(act === 'resume' ? m.status === 'paused' : ['pending', 'rejected'].includes(m.status), 'This MUN is already live.');
    m.status = 'live'; m.reason = ''; m.decided = now(); put('muns', m); if (act === 'approve') for (const c of all('coms', c => c.mid === m.id)) await makeChairs(c);
  }, 'nocom']
};
function seatFor(c, u) { if (!c.seats.some(x => sameName(x.n, u.name))) { c.seats.push({ k: u.country || '', n: u.name, o: !!u.observer }); put('coms', c); } }
function leaveCom(t) {
  const c = get('coms', t.cid); if (c) { const s = c.session; s.queue = s.queue.filter(x => x !== t.id); s.placards = s.placards.filter(x => x !== t.id); delete s.roll[t.id]; if (s.speaker?.uid === t.id) s.speaker = null; put('coms', c); }
  all('resos', r => r.co.some(x => x.uid === t.id)).forEach(r => { r.co = r.co.filter(x => x.uid !== t.id); put('resos', r); });
}

/* ---------- what each person sees ---------- */
export function view(u, cid, mid, online) {
  const o = {}, chair = isChair(u), own = u.role === 'owner', adm = isAdm(u), m = get('muns', own ? mid : u.mid); let c = get('coms', cid); if (c && c.mid !== m?.id) c = null;
  o.me = { id: u.id, role: u.role, name: u.name, username: u.username, country: u.country, observer: u.observer, person: u.person, cid: c?.id || null, mid: m?.id || null, def: !!u.def, temp: own && !persistent };
  const pub = x => ({ id: x.id, role: x.role, name: x.name, country: x.country, observer: x.observer }), comInfo = x => { const ds = dels(x.id); return { id: x.id, name: x.name, abbr: x.abbr, topics: x.topics, style: x.style, at: x.at, seats: x.seats, chairs: x.chairs || 1, mode: x.session.mode, dels: ds.length, on: ds.filter(d => online(d.id)).length, resos: all('resos', r => r.cid === x.id && r.status !== 'draft').length, waiting: all('points', p => p.cid === x.id && p.status === 'pending').length }; };
  if (own) for (const x of all('muns')) o['muns/' + x.id] = { ...x, deleteAt: deleteAt(x), coms: all('coms', y => y.mid === x.id).sort((a, b) => a.at - b.at).map(y => ({ name: y.name, abbr: y.abbr, topics: y.topics, chairs: y.chairs, seats: y.seats.map(s => s.n), taken: dels(y.id).length })), kb: Math.round(all('files', f => f.mid === x.id).reduce((n, f) => n + f.size, 0) / 1e3) };
  if (!m) return o;
  const { contact, reason, joinCode, ...open } = m; o.mun = { ...(adm ? m : open), deleteAt: deleteAt(m), over: isOver(m) };
  if (adm) {
    for (const x of all('coms', x => x.mid === m.id)) o['coms/' + x.id] = comInfo(x);
    for (const x of all('users', x => x.mid === m.id)) o['users/' + x.id] = { ...pub(x), username: x.username, cid: x.cid, on: online(x.id), person: x.person, school: x.school, fresh: !!x.fresh };
    for (const r of all('resos', r => r.fwd.sec === 'waiting' && get('coms', r.cid)?.mid === m.id)) o['panel/' + r.id] = { id: r.id, cid: r.cid, title: r.title, by: nm(r.by), updated: r.updated };
  }
  if (!own && m.status !== 'live') return o;
  cid = c?.id;
  for (const a of all('anns', a => a.mid === m.id && (!a.cid || a.cid === cid))) o['anns/' + a.id] = a;
  if (!c) return o;
  o.com = c;
  if (!chair && c.session.noNotes) o.com = { ...c, session: { ...c.session, noNotes: c.session.noNotes.includes(u.id) ? [u.id] : [] } };
  for (const x of all('users', x => x.cid === cid)) o['people/' + x.id] = { ...pub(x), on: online(x.id), ...(chair ? { username: x.username, person: x.person, school: x.school } : {}) };
  for (const p of all('points', p => p.cid === cid)) if (chair || p.from === u.id || p.motion && ['pending', 'voting', 'accepted'].includes(p.status) || p.fwd === u.id || !p.fwd && p.to === u.id && ['accepted', 'answered'].includes(p.status) || c.session.pointId === p.id) o['points/' + p.id] = p;
  for (const n of all('notes', n => n.cid === cid)) if (chair || n.from === u.id || n.to === u.id && n.status === 'delivered') { const { by, ...rest } = n; o['notes/' + n.id] = rest; }
  for (const r of all('resos', r => r.cid === cid)) if (seesReso(u, r)) o['resos/' + r.id] = chair || onRes(r, u.id) ? r : { ...r, feedback: [], history: [], co: r.co.filter(x => x.ok), fwd: { sec: null, house: r.fwd.house, uids: r.fwd.uids.filter(x => x === u.id) } };
  for (const a of all('amends', a => a.cid === cid)) if (chair || a.by === u.id || ['accepted', 'floor', 'passed', 'failed'].includes(a.status)) o['amends/' + a.id] = a;
  for (const v of all('votes', v => v.cid === cid)) o['votes/' + v.id] = chair || !v.open ? v : { ...v, ballots: v.ballots[u.id] ? { [u.id]: v.ballots[u.id] } : {}, count: Object.keys(v.ballots).length };
  for (const d of all('docs', d => d.cid === cid)) if (chair || d.by === u.id || d.shared) o['docs/' + d.id] = d.by === u.id || chair ? d : { ...d, feedback: '' };
  if (chair) { for (const m of all('marks', m => m.cid === cid)) o['marks/' + m.id] = m; for (const l of all('log', l => l.cid === cid).sort((a, b) => b.at - a.at).slice(0, 120)) o['log/' + l.id] = l; }
  const sp = {}; for (const s of all('speech', s => s.cid === cid)) { if (!chair && s.uid !== u.id) continue; const x = sp[s.uid] ||= [0, 0]; x[0]++; x[1] += s.sec; } o.speech = sp;
  return o;
}
