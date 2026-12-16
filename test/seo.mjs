// Checks every public page the way a search engine gets it, with the site hidden and with it open, and the email alerts. Run: npm test
import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import assert from 'assert/strict';
const PORT = 4391, B = `http://localhost:${PORT}`, O = 'https://mun.example', got = []; let answer = 200;
const box = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d).on('end', () => { if (answer === 200) got.push({ key: q.headers.authorization, once: q.headers['idempotency-key'], ...JSON.parse(b) }); r.writeHead(answer, { 'content-type': 'application/json' }).end(answer === 200 ? '{"id":"1"}' : '{"message":"Key is not valid"}'); }); }).listen(4392);
const srv = spawn('node', ['server.js'], { env: { ...process.env, DATABASE_URL: '', PORT, PUBLIC_URL: O + '/', NO_DNS: '1', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'seo')), RESEND_API_KEY: 'k', NOTIFY_EMAIL: 'owner@site.qa', RESEND_URL: 'http://localhost:4392' }, stdio: ['ignore', 'inherit', 'ignore'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)), get = (p, o = {}) => fetch(B + p, { redirect: 'manual', ...o }).then(async r => ({ st: r.status, to: r.headers.get('location'), x: r.headers.get('x-robots-tag'), t: await r.text() }));
const post = (p, b, ck) => fetch(B + '/api/' + p, { method: 'POST', headers: { 'x-munos': '1', 'content-type': 'application/json', cookie: ck || '' }, body: JSON.stringify(b) }).then(async r => ({ st: r.status, ck: r.headers.get('set-cookie')?.split(';')[0], ...await r.json() }));
const un = t => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), one = (h, re) => un(re.exec(h)?.[1] || ''), words = h => un(h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).split(/\s+/).filter(Boolean).length;
try {
  for (let i = 0; i < 60 && !await fetch(B + '/healthz').catch(() => 0); i++) await sleep(100);
  const own = (await post('login', { username: 'admin123', password: 'admin123' })).ck, go = (a, b) => post('do', { a, ...b }, own), pub = () => get('/api/public').then(r => JSON.parse(r.t).muns);
  const PAGES = ['/', '/mun-software', '/muns', '/host', '/guides', ...['how-to-host-a-mun', 'how-to-write-a-mun-resolution', 'how-to-chair-a-mun-committee', 'mun-points-and-motions', 'mun-awards-and-marking', 'mun-conferences-in-qatar'].map(x => '/guides/' + x), '/help', ...['chair', 'school', 'delegate', 'organiser'].map(x => '/help/' + x), '/privacy', '/terms'];
  // hidden, which is how it starts
  for (const p of [...PAGES, '/robots.txt', '/preview.png', '/app.js']) { const r = await get(p); assert.equal(r.st, 200, p); assert.equal(r.x, 'noindex', p); if (r.t.startsWith('<!doctype')) assert.match(r.t, /<meta name="robots" content="noindex">/, p); }
  assert.equal((await get('/sitemap.xml')).st, 404); assert.doesNotMatch((await get('/robots.txt')).t, /Sitemap|Disallow: \/$/m);
  // the owner cannot open it with the default password or without saying who runs the site
  assert.match((await go('site.google', { on: true })).error, /Change your password/); const p2 = await post('password', { old: 'admin123', next: 'a-better-one' }, own); assert.equal(p2.st, 200); assert.match((await go('site.google', { on: true })).error, /name and contact/); await go('site.set', { name: 'Test Owner', email: 'a@b.qa' });
  assert.match((await go('site.google', { code: 'x"><script>' })).error, /not a Google/); await go('site.google', { code: '<meta name="google-site-verification" content="abcdefghijklmnopqrstuvwxyz012345" />' }); assert.equal((await get('/')).x, 'noindex');
  // a real MUN, with a name that tries to break out of the page
  const tk = (await go('req.invite', { person: 'A', school: 'Real School', country: 'qa', email: 'a@real.qa' })).token, host = (await post('invite', { token: tk, password: 'long-enough' })).ck, day = n => new Date(Date.now() + 3 * 36e5 + n * 864e5).toISOString().slice(0, 10);
  const form = { a: 'mun.new', name: 'Real <b>"MUN"</b></script><script>x', short: 'RM', school: 'x', country: 'qa', city: 'Doha', start: day(30), end: day(31), coms: [{ name: 'WHO', abbr: 'WHO', topics: ['Clean air'], chairs: 1, seats: [{ k: 'qa', n: 'Qatar' }, { k: 'ke', n: 'Kenya' }] }] }, id = (await post('do', form, host)).id, demo = (await pub()).find(m => m.name === 'Demo MUN').id; assert.ok(id);
  await go('site.google', { on: true });
  const titles = new Set(), descs = new Set(), links = new Set(), RICH = { '/': ['WebSite', 'Organization', 'SoftwareApplication'], '/mun-software': ['SoftwareApplication'], '/help': ['FAQPage'], '/muns': ['ItemList'], ['/mun/' + id]: ['EducationEvent', 'BreadcrumbList'], '/guides/how-to-host-a-mun': ['Article', 'BreadcrumbList'] };
  for (const p of [...PAGES, '/mun/' + id, '/muns/qatar']) {
    const { st, t, x } = await get(p), title = one(t, /<title>([^<]*)/), d = one(t, /<meta name="description" content="([^"]*)/); assert.equal(st, 200, p); assert.equal(x, null, p); assert.match(t, /content="index, follow/, p);
    assert.ok(title.length >= 12 && title.length <= 65 || p.startsWith('/mun/'), `${p}: title has ${title.length}`); assert.ok(d.length >= 80 && d.length <= 165 || p.startsWith('/mun/'), `${p}: description has ${d.length}`); assert.ok(!titles.has(title) && !descs.has(d), p + ' repeats a title or description'); titles.add(title); descs.add(d);
    assert.equal(one(t, /<link rel="canonical" href="([^"]*)/), O + p); assert.equal(one(t, /<meta property="og:url" content="([^"]*)/), O + p); assert.match(t, /<meta property="og:image" content="https:\/\/mun\.example\/preview\.png"/); assert.equal((t.match(/<h1/g) || []).length, 1, p + ': one main heading'); assert.ok(words(t) > 60, p + ': ' + words(t));
    for (const [tag] of t.matchAll(/<img[^>]*>/g)) assert.match(tag, / alt(=|>| )/, p); for (const [, h] of t.matchAll(/<a [^>]*href="(\/[^"#]*)"/g)) links.add(h); assert.doesNotMatch(t.replace(/"#data"|href="\/#/g, ''), /href="#\/(help|apply|find|mun\/|privacy|terms)/, p + ': old link');
    const ld = [...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, j]) => JSON.parse(j)); for (const k of RICH[p] || []) assert.ok(ld.some(o => o['@type'] === k), `${p}: ${k}`); if (p.startsWith('/mun/')) { const e = ld.find(o => o['@type'] === 'EducationEvent'); assert.equal(e.name, form.name); assert.equal(e.startDate, form.start); assert.doesNotMatch(t, /<script>x/); assert.doesNotMatch(t, /a@real\.qa/); }
  }
  for (const h of links) assert.equal((await get(h)).st, 200, 'broken link ' + h);
  assert.match((await get('/')).t, /google-site-verification" content="abcdefghijklmnopqrstuvwxyz012345"/);
  // never listed: demos, empty countries, missing pages, the app itself, the API
  for (const [p, st] of [['/mun/' + demo, 200], ['/muns/france', 200], ['/nope', 404], ['/guides/nope', 404], ['/guides/constructor', 404], ['/mun/nope', 404], ['/muns/nowhere', 404], ['/help/nobody', 404], ['/api/public', 200], ['/%E0%A4%A', 404]]) { const r = await get(p); assert.ok(r.st === st || p.includes('%E0') && r.st === 400, `${p} ${r.st}`); assert.equal(r.x, 'noindex', p); }
  const inn = await get('/', { headers: { cookie: own } }); assert.equal(inn.x, 'noindex'); assert.doesNotMatch(inn.t, /id="data"|lhero/);
  for (const [a, b] of [['/help/', '/help'], ['/index.html', '/'], ['/guides/?a=1', '/guides?a=1']]) { const r = await get(a); assert.equal(r.st, 301); assert.equal(r.to, b); }
  const sm = (await get('/sitemap.xml')).t, locs = [...sm.matchAll(/<loc>([^<]*)/g)].map(x => x[1].replace(O, '')); for (const p of [...PAGES, '/mun/' + id, '/muns/qatar']) assert.ok(locs.includes(p), p); assert.ok(!sm.includes(demo)); assert.equal(new Set(locs).size, locs.length); for (const p of locs) assert.equal((await get(p)).x, null, p); assert.match((await get('/robots.txt')).t, /Sitemap: https:\/\/mun\.example\/sitemap\.xml/);
  await go('site.google', { on: false }); assert.equal((await get('/')).x, 'noindex'); assert.equal((await get('/sitemap.xml')).st, 404);
  console.log('Public pages, sitemap and the Google switch: all passed.');

  // an email for every new request, also when the mail service was down at first
  const ask = (n, more) => post('request', { person: 'Sara\nBcc: x', title: 'Teacher', school: 'School ' + n, country: 'qa', email: `t@s${n}.qa`, website: `s${n}.qa`, about: 'Hello', ...more }), until = async n => { for (let i = 0; i < 40 && got.length < n; i++) await sleep(50); };
  assert.equal((await ask(1)).st, 200); await until(1); assert.equal(got.length, 1); assert.deepEqual([got[0].key, got[0].to, got[0].subject, got[0].reply_to], ['Bearer k', ['owner@site.qa'], 'New organiser request: School 1', 't@s1.qa']); assert.match(got[0].text, /School 1[\s\S]*t@s1\.qa[\s\S]*matches the school[\s\S]*Hello[\s\S]*https:\/\/mun\.example\/#\/schools/); assert.ok(got[0].once);
  await ask(1); await sleep(200); assert.equal(got.length, 1); assert.match((await post('request', { person: 'x' })).error, /./); await sleep(100); assert.equal(got.length, 1);
  answer = 401; assert.equal((await ask(2)).st, 200); await sleep(300); assert.equal(got.length, 1); assert.match((await go('mail.test')).error, /Key is not valid/); answer = 200; await ask(3); await until(2); assert.equal(got.length, 2); assert.equal(got[1].subject, '2 new organiser requests'); assert.match(got[1].text, /School 2[\s\S]*School 3/); assert.equal((await go('mail.test')).st, 200); assert.equal(got.length, 3);
  console.log('Email alerts: all passed.');
} finally { srv.kill(); box.close(); }
