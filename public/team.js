// School teams: the country matrix, signing up a school, and the page its MUN director works from.
import { html, useState, useEffect, useRef, S, D, me, list, one, act, api, draw, go, plural, when, fmtDates, daysTo, csv, save, Icon, Flag, Btn, Seg, Modal, Empty, Field, Form, More } from '/ui.js';
import { Code, copy, pretty, loginLink } from '/codes.js';
import { FileRow } from '/doc.js';
import { NowNext, Schedule } from '/schedule.js';
import { Trap } from '/schools.js';

/* ---------- the country matrix: countries down, committees across ---------- */
// cell(c, seat) returns { t: text, k: class, on: click handler, label } for one place.
export function Matrix({ coms, cell }) {
  const [q, setQ] = useState(''), rows = new Map();
  for (const c of coms) for (const x of c.seats) { const r = rows.get(x.n) || { n: x.n, k: x.k, at: {} }; r.at[c.id] = x; rows.set(x.n, r); }
  const all = [...rows.values()].sort((a, b) => a.n.localeCompare(b.n)), l = all.filter(r => r.n.toLowerCase().includes(q.toLowerCase()));
  return html`${all.length > 12 && html`<${Field} l="Find a country"><input type="search" value=${q} onInput=${e => setQ(e.target.value)} /><//>`}<div class="matrix" tabindex="0" role="region" aria-label="Countries and committees"><table><thead><tr><th scope="col">Country</th>${coms.map(c => html`<th scope="col" key=${c.id} title=${c.name}>${c.abbr}</th>`)}</tr></thead>
    <tbody>${l.map(r => html`<tr key=${r.n}><th scope="row"><span><${Flag} c=${r.k} w=${24} />${r.n}</span></th>${coms.map(c => { const x = r.at[c.id]; if (!x) return html`<td key=${c.id}></td>`; const y = cell(c, x); return html`<td key=${c.id}><button type="button" class=${'mx ' + y.k} disabled=${!y.on} aria-label=${`${r.n}, ${c.abbr}: ${y.label || y.t}`} onClick=${y.on}>${y.t}</button></td>`; })}</tr>`)}</tbody></table></div>${!l.length && html`<p class="mute">No country matches.</p>`}`;
}

/* ---------- a MUN director signs up a school ---------- */
export function TeamForm({ m, close }) {
  const [f, setF] = useState({ school: '', person: '', email: '', size: Math.min(6, m.max), note: '', code: '', url2: '' }), [err, setErr] = useState(''), b = k => ({ value: f[k], onInput: e => setF({ ...f, [k]: e.target.value }) });
  const send = async () => {
    setErr('');
    try {
      const r = await api('team', { ...f, mid: m.id }); close();
      S.creds = { creds: [r.cred], title: `${r.cred.school} is signed up`, intro: m.vet ? 'This is your code as MUN director. The organisers confirm your school first. Log in with the code to see when they have, then choose countries and add your students.' : 'This is your code as MUN director. Log in with it at any time to choose countries and add your students.', next: 'I saved it. Go to my team', go: () => { try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} go('#/team'); S.creds = null; if (S.ready) location.reload(); else S.boot(); } }; draw();
    } catch (er) { setErr(er.message); }
  };
  return html`<${Modal} title="Sign up your school" close=${close}><${Form} on=${send}><p>For the teacher or student who runs your school’s MUN team. You get one code, and add your students afterwards.</p>
    <${Field} l="School"><input required maxlength="120" autocomplete="organization" ...${b('school')} /><//><div class="inline"><${Field} l="Your name"><input required maxlength="80" autocomplete="name" ...${b('person')} /><//><${Field} l="Your email"><input required type="email" maxlength="120" autocomplete="email" ...${b('email')} /><//></div>
    <${Field} l="How many students?" h=${`${m.max} at most for each school. You do not need their names yet.`}><input required type="number" min="1" max=${m.max} ...${b('size')} /><//>${m.code && html`<${Field} l="Signup code" h="The organisers gave this to your school."><input required maxlength="30" ...${b('code')} /><//>`}<${Field} l="Message to the organisers (optional)"><textarea rows="2" maxlength="500" placeholder="Countries you would like, experience, questions" ...${b('note')}></textarea><//>
    ${S.ready && html`<p class="warn">You are logged in as <b>${me().name}</b>. Signing up logs you out of that account.</p>`}<${Trap} v=${f.url2} on=${b('url2').onInput} /><p class="mute">Only the organisers see your email address. Read the <a href="#/privacy" onClick=${close}>privacy page</a>.</p>${err && html`<p class="err" role="alert">${err}</p>`}<div class="end"><${Btn} type="submit" c="pri">Sign up my school<//></div><//><//>`;
}

/* ---------- the director's own page ---------- */
const mySeats = () => list('coms').sort((a, b) => a.at - b.at).flatMap(c => c.seats.filter(x => x.t === me().tid).map(x => ({ c, x, u: list('users', u => u.cid === c.id && u.name === x.n)[0] }))).sort((a, b) => a.x.n.localeCompare(b.x.n));
export function TeamPage({ tab }) {
  const m = D.mun, t = D.team, l = mySeats(), named = l.filter(x => x.u), free = t.ok && m.pick !== 'organisers' && m.signup === 'open', n = daysTo(m.start);
  const T = [['students', 'Students'], ...(free ? [['countries', 'Choose countries']] : []), ['research', 'Research'], ['info', 'About']]; tab = T.some(x => x[0] === tab) ? tab : 'students';
  return html`<div class="band"><div><div class="who1"><h1>${t.school}</h1><p>${m.name}. ${t.ok ? `${l.length} of ${plural(t.size, 'place')} chosen, ${named.length} named.` : 'Waiting for the organisers.'}</p></div>${n > 0 && !m.on ? html`<div class="nn"><div><small>${fmtDates(m.start, m.end)}</small><b class="big">${plural(n, 'day')} to go</b></div></div>` : html`<${NowNext} text=${m.schedule} start=${m.start} />`}</div></div>
    <div class="homein"><${Seg} label="Section" v=${tab} on=${k => go('#/team/' + k)} opts=${T} />${tab === 'countries' ? html`<${Pick} t=${t} l=${l} />` : tab === 'research' ? html`<${Research} />` : tab === 'info' ? html`<${Info} t=${t} />` : html`<${Students} t=${t} l=${l} named=${named} free=${free} />`}</div>`;
}
function Students({ t, l, named, free }) {
  const m = D.mun, msg = () => named.map(({ c, x, u }) => `${u.person}: ${x.n}, ${c.abbr}. Code ${pretty(u.code)}\n${loginLink(u.code)}`).join('\n\n');
  if (!t.ok) return html`<section class="panel hot"><h2>Waiting for the organisers</h2><p>They check every school first. This page opens up by itself once yours is confirmed. Keep your code: <${Code} c=${me().code} /></p></section>`;
  if (!l.length) return html`<${Empty} t=${free ? 'Choose your countries first. Then add a student to each one.' : m.pick === 'organisers' ? 'The organisers hand out the countries. Yours appear here.' : 'You have no countries. Ask the organisers to give you some.'}>${free && html`<a class="btn pri" href="#/team/countries">Choose countries</a>`}<//>`;
  return html`<section><header class="sh"><div><h2>Your students</h2><p class="mute">Type a name and the student gets a login code. Send each one their code.</p></div>${named.length > 0 && html`<div class="row"><${Btn} c="pri" on=${() => copy(msg(), 'All codes copied. Paste them into a message.')}>Copy all codes<//><${Btn} on=${() => { S.creds = { creds: named.map(({ c, u }) => ({ ...u, committee: c.abbr, mun: m.name })) }; draw(); }}>Show code cards<//></div>`}</header>
    <div class="team">${l.map(s => html`<${Student} key=${s.c.id + s.x.n} s=${s} free=${free} />`)}</div></section>${free && l.length < t.size && html`<div><a class="btn" href="#/team/countries"><${Icon} n="plus" />Choose ${plural(t.size - l.length, 'more country', 'more countries')}</a></div>`}`;
}
const ROLL = { p: 'Present', pv: 'Present and voting', a: 'Absent' };
function Student({ s: { c, x, u }, free }) {
  const [v, setV] = useState(u?.person || ''), was = useRef(u?.person || ''), here = u && c.here?.[u.id];
  useEffect(() => { if ((u?.person || '') !== was.current) { was.current = u?.person || ''; setV(was.current); } }, [u?.person]);
  const put = async () => { const n = v.trim(); if (n === was.current || !n) return setV(was.current); if (await act('team.name', { cid: c.id, seat: x.n, person: n }, was.current ? 'Name changed' : 'Code created')) was.current = n; };
  return html`<div class="st"><span class="who"><${Flag} c=${x.k} w=${32} /><span><b>${x.n}</b><small>${c.abbr}${x.o ? ', observer' : ''}${here ? `. ${ROLL[here]}` : ''}</small></span></span>
    <form onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('input').blur(); }}><input aria-label=${`Student for ${x.n}, ${c.abbr}`} placeholder="Student’s name" maxlength="80" autocomplete="off" value=${v} onInput=${e => setV(e.target.value)} onBlur=${put} /></form>${u ? html`<${Code} c=${u.code} />` : html`<span class="mute nocode">No code yet</span>`}
    <${More} t="More">${u && html`<${Btn} c="sm" confirm="The old code stops working" on=${() => act('user.code', { id: u.id })}>Make a new code<//><${Btn} c="sm" confirm="This deletes their login" on=${() => act('team.name', { cid: c.id, seat: x.n, person: '' }, 'Student removed')}>Remove the student<//>`}${free && html`<${Btn} c="sm no" confirm=${u ? 'Their login is deleted too' : 'Give it back'} on=${() => act('team.seat', { cid: c.id, seat: x.n, on: false })}>Give back ${x.n}<//>`}${!u && !free && html`<p class="mute">Ask the organisers to change this country.</p>`}<//></div>`;
}
function Pick({ t, l }) {
  const coms = list('coms').sort((a, b) => a.at - b.at), left = t.size - l.length;
  return html`<section><h2>${left > 0 ? `${plural(left, 'place')} left to choose` : 'All your places are chosen'}</h2><p class="mute">Tap a free place to take it. Tap yours again to give it back. Places with a student in them are changed under Students.</p>
    <${Matrix} coms=${coms} cell=${(c, x) => x.t === t.id ? { t: 'Yours', k: 'mine', on: () => list('users', u => u.cid === c.id && u.name === x.n).length ? go('#/team/students') : act('team.seat', { cid: c.id, seat: x.n, on: false }) } : x.t ? { t: 'Taken', k: 'gone' } : { t: 'Free', k: 'free', on: left > 0 ? () => act('team.seat', { cid: c.id, seat: x.n, on: true }) : null }} />${l.length > 0 && html`<div><a class="btn pri" href="#/team/students">Add your students</a></div>`}</section>`;
}
function Research() {
  const coms = list('coms').sort((a, b) => a.at - b.at), mine = new Set(mySeats().map(s => s.c.id)), show = mine.size ? coms.filter(c => mine.has(c.id)) : coms;
  return html`${show.map(c => { const ds = list('docs', d => d.cid === c.id); return html`<section key=${c.id}><h2>${c.name}</h2>${c.topics.length > 0 && html`<ol class="topics">${c.topics.map(t => html`<li>${t}</li>`)}</ol>`}${ds.map(d => html`<${FileRow} key=${d.id} f=${d.file} title=${d.title} />`)}${!ds.length && html`<p class="mute">The chairs have not uploaded a research report yet.</p>`}</section>`; })}`;
}
function Info({ t }) {
  const m = D.mun;
  return html`<section><h2>Information</h2><dl class="facts"><dt>Dates</dt><dd>${fmtDates(m.start, m.end)}</dd><dt>Place</dt><dd>${[m.venue, m.city].filter(Boolean).join(', ')}</dd><dt>Places asked for</dt><dd>${t.size}</dd><dt>Your code</dt><dd><${Code} c=${me().code} /></dd>${m.closes && m.signup === 'open' && html`<dt>Change countries until</dt><dd>${when(m.closes)}</dd>`}${m.info && html`<dt>Please note</dt><dd class="body">${m.info}</dd>`}${m.help && html`<dt>Questions</dt><dd>${m.help}</dd>`}</dl></section>${m.schedule && html`<section><h2>Schedule</h2><${Schedule} text=${m.schedule} start=${m.start} /></section>`}`;
}
