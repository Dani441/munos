import { html, render, useState, useEffect, S, D, setRedraw, draw, connect, switchCom, api, toast, me, isChair, isAdm, isOwner, switchMun, com, list, one, name, person, Icon, Flag, Who, daysTo, Btn, Seg, Modal, Field, Toasts, Logo } from '/ui.js';
import { MotionsPage, PeoplePage, ProjectorPage, Screen, VoteBar, onDebate } from '/session.js';
import { ResosPage, openAmends } from '/resos.js';
import { NotesPage, AdminPage, HomePage, MunsPage, Creds } from '/pages.js';

import { Site, Hall } from '/site.js';
import { HelpPage } from '/help.js';
import { SchoolsPage, NewMun } from '/schools.js';

/* ---------- login ---------- */
function Login({ to }) {
  const [as, setAs] = useState(to === 'chair' ? 'chair' : 'delegate'), [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState(false);
  const go = async e => { e.preventDefault(); setErr(''); try { await api('login', { username: u, password: p, as }); boot(); } catch (x) { setErr(x.message); if (x.other) setAs(x.other), setErr(`This is a ${x.other} account, so we switched the button above. Press Log in again.`); } };
  return html`<div class="loginpage"><div class="lside" aria-hidden="true"><${Hall} /><span class="logo"><${Logo} s=${52} /></span></div>
    <main><a class="lback" href="#/"><${Icon} n="left" s=${18} />Back to the site</a><a class="logo" href="#/" aria-label="MUNdesk home"><${Logo} /></a><h1>Log in</h1>
    <form onSubmit=${go}><${Seg} label="Log in as" v=${as} on=${setAs} opts=${[['delegate', 'Delegate'], ['chair', 'Chair or organiser']]} /><${Field} l=${as === 'chair' ? 'Username or email' : 'Username'}><input required autofocus autocomplete="username" autocapitalize="none" spellcheck="false" value=${u} onInput=${e => setU(e.target.value)} /><//><${Field} l="Password"><span class="pw"><input required type=${show ? 'text' : 'password'} autocomplete="current-password" autocapitalize="none" spellcheck="false" value=${p} onInput=${e => setP(e.target.value)} /><button type="button" onClick=${() => setShow(!show)}>${show ? 'Hide' : 'Show'}</button></span><//>
      ${err && html`<p class="err" role="alert">${err}</p>`}<${LoginBtn} /></form><p class="mute">${as === 'chair' ? html`Chairs get their login from the organisers. Organisers log in with their email address. Lost your password? <a href="#/apply">Ask for a new invite</a>.` : html`You got your login when you signed up. If you lost it, ask your chair. New here? <a href="#/muns">Find a MUN</a>.`}</p></main></div>`;
}
const LoginBtn = () => html`<button class="btn pri wide" type="submit">Log in</button>`;
function Password({ close }) {
  const [o, setO] = useState(''), [n, setN] = useState('');
  return html`<${Modal} title="Change your password" close=${close}><form onSubmit=${async e => { e.preventDefault(); try { await api('password', { old: o, next: n }); toast('Password changed'); close(); } catch (x) { toast(x.message, 'bad'); } }}><${Field} l="Current password"><input type="password" required autocomplete="current-password" value=${o} onInput=${e => setO(e.target.value)} /><//><${Field} l="New password" h="At least 8 characters."><input type="password" required minlength="8" autocomplete="new-password" value=${n} onInput=${e => setN(e.target.value)} /><//><div class="end"><${Btn} type="submit" c="pri">Change password<//></div></form><//>`;
}

/* ---------- shell ---------- */
const NAMES = { muns: 'MUNs', schools: 'Schools', admin: 'Organise', home: 'Home', projector: 'Projector', resolutions: 'Resolutions', motions: 'Motions', notes: 'Notes', people: 'Delegates' };
function badges() {
  const ch = isChair(), u = me(), b = { admin: list('panel').length, muns: list('muns', m => m.status === 'pending').length, schools: list('reqs', r => r.status === 'waiting').length };
  if (com()) {
    b.resolutions = ch ? list('resos', r => r.status === 'submitted').length + openAmends().length : list('resos', r => r.by === u.id && r.status === 'changes' || r.co.some(x => x.uid === u.id && x.ok === null)).length;
    b.motions = ch ? list('motions', m => m.status === 'pending').length + list('votes', v => v.open && !onDebate(v)).length : 0;
    b.notes = list('notes', n => n.to === (ch ? 'chair' : u.id) && !n.read && n.status === 'delivered' || ch && n.status === 'pending').length;
  }
  return b;
}
function App() {
  const [, f] = useState(0), [menu, setMenu] = useState(false); setRedraw(() => f(x => x + 1));
  const route = () => location.hash.replace(/^#\/?/, '').split('/'), [r, setR] = useState(route());
  useEffect(() => { document.querySelector('.nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [r[0], S.ready]);
  useEffect(() => { const h = e => { const was = new URL(e.oldURL).hash; if (route()[0] === 'help' && !was.startsWith('#/help')) S.back = was || '#/'; setR(route()); setMenu(false); scrollTo(0, 0); }; addEventListener('hashchange', h); setR(route()); return () => removeEventListener('hashchange', h); }, []);
  if (S.pub || r[0] === 'invite' || r[0] === 'mun' && r[1]) return html`<${Site} r=${r} Login=${Login} />`;
  if (!S.ready) return html`<p class="boot">Opening MUNdesk…</p>`;
  const u = me(), ch = isChair(), adm = isAdm(), own = isOwner(), m = D.mun, c = com(), b = badges(), n = Object.values(b).reduce((a, x) => a + x, 0); document.title = (n ? `(${n}) ` : '') + 'MUNdesk' + (c ? ' ' + c.abbr : '');
  if (r[0] === 'screen') { if (adm && r[1] && S.cid !== r[1] && one('coms', r[1])) { setTimeout(() => switchCom(r[1])); return null; } if (c) return html`<${Screen} />`; }
  const hold = m && m.status !== 'live' && !own, top = [...(own ? ['muns', 'schools'] : u.role === 'host' ? ['muns'] : []), ...(adm && m ? ['admin'] : [])], inCom = c && !(hold && adm) ? ['home', ...(ch ? [] : ['projector']), 'resolutions', 'motions', 'notes', ...(ch ? ['people'] : [])] : [];
  const all = [...top, ...inCom], p = r[0] === 'help' ? 'help' : r[0] === 'new' && u.role === 'host' ? 'new' : all.includes(r[0]) ? r[0] : u.role === 'host' && m ? 'admin' : top[0] || inCom[0] || 'none', nav = top.includes(p) || p === 'new' ? top : inCom;
  const page = { projector: () => html`<${ProjectorPage} />`, home: () => html`<${HomePage} tab=${r[1]} />`, muns: () => html`<${MunsPage} />`, schools: () => html`<${SchoolsPage} />`, new: () => html`<${NewMun} />`, resolutions: () => html`<${ResosPage} tab=${r[1]} id=${r[2]} />`, notes: () => html`<${NotesPage} id=${r[1]} />`, motions: () => html`<${MotionsPage} />`, help: () => html`<${HelpPage} who=${r[1] || (u.role === 'delegate' ? 'delegate' : u.role === 'chair' || c ? 'chair' : 'organiser')} />`, people: () => html`<${PeoplePage} tab=${r[1]} />`, admin: () => html`<${AdminPage} tab=${r[1]} />`, none: () => html`<section class="panel hot"><h2>${hold ? 'This MUN is paused' : 'Nothing to show yet'}</h2><p>${hold ? 'It will be back when the site owner resumes it. Ask your organisers for news.' : 'Your account is not in a committee. Ask your organisers.'}</p></section>` }[p];
  const link = k => html`<a key=${k} href=${'#/' + k} aria-current=${p === k ? 'page' : undefined}>${k === 'muns' && !own ? 'Your MUNs' : NAMES[k]}${k === 'projector' && c.now.r && html`<i class="dot" title="Something is showing"></i>`}${b[k] > 0 && html`<i class="n bump" key=${b[k]}>${b[k]}</i>`}</a>`;
  return html`<div class="shell"><header class="top bar"><a class="logo" href="#/" aria-label="MUNdesk home"><${Logo} s=${26} /></a>${adm && !top.includes(p) && p !== 'new' && c ? html`<a class="crumb" href="#/admin"><${Icon} n="left" s=${16} />All committees</a>` : ''}<span>${c && !top.includes(p) && p !== 'new' ? c.abbr : ''}</span><a class="help" href="#/help">How it works</a><button class="acct" aria-expanded=${menu} onClick=${() => setMenu(!menu)}>${u.role === 'delegate' && html`<${Flag} c=${u.country} w=${24} />`}${u.name}</button>${menu && html`<div class="menu"><a href="#/help">How it works</a><button onClick=${() => { setMenu(false); S.pw = true; draw(); }}>Change password</button><button onClick=${async () => { await api('logout').catch(() => {}); try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} location.href = '/'; }}>Log out</button></div>`}</header>
    ${nav.length > 1 && html`<nav class="nav" aria-label="Main">${nav.map(link)}</nav>`}${c && inCom.length > 0 && !top.includes(p) && p !== 'new' && html`<${VoteBar} page=${p} />`}${!S.live && html`<p class="off" role="status">Connection lost. Reconnecting…</p>`}<main class=${'main' + (p === 'home' ? ' full' : '')} key=${p + (c?.id || '')}>${page()}</main></div>
    ${S.creds && html`<${Creds} r=${S.creds} close=${() => { S.creds = null; draw(); }} />`}${S.pw && html`<${Password} close=${() => { S.pw = false; draw(); }} />`}<${Toasts} />`;
}

S.boot = boot;
async function boot() {
  let r; try { r = await (await fetch('/api/public')).json(); } catch { setTimeout(boot, 3000); return; }
  if (r.in && location.hash === '#/login') history.replaceState(null, '', '#/');
  S.pub = r.in ? null : r; draw(); if (!r.in) return;
  try { S.cid = localStorage.getItem('munos-cid'); S.mid = localStorage.getItem('munos-mid'); } catch {} connect(S.cid);
}
setInterval(() => { if (!S.pub && S.ready) api('ping').catch(() => {}); }, 4 * 60e3); // keeps a free host awake
document.getElementById('app').textContent = ''; render(html`<${App} />`, document.getElementById('app')); boot();
