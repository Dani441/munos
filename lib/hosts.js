// Organiser accounts. A school asks for one on the site, the owner checks the school, and a one-time invite
// goes to the school's own email address. Only someone who can open that mailbox gets the account.
import crypto from 'crypto';
import { Resolver } from 'dns/promises';
import { get, all, put, del, flush, backup } from './store.js';
import { need, str, uid, hash, endSessions, removeMun, createMun } from './logic.js';
import { CNAME } from '../public/countries.js';
import { mail, via, send, token, opens, room, HOME, OWNER } from './mail.js';

const DAY = 864e5, LIFE = 14 * DAY, now = () => Date.now(), sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const FREE = new Set('gmail.com googlemail.com icloud.com me.com mac.com aol.com msn.com proton.me protonmail.com pm.me mail.com zoho.com yandex.com yandex.ru mail.ru tutanota.com tuta.com qq.com 163.com 126.com naver.com rediffmail.com ymail.com rocketmail.com hey.com fastmail.com'.split(' '));
const THROWAWAY = new Set('mailinator.com guerrillamail.com sharklasers.com 10minutemail.com tempmail.com temp-mail.org yopmail.com trashmail.com getnada.com dispostable.com maildrop.cc throwawaymail.com fakeinbox.com mintemail.com mohmal.com emailondeck.com moakt.com tempr.email discard.email mailnesia.com'.split(' '));
const domain = e => e.split('@')[1];
// The same mailbox written another way (a+b@, or dots in a Gmail address) counts as the same person.
const box = e => { const [a, d] = e.split('@'), x = a.split('+')[0]; return (/^(gmail|googlemail)\.com$/.test(d) ? x.replace(/\./g, '') + '@gmail.com' : x + '@' + d); };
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
  const [old] = all('reqs', r => box(r.email) === box(o.email) && (r.status !== 'invited' || fresh(r)));
  if (old && old.status !== 'new') return;
  if (mail().on) { // the owner hears nothing until someone opens this mailbox and confirms
    if (old) { const again = !old.todo && old.tries < 3 && now() - old.mailed > 10 * 6e4; if (again) count(); put('reqs', { ...old, ...o, email: old.email, ...(again ? { todo: true } : {}) }); return; }
    const un = all('reqs', r => r.status === 'new'); need(un.length < 300, 'Too many requests are waiting right now. Please try again tomorrow.'); need(personal(d) || un.filter(r => domain(r.email) === d).length < 8, 'Several people from your school have already asked. Please try again in a few days.');
  }
  const wait = all('reqs', r => r.status === 'waiting');
  need(wait.length < 300, 'Too many requests are waiting right now. Please try again tomorrow.'); need(personal(d) || wait.filter(r => domain(r.email) === d).length < 5, 'Several people from your school have already asked. Please wait for an answer.');
  count(); all('reqs', r => box(r.email) === box(o.email)).forEach(r => del('reqs', r.id));
  put('reqs', { id: uid(), at: now(), ...(mail().on ? { status: 'new', todo: true, tries: 0, mailed: 0 } : { status: 'waiting' }), ...o });
}
// With email on the site sends the invite itself. Otherwise, or when the owner asks for the link, they send it by hand.
function invite(r, hand) {
  const { todo, tries, mailed, ...x } = r, o = { ...x, status: 'invited', invAt: now() }, out = { id: r.id, signal: signal(r.email, r.website) };
  if (mail().on && !hand) { put('reqs', { ...o, sha: '', todo: true, tries: 0 }); return { ...out, mailed: true }; }
  const t = crypto.randomBytes(24).toString('base64url'); put('reqs', { ...o, sha: sha(t) }); return { ...out, token: t };
}
const byToken = t => all('reqs', r => fresh(r) && r.sha && r.sha === sha(t))[0];
const GONE = 'This invite has been used, has expired, or was replaced by a newer one. Ask for another.';
export function seeInvite(t) { const r = need(byToken(t), GONE); return { person: r.person, school: r.school, email: r.email, again: !!hostBy(r.email) }; }
export async function takeInvite(b) {
  need(byToken(b.token), GONE); const p = String(b.password ?? ''); need(p.length >= 8 && p.length <= 100, 'Use at least 8 characters.');
  const h = await hash(p), r = need(byToken(b.token), GONE), old = hostBy(r.email); del('reqs', r.id);
  if (old) { need(!old.blocked, 'This account has been blocked.'); old.hash = h; put('users', old); endSessions(old.id); return old.id; }
  return put('users', { id: uid(), role: 'host', username: r.email, email: r.email, hash: h, name: r.person, title: r.title, school: r.school, land: r.country, website: r.website, country: '', observer: false, cid: null, mid: null, at: now() }).id;
}

/* ---------- email: the school confirms, the owner approves, the password link goes out ---------- */
// Nothing happens by opening a link, only by pressing the button on the page it opens, because mail filters open links by themselves.
const facts = r => ({ person: r.person, title: r.title, school: r.school, country: r.country, email: r.email, website: r.website });
const asked = t => need(get('reqs', opens(t, 'confirm')), 'This link has expired. Ask again and you get a new one.');
export const seeAsk = t => { const r = asked(t); return { ...facts(r), done: r.status !== 'new' }; };
export function confirmAsk(t) {
  const r = asked(t); if (r.status !== 'new') return;
  need(personal(domain(r.email)) || all('reqs', x => x.status === 'waiting' && domain(x.email) === domain(r.email)).length < 5, 'Several people from your school have already asked. Please wait for an answer.');
  const { todo, tries, mailed, ...x } = r; put('reqs', { ...x, status: 'waiting', at: now(), sure: true });
}
const mine = t => { const r = need(get('reqs', opens(t, 'approve')), 'This link no longer works. Open Schools on the site instead.'); need(r.status !== 'new' && now() - r.at < LIFE, 'This link has expired. Open Schools on the site instead.'); return r; };
export const seeApprove = t => { const r = mine(t); return { ...facts(r), about: r.about, at: r.at, status: r.status, signal: signal(r.email, r.website), known: !!hostBy(r.email) }; };
export function answer(t, yes) {
  const r = mine(t); need(r.status === 'waiting', r.status === 'invited' ? 'You have already approved this one.' : 'You have already declined this one.');
  if (yes) invite(r); else put('reqs', { ...r, status: 'declined', at: now() });
}

const CHECK = { match: 'matches the school’s website', school: 'is a school address', personal: 'is a PERSONAL address, so check who this is', other: 'does NOT match the website, so check it' }, flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const LETTERS = {
  // Fixed words only. Anyone can type any address into the form, so nothing they typed may travel to it.
  confirm: r => ['Confirm your MUNdesk request', ['Someone asked for a MUNdesk organiser account with this email address. If it was you, confirm it here. We then check your school.', { go: 'Confirm my request', url: `${HOME}/#/confirm/${token('confirm', r.id)}` }, 'If it was not you, ignore this email. Nothing happens, and the request is deleted after three days.']],
  invite: (r, t) => ['Your MUNdesk organiser account', [`Hi ${flat(r.person)},`, `Your organiser account for ${flat(r.school)} is ready. Choose a password, then set up your MUN.`, { go: 'Choose a password', url: `${HOME}/#/invite/${t}` }, 'The link works once and lasts 14 days. Please do not forward it, because whoever opens it gets the account.']],
  tell: l => [l.length === 1 ? `Organiser request: ${flat(l[0].school)}` : `${l.length} organiser requests`, [...l.flatMap((r, i) => [...(i ? [{ line: 1 }] : []), { facts: [['School', flat(r.school)], ['Asked by', `${flat(r.person)}, ${flat(r.title)}`], ['Country', CNAME[r.country] || ''], ['Website', flat(r.website) || 'none given'], ['Email', r.email]] }, `${r.sure ? 'They opened this mailbox and confirmed.' : 'They asked before addresses were confirmed by email.'} The address ${CHECK[signal(r.email, r.website)]}.`, ...(hostBy(r.email) ? ['This address already has an account. Approving lets them choose a new password.'] : []), ...(r.about ? ['Their message:', { quote: r.about }] : []), { go: 'Approve or decline', url: `${HOME}/#/approve/${token('approve', r.id)}` }]), { line: 1 }, `Do not forward this email, because the ${l.length === 1 ? 'button works' : 'buttons work'} without logging in.${room('tell') === 1 ? ' This is the last alert today, so anything new arrives tomorrow. You can always look under Schools.' : ''}`]]
};
// Sends whatever is waiting to go out. What fails stays waiting and is tried again, at the next request or within half an hour.
let busy = false, again = false;
export async function post() {
  if (busy) { again = true; return; } busy = true;
  const due = st => all('reqs', r => r.status === st && r.todo).sort((a, b) => a.tries - b.tries || a.at - b.at).map(r => r.id), same = (id, st, at) => { const r = get('reqs', id); return r?.status === st && (!at || r.invAt === at) ? r : null; };
  try {
    do {
      again = false; let failed = 0;
      if (!mail().on) { all('reqs', r => r.status === 'new').forEach(({ todo, tries, mailed, ...r }) => put('reqs', { ...r, status: 'waiting' })); all('reqs', r => r.todo).forEach(({ todo, ...r }) => put('reqs', r)); break; }
      for (const st of ['invited', 'new']) for (const id of due(st)) {
        const kind = st === 'new' ? 'confirm' : 'invite', r = same(id, st); if (!r || failed > 1) continue; if (kind === 'confirm' && room(kind) < 1) break;
        const t = kind === 'invite' ? token('invite', r.id, r.invAt) : ''; if (t) put('reqs', { ...r, sha: sha(t) });
        const ok = await send(kind, r.email, ...LETTERS[kind](r, t), `${kind}-${r.id}-${r.invAt || r.mailed}`).then(() => true, () => false), n = same(id, st, r.invAt); if (!ok) failed++;
        if (n) { const { todo, ...x } = n; put('reqs', ok ? { ...x, tries: st === 'new' ? n.tries + 1 : 0, mailed: now() } : { ...n, tries: st === 'new' ? n.tries : n.tries + 1 }); } await flush();
      }
      const l = all('reqs', r => r.status === 'waiting' && !r.told).sort((a, b) => a.at - b.at).slice(0, 20);
      if (l.length && failed < 2 && room('tell') > 0 && await send('tell', OWNER, ...LETTERS.tell(l), 'tell-' + sha(l.map(r => r.id).join())).then(() => true, () => false)) { for (const { id } of l) { const r = get('reqs', id); if (r) put('reqs', { ...r, told: now() }); } if (all('reqs', r => r.status === 'waiting' && !r.told).length) again = true; }
      await flush();
    } while (again);
  } catch (e) { console.error('mail:', e.message); } finally { busy = false; }
}

// Requests nobody confirmed go after three days, the rest after thirty.
export function sweepReqs() { all('reqs', r => now() - (r.invAt || r.at) > (r.status === 'new' ? 3 : 30) * DAY).forEach(r => del('reqs', r.id)); }

const theirs = u => all('muns', m => m.host === u.id);
export const hostActions = {
  'mun.new': ['host', createMun, 'nocom'],
  'mun.drop': ['host', (u, b) => { const m = need(get('muns', b.id), 'Already deleted.'); need(m.host === u.id, 'That is not your MUN.'); removeMun(m); }, 'nocom'],
  'req.invite': ['owner', (u, b) => {
    if (b.id) { const r = need(get('reqs', b.id), 'That request no longer exists.'); need(r.status !== 'new', 'They have not confirmed their address yet.'); return invite(r, !!b.hand); }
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
export const ownerView = () => Object.fromEntries([['site', { ...site(), ...search(), backup: backup.at || 0, mail: mail().on ? { ...mail(), unconfirmed: all('reqs', r => r.status === 'new').length } : mail() }],
  ...all('reqs', r => !['declined', 'new'].includes(r.status)).map(({ sha: _, told, mailed, ...r }) => ['reqs/' + r.id, { ...r, signal: signal(r.email, r.website), known: !!hostBy(r.email), old: r.status === 'invited' && !fresh(r) }]),
  ...all('users', u => u.role === 'host').map(u => ['hosts/' + u.id, { id: u.id, name: u.name, title: u.title, school: u.school, land: u.land, email: u.email, website: u.website, at: u.at, blocked: !!u.blocked, muns: theirs(u).length }])]);

// Who runs the site. Shown on the privacy and terms pages.
export const site = () => { const { name = '', email = '' } = get('meta', 'site') || {}; return { name, email, ...via }; };
hostActions['site.set'] = ['owner', (u, b) => { const name = str(b.name, 80, 'The name'), email = str(b.email, 120, 'The email address').toLowerCase(); need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'That email address does not look right.'); put('meta', { ...get('meta', 'site'), id: 'site', name, email }); }, 'nocom'];
// Whether search engines may list the site. Off until the owner turns it on.
export const search = () => { const { google = false, code = '' } = get('meta', 'site') || {}; return { on: google === true, code }; };
hostActions['site.google'] = ['owner', (u, b) => {
  const o = { ...get('meta', 'site'), id: 'site' };
  if (b.code !== undefined) { const c = String(b.code).trim(), x = /content=["']([^"']+)/.exec(c)?.[1] || c.replace(/^google-site-verification=/, ''); need(!x || /^[\w-]{20,100}$/.test(x), 'That is not a Google verification code.'); o.code = x; }
  if (b.on !== undefined) { if (b.on) { need(!u.def, 'Change your password first. It is still the default one, and more people will find the site.'); need(o.email, 'Add your name and contact email first.'); } o.google = !!b.on; }
  put('meta', o);
}, 'nocom'];
hostActions['mail.test'] = ['owner', async () => { need(mail().on, 'Email is not set up yet.'); await send('test', OWNER, 'Test from MUNdesk', ['Email works. You get one like this each time a school confirms a request for an organiser account.', { go: 'Open Schools', url: HOME + '/#/schools' }], 'test-' + uid()).catch(e => need(false, 'The email was not sent: ' + e.message)); }, 'nocom'];
