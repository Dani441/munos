import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import { open, flush, backup, saveBackup, loadBackup, stamp, get, all, put, del, putFile, getFile, collections, persistent } from './lib/store.js';
import { actions, view, isAdm, uid, hash, check, endSessions, seesReso, sweep, removeMun, listed, pubMun, munPage, munOf, joinMun, joinTeam, plain, giveCodes, archive, upgrade, Bad } from './lib/logic.js';
import { makeDemo } from './lib/demo.js';
import { seedMun, unseedMun } from './lib/seed.js';
import { askHost, seeInvite, takeInvite, seeAsk, confirmAsk, seeApprove, answer, post, site, search } from './lib/hosts.js';
import { ready } from './lib/draw.js';
import { origin, inside, open_, text, lost, robots, sitemap, toRoute } from './lib/seo.js';
import { load, file } from './lib/files.js';
import { docxOk, docxHtml } from './lib/docx.js';
import { mail, ticket, checkTicket, HOME } from './lib/mail.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const app = express(), DAY = 864e5, SESS = 14 * DAY;
app.set('trust proxy', 1); app.disable('x-powered-by');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

// After a move: the server at the old address only sends people to the new one. It never opens the database,
// because two servers must not write to it at the same time.
const MOVED = (process.env.MOVED_TO || '').replace(/\/+$/, '');
if (MOVED) {
  app.get('/healthz', (q, r) => r.send('ok'));
  app.use((q, r) => q.method === 'GET' && !q.path.startsWith('/api') ? r.redirect(301, MOVED + q.originalUrl) : r.status(410).json({ error: `This site has moved to ${MOVED}. Open it there.` }));
  http.createServer(app).listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Sending everyone to ' + MOVED));
  await new Promise(() => {}); // nothing below runs
}
app.use((q, r, n) => {
  r.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" });
  if (!search().on || q.path.startsWith('/api')) r.set('X-Robots-Tag', 'noindex'); // also covers pictures and files
  // Only this site's own pages may change anything.
  if (q.method !== 'GET' && q.method !== 'HEAD') { const o = q.get('origin'); if (o) { let h; try { h = new URL(o).host; } catch {} if (h !== q.get('host')) return r.status(403).json({ error: 'Wrong origin.' }); } if (!q.get('x-munos')) return r.status(403).json({ error: 'Missing header.' }); }
  n();
});
app.get('/healthz', (q, r) => r.send('ok'));
app.get('/robots.txt', (q, r) => r.type('text/plain').send(robots(q)));
app.get('/sitemap.xml', (q, r) => search().on ? r.type('application/xml').send(sitemap(q)) : r.status(404).type('text/plain').send('The site is not open to search engines yet.'));
// A page drawn for one visitor is good for the next, until something on it may have changed.
const kept = new Map(), drawn = (k, f) => { const o = kept.get(k), t = Date.now(); if (o && o.n === stamp.n && o.t > t - 20000) return o.x; const x = f(); if (x.status === 200) { if (kept.size > 200) kept.clear(); kept.set(k, { x, t, n: stamp.n }); } return x; };
// Pages. Each has one address: no trailing slash, no /index.html.
app.get(/^\/(?!api(\/|$))(?:[^.]*|index\.html)$/, (q, r) => {
  const p = q.path.replace(/^\/+/, '/').replace(/\/+$/, '').replace(/^\/index\.html$/, '') || '/', to = toRoute(p); if (p !== q.path) return r.redirect(301, p + q.url.slice(q.path.length));
  const t = token(q), s = t && get('sess', sha(t)), in_ = s && s.at > Date.now() - SESS && get('users', s.uid), x = to && in_ ? inside(q) : drawn(p + '\n' + origin(q), () => to ? open_(q, to) : text(q, p) || lost(q));
  if (!x.index) r.set('X-Robots-Tag', 'noindex'); r.status(x.status).set({ 'Cache-Control': 'private, no-cache', Vary: 'Cookie' }).type('html').send(x.html);
});
app.use(express.static(path.join(root, 'public'), { index: false, redirect: false, setHeaders: (r, f) => r.set('Cache-Control', /flags|fonts|vendor|media/.test(f) ? 'public, max-age=604800' : 'no-cache') }));

/* ---------- sessions ---------- */
const ip = q => q.get('cf-connecting-ip') || q.ip; // Render sits behind Cloudflare
const hits = new Map(); // gentle limits on the public forms. Whole schools share one address, so they are generous.
const limit = (q, what, n, hours) => { const k = what + ip(q), t = Date.now(), l = (hits.get(k) || []).filter(x => x > t - hours * 36e5); if (l.length >= n) throw new Bad('Too many tries from your network. Please try again later.'); l.push(t); hits.set(k, l); };
setInterval(() => { for (const [k, l] of hits) if (l.at(-1) < Date.now() - DAY) hits.delete(k); }, 36e5).unref();
const token = q => /(?:^|;\s*)munos=([\w-]+)/.exec(q.get('cookie') || '')?.[1];
app.use('/api', (q, r, n) => {
  const t = token(q), s = t && get('sess', sha(t));
  if (s && s.at > Date.now() - SESS) { q.user = get('users', s.uid); q.sid = s.id; }
  n();
});
const auth = (q, r, n) => q.user ? n() : r.status(401).json({ error: 'Please log in again.' });
const wrap = f => async (q, r) => { try { await f(q, r); } catch (e) { if (e instanceof Bad) return r.status(400).json({ error: e.message }); console.error(e); if (!r.headersSent) r.status(503).json({ error: 'The server could not save that. Please try again.' }); } };
const json = express.json({ limit: '600kb' });
const cookie = (q, r, v, age) => r.cookie('munos', v, { httpOnly: true, sameSite: 'lax', secure: q.secure, maxAge: age, path: '/' });

const fails = new Map();
setInterval(() => { for (const [k, f] of fails) if (f.until < Date.now() && f.at < Date.now() - 6e5) fails.delete(k); }, 6e4).unref();
const dummy = await hash('x');
const enter = (q, r, id) => { const t = crypto.randomBytes(24).toString('base64url'); put('sess', { id: sha(t), uid: id, at: Date.now() }); cookie(q, r, t, SESS); };
app.post('/api/login', json, wrap(async (q, r) => {
  // Everyone inside a MUN types one code. A whole school shares an address, so the limit is on wrong codes only.
  if (q.body?.code !== undefined) {
    const key = 'code|' + ip(q), f = fails.get(key); if (f && f.until > Date.now()) return r.status(429).json({ error: 'Too many wrong codes from your network. Wait a few minutes.' });
    const code = plain(q.body.code), u = code.length >= 4 && all('users', x => x.code === code)[0];
    if (!u) { const n = (f && f.at > Date.now() - 6e5 ? f.n : 0) + 1; fails.set(key, { n, at: Date.now(), until: n >= 40 ? Date.now() + 5 * 6e4 : 0 }); return r.status(401).json({ error: 'That code does not work. Check it with your chair, MUN director or organiser.' }); }
    enter(q, r, u.id); await flush(); return r.json({ ok: true });
  }
  const name = String(q.body?.username || '').trim().toLowerCase(), key = name + '|' + ip(q), f = fails.get(key);
  if (f && f.until > Date.now()) return r.status(429).json({ error: `Too many tries. Wait ${Math.ceil((f.until - Date.now()) / 1000)} seconds.` });
  const u = all('users', x => x.username === name)[0], ok = await check(q.body?.password ?? '', u?.hash || dummy) && !!u?.hash;
  if (!u || !ok) { const n = (f?.n || 0) + 1; fails.set(key, { n, at: Date.now(), until: n >= 6 ? Date.now() + Math.min(300, 15 * 2 ** (n - 6)) * 1000 : 0 }); return r.status(401).json({ error: 'Wrong username or password.' }); }
  if (u.blocked) return r.status(403).json({ error: 'This account has been blocked by the site owner.' });
  fails.delete(key);
  enter(q, r, u.id); await flush(); r.json({ ok: true });
}));
app.post('/api/logout', wrap(async (q, r) => { if (q.sid) { del('sess', q.sid); await flush(); kick(); } cookie(q, r, '', 0); r.json({ ok: true }); }));
app.post('/api/password', auth, json, wrap(async (q, r) => {
  if (!q.user.hash) throw new Bad('You log in with a code, so there is no password.');
  const { old, next } = q.body || {};
  if (!await check(old ?? '', q.user.hash)) throw new Bad('Your current password is wrong.');
  if (String(next || '').length < 8) throw new Bad('Use at least 8 characters.');
  q.user.hash = await hash(String(next)); delete q.user.def; put('users', q.user); endSessions(q.user.id, q.sid); await flush(); touch(); r.json({ ok: true });
}));

/* ---------- the public site ---------- */
app.get('/api/public', (q, r) => r.json({ in: !!q.user, site: site(), muns: listed().map(pubMun) }));
app.get('/api/mun/:id', (q, r) => { const m = munPage(q.params.id); m ? r.json(m) : r.status(404).json({ error: 'This MUN is not listed any more.' }); });
const emails = () => post().then(() => mail().on && touch());
const human = b => { if (b?.url2) throw new Bad('Something went wrong. Please try again.'); }; // a hidden box only bots fill in
app.post('/api/request', json, wrap(async (q, r) => { human(q.body); limit(q, 'ask', 60, 24);
  await askHost(q.body || {}, () => { if (mail().on) { const bad = checkTicket(q.body.ticket); if (bad) throw new Bad(bad === 'fast' ? 'That was very quick. Wait a moment, then press Send request again.' : 'This page has been open for a long time. Press Send request again.'); } limit(q, 'request', 5, 24); }); await flush(); touch(); r.json({ ok: true, confirm: mail().on || undefined }); emails(); }));
app.get('/api/request', (q, r) => r.set('Cache-Control', 'no-store').json(ticket()));
// The buttons behind the links in emails. Looking changes nothing.
for (const [p, see, act] of [['confirm', seeAsk, b => confirmAsk(b.token)], ['approve', seeApprove, b => answer(b.token, b.yes === true)]]) {
  app.get(`/api/${p}/:t`, wrap((q, r) => { limit(q, 'link', 120, 1); r.set('Cache-Control', 'no-store').json(see(q.params.t)); }));
  app.post('/api/' + p, json, wrap(async (q, r) => { limit(q, 'link', 120, 1); act(q.body || {}); await flush(); touch(); r.json({ ok: true }); emails(); }));
}
app.get('/api/invite/:t', wrap((q, r) => r.set('Cache-Control', 'no-store').json(seeInvite(q.params.t))));
app.post('/api/invite', json, wrap(async (q, r) => { limit(q, 'invite', 60, 1); const id = await takeInvite(q.body || {}); enter(q, r, id); await flush(); touch(); r.json({ ok: true }); }));
app.post('/api/join', json, wrap(async (q, r) => { human(q.body); limit(q, 'join', 120, 1); const cred = joinMun(q.body || {}); enter(q, r, cred.id); await flush(); touch(); r.json({ cred }); }));
app.post('/api/team', json, wrap(async (q, r) => { human(q.body); limit(q, 'team', 20, 24); const cred = joinTeam(q.body || {}); enter(q, r, cred.id); await flush(); touch(); r.json({ cred }); }));

/* ---------- live updates: one event stream per open tab, sending only what changed ---------- */
const clients = new Set();
// "round" holds what is the same for several people, so a change seen by fifty phones is worked out once and not fifty times.
function push(c, round, texts) {
  const u = get('users', c.uid);
  if (!u || !get('sess', c.sid)) { c.res.write('event: bye\ndata: {}\n\n'); c.res.end(); clients.delete(c); return; }
  const cid = isAdm(u) ? c.cid : u.cid, v = view(u, cid, c.mid, round), set = [], gone = [];
  for (const k in v) { const x = v[k]; let s = texts.get(x); if (s === undefined) { s = JSON.stringify(x); if (x && typeof x === 'object') texts.set(x, s); } if (s !== undefined && c.last.get(k) !== s) { c.last.set(k, s); set.push(`${JSON.stringify(k)}:${s}`); } }
  for (const k of c.last.keys()) if (!(k in v)) { c.last.delete(k); gone.push(k); }
  if (set.length || gone.length || c.first) { c.res.write(`data: {"now":${Date.now()},"set":{${set.join(',')}},"del":${JSON.stringify(gone)}${c.first ? ',"first":true' : ''}}\n\n`); c.first = false; }
}
// Only the committee that changed is recalculated. Without an id, everyone is.
// When one round takes long, the next waits longer, so that saving votes and notes always goes first.
let timer, changed = new Set(), took = 0;
const touch = cid => { changed.add(cid || '*'); const c = cid && get('coms', cid); if (c) changed.add('m' + c.mid); timer ||= setTimeout(() => { timer = null; const ch = changed; changed = new Set(); const round = new Map(), texts = new Map(), t0 = performance.now(); for (const c of [...clients]) { const u = get('users', c.uid); if (u && !['owner', 'host'].includes(u.role) && !ch.has('*') && !ch.has(isAdm(u) || u.role === 'director' ? 'm' + u.mid : u.cid)) continue; try { push(c, round, texts); } catch (e) { console.error(e); } } took = performance.now() - t0; }, Math.min(500, Math.max(60, took * 1.5))); };
const kick = () => touch();
app.get('/api/stream', auth, (q, r) => {
  r.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); r.flushHeaders(); r.write('retry: 2000\n\n');
  const c = { res: r, uid: q.user.id, sid: q.sid, cid: String(q.query.cid || '') || null, mid: String(q.query.mid || '') || null, last: new Map(), first: true };
  clients.add(c); push(c, new Map(), new Map());
  q.on('close', () => clients.delete(c));
});
setInterval(() => { for (const c of clients) c.res.write(': hi\n\n'); }, 20000).unref();
app.post('/api/ping', auth, (q, r) => r.json({ now: Date.now() })); // keeps a free server awake while anyone is logged in

/* ---------- actions ---------- */
app.post('/api/do', auth, json, wrap(async (q, r) => {
  const b = q.body || {}, a = Object.hasOwn(actions, b.a) ? actions[b.a] : null, u = q.user;
  if (!a) throw new Bad('Unknown action.');
  const [role, fn, flag] = a;
  if (role === 'owner' && u.role !== 'owner' || role === 'host' && u.role !== 'host' || role === 'admin' && !isAdm(u) || role === 'chair' && !isAdm(u) && u.role !== 'chair' || role === 'director' && u.role !== 'director' && !isAdm(u) || role === 'delegate' && u.role !== 'delegate') return r.status(403).json({ error: 'Your account cannot do that.' });
  const m = munOf(u, b.mid); let c = get('coms', isAdm(u) ? b.cid : u.cid); if (c?.mid !== m?.id) c = null;
  if (role !== 'owner' && role !== 'host') {
    if (!m) throw new Bad('Choose a MUN first.');
    if (m.status !== 'live' && u.role !== 'owner' && flag !== 'pre') throw new Bad(m.status === 'paused' ? 'This MUN has been paused by the site owner.' : 'This MUN has not been approved yet.');
    if (!c && !flag) throw new Bad('Choose a committee first.');
  }
  let out; try { out = await fn(u, b, c, m); } finally { touch(flag ? null : c.id); }
  await flush(); if (out?.mailed) emails(); r.json({ ok: true, ...(out?.token || out?.mailed ? { token: out.token, mailed: out.mailed, id: out.id, signal: out.signal } : out?.creds ? { creds: out.creds, skipped: out.skipped, id: out.id } : b.a.endsWith('.save') && out?.id ? { id: out.id } : {}) });
}));

/* ---------- files ---------- */
const TYPES = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
app.post('/api/upload', auth, (q, r, n) => express.raw({ type: () => true, limit: '10mb' })(q, r, e => e ? r.status(413).json({ error: 'Files can be 10 MB at most.' }) : n()), wrap(async (q, r) => {
  const name = path.basename(String(q.query.name || 'file')).replace(/[\x00-\x1f"\\]/g, '').slice(-120), ext = name.split('.').pop().toLowerCase();
  if (!TYPES[ext]) throw new Bad('Use a PDF or a Word file (.docx).');
  if (!Buffer.isBuffer(q.body) || !q.body.length) throw new Bad('That file is empty.');
  if (q.user.role === 'director') throw new Bad('Only delegates and chairs can upload files.');
  if (q.user.role === 'delegate' && all('files', f => f.by === q.user.id).length >= 40) throw new Bad('You have uploaded too many files. Delete some first.');
  const cm = get('coms', String(q.query.cid || ''))?.mid, mid = q.user.mid || cm && munOf(q.user, cm)?.id === cm && cm || null, m = get('muns', mid), sum = l => l.reduce((n, f) => n + f.size, 0) + q.body.length;
  if (q.user.role !== 'owner' && m?.status !== 'live') throw new Bad('This MUN has not been approved yet.');
  if (sum(all('files', f => f.mid === mid)) > 60e6) throw new Bad('This MUN has used its 60 MB of file space. Delete some files first.');
  if (sum(all('files')) > 400e6) throw new Bad('The server’s file space is full. Tell the site owner.');
  if (ext === 'pdf' && !q.body.subarray(0, 1024).includes('%PDF')) throw new Bad('That file is not a real PDF.');
  if (ext === 'docx') { if (!await docxOk(q.body)) throw new Bad('That Word file could not be opened.'); }
  const id = uid(); await putFile(id, q.body);
  put('files', { id, name, size: q.body.length, type: ext, by: q.user.id, mid, cid: q.user.cid, at: Date.now() }); await flush();
  r.json({ id, name, size: q.body.length, type: ext });
}));
const canRead = (u, f) => u.role === 'owner' || u.role === 'admin' && f.mid === u.mid || u.role === 'host' && get('muns', f.mid)?.host === u.id || f.by === u.id || u.role === 'chair' && f.cid === u.cid || all('resos', x => x.file?.id === f.id && x.cid === u.cid && seesReso(u, x)).length || all('docs', d => d.file.id === f.id && (d.cid === u.cid || u.role === 'director' && f.mid === u.mid)).length;
const pages = new Map(); // the last few Word files, already turned into HTML
const loading = new Map(); // files being read right now: a committee opening the same one at once shares one copy in memory
const readOnce = id => { let x = loading.get(id); if (!x) { loading.set(id, x = getFile(id)); x.finally(() => loading.delete(id)).catch(() => {}); } return x; };
let line = Promise.resolve(); const oneByOne = f => { const x = line.then(f); line = x.catch(() => {}); return x; }; // several at once would need a lot of memory
app.get(['/api/file/:id', '/api/html/:id'], auth, wrap(async (q, r) => {
  const f = get('files', q.params.id); if (!f || !canRead(q.user, f)) return r.status(404).send('That file is not available.');
  r.set('Cache-Control', 'private, max-age=3600'); const html = q.path.startsWith('/api/html') && f.type === 'docx';
  // A whole committee opens the same file at once, so it is turned into a page once and everyone waits for that.
  if (html) { let x = pages.get(f.id); if (!x) { pages.set(f.id, x = oneByOne(async () => { const d = await getFile(f.id); return d && JSON.stringify({ html: await docxHtml(d) }); })); x.then(o => o || pages.delete(f.id), () => pages.delete(f.id)); if (pages.size > 40) pages.delete(pages.keys().next().value); } const h = await x; return h ? r.type('json').send(h) : r.status(404).send('That file is no longer stored.'); }
  const d = await readOnce(f.id); if (!d) return r.status(404).send('That file is no longer stored.');
  r.set({ 'Content-Type': TYPES[f.type], 'Content-Disposition': `${f.type === 'pdf' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}` });
  r.send(d);
}));

/* ---------- backup ---------- */
const snapshot = () => { const o = { munos: 1, at: new Date().toISOString(), docs: {} }; for (const c of collections()) if (c !== 'sess') o.docs[c] = all(c); return o; };
// Once a day a fresh copy replaces yesterday's, so a mistake can be undone from the owner page.
const autoBackup = async () => { if (Date.now() - backup.at < 23.5 * 36e5) return; try { await flush(); await saveBackup(snapshot()); touch(); console.log('Automatic backup saved'); } catch (e) { console.error('backup:', e.message); } };
app.get('/api/backup', auth, wrap(async (q, r) => {
  if (q.user.role !== 'owner') return r.status(403).send('Only the site owner can do this.');
  if (q.query.auto !== undefined) { const t = await loadBackup(true); if (!t) return r.status(404).send('There is no automatic backup yet.'); r.set('Content-Disposition', `attachment; filename="mundesk-auto-backup-${new Date(backup.at).toISOString().slice(0, 10)}.json"`); return r.type('json').send(t); }
  const o = snapshot(); r.set('Content-Disposition', `attachment; filename="mundesk-backup-${o.at.slice(0, 10)}.json"`); r.json(o);
}));
app.post('/api/restore', auth, express.json({ limit: '40mb' }), wrap(async (q, r) => {
  if (q.user.role !== 'owner') return r.status(403).json({ error: 'Only the site owner can do this.' });
  const d = q.body?.docs; if (q.body?.munos !== 1 || !d?.users?.some(u => u.role === 'owner')) throw new Bad('That is not a MUNdesk backup file.');
  const keep = q.user, sess = q.sid;
  for (const c of collections()) if (c !== 'sess') all(c).forEach(x => del(c, x.id));
  for (const [c, list] of Object.entries(d)) if (/^[a-z]{2,10}$/.test(c) && c !== 'sess') for (const x of list) if (typeof x?.id === 'string') put(c, x);
  if (!get('users', keep.id)) { all('users', u => u.username === keep.username).forEach(u => del('users', u.id)); put('users', keep); }
  all('sess', s => s.id !== sess).forEach(s => del('sess', s.id)); await flush(); touch(); r.json({ ok: true });
}));
app.get('/api/archive', auth, (q, r) => {
  const m = isAdm(q.user) && munOf(q.user, String(q.query.mid)); if (!m) return r.status(403).send('Only organisers can do this.');
  r.set({ 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(m.name.replace(/[^\p{L}\p{N} _-]/gu, '') + '.html')}` }).send(archive(m));
});
app.use('/api', (q, r) => r.status(404).json({ error: 'Not found.' }));
app.use((e, q, r, n) => r.status(e.status || 500).json({ error: e.status === 413 ? 'That is too large.' : 'That request could not be read.' }));

/* ---------- start ---------- */
await open(); await ready(); load(path.join(root, 'public')).catch(e => console.error(e));
const AU = (process.env.ADMIN_USER || 'admin123').toLowerCase(), AP = process.env.ADMIN_PASS || 'admin123';
if (!all('users', u => u.role === 'owner').length || process.env.RESET_ADMIN === '1') {
  const u = all('users', u => u.username === AU)[0] || { id: uid(), username: AU, name: 'Site owner', country: '', cid: null, observer: false };
  put('users', { ...u, role: 'owner', cid: null, mid: null, hash: await hash(AP), ...(AP === 'admin123' ? { def: true } : {}) });
}
const tidy = async () => { emails(); autoBackup(); try { const gone = sweep(); await flush(); if (gone.length) { console.log('Deleted finished or old MUNs:', gone.join(', ')); touch(); } } catch (e) { console.error(e); } };
// SEED_MUN / UNSEED_MUN: add or remove made-up people in one MUN (see lib/seed.js).
if (process.env.UNSEED_MUN) unseedMun(process.env.UNSEED_MUN); else if (process.env.SEED_MUN) seedMun(process.env.SEED_MUN);
upgrade(); giveCodes(); await loadBackup(); await tidy(); setInterval(tidy, 30 * 6e4).unref();
const DEMO = 3; // raise this to replace the demo MUNs once on the next start
// NO_DEMO=1: no demo MUNs, and any that are there are removed, so visitors only see real conferences.
if (process.env.NO_DEMO) { const d = all('muns', m => m.demo); d.forEach(removeMun); if (d.length) console.log('Removed the demo MUNs:', d.map(m => m.name).join(', ')); }
else if (get('meta', 'demo')?.v !== DEMO) { await makeDemo().catch(e => console.error('demo:', e.message)); put('meta', { id: 'demo', v: DEMO, at: Date.now() }); }
await flush();
const PORT = process.env.PORT || 3000;
const server = http.createServer((q, r) => file(q, r, !search().on) || app(q, r)).listen(PORT, '0.0.0.0', () => console.log(`MUNdesk is running on http://localhost:${PORT} (${persistent ? 'Postgres' : 'local files, not permanent on free hosts'})`));
// KEEP_AWAKE_UNTIL=2027-01-01: free hosts put the site to sleep after 15 quiet minutes. Until that date it visits its own
// public address every 10 minutes so it stays awake (each awake hour counts against the host's free hours), then stops.
const awake = Date.parse(process.env.KEEP_AWAKE_UNTIL || '');
if (awake > Date.now() && /^https:/.test(HOME)) {
  console.log('Keeping the site awake until', new Date(awake).toISOString().slice(0, 10));
  const t = setInterval(() => { if (Date.now() > awake) return clearInterval(t); fetch(HOME + '/healthz', { signal: AbortSignal.timeout(30000) }).catch(e => console.error('wake:', e.message)); }, 10 * 6e4);
}
server.keepAliveTimeout = 120000; server.headersTimeout = 121000; // longer than the proxy in front keeps a connection, or taps now and then hit one that has just closed
app.locals.persistent = persistent;
process.on('SIGTERM', async () => { for (const c of clients) c.res.end(); server.close(); await flush().catch(console.error); process.exit(0); });
