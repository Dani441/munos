// Organiser accounts. A school asks for one on the site, the owner checks the school, and a one-time invite
// goes to the school's own email address. Only someone who can open that mailbox gets the account.
import crypto from 'crypto';
import { Resolver } from 'dns/promises';
import { get, all, put, del } from './store.js';
import { need, str, uid, hash, endSessions, removeMun, createMun } from './logic.js';
import { CNAME } from '../public/countries.js';
import { mail, test } from './mail.js';

const DAY = 864e5, LIFE = 14 * DAY, now = () => Date.now(), sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const FREE = new Set('gmail.com googlemail.com icloud.com me.com mac.com aol.com msn.com proton.me protonmail.com pm.me mail.com zoho.com yandex.com yandex.ru mail.ru tutanota.com tuta.com qq.com 163.com 126.com naver.com rediffmail.com ymail.com rocketmail.com hey.com fastmail.com'.split(' '));
const THROWAWAY = new Set('mailinator.com guerrillamail.com sharklasers.com 10minutemail.com tempmail.com temp-mail.org yopmail.com trashmail.com getnada.com dispostable.com maildrop.cc throwawaymail.com fakeinbox.com mintemail.com mohmal.com emailondeck.com moakt.com tempr.email discard.email mailnesia.com'.split(' '));
const domain = e => e.split('@')[1];
const personal = d => FREE.has(d) || /^(yahoo|hotmail|outlook|live|gmx)\.[a-z]{2,3}(\.[a-z]{2})?$/.test(d);
// What the email address says about the person. The owner still looks at the school before approving.
export function signal(email, website) {
  const d = domain(email); if (personal(d)) return 'personal';
  let w = ''; try { w = new URL(website).hostname.replace(/^www\./, ''); } catch {}
  if (w && (w === d || w.endsWith('.' + d) || d.endsWith('.' + w) && w.includes('.') && !/^(edu|ac|sch|co|com|org|net|gov|k12)\./.test(w))) return 'match';
  return /(^|\.)(edu|ac|sch|k12)(\.|$)/.test(d) ? 'school' : 'other';
}
// Turns away addresses whose domain cannot receive email. If the lookup itself fails, the address gets the benefit of the doubt.
async function getsMail(d) {
  if (process.env.NO_DNS) return true;
  const r = new Resolver({ timeout: 2000, tries: 1 });
  try { return (await r.resolveMx(d)).some(x => x.exchange); }
  catch (e) { if (e.code === 'ENOTFOUND') return !await r.resolveMx('gmail.com').then(() => true, () => false); // only trusted if lookups work at all
    if (e.code !== 'ENODATA') return true; return r.resolve4(d).then(() => true, x => !['ENODATA', 'ENOTFOUND'].includes(x.code)); }
}
function read(b, full) {
  const o = { person: str(b.person, 80, 'The name'), title: str(b.title, 80, 'The role', full), school: str(b.school, 120, 'The school'), country: need(CNAME[b.country] && !['un', 'eu'].includes(b.country) && b.country, 'Choose a country.'),
    email: str(b.email, 120, 'The email address').toLowerCase(), website: str(b.website, 200, 'The website', false), about: str(b.about, 1000, 'The message', false) };
  need(/^[^\s@<>"',;:]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(o.email), 'That email address does not look right.');
  if (o.website) { if (!/^https?:\/\//i.test(o.website)) o.website = 'https://' + o.website; need(URL.canParse(o.website), 'The website address does not look right.'); }
  return o;
}
const hostBy = e => all('users', u => u.role === 'host' && u.email === e)[0];
const fresh = r => r.status === 'invited' && now() - r.invAt < LIFE;

export async function askHost(b, count = () => {}) {
  const o = read(b, true), d = domain(o.email);
  need(!THROWAWAY.has(d), 'Please use an email address you will keep.'); need(await getsMail(d), `No email can be sent to ${d}. Check the spelling.`);
  // Asking twice changes nothing, and the answer never reveals whether an address is already known.
  if (all('reqs', r => r.email === o.email && (r.status !== 'invited' || fresh(r))).length) return;
  const wait = all('reqs', r => r.status === 'waiting');
  need(wait.length < 300, 'Too many requests are waiting right now. Please try again tomorrow.'); need(personal(d) || wait.filter(r => domain(r.email) === d).length < 5, 'Several people from your school have already asked. Please wait for an answer.');
  count(); all('reqs', r => r.email === o.email).forEach(r => del('reqs', r.id));
  put('reqs', { id: uid(), at: now(), status: 'waiting', ...o });
}
function invite(r) { const token = crypto.randomBytes(24).toString('base64url'); put('reqs', { ...r, status: 'invited', invAt: now(), sha: sha(token) }); return { token, id: r.id, signal: signal(r.email, r.website) }; }
const byToken = t => all('reqs', r => fresh(r) && r.sha === sha(t))[0];
const GONE = 'This invite has been used, has expired, or was replaced by a newer one. Ask for another.';
export function seeInvite(t) { const r = need(byToken(t), GONE); return { person: r.person, school: r.school, email: r.email, again: !!hostBy(r.email) }; }
export async function takeInvite(b) {
  need(byToken(b.token), GONE); const p = String(b.password ?? ''); need(p.length >= 8 && p.length <= 100, 'Use at least 8 characters.');
  const h = await hash(p), r = need(byToken(b.token), GONE), old = hostBy(r.email); del('reqs', r.id);
  if (old) { need(!old.blocked, 'This account has been blocked.'); old.hash = h; put('users', old); endSessions(old.id); return old.id; }
  return put('users', { id: uid(), role: 'host', username: r.email, email: r.email, hash: h, name: r.person, title: r.title, school: r.school, land: r.country, website: r.website, country: '', observer: false, cid: null, mid: null, at: now() }).id;
}
export function sweepReqs() { all('reqs', r => now() - (r.invAt || r.at) > 30 * DAY).forEach(r => del('reqs', r.id)); }

const theirs = u => all('muns', m => m.host === u.id);
export const hostActions = {
  'mun.new': ['host', createMun, 'nocom'],
  'mun.drop': ['host', (u, b) => { const m = need(get('muns', b.id), 'Already deleted.'); need(m.host === u.id, 'That is not your MUN.'); removeMun(m); }, 'nocom'],
  'req.invite': ['owner', (u, b) => {
    if (b.id) return invite(need(get('reqs', b.id), 'That request no longer exists.'));
    const o = read(b, false); need(!hostBy(o.email), 'That address already has an account.'); all('reqs', r => r.email === o.email).forEach(r => del('reqs', r.id));
    return invite({ id: uid(), at: now(), ...o });
  }, 'nocom'],
  'req.decline': ['owner', (u, b) => { const r = need(get('reqs', b.id), 'That request no longer exists.'); if (r.status === 'invited') del('reqs', r.id); else put('reqs', { ...r, status: 'declined', at: now() }); }, 'nocom'],
  'host.act': ['owner', (u, b) => {
    const h = need(get('users', b.id), 'That account no longer exists.'); need(h.role === 'host', 'That is not an organiser account.');
    if (b.act === 'link') { need(!h.blocked, 'Unblock the account first.'); all('reqs', r => r.email === h.email).forEach(r => del('reqs', r.id)); return invite({ id: uid(), at: now(), person: h.name, title: h.title, school: h.school, country: h.land, email: h.email, website: h.website, about: '' }); }
    if (b.act === 'block') { h.blocked = true; put('users', h); endSessions(h.id); theirs(h).filter(m => m.status === 'live').forEach(m => put('muns', { ...m, status: 'paused', held: true })); return; }
    if (b.act === 'unblock') { delete h.blocked; put('users', h); theirs(h).filter(m => m.held).forEach(m => { const { held, ...x } = m; put('muns', { ...x, status: 'live' }); }); return; }
    need(b.act === 'delete', 'That action is not valid.'); theirs(h).forEach(removeMun); endSessions(h.id); del('users', h.id);
  }, 'nocom']
};
// What the owner sees. The invite's secret never leaves the server again after it is made.
export const ownerView = () => Object.fromEntries([['site', { ...site(), ...search(), mail: mail() }],
  ...all('reqs', r => r.status !== 'declined').map(({ sha: _, ...r }) => ['reqs/' + r.id, { ...r, signal: signal(r.email, r.website), known: !!hostBy(r.email), old: r.status === 'invited' && !fresh(r) }]),
  ...all('users', u => u.role === 'host').map(u => ['hosts/' + u.id, { id: u.id, name: u.name, title: u.title, school: u.school, land: u.land, email: u.email, website: u.website, at: u.at, blocked: !!u.blocked, muns: theirs(u).length }])]);

// Who runs the site. Shown on the privacy and terms pages.
export const site = () => { const { name = '', email = '' } = get('meta', 'site') || {}; return { name, email }; };
hostActions['site.set'] = ['owner', (u, b) => { const name = str(b.name, 80, 'The name'), email = str(b.email, 120, 'The email address').toLowerCase(); need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'That email address does not look right.'); put('meta', { ...get('meta', 'site'), id: 'site', name, email }); }, 'nocom'];
// Whether search engines may list the site. Off until the owner turns it on.
export const search = () => { const { google = false, code = '' } = get('meta', 'site') || {}; return { on: google === true, code }; };
hostActions['site.google'] = ['owner', (u, b) => {
  const o = { ...get('meta', 'site'), id: 'site' };
  if (b.code !== undefined) { const c = String(b.code).trim(), x = /content=["']([^"']+)/.exec(c)?.[1] || c.replace(/^google-site-verification=/, ''); need(!x || /^[\w-]{20,100}$/.test(x), 'That is not a Google verification code.'); o.code = x; }
  if (b.on !== undefined) { if (b.on) { need(!u.def, 'Change your password first. It is still the default one, and more people will find the site.'); need(o.email, 'Add your name and contact email first.'); } o.google = !!b.on; }
  put('meta', o);
}, 'nocom'];
hostActions['mail.test'] = ['owner', async () => { need(mail().on, 'Email is not set up yet.'); await test().catch(e => need(false, 'The email was not sent: ' + e.message)); }, 'nocom'];
