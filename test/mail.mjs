// The emails about organiser accounts, against a stand-in for the Gmail script: switched off, switched on, broken and abused. Run: npm test
import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import assert from 'assert/strict';
const PORT = 4393, B = `http://localhost:${PORT}`, got = [], SECRET = 'a-long-test-password-1'; let down = false, odd = false, last;
// Like Google's: it answers a POST by sending you on to another address for the result.
const script = http.createServer((q, r) => { if (q.method === 'GET') return r.writeHead(200, { 'content-type': odd ? 'text/html' : 'application/json' }).end(odd ? '<html>Log in</html>' : last); let b = ''; q.on('data', d => b += d).on('end', () => { const m = JSON.parse(b); last = JSON.stringify(down ? { error: 'Limit reached' } : m.secret !== SECRET ? { error: 'Wrong password' } : { ok: true }); if (!down && !odd && !got.some(x => x.once === m.once)) got.push(m); r.writeHead(302, { location: 'http://localhost:4394/result' }).end(); }); }).listen(4394);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mail')), sleep = ms => new Promise(r => setTimeout(r, ms)); let srv;
const start = async env => { if (srv) { const gone = new Promise(r => srv.once('exit', r)); srv.kill(); await gone; } srv = spawn('node', ['server.js'], { env: { ...process.env, DATABASE_URL: '', PORT, PUBLIC_URL: 'https://mun.example/', NO_DNS: '1', NO_DEMO: '1', DATA_DIR: dir, FORM_WAIT: '300', NOTIFY_EMAIL: 'owner@site.qa', ...env }, stdio: ['ignore', 'ignore', 'ignore'] }); for (let i = 0; i < 80 && !await fetch(B + '/healthz').catch(() => 0); i++) await sleep(100); };
const ON = { MAIL_URL: 'http://localhost:4394/exec', MAIL_SECRET: SECRET };
let net = 1; const call = (m, p, b, ck, ip = '10.0.0.' + net) => fetch(B + '/api/' + p, { method: m, headers: { 'x-munos': '1', 'content-type': 'application/json', cookie: ck || '', 'cf-connecting-ip': ip }, body: b && JSON.stringify(b) }).then(async r => ({ st: r.status, ck: r.headers.get('set-cookie')?.split(';')[0], ...await r.json() })), post = (p, b, ck, ip) => call('POST', p, b, ck, ip), get = (p, ck) => call('GET', p, undefined, ck);
const form = (n, more) => ({ person: 'Sara\nBcc: x', title: 'Teacher', school: `School ${n} <img src=x> http://spam.example`, country: 'qa', email: `t@s${n}.qa`, website: `s${n}.qa`, about: 'Hello\n<b>there</b>', ...more });
const ask = async (n, more, ip) => { const { ticket } = await get('request'); await sleep(320); return post('request', { ...form(n, more), ticket }, '', ip || '10.1.0.' + n); };
const until = async n => { for (let i = 0; i < 60 && got.length < n; i++) await sleep(50); await sleep(60); assert.equal(got.length, n, JSON.stringify(got.slice(n - 1).map(m => [m.to, m.subject]))); return got[n - 1]; }, link = (m, k) => new RegExp(`https://mun\\.example/#/${k}/(\\S+)`).exec(m.text)?.[1];
const login = async () => (await post('login', { username: 'admin123', password: 'admin123' })).ck;
const view = async ck => { const c = new AbortController(), r = await fetch(B + '/api/stream', { headers: { cookie: ck }, signal: c.signal }), d = r.body.getReader(); let t = ''; while (!/data: .*\n\n/.test(t)) t += new TextDecoder().decode((await d.read()).value); c.abort(); return JSON.parse(/data: (.*)\n\n/.exec(t)[1]).set; };
const reqs = v => Object.entries(v).filter(([k]) => k.startsWith('reqs/')).map(x => x[1]);
try {
  // Off: as if it were not there
  await start({ RESEND_API_KEY: 'left-over' }); let own = await login(), go = (a, b) => post('do', { a, ...b }, own);
  assert.deepEqual(await get('request'), { st: 200, ck: undefined }); const r0 = await post('request', form(0)); assert.deepEqual([r0.st, r0.confirm], [200, undefined]);
  let v = await view(own); assert.equal(reqs(v)[0].status, 'waiting'); assert.deepEqual(v.site.mail, { on: false }); assert.equal((await get('public')).site.via, undefined); assert.doesNotMatch(await (await fetch(B + '/privacy')).text(), /Resend|Emails about/);
  const i0 = await go('req.invite', { id: reqs(v)[0].id }); assert.ok(i0.token); assert.equal((await get('invite/' + i0.token)).email, 't@s0.qa'); assert.match((await go('mail.test')).error, /not set up/);
  for (const p of ['confirm', 'approve']) for (const t of ['x', 'undefined', reqs(v)[0].id + '.x', '__proto__']) { assert.equal((await get(`${p}/${t}`)).st, 400); assert.equal((await post(p, { token: t, yes: true })).st, 400); }

  // On: confirm, approve from the email, choose a password
  await start(ON); own = await login(); await until(0); assert.match(await (await fetch(B + '/privacy')).text(), /sent through Google/);
  assert.equal((await ask(1)).confirm, true); const c1 = await until(1); assert.deepEqual([c1.to, c1.secret], ['t@s1.qa', SECRET]);
  assert.doesNotMatch(c1.text + c1.html + c1.subject, /spam|Sara|School 1|Hello/, 'nothing typed into the form may reach a stranger'); assert.equal(reqs(await view(own)).filter(r => r.status !== 'invited').length, 0); assert.equal((await view(own)).site.mail.unconfirmed, 1);
  const tc = link(c1, 'confirm'); assert.equal((await get('confirm/' + tc)).done, false); assert.equal((await get('confirm/' + tc)).done, false); await sleep(100); assert.equal(got.length, 1, 'opening the link does nothing'); assert.equal((await post('approve', { token: tc, yes: true })).st, 400, 'the school cannot approve itself');
  assert.equal((await post('confirm', { token: tc })).st, 200); const a1 = await until(2); assert.equal(a1.to, 'owner@site.qa'); assert.match(a1.subject, /^Organiser request: School 1/); assert.match(a1.text, /opened this mailbox and confirmed\. The address matches/); assert.doesNotMatch(a1.html, /<img|<b>there/); assert.doesNotMatch(a1.text, /^Bcc/m); assert.equal(a1.reply_to, undefined);
  await post('confirm', { token: tc }); await sleep(150); assert.equal(got.length, 2, 'confirming twice does not write twice');
  const ta = link(a1, 'approve'); assert.deepEqual((({ status, signal }) => [status, signal])(await get('approve/' + ta)), ['waiting', 'match']); assert.equal((await post('approve', { token: ta.slice(0, -1) + (ta.endsWith('A') ? 'B' : 'A'), yes: true })).st, 400);
  const both = await Promise.all([post('approve', { token: ta, yes: true }), post('approve', { token: ta, yes: true })]); assert.deepEqual(both.map(r => r.st).sort(), [200, 400]); const p1 = await until(3); assert.equal(p1.to, 't@s1.qa'); assert.match((await post('approve', { token: ta, yes: false })).error, /already approved/);
  const ti = link(p1, 'invite'); assert.equal((await get('invite/' + ti)).email, 't@s1.qa'); const h = await post('invite', { token: ti, password: 'long-enough' }); assert.ok(h.ck); assert.equal((await post('invite', { token: ti, password: 'long-enough' })).st, 400); assert.equal((await post('login', { username: 't@s1.qa', password: 'long-enough' })).st, 200);
  // Decline: nobody is written to
  await ask(2); await post('confirm', { token: link(await until(4), 'confirm') }); const t2 = link(await until(5), 'approve'); assert.equal((await post('approve', { token: t2, yes: false })).st, 200); assert.match((await post('approve', { token: t2, yes: true })).error, /already declined/); await ask(2); await sleep(200); assert.equal(got.length, 5);
  // The owner's own buttons send too, and still give the link by hand
  go = (a, b) => post('do', { a, ...b }, own); const d = await go('req.invite', { person: 'A', school: 'Direct', country: 'qa', email: 'a@direct.qa' }); assert.deepEqual([d.mailed, d.token], [true, undefined]); const old = link(await until(6), 'invite'); const hand = await go('req.invite', { id: d.id, hand: true }); assert.ok(hand.token); assert.equal((await get('invite/' + old)).st, 400); assert.equal((await get('invite/' + hand.token)).st, 200); assert.equal((await go('mail.test')).st, 200); await until(7);

  // Abuse
  const { ticket } = await get('request'); assert.match((await post('request', { ...form(3), ticket })).error, /very quick/); await sleep(320); assert.equal((await post('request', { ...form(3), ticket })).st, 200); await until(8); // the same ticket works once
  for (const t of [ticket, undefined, 'x', { a: 1 }, tc]) assert.match((await post('request', { ...form(4), ticket: t })).error, /open for a long time/); assert.equal((await ask(5, { url2: 'x' })).st, 400);
  const n = got.length; for (const e of ['t@s3.qa', 'T@S3.qa', 't+1@s3.qa']) assert.equal((await ask(3, { email: e }, '10.9.0.1')).st, 200); await sleep(200); assert.equal(got.length, n, 'asking again does not fill their mailbox');
  for (let i = 0; i < 8; i++) assert.equal((await ask(20 + i, { email: `p${i}@one.edu` })).st, 200); assert.match((await ask(29, { email: 'p9@one.edu' })).error, /Several people/); await until(n + 8);
  const same = []; for (let i = 0; i < 6; i++) same.push((await ask(40 + i, {}, '10.8.0.1')).st); assert.deepEqual(same, [200, 200, 200, 200, 200, 400]); await until(n + 13);
  const before = got.length, sentC = got.filter(m => /Confirm/.test(m.subject)).length; for (let i = 0; i < 30; i++) await ask(100 + i); await until(before + 40 - sentC); // forty a day, the rest wait
  assert.equal(got.filter(m => m.to === 'owner@site.qa').length, 3, 'forty fake requests and not one email to the owner');
  // Ten alerts a day at most, however many confirm
  const toks = got.filter(m => /Confirm/.test(m.subject)).map(m => link(m, 'confirm')); for (const t of toks) { net++; await post('confirm', { token: t }); await sleep(25); } await sleep(300); const al = got.filter(m => /rganiser request/.test(m.subject) && m.to === 'owner@site.qa'); assert.equal(al.length, 10); assert.match(al[9].text, /last alert today/); assert.equal(new Set(al.map(m => m.once)).size, 10);

  // Broken: nothing is lost, and each email goes out once
  await start({ ...ON, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'mail')) }); own = await login(); go = (a, b) => post('do', { a, ...b }, own); let k = got.length; down = true; assert.equal((await ask(1)).st, 200); await sleep(200); assert.equal((await view(own)).site.mail.bad, 'Limit reached'); odd = true; down = false; await ask(2); await sleep(200); assert.match((await view(own)).site.mail.bad, /script did not answer/); odd = false;
  await ask(3); await until(k + 3); assert.equal((await view(own)).site.mail.bad, ''); const pend = got.slice(k).map(m => link(m, 'confirm')); down = true; await post('confirm', { token: pend[0] }); await post('confirm', { token: pend[1] }); await sleep(200); down = false; await post('confirm', { token: pend[2] }); const g = await until(k + 4); assert.equal(g.subject, '3 organiser requests'); assert.equal(g.text.match(/#\/approve\//g).length, 3);
  down = true; await post('approve', { token: link(g, 'approve'), yes: true }); await sleep(200); assert.equal(reqs(await view(own)).find(r => r.status === 'invited').todo, true); down = false; await ask(4); await until(k + 6); assert.ok(got.slice(k + 4).some(m => link(m, 'invite')));
  const inv = got.slice(k + 4).map(m => link(m, 'invite')).find(Boolean); assert.equal((await get('invite/' + inv)).st, 200);
  console.log('Emails for organiser accounts: all passed.');
} finally { srv?.kill(); script.close(); script.closeAllConnections?.(); }
