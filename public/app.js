import { html, render, useState, useEffect, S, D, setRedraw, draw, connect, switchCom, api, toast, me, isChair, isAdm, isOwner, switchMun, com, list, one, name, person, Icon, Flag, Who, daysTo, Btn, Seg, Modal, Field, Form, Toasts, Logo } from '/ui.js';
import { MotionsPage, PeoplePage, ProjectorPage, Screen, VoteBar, onDebate } from '/session.js';
import { ResosPage, openAmends } from '/resos.js';
import { NotesPage, HomePage, MunsPage } from '/pages.js';
import { AdminPage } from '/organise.js';
import { TeamPage } from '/team.js';
import { Ceremony } from '/points.js';
import { Codes, CodeBox, pretty } from '/codes.js';
import { Legal } from '/legal.js';

import { Site, Hall } from '/site.js';
import { HelpPage } from '/help.js';
import { SchoolsPage, NewMun } from '/schools.js';
import { toRoute, toPath, meta, full } from '/paths.js';

/* ---------- addresses ---------- */
// Public pages have their own address, such as /help/chair. Everything behind the login is "/#/notes" and so on.
const route = () => location.hash.length > 1 ? location.hash.replace(/^#\/?/, '').split('/') : toRoute(location.pathname) || [''], here = () => location.pathname + location.hash, READ = /^\/(help|privacy|terms)\b/;
let at = here(), moved = () => {};
S.nav = h => { if (h.startsWith('#')) { if (location.pathname === '/') { location.hash = h; return; } h = h.length > 2 ? '/' + h : '/'; } if (h === here()) return; history.pushState(null, '', h); moved(); };
// Links between these pages change the address without loading the site again.
addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'), h = a?.getAttribute('href'); if (!h || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
  if (h.startsWith('#') ? location.pathname !== '/' : h.startsWith('/#/') || h.startsWith('/') && !h.startsWith('//') && toRoute(h)) { e.preventDefault(); h === here() ? scrollTo(0, 0) : S.nav(h); }
});
const old = location.pathname === '/' && toPath(route()); if (old) history.replaceState(null, '', old); // links shared before this

/* ---------- login ---------- */
// Everyone in a MUN types one code. Only organisers and the site owner have an email and password.
function Login({ to, code = '', bad = '', want }) {
  const [mail, setMail] = useState(to === 'email'), [k, setK] = useState(pretty(code)), [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(bad), [show, setShow] = useState(false);
  const go = async () => { setErr(''); try { await api('login', mail ? { username: u, password: p } : { code: k }); boot(); } catch (x) { setErr(x.message); } };
  return html`<div class="loginpage"><div class="lside" aria-hidden="true"><${Hall} /><span class="logo"><${Logo} s=${52} /></span></div>
    <main><a class="lback" href="/"><${Icon} n="left" s=${18} />Back to the site</a><a class="logo" href="/" aria-label="MUNdesk home"><${Logo} /></a><div><h1>Log in</h1>${want && html`<p class="mute">You need to log in to open that page. You go straight to it afterwards.</p>`}</div>
    <${Form} on=${go}>${mail ? html`<${Field} l="Email or username"><input required autofocus autocomplete="username" autocapitalize="none" spellcheck="false" value=${u} onInput=${e => setU(e.target.value)} /><//><${Field} l="Password"><span class="pw"><input required type=${show ? 'text' : 'password'} autocomplete="current-password" autocapitalize="none" spellcheck="false" value=${p} onInput=${e => setP(e.target.value)} /><button type="button" onClick=${() => setShow(!show)}>${show ? 'Hide' : 'Show'}</button></span><//>` : html`<${Field} l="Your code"><${CodeBox} v=${k} on=${setK} /><//>`}
      ${err && html`<p class="err" role="alert">${err}</p>`}<${Btn} type="submit" c="pri wide">Log in<//><//>
    <p class="mute">${mail ? html`For organisers with their own account. Lost your password? <a href="/host">Ask for a new invite</a>.` : html`Delegates, chairs and MUN directors all use a code. Lost yours? Ask your MUN director, chair or organiser. New here? <a href="/muns">Find a MUN</a>.`}</p>
    <div><button type="button" class="btn" onClick=${() => { setErr(''); setMail(!mail); }}>${mail ? 'Log in with a code' : 'Organiser? Use your email'}</button></div></main></div>`;
}
// A login link carries the code. It logs in straight away, also when someone else was logged in on this device.
function CodeIn({ code }) {
  const [err, setErr] = useState('');
  useEffect(() => { api('login', { code }).then(() => { try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} history.replaceState(null, '', '#/'); location.reload(); }, e => setErr(e.message)); }, []);
  return err ? html`<${Login} code=${code} bad=${err} />` : html`<p class="boot">Logging you in…</p>`;
}
function Password({ close }) {
  const [o, setO] = useState(''), [n, setN] = useState('');
  return html`<${Modal} title="Change your password" close=${close}><${Form} on=${async () => { try { await api('password', { old: o, next: n }); toast('Password changed'); close(); } catch (x) { toast(x.message, 'bad'); } }}><${Field} l="Current password"><input type="password" required autocomplete="current-password" value=${o} onInput=${e => setO(e.target.value)} /><//><${Field} l="New password" h="At least 8 characters."><input type="password" required minlength="8" autocomplete="new-password" value=${n} onInput=${e => setN(e.target.value)} /><//><div class="end"><${Btn} type="submit" c="pri">Change password<//></div><//><//>`;
}

/* ---------- shell ---------- */
const NAMES = { team: 'Your team', muns: 'MUNs', schools: 'Schools', admin: 'Organise', home: 'Home', projector: 'Projector', resolutions: 'Resolutions', motions: 'Motions', notes: 'Notes', people: 'Delegates' };
function badges() {
  const ch = isChair(), u = me(), b = { admin: list('panel').length + list('teams', t => !t.ok).length, muns: list('muns', m => m.status === 'pending').length, schools: list('reqs', r => r.status === 'waiting').length };
  if (com()) {
    b.resolutions = ch ? list('resos', r => r.status === 'submitted').length + openAmends().length : list('resos', r => r.by === u.id && r.status === 'changes' || r.co.some(x => x.uid === u.id && x.ok === null)).length;
    b.motions = ch ? list('motions', m => m.status === 'pending').length + list('votes', v => v.open && !onDebate(v)).length : 0;
    b.notes = list('notes', n => n.to === (ch ? 'chair' : u.id) && !n.read && n.status === 'delivered' || ch && n.status === 'pending').length;
  }
  return b;
}
const INSIDE = ['home', 'admin', 'projector', 'resolutions', 'motions', 'notes', 'people', 'team', 'new', 'schools', 'screen', 'ceremony'];
function App() {
  const [, f] = useState(0), [menu, setMenu] = useState(false); setRedraw(() => f(x => x + 1));
  const [r, setR] = useState(route());
  useEffect(() => { document.querySelector('.nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [r[0], S.ready]);
  useEffect(() => { moved = () => { if (here() === at) return; if (READ.test(location.pathname) && !READ.test(at)) S.back = at; at = here(); setR(route()); setMenu(false); scrollTo(0, 0); }; addEventListener('hashchange', moved); addEventListener('popstate', moved); at = here(); setR(route()); return () => { removeEventListener('hashchange', moved); removeEventListener('popstate', moved); }; }, []);
  if (r[0] === 'c' && r[1]) return html`<${CodeIn} code=${r[1]} key=${r[1]} />`;
  // A link into the dashboard, opened while logged out: log in first, then carry on to that page.
  if (S.pub && INSIDE.includes(r[0])) return html`<${Login} want />`;
  const look = r[0] === 'find' || r[0] === 'muns' && me().id && !['owner', 'host'].includes(me().role); // the public list, for people who are logged in too
  if ((S.pub || look) && r[0] !== 'mun') document.title = full(meta(r)[0]);
  if (S.pub || look || ['invite', 'confirm', 'approve'].includes(r[0]) || r[0] === 'mun' && r[1]) return html`<${Site} r=${look ? ['find', r[0] === 'find' ? r[1] : ''] : r} Login=${Login} />`;
  if (!S.ready) return html`<p class="boot">Opening MUNdesk…</p>`;
  const u = me(), ch = isChair(), adm = isAdm(), own = isOwner(), m = D.mun, c = com(), b = badges(), n = Object.values(b).reduce((a, x) => a + x, 0); document.title = (n ? `(${n}) ` : '') + 'MUNdesk' + (c ? ' ' + c.abbr : '');
  if (r[0] === 'screen') { if (adm && r[1] && S.cid !== r[1] && one('coms', r[1])) { setTimeout(() => switchCom(r[1])); return null; } if (c) return html`<${Screen} />`; }
  if (r[0] === 'ceremony' && adm && m) return html`<${Ceremony} />`;
  const hold = m && m.status !== 'live' && !own, top = [...(own ? ['muns', 'schools'] : u.role === 'host' ? ['muns'] : []), ...(adm && m ? ['admin'] : []), ...(u.role === 'director' && D.team ? ['team'] : [])], inCom = c && !(hold && adm) ? ['home', ...(ch ? [] : ['projector']), 'resolutions', 'motions', 'notes', ...(ch ? ['people'] : [])] : [];
  const all = [...top, ...inCom], p = ['help', 'privacy', 'terms'].includes(r[0]) ? r[0] : r[0] === 'new' && u.role === 'host' ? 'new' : all.includes(r[0]) ? r[0] : u.role === 'host' && m ? 'admin' : top[0] || inCom[0] || 'none', nav = top.includes(p) || p === 'new' ? top : inCom;
  const page = { projector: () => html`<${ProjectorPage} />`, home: () => html`<${HomePage} tab=${r[1]} />`, muns: () => html`<${MunsPage} />`, schools: () => html`<${SchoolsPage} />`, new: () => html`<${NewMun} />`, team: () => html`<${TeamPage} tab=${r[1]} />`, privacy: () => html`<${Legal} k="privacy" />`, terms: () => html`<${Legal} k="terms" />`, resolutions: () => html`<${ResosPage} tab=${r[1]} id=${r[2]} />`, notes: () => html`<${NotesPage} id=${r[1]} />`, motions: () => html`<${MotionsPage} />`, help: () => html`<${HelpPage} who=${r[1] || (u.role === 'delegate' ? 'delegate' : u.role === 'director' ? 'school' : u.role === 'chair' || c ? 'chair' : 'organiser')} />`, people: () => html`<${PeoplePage} tab=${r[1]} />`, admin: () => html`<${AdminPage} tab=${r[1]} />`, none: () => html`<section class="panel hot"><h2>${hold ? 'This MUN is paused' : 'Nothing to show yet'}</h2><p>${hold ? 'It will be back when the site owner resumes it. Ask your organisers for news.' : 'Your account is not in a committee. Ask your organisers.'}</p></section>` }[p];
  const link = k => html`<a key=${k} href=${'#/' + k} aria-current=${p === k ? 'page' : undefined}>${k === 'muns' && !own ? 'Your MUNs' : NAMES[k]}${k === 'projector' && c.now.r && html`<i class="dot" title="Something is showing"></i>`}${b[k] > 0 && html`<i class="n bump" key=${b[k]}>${b[k]}</i>`}</a>`;
  return html`<div class="shell"><header class="top bar"><a class="logo" href="#/" aria-label="MUNdesk home"><${Logo} s=${26} /></a>${adm && !top.includes(p) && p !== 'new' && c ? html`<a class="crumb" href="#/admin"><${Icon} n="left" s=${16} />All committees</a>` : ''}<span>${c && !top.includes(p) && p !== 'new' ? c.abbr : ''}</span><a class="help" href="/help">How it works</a><button class="acct" aria-expanded=${menu} onClick=${() => setMenu(!menu)}>${u.role === 'delegate' && html`<${Flag} c=${u.country} w=${24} />`}${u.role === 'director' ? u.person : u.name}</button>${menu && html`<div class="menu"><a href="/help">How it works</a><a href="/muns">Find other MUNs</a><a href="/privacy">Privacy</a>${u.code ? html`<p>Your code<b>${pretty(u.code)}</b></p>` : html`<button onClick=${() => { setMenu(false); S.pw = true; draw(); }}>Change password</button>`}<button onClick=${async () => { await api('logout').catch(() => {}); try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} location.href = '/'; }}>Log out</button></div>`}</header>
    ${nav.length > 1 && html`<nav class="nav" aria-label="Main">${nav.map(link)}</nav>`}${c && inCom.length > 0 && !top.includes(p) && p !== 'new' && html`<${VoteBar} page=${p} />`}${!S.live && html`<p class="off" role="status">Connection lost. Reconnecting…</p>`}<main class=${'main' + (p === 'home' || p === 'team' ? ' full' : '')} key=${p + (c?.id || '')}>${page()}</main></div>
    ${S.creds && html`<${Codes} r=${S.creds} close=${() => { S.creds = null; draw(); }} />`}${S.pw && html`<${Password} close=${() => { S.pw = false; draw(); }} />`}<${Toasts} />`;
}

// The server sends the first page ready drawn, with what it was made from, so it is readable before any of this runs.
let given = null; try { given = JSON.parse(document.getElementById('data').textContent); S.page = given.page; } catch {}
S.boot = boot;
async function boot() {
  let r = given; given = null; if (!r) try { r = await (await fetch('/api/public')).json(); } catch { setTimeout(boot, 3000); return; }
  if (r.in && location.hash.startsWith('#/login')) history.replaceState(null, '', '/');
  S.site = r.site; S.pub = r.in ? null : r; draw(); if (!r.in) return;
  try { S.cid = localStorage.getItem('munos-cid'); S.mid = localStorage.getItem('munos-mid'); } catch {} connect(S.cid);
}
setInterval(() => { if (!S.pub && S.ready) api('ping').catch(() => {}); }, 4 * 60e3); // keeps a free host awake
const root = document.getElementById('app'); if (!given || location.hash.length > 1) root.textContent = '';
if (given) { S.site = given.site; S.pub = given; given = null; render(html`<${App} />`, root); } else { render(html`<${App} />`, root); boot(); }
// What the server drew is visible at once. Only what is still below the screen waits to rise into place.
for (const e of document.querySelectorAll('.rise')) if (e.getBoundingClientRect().top < innerHeight) e.setAttribute('data-in', '');
document.documentElement.classList.add('drawn'); document.documentElement.classList.remove('wait');
