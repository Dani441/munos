import { html, render, useState, useEffect, S, D, setRedraw, draw, connect, switchCom, api, toast, me, isChair, isAdm, isOwner, switchMun, com, list, one, name, person, Icon, Flag, Who, daysTo, Btn, Seg, Modal, Field, Toasts } from '/ui.js';
import { VotingPage, PeoplePage, ProjectorPage, Screen } from '/session.js';
import { ResosPage, openAmends } from '/resos.js';
import { NotesPage, AdminPage, HomePage, MunsPage, Creds } from '/pages.js';

import { Site, Hall } from '/site.js';

/* ---------- login ---------- */
function Login() {
  const [as, setAs] = useState('delegate'), [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState(false);
  const go = async e => { e.preventDefault(); setErr(''); try { await api('login', { username: u, password: p, as }); boot(); } catch (x) { setErr(x.message); if (x.other) setAs(x.other), setErr(`This is a ${x.other} account, so we switched the button above. Press Log in again.`); } };
  return html`<div class="loginpage"><${Hall} />
    <main><a class="logo" href="#/">MUNOS</a><h1>Log in</h1>
    <form onSubmit=${go}><${Seg} label="Log in as" v=${as} on=${setAs} opts=${[['delegate', 'Delegate'], ['chair', 'Chair or organiser']]} /><${Field} l="Username"><input required autofocus autocomplete="username" autocapitalize="none" spellcheck="false" value=${u} onInput=${e => setU(e.target.value)} /><//><${Field} l="Password"><span class="pw"><input required type=${show ? 'text' : 'password'} autocomplete="current-password" autocapitalize="none" spellcheck="false" value=${p} onInput=${e => setP(e.target.value)} /><button type="button" onClick=${() => setShow(!show)}>${show ? 'Hide' : 'Show'}</button></span><//>
      ${err && html`<p class="err" role="alert">${err}</p>`}<${LoginBtn} /></form><p class="mute">${as === 'chair' ? 'Organisers give chairs their logins. If you registered a MUN, use the login you got then.' : html`You got your login when you registered. If you lost it, ask your chair. New here? <a href="#/muns">Find a MUN</a>.`}</p></main></div>`;
}
const LoginBtn = () => html`<button class="btn pri wide" type="submit">Log in</button>`;
function Password({ close }) {
  const [o, setO] = useState(''), [n, setN] = useState('');
  return html`<${Modal} title="Change your password" close=${close}><form onSubmit=${async e => { e.preventDefault(); try { await api('password', { old: o, next: n }); toast('Password changed'); close(); } catch (x) { toast(x.message, 'bad'); } }}><${Field} l="Current password"><input type="password" required autocomplete="current-password" value=${o} onInput=${e => setO(e.target.value)} /><//><${Field} l="New password" h="At least 8 characters."><input type="password" required minlength="8" autocomplete="new-password" value=${n} onInput=${e => setN(e.target.value)} /><//><div class="end"><${Btn} type="submit" c="pri">Change password<//></div></form><//>`;
}

/* ---------- shell ---------- */
const NAMES = { muns: 'MUNs', admin: 'Organise', home: 'Home', projector: 'Projector', resolutions: 'Resolutions', voting: 'Voting', notes: 'Notes', people: 'Delegates' };
function badges() {
  const ch = isChair(), u = me(), b = { admin: list('panel').length, muns: list('muns', m => m.status === 'pending').length };
  if (com()) {
    b.resolutions = ch ? list('resos', r => r.status === 'submitted').length + openAmends().length : list('resos', r => r.by === u.id && r.status === 'changes' || r.co.some(x => x.uid === u.id && x.ok === null)).length;
    b.voting = list('votes', v => v.open && (ch || !v.ballots[u.id] && v.elig.includes(u.id))).length + (ch ? list('motions', m => m.status === 'pending').length : 0);
    b.notes = list('notes', n => n.to === (ch ? 'chair' : u.id) && !n.read && n.status === 'delivered' || ch && n.status === 'pending').length;
  }
  return b;
}
function App() {
  const [, f] = useState(0), [menu, setMenu] = useState(false); setRedraw(() => f(x => x + 1));
  const route = () => location.hash.replace(/^#\/?/, '').split('/'), [r, setR] = useState(route());
  useEffect(() => { document.querySelector('.nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [r[0], S.ready]);
  useEffect(() => { const h = () => { setR(route()); setMenu(false); scrollTo(0, 0); }; addEventListener('hashchange', h); setR(route()); return () => removeEventListener('hashchange', h); }, []);
  if (S.pub) return html`<${Site} r=${r} Login=${Login} />`;
  if (!S.ready) return html`<p class="boot">Opening MUNOS…</p>`;
  const u = me(), ch = isChair(), adm = isAdm(), own = isOwner(), m = D.mun, c = com(), b = badges(), n = Object.values(b).reduce((a, x) => a + x, 0); document.title = (n ? `(${n}) ` : '') + 'MUNOS' + (c ? ' ' + c.abbr : '');
  if (r[0] === 'screen') { if (adm && r[1] && S.cid !== r[1] && one('coms', r[1])) { setTimeout(() => switchCom(r[1])); return null; } if (c) return html`<${Screen} />`; }
  const hold = m && m.status !== 'live' && !own, nav = [...(own ? ['muns'] : []), ...(adm && m ? ['admin'] : []), ...(c && !(hold && adm) ? ['home', 'projector', 'resolutions', 'voting', 'notes', ...(ch ? ['people'] : [])] : [])];
  const p = nav.includes(r[0]) ? r[0] : nav[0] || 'none';
  const page = { projector: () => html`<${ProjectorPage} />`, home: () => html`<${HomePage} />`, muns: () => html`<${MunsPage} />`, resolutions: () => html`<${ResosPage} id=${r[1]} />`, notes: () => html`<${NotesPage} id=${r[1]} />`, voting: () => html`<${VotingPage} />`, people: () => html`<${PeoplePage} tab=${r[1]} />`, admin: () => html`<${AdminPage} tab=${r[1]} />`, none: () => html`<section class="panel hot"><h2>${hold ? 'This MUN is paused' : 'Nothing to show yet'}</h2><p>${hold ? 'It will be back when the site owner resumes it. Ask your organisers for news.' : 'Your account is not in a committee. Ask your organisers.'}</p></section>` }[p];
  const link = k => html`<a key=${k} href=${'#/' + k} aria-current=${p === k ? 'page' : undefined}>${NAMES[k]}${k === 'projector' && c.now.r && html`<i class="dot" title="Something is showing"></i>`}${b[k] > 0 && html`<i class="n">${b[k]}</i>`}</a>`;
  return html`<div class="shell"><header class="top bar"><a class="logo" href="#/">MUNOS</a>${adm && !hold && list('coms').length > 0 ? html`<select aria-label="Committee" value=${c?.id || ''} onChange=${e => { switchCom(e.target.value); location.hash = e.target.value ? '#/home' : '#/admin'; }}><option value="">Choose a committee</option>${list('coms').sort((a, b) => a.at - b.at).map(x => html`<option value=${x.id}>${x.abbr}</option>`)}</select>` : html`<span>${c ? c.abbr : ''}</span>`}<button class="acct" aria-expanded=${menu} onClick=${() => setMenu(!menu)}>${u.role === 'delegate' && html`<${Flag} c=${u.country} w=${24} />`}${u.name}</button>${menu && html`<div class="menu"><button onClick=${() => { setMenu(false); S.pw = true; draw(); }}>Change password</button><button onClick=${async () => { await api('logout').catch(() => {}); try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} location.href = '/'; }}>Log out</button></div>`}</header>
    ${nav.length > 1 && html`<nav class="nav" aria-label="Main">${nav.map(link)}</nav>`}${!S.live && html`<p class="off" role="status">Connection lost. Reconnecting…</p>`}<main class=${'main' + (p === 'home' ? ' full' : '')} key=${p + (c?.id || '')}>${page()}</main></div>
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
