// Starts a fresh server and plays through a session. Run: npm test
import { spawn } from 'child_process';
import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert/strict';
const PORT = 4555, B = `http://localhost:${PORT}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'munos-'));
let srv; const wait = ms => new Promise(r => setTimeout(r, ms));
const start = async () => { srv = spawn('node', ['server.js'], { env: { ...process.env, PORT, DATA_DIR: dir }, stdio: ['ignore', 'ignore', 'inherit'] }); for (let i = 0; i < 60; i++) { if (await fetch(B + '/healthz').then(r => r.ok, () => 0)) return; await wait(150); } throw Error('no start'); };
const stop = () => new Promise(r => { srv.once('exit', r); srv.kill('SIGTERM'); });
class U {
  async login(username, password, as) { const r = await fetch(B + '/api/login', { method: 'POST', headers: { 'x-munos': '1', 'content-type': 'application/json' }, body: JSON.stringify({ username, password, as }) }); this.ck = r.headers.get('set-cookie')?.split(';')[0]; this.st = r.status; return this; }
  async do(a, b = {}) { const r = await fetch(B + '/api/do', { method: 'POST', headers: { 'x-munos': '1', 'content-type': 'application/json', cookie: this.ck }, body: JSON.stringify({ cid: this.cid, mid: this.mid, ...b, a }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); return j; }
  async no(a, b, re) { await assert.rejects(this.do(a, b), re); }
  async view() { const c = new AbortController(), r = await fetch(B + '/api/stream?cid=' + (this.cid || '') + '&mid=' + (this.mid || ''), { headers: { cookie: this.ck }, signal: c.signal }); const rd = r.body.getReader(), d = new TextDecoder(); let t = ''; while (!/data: .*\n\n/.test(t)) t += d.decode((await rd.read()).value); c.abort(); return JSON.parse(t.match(/data: (.*)\n/)[1]).set; }
  async up(name, buf) { const r = await fetch(B + '/api/upload?parse=1&name=' + name, { method: 'POST', headers: { 'x-munos': '1', cookie: this.ck }, body: buf }); return r.json(); }
}
const L = (v, k) => Object.keys(v).filter(x => x.startsWith(k + '/')).map(x => v[x]);
try {
  await start();
  assert.equal((await new U().login('admin123', 'wrong', 'chair')).st, 401);
  assert.equal((await new U().login('admin123', 'admin123', 'delegate')).st, 403);
  const own = await new U().login('admin123', 'admin123', 'chair'); assert.equal(own.st, 200);
  // a school applies, waits for approval, then gets its chair logins
  const post = (p, b) => fetch(B + '/api/' + p, { method: 'POST', headers: { 'x-munos': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ st: r.status, ...await r.json() }));
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), S = (...l) => l.map(k => ({ k }));
  const form = { name: 'Doha Youth MUN', short: 'DYMUN', school: 'Doha School', country: 'qa', city: 'Doha', start: day(10), end: day(11), contact: { name: 'Amal', role: 'Teacher', email: 'amal@school.qa' }, coms: [{ name: 'Security Council', abbr: 'UNSC', topics: ['Water', 'Peace'], chairs: 2, seats: [...S('us', 'fr', 'ru', 'qa', 'br', 'in', 'cn'), { n: 'Red Cross', o: true }] }, { name: 'Human Rights Council', abbr: 'UNHRC', topics: ['Privacy'], chairs: 1, seats: S('us', 'jp') }] };
  assert.match((await post('apply', { ...form, end: day(40) })).error, /14 days/); assert.match((await post('apply', { ...form, start: day(-9), end: day(-8) })).error, /passed/); assert.match((await post('apply', { ...form, coms: [{ ...form.coms[0], seats: [] }] })).error, /Choose the countries/); assert.match((await post('apply', { ...form, url2: 'x' })).error, /wrong/);
  const ap = (await post('apply', form)).cred, ad = await new U().login(ap.username, ap.password, 'chair'); assert.equal(ad.st, 200);
  let mv = await ad.view(); assert.equal(mv.mun.status, 'pending'); assert.equal(L(mv, 'coms').length, 2); const cid = L(mv, 'coms').find(c => c.abbr === 'UNSC').id, c2 = L(mv, 'coms').find(c => c.abbr === 'UNHRC').id, mid = mv.mun.id;
  const pub = () => fetch(B + '/api/public').then(r => r.json()).then(j => j.muns); assert.equal((await pub()).length, 0); assert.match((await post('join', { com: cid, seat: 'Qatar', person: 'A', school: 'B' })).error, /not open/);
  await ad.no('user.add', { rows: [{ role: 'delegate', cid, country: 'qa' }] }, /not been approved/); await ad.no('mun.decide', { id: mid, act: 'approve' }, /cannot do that/);
  await own.do('mun.decide', { id: mid, act: 'reject', text: 'Add a website' }); assert.equal((await ad.view()).mun.reason, 'Add a website'); await ad.do('mun.set', { ...form, website: 'school.qa' }); await ad.do('mun.resubmit');
  assert.equal(L(await own.view(), 'muns').length, 1); await own.do('mun.decide', { id: mid, act: 'approve' }); assert.equal((await pub())[0].seats, 10);
  const chairs = (await ad.do('mun.issue')).creds; assert.equal(chairs.length, 3); assert.equal((await ad.do('mun.issue')).creds.length, 0);
  // delegates register themselves; a seat can only be taken once, even at the same moment
  const J = (seat, x) => post('join', { com: cid, seat, person: 'Student', school: 'Doha School', ...x }), creds = [], map = { us: 'United States', fr: 'France', ru: 'Russian Federation', qa: 'Qatar', br: 'Brazil', in: 'India' };
  for (const k in map) creds.push((await J(map[k])).cred); const race = await Promise.all([J('China'), J('China'), J('China')]); assert.equal(race.filter(x => x.cred).length, 1); assert.match((await J('Mars')).error, /from the list/);
  await ad.do('mun.set', { ...form, joinCode: 'sky' }); assert.match((await J('Red Cross')).error, /code is wrong/); const oc = (await J('Red Cross', { code: 'SKY' })).cred, hc = (await post('join', { com: c2, seat: 'United States', person: 'Z', school: 'Y', code: 'sky' })).cred;
  const mp = await fetch(B + '/api/mun/' + mid).then(r => r.json()); assert.ok(mp.coms[0].seats.every(x => x.t)); assert.ok(!JSON.stringify(mp).includes('Student') && !JSON.stringify(mp).includes('amal@') && mp.code === true);
  await ad.do('user.delete', { ids: race.find(x => x.cred).cred.id }); ad.cid = cid; const xc = chairs.find(c => c.committee === 'UNSC'), ch = { creds: [0, hc, oc] };
  // a second MUN cannot touch the first
  const ax = (await post('apply', { ...form, name: 'Other MUN', short: 'OM' })).cred, ad2 = await new U().login(ax.username, ax.password), m2 = (await ad2.view()).mun.id; await own.do('mun.decide', { id: m2, act: 'approve' });
  await ad2.no('user.delete', { ids: creds[0].id }, /another MUN/); await ad2.no('user.reset', { id: creds[0].id }, /your committee/); await ad2.no('com.delete', { id: cid }, /another MUN/); await ad2.no('session.set', { cid, mode: 'open' }, /Choose a committee/); ad2.cid = cid; ad2.mid = mid; assert.equal((await ad2.view()).com, undefined); assert.ok(!JSON.stringify(await ad2.view()).includes('Doha Youth MUN'));
  const u = {}, id = {}; for (const c of creds) { u[c.country] = await new U().login(c.username, c.password, 'delegate'); id[c.country] = c.id; assert.equal(u[c.country].st, 200); }
  const chair = await new U().login(xc.username, xc.password, 'chair'), other = await new U().login(ch.creds[1].username, ch.creds[1].password), obs = await new U().login(ch.creds[2].username, ch.creds[2].password); const oid = ch.creds[2].id;
  // permissions
  await u.us.no('session.set', { mode: 'open' }, /cannot do that/); await chair.no('com.save', { name: 'x', abbr: 'x' }, /cannot do that/); v0: { const dv = await u.us.view(); assert.equal(dv.mun.contact, undefined); assert.equal(dv.mun.joinCode, undefined); assert.equal(L(dv, 'people').find(p => p.name === 'France').person, undefined); assert.equal(dv.com.seats.length, 8); } await chair.no('user.reset', { id: ch.creds[1].id }, /your committee/);
  await chair.no('constructor', {}, /Unknown/); await u.us.no('point.send', { type: 'poi', to: id.fr, text: 'Why?' }, /not in session/);
  // session and speakers
  await chair.do('session.set', { mode: 'open', queueOpen: true }); await chair.do('roll', { all: true, v: 'p' }); await chair.do('roll', { uid: id.in, v: 'a' }); await chair.do('roll', { uid: id.br, v: 'pv' });
  await Promise.all([u.us.do('queue.join'), u.fr.do('queue.join')]); await u.us.no('queue.join', {}, /already/); await chair.do('speaker');
  let v = await chair.view(); const sp = v.com.session.speaker.uid; assert.ok([id.us, id.fr].includes(sp)); assert.ok(v.com.session.sp.end); assert.equal(v.com.session.queue.length, 1);
  // POI goes to the chair, then forward, then reply; others cannot see it
  await u.qa.do('point.send', { type: 'poi', to: 'speaker', text: 'How is it funded?' }); let p = L(await chair.view(), 'points')[0]; assert.equal(p.to, sp);
  const spk = sp === id.us ? u.us : u.fr; assert.equal(L(await spk.view(), 'points').length, 0);
  await chair.do('point.act', { id: p.id, act: 'forward', to: id.br }); assert.equal(L(await u.br.view(), 'points').length, 1); assert.equal(L(await u.ru.view(), 'points').length, 0);
  await spk.no('point.reply', { id: p.id, text: 'x' }, /cannot answer/); await u.br.do('point.reply', { id: p.id, text: 'By us.' }); assert.equal(L(await u.qa.view(), 'points')[0].reply, 'By us.');
  await spk.do('speaker.pois', { v: 'none' }); await u.qa.no('point.send', { type: 'poi', to: 'speaker', text: 'a?' }, /not open/);
  // motion
  await u.ru.do('point.send', { type: 'motion', k: 'unmod', total: 10 }); p = L(await chair.view(), 'points').find(x => x.motion); await u.qa.do('point.second', { id: p.id }); await chair.do('point.act', { id: p.id, act: 'accept' });
  v = await chair.view(); assert.equal(v.com.session.mode, 'unmod'); assert.equal(v.com.session.clock.total, 600); await chair.do('session.set', { mode: 'open' });
  // notes
  await u.us.do('note.send', { to: id.fr, text: 'Ally?' }); assert.equal(L(await u.fr.view(), 'notes').length, 0); let n = L(await chair.view(), 'notes')[0]; assert.equal(n.by, undefined); await chair.do('note.act', { ids: n.id, act: 'delivered' }); assert.equal(L(await u.fr.view(), 'notes').length, 1); await u.us.no('note.send', { to: ch.creds[1].id, text: 'x' }, /not in this committee/);
  // resolution
  const reso = { title: 'Water for all', topic: 'Water', co: [id.us, id.br, id.qa], pre: [{ p: 'Recalling', t: 'things' }], op: [{ id: 'a1', p: 'Urges', t: 'states to act\n- now\n-- fast' }, { id: 'a2', p: 'Calls upon', t: 'donors' }] };
  const rid = (await u.fr.do('reso.save', reso)).id; await u.fr.no('reso.submit', { id: rid }, /need 3/); assert.equal(L(await u.ru.view(), 'resos').length, 0); assert.equal(L(await other.view(), 'resos').length, 0);
  for (const k of ['us', 'br', 'qa']) await u[k].do('reso.co', { id: rid, ok: true }); await u.us.no('reso.save', { ...reso, id: rid }, /main submitter/); await u.fr.do('reso.submit', { id: rid }); await u.fr.no('reso.save', { ...reso, id: rid }, /submitted/);
  let r = L(await chair.view(), 'resos')[0]; assert.equal(r.co.filter(x => x.ok).length, 3); await chair.do('reso.act', { id: rid, act: 'fwd-sec' }); assert.equal(L(await ad.view(), 'panel').length, 1);
  await ad.do('reso.act', { id: rid, act: 'approve', text: 'Good work' }); r = L(await u.ru.view(), 'resos')[0]; assert.equal(r.code, 'UNSC/1'); assert.equal(r.feedback.length, 0); await chair.do('reso.act', { id: rid, act: 'floor' });
  // amendments, first and second degree
  await u.ru.do('amend.send', { rid, type: 'modify', clause: 'a2', p: 'Invites', t: 'donors to give' }); let a = L(await chair.view(), 'amends')[0]; await chair.do('amend.act', { id: a.id, act: 'accept' }); await chair.do('amend.act', { id: a.id, act: 'floor' });
  await u.qa.do('amend.send', { rid, type: 'modify', parent: a.id, p: 'Invites', t: 'donors to give more' }); const a2 = L(await chair.view(), 'amends').find(x => x.parent); await chair.do('amend.act', { id: a2.id, act: 'accept' });
  await chair.do('vote.open', { kind: 'substantive', aid: a2.id }); let vt = L(await chair.view(), 'votes')[0]; assert.ok(!vt.elig.includes(oid) && !vt.elig.includes(id.in)); await obs.no('vote.cast', { id: vt.id, v: 'for' }, /cannot vote/); await u.br.no('vote.cast', { id: vt.id, v: 'abstain' }, /cannot abstain/);
  for (const k of ['us', 'fr', 'qa', 'br']) await u[k].do('vote.cast', { id: vt.id, v: 'for' }); assert.equal(Object.keys(L(await u.ru.view(), 'votes')[0].ballots).length, 0); await chair.do('vote.close', { id: vt.id });
  r = L(await chair.view(), 'resos')[0]; assert.equal(r.op[1].t, 'donors to give more'); assert.ok(L(await chair.view(), 'amends').every(x => x.status === 'passed'));
  // veto: 4 for, Russia against
  await chair.do('vote.open', { kind: 'substantive', rid }); vt = L(await chair.view(), 'votes').find(x => x.open); for (const k of ['us', 'fr', 'qa', 'br']) await u[k].do('vote.cast', { id: vt.id, v: 'for' }); await chair.do('vote.cast', { id: vt.id, uid: id.ru, v: 'against' }); await chair.do('vote.close', { id: vt.id });
  r = L(await chair.view(), 'resos')[0]; assert.equal(r.status, 'failed');
  // files
  const f = await u.us.up('draft.txt', 'QUESTION OF: Clean water\nCO-SUBMITTERS: France, Qatar\nThe Security Council,\nRecalling the charter,\nDeeply concerned by drought,\n1. Urges all states to:\na) share data,\nb) fund wells;\n2. Calls upon donors to give;'); assert.equal(f.parsed.op.length, 2); assert.equal(f.parsed.pre.length, 2); assert.deepEqual(f.parsed.co.sort(), ['fr', 'qa']); assert.equal(f.parsed.op[0].t, 'all states to:\n- share data\n- fund wells');
  assert.match((await u.us.up('x.exe', 'MZ')).error, /Use a PDF/); const get = who => fetch(B + '/api/file/' + f.id, { headers: { cookie: who.ck } }).then(r => r.status); assert.deepEqual([await get(u.us), await get(u.ru), await get(chair), await get(other)], [200, 404, 200, 404]);
  // cross-site requests are refused
  assert.equal((await fetch(B + '/api/do', { method: 'POST', headers: { origin: 'https://evil.example', 'x-munos': '1', cookie: ad.ck } })).status, 403);
  // everything survives a restart
  await chair.do('mark', { uid: id.us, k: 'speaking', v: 4 }); await stop(); await start(); v = await chair.view(); assert.equal(L(v, 'marks')[0].s.speaking, 4); assert.equal(L(v, 'resos')[0].status, 'failed'); assert.equal(await get(u.us), 200);
  // deleting
  const bk = await fetch(B + '/api/backup', { headers: { cookie: own.ck } }).then(r => r.json()); assert.ok(bk.docs.users.length >= 10); assert.equal((await fetch(B + '/api/backup', { headers: { cookie: ad.ck } })).status, 403); assert.match(await fetch(B + '/api/archive', { headers: { cookie: ad.ck } }).then(r => r.text()), /Water for all/); assert.equal((await fetch(B + '/api/archive', { headers: { cookie: chair.ck } })).status, 403);
  await ad.do('user.delete', { ids: id.us }); assert.equal((await fetch(B + '/api/ping', { method: 'POST', headers: { 'x-munos': '1', cookie: u.us.ck } })).status, 401); await ad.do('com.delete', { id: cid }); assert.equal(L(await ad.view(), 'coms').length, 1);
  // finished MUNs disappear: hidden once over, deleted after one more full day
  const at = async n => { await stop(); if (process.env.DATABASE_URL) { const { default: pg } = await import('pg'), c = new pg.Client(process.env.DATABASE_URL.split('?')[0]); await c.connect(); await c.query(`update munos_docs set data=data||jsonb_build_object('start',$1::text,'end',$1::text) where coll='muns' and id=$2`, [day(n), mid]); await c.end(); } else { const f = path.join(dir, 'store.json'), j = JSON.parse(fs.readFileSync(f)), m = j.muns.find(x => x.id === mid); m.start = m.end = day(n); fs.writeFileSync(f, JSON.stringify(j)); } await start(); };
  await at(0); assert.equal((await pub()).length, 2); await at(-1); assert.equal((await pub()).length, 1); assert.equal((await new U().login(ap.username, ap.password)).st, 200); await at(-2); assert.equal((await new U().login(ap.username, ap.password)).st, 401); assert.equal(L(await own.view(), 'muns').length, 1);
  console.log('All checks passed.');
} finally { await stop(); fs.rmSync(dir, { recursive: true, force: true }); }
