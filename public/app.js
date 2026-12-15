import { html, render, useState, useEffect, S, D, setRedraw, draw, connect, switchCom, api, toast, me, isChair, isAdm, isOwner, switchMun, com, list, one, name, person, muted, Icon, Flag, Who, daysTo, Btn, Seg, Modal, Field, Toasts } from '/ui.js';
import { FloorPage, FloorBar, PointsPage, VotingPage, PeoplePage, VoteSheet, Screen } from '/floor.js';
import { ResosPage } from '/resos.js';
import { NotesPage, DocsPage, RulesPage, SettingsPage, AdminPage, HomePage, MunsPage, Creds } from '/pages.js';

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
const NAMES = { home: 'Home', muns: 'MUNs', floor: 'Floor', points: 'Points', resolutions: 'Resolutions', notes: 'Notes', voting: 'Voting', people: 'Delegations', documents: 'Documents', rules: 'Rules', settings: 'Settings', admin: 'Organise' };
function badges() {
  const ch = isChair(), u = me(), my = ch ? 'chair' : u.id, b = {};
  if (com()) {
    b.points = list('points', p => ch ? p.status === 'pending' : !p.motion && p.from !== u.id && (p.fwd || p.to) === u.id && ['accepted', 'forwarded'].includes(p.status)).length;
    b.notes = list('notes', n => n.to === my && !n.read && n.status === 'delivered' || ch && n.status === 'pending').length;
    b.resolutions = list('resos', r => ch ? r.status === 'submitted' : r.by === u.id && r.status === 'changes' || r.co.some(x => x.uid === u.id && x.ok === null)).length + (ch ? list('amends', a => a.status === 'pending').length : 0);
    b.voting = list('votes', v => v.open && (ch || !v.ballots[u.id] && v.elig.includes(u.id))).length;
  }
  b.admin = list('panel').length; b.muns = list('muns', m => m.status === 'pending').length; return b;
}
function App() {
  const [, f] = useState(0), [more, setMore] = useState(false); setRedraw(() => f(x => x + 1));
  const route = () => location.hash.replace(/^#\/?/, '').split('/'), [r, setR] = useState(route());
  useEffect(() => { const h = () => { setR(route()); setMore(false); scrollTo(0, 0); }; addEventListener('hashchange', h); setR(route()); return () => removeEventListener('hashchange', h); }, []);
  if (S.pub) return html`<${Site} r=${r} Login=${Login} />`;
  if (!S.ready) return html`<p class="boot">Opening MUNOS…</p>`;
  const u = me(), ch = isChair(), adm = isAdm(), own = isOwner(), m = D.mun, c = com(), b = badges(), n = Object.values(b).reduce((a, x) => a + x, 0); document.title = (n ? `(${n}) ` : '') + 'MUNOS' + (c ? ' ' + c.abbr : '');
  if (r[0] === 'screen' && ch) { if (adm && r[1] && S.cid !== r[1] && one('coms', r[1])) { setTimeout(() => switchCom(r[1])); return null; } if (c) return html`<${Screen} />`; }
  const hold = m && m.status !== 'live' && !own, nav = ['muns', 'home', 'floor', 'points', 'resolutions', 'notes', 'voting', ...(ch ? ['people'] : []), 'documents', 'rules', ...(ch ? ['settings'] : []), ...(adm && m ? ['admin'] : [])].filter(k => k === 'muns' ? own : c && !(hold && adm) || ['rules', 'admin'].includes(k));
  let p = nav.includes(r[0]) ? r[0] : own && !m ? 'muns' : adm ? 'admin' : c ? daysTo(m.start) > 0 || c.session.mode === 'closed' ? 'home' : 'floor' : 'none';
  const page = { home: () => html`<${HomePage} />`, muns: () => html`<${MunsPage} />`, floor: () => html`<${FloorPage} />`, points: () => html`<${PointsPage} />`, resolutions: () => html`<${ResosPage} id=${r[1]} sub=${r[2]} />`, notes: () => html`<${NotesPage} id=${r[1]} />`, voting: () => html`<${VotingPage} />`, people: () => html`<${PeoplePage} />`, documents: () => html`<${DocsPage} />`, rules: () => html`<${RulesPage} />`, settings: () => html`<${SettingsPage} key=${c?.id} />`, admin: () => html`<${AdminPage} tab=${r[1]} />`, none: () => html`<section class="panel hot"><h2>${hold ? 'This MUN is paused' : 'Nothing to show yet'}</h2><p>${hold ? 'It will be back when the site owner resumes it. Ask your organisers for news.' : 'Your account is not in a committee. Ask your organisers.'}</p></section>` }[p];
  const link = k => html`<a key=${k} href=${'#/' + k} aria-current=${p === k ? 'page' : undefined}><${Icon} n=${k} /><span>${NAMES[k]}</span>${b[k] > 0 && html`<i class="n">${b[k]}</i>`}</a>`, main = nav.slice(0, 4), rest = nav.slice(4);
  return html`<div class="shell"><aside><div class="brand"><b>MUNOS</b><small>${m ? m.name : 'All MUNs'}</small></div>
      ${adm ? !hold && list('coms').length > 0 && html`<select class="comsel" aria-label="Committee" value=${c?.id || ''} onChange=${e => { switchCom(e.target.value); if (['admin', 'muns'].includes(p)) location.hash = '#/floor'; }}><option value="">Choose a committee</option>${list('coms').sort((a, b) => a.at - b.at).map(x => html`<option value=${x.id}>${x.abbr}</option>`)}</select>` : c && html`<p class="comname">${c.abbr}</p>`}
      <nav aria-label="Main">${nav.map(link)}</nav><${UserBox} /></aside>
    <div class="col">${!S.live && html`<p class="off" role="status">Connection lost. Reconnecting…</p>`}${c && p !== 'floor' && html`<${FloorBar} />`}<main key=${p + (c?.id || '')}>${page()}</main></div>
    <nav class="tabs" aria-label="Main">${main.map(link)}<button aria-expanded=${more} onClick=${() => setMore(!more)}><${Icon} n="more" /><span>More</span>${rest.some(k => b[k] > 0) && html`<i class="n">${rest.reduce((a, k) => a + (b[k] || 0), 0)}</i>`}</button></nav>
    ${more && html`<div class="moremenu" onClick=${() => setMore(false)}><div onClick=${e => e.stopPropagation()}>${adm && !hold && list('coms').length > 0 && html`<select aria-label="Committee" value=${c?.id || ''} onChange=${e => { switchCom(e.target.value); location.hash = '#/floor'; }}><option value="">Choose a committee</option>${list('coms').map(x => html`<option value=${x.id}>${x.abbr}</option>`)}</select>`}${rest.map(link)}<${UserBox} /></div></div>`}</div>
    <${VoteSheet} />${S.creds && html`<${Creds} r=${S.creds} close=${() => { S.creds = null; draw(); }} />`}${S.pw && html`<${Password} close=${() => { S.pw = false; draw(); }} />`}<${Toasts} />`;
}
const UserBox = () => { const u = me(); return html`<div class="userbox"><${Who} p=${u.role === 'delegate' ? u : { ...u, country: 'un' }} sub=${{ owner: 'Site owner', admin: 'Organiser', chair: 'Chair', delegate: u.observer ? 'Observer' : 'Delegate' }[u.role]} /><div class="row"><button onClick=${() => { S.pw = true; draw(); }}>Password</button><button onClick=${() => { try { localStorage.setItem('munos-mute', muted() ? '0' : '1'); } catch {} draw(); }}>${muted() ? 'Sound off' : 'Sound on'}</button><button onClick=${async () => { await api('logout').catch(() => {}); try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} location.href = '/'; }}>Log out</button></div></div>`; };

S.boot = boot;
async function boot() {
  let r; try { r = await (await fetch('/api/public')).json(); } catch { setTimeout(boot, 3000); return; }
  if (r.in && location.hash === '#/login') history.replaceState(null, '', '#/');
  S.pub = r.in ? null : r; draw(); if (!r.in) return;
  try { S.cid = localStorage.getItem('munos-cid'); S.mid = localStorage.getItem('munos-mid'); } catch {} connect(S.cid);
}
setInterval(() => { if (!S.pub && S.ready) api('ping').catch(() => {}); }, 4 * 60e3); // keeps a free host awake
document.getElementById('app').textContent = ''; render(html`<${App} />`, document.getElementById('app')); boot();
