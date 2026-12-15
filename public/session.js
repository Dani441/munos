// Motions, voting, roll call, marking and the projector.
import { html, useState, useEffect, D, list, one, me, isChair, com, name, person, delegates, act, when, plural, byTime, csv, save, go, now as serverNow, Icon, Flag, Who, Btn, Seg, Modal, Empty, Field, More, MOTIONS } from '/ui.js';
import { THRESH, motionVote } from '/rules.js';
import { DocView } from '/doc.js';
import { amTitle } from '/resos.js';
import { NowNext } from '/schedule.js';

/* ---------- motions and votes ---------- */
export function MotionsPage() {
  const ch = isChair(), u = me(), c = com(), vs = list('votes').sort(byTime), v = vs.find(x => x.open), [dlg, setDlg] = useState(null), ms = list('motions'), wait = ms.filter(m => m.status === 'pending').sort((a, b) => MOTIONS[a.k].rank - MOTIONS[b.k].rank || a.at - b.at), done = vs.filter(x => !x.open);
  return html`<div class="head"><h1>Motions</h1>${ch ? !v && html`<${Btn} on=${() => setDlg('vote')}>Ask for a vote<//>` : c.cfg.motions && html`<${Btn} c="pri" on=${() => setDlg('motion')}>Raise a motion<//>`}</div>
    ${v && ch && !onDebate(v) && html`<${LiveVote} v=${v} />`}
    ${wait.map(m => html`<${Motion} key=${m.id} m=${m} />`)}${!wait.length && !(v && ch && !onDebate(v)) && html`<${Empty} t=${ch ? 'No motions are waiting.' : c.cfg.motions ? 'No motions are waiting. You can raise one.' : 'The chair is not taking motions right now.'} />`}
    ${done.length > 0 && html`<${More} t=${`Past votes (${done.length})`}>${done.map(x => html`<details class="past" key=${x.id}><summary><span class=${'tag ' + (x.result.pass ? 'passed' : 'failed')}>${x.result.pass ? 'Passed' : 'Failed'}</span><b>${x.title}</b><${Count} n=${x.result} /></summary><div class="three">${[['for', 'For'], ['against', 'Against'], ['abstain', 'Abstained']].map(([k, t]) => html`<div><h3>${t}</h3>${Object.entries(x.ballots).filter(([, b]) => b === k).map(([id]) => html`<${Who} id=${id} />`)}</div>`)}</div></details>`)}<//>`}
    ${dlg === 'vote' && html`<${Question} close=${() => setDlg(null)} />`}${dlg === 'motion' && html`<${MotionForm} close=${() => setDlg(null)} />`}`;
}
export const onDebate = v => ['reso', 'amend'].includes(v.ref?.t);
const Count = ({ n }) => html`<span class="mute">${n.for} for, ${n.against} against, ${n.abstain} abstaining${n.veto.length ? `. Veto: ${n.veto.map(name).join(', ')}` : ''}</span>`;
function Motion({ m }) {
  const ch = isChair(), u = me(), d = MOTIONS[m.k], th = motionVote(m.k, com().style), A = a => act('motion.act', { id: m.id, act: a }), sec = m.seconds.includes(u.id);
  return html`<article class="pt"><header><${Who} id=${m.from} sub=${when(m.at)} /></header><h3>${d.name}${m.min ? `, ${m.min} min` : ''}${m.per ? `, ${m.per} s each` : ''}</h3>${m.topic && html`<p>Topic: ${m.topic}</p>`}${m.text && html`<p class="body">${m.text}</p>`}<p class="mute">${m.seconds.length ? `Seconded by ${m.seconds.map(name).join(', ')}.` : 'Not seconded yet.'}${ch ? ` ${THRESH[th]}.` : ''}</p>
    <div class="row">${ch ? html`<${Btn} c=${'sm' + (th === 'chair' ? ' pri' : '')} on=${() => A('accepted')}>Accept<//><${Btn} c=${'sm' + (th !== 'chair' ? ' pri' : '')} on=${() => A('vote')}>Put to a vote<//><${Btn} c="sm no" on=${() => A('rejected')}>Reject<//>` : m.from === u.id ? html`<${Btn} c="sm" on=${() => act('motion.withdraw', { id: m.id })}>Withdraw<//>` : html`<${Btn} c=${'sm' + (sec ? ' pri' : '')} on=${() => act('motion.second', { id: m.id })}>${sec ? 'Seconded' : 'Second'}<//>`}</div></article>`;
}
function MotionForm({ close }) {
  const c = com(), ks = Object.keys(MOTIONS).filter(k => MOTIONS[k].s.includes(c.style === 'una' ? 'u' : 't')).sort((a, b) => MOTIONS[a].name.localeCompare(MOTIONS[b].name)), [x, setX] = useState({ k: 'unmod', min: 10, per: 60, topic: '', text: '' }), d = MOTIONS[x.k], f = d.f || [], up = k => e => setX({ ...x, [k]: e.target.value });
  return html`<${Modal} title="Raise a motion" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('motion.send', x, 'Sent to the chair')) close(); }}><${Field} l="Motion" h=${d.about}><select value=${x.k} onChange=${up('k')}>${ks.map(k => html`<option value=${k}>${MOTIONS[k].name}</option>`)}</select><//>${f.length > 0 && html`<div class="inline">${f.includes('total') && html`<${Field} l="Minutes"><input type="number" min="1" max="180" required value=${x.min} onInput=${up('min')} /><//>`}${f.includes('per') && html`<${Field} l="Seconds per speaker"><input type="number" min="10" max="600" required value=${x.per} onInput=${up('per')} /><//>`}${f.includes('topic') && html`<${Field} l="Topic"><input required maxlength="200" value=${x.topic} onInput=${up('topic')} /><//>`}</div>`}<${Field} l="Reason (optional)"><textarea rows="2" maxlength="500" value=${x.text} onInput=${up('text')}></textarea><//><div class="end"><${Btn} type="submit" c="pri">Send to the chair<//></div></form><//>`;
}
// An open vote shows on every page, in one place, until the delegate has voted.
export function VoteBar({ page }) {
  const v = list('votes', x => x.open)[0], u = me(), [again, setAgain] = useState(false); useEffect(() => setAgain(false), [v?.id]); if (!v) return null;
  if (isChair()) { const to = onDebate(v) ? 'resolutions' : 'motions'; return page !== to && html`<div class="vbar"><p>Voting is open: <b>${v.title}</b></p><a class="btn white sm" href=${onDebate(v) ? '#/resolutions/debate' : '#/motions'}>Go to the vote</a></div>`; }
  if (!v.elig.includes(u.id)) return null; const b = v.ballots[u.id], no = v.noAbstain || com().roll[u.id] === 'pv', cast = async x => { if (await act('vote.cast', { id: v.id, v: x })) setAgain(false); };
  if (b && !again) return html`<div class="vbar done"><p>You voted <b>${b === 'abstain' ? 'to abstain' : b}</b> on ${v.title}.</p><button class="btn line sm" onClick=${() => setAgain(true)}>Change</button></div>`;
  return html`<div class="vbar"><p>Vote now: <b>${v.title}</b>${no && !v.noAbstain ? html`<small>You are present and voting, so you cannot abstain.</small>` : ''}</p><div class="ballot"><button class="yes" onClick=${() => cast('for')}>For</button><button class="ag" onClick=${() => cast('against')}>Against</button>${!no && html`<button onClick=${() => cast('abstain')}>Abstain</button>`}</div></div>`;
}
export function LiveVote({ v }) {
  const c = com(), n = { for: 0, against: 0, abstain: 0 }; Object.values(v.ballots).forEach(b => n[b]++); const wait = v.elig.filter(id => !v.ballots[id]).length;
  return html`<section class="live"><p>Voting is open</p><h3>${v.title}</h3><div class="tally"><div><b key=${n.for} class="bump">${n.for}</b>For</div><div><b key=${n.against} class="bump">${n.against}</b>Against</div>${!v.noAbstain && html`<div><b key=${n.abstain} class="bump">${n.abstain}</b>Abstain</div>`}</div><p>${wait ? `${wait} of ${v.elig.length} have not voted.` : 'Everyone has voted.'} ${THRESH[v.threshold]}${v.veto ? ', veto applies' : ''}.</p>
    <${Btn} c="pri wide tall" confirm=${wait ? `${wait} have not voted. Close anyway` : false} on=${() => act('vote.close', { id: v.id })}>Close voting<//>
    <${More} t="Enter votes by hand, or cancel"><div class="rows">${v.elig.map(person).sort((a, b) => a.name.localeCompare(b.name)).map(p => html`<div class="rw" key=${p.id}><${Who} p=${p} /><${Seg} label=${'Vote of ' + p.name} v=${v.ballots[p.id]} on=${x => act('vote.cast', { id: v.id, uid: p.id, v: v.ballots[p.id] === x ? null : x })} opts=${[['for', 'For'], ['against', 'Against'], ...(v.noAbstain || c.roll[p.id] === 'pv' ? [] : [['abstain', 'Abstain']])]} /></div>`)}</div><${Btn} c="no" confirm on=${() => act('vote.close', { id: v.id, cancel: true })}>Cancel this vote<//><//></section>`;
}
function Question({ close }) {
  const [t, setT] = useState(''), [two, setTwo] = useState(false);
  return html`<${Modal} title="Ask for a vote" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('vote.open', { kind: 'procedural', title: t, threshold: two ? 'twothirds' : 'simple' })) close(); }}><p class="mute">For anything other than a resolution, such as which topic to take first.</p><${Field} l="Question"><input required maxlength="200" value=${t} onInput=${e => setT(e.target.value)} /><//><label class="check"><input type="checkbox" checked=${two} onChange=${e => setTwo(e.target.checked)} />Needs two-thirds</label><div class="end"><${Btn} type="submit" c="pri">Open voting<//></div></form><//>`;
}

/* ---------- roll call and marking ---------- */
const CATS = [['speaking', 'Speaking'], ['diplomacy', 'Diplomacy'], ['writing', 'Writing'], ['rules', 'Procedure']];
export function PeoplePage({ tab = 'roll' }) {
  const c = com(), ds = delegates(), here = ds.filter(d => ['p', 'pv'].includes(c.roll[d.id])).length, [note, setNote] = useState(null), [by, setBy] = useState('name'), rs = list('resos'), am = list('amends'), mo = list('motions'), did = id => { const a = rs.filter(r => r.by === id && r.status !== 'draft').length, b = am.filter(x => x.by === id).length, d = mo.filter(x => x.from === id).length; return [a && plural(a, 'resolution'), b && plural(b, 'amendment'), d && plural(d, 'motion')].filter(Boolean).join(', '); }, mk = id => one('marks', id) || { s: {}, note: '' }, sum = id => Object.values(mk(id).s).reduce((a, b) => a + b, 0);
  const exp = () => save(`${c.abbr}-marks.csv`, csv([['Delegation', 'Delegate', 'School', 'Roll', ...CATS.map(x => x[1]), 'Total out of 20', 'Note'], ...ds.map(d => [d.name, d.person, d.school, { p: 'Present', pv: 'Present and voting', a: 'Absent' }[c.roll[d.id]], ...CATS.map(x => mk(d.id).s[x[0]]), sum(d.id), mk(d.id).note])]));
  return html`<div class="head"><h1>Delegates</h1><${Seg} label="Show" v=${tab} on=${t => { location.hash = '#/people/' + t; }} opts=${[['roll', 'Roll call'], ['marks', 'Marking']]} /></div>
    ${!ds.length ? html`<${Empty} t="Nobody has signed up for this committee yet." />` : tab === 'roll' ? html`<div class="head"><p><b>${here} of ${ds.length}</b> present${here ? `. Simple majority ${Math.floor(here / 2) + 1}, two-thirds ${Math.ceil(here * 2 / 3)}` : ''}</p><div class="row"><${Btn} c="sm" on=${() => act('roll', { all: true, v: 'p' })}>Mark all present<//><${Btn} c="sm" confirm on=${() => act('roll', { all: true })}>Clear<//></div></div>
      <div class="rows">${ds.map(d => html`<div class="rw" key=${d.id}><button class="plain" onClick=${() => setNote(d.id)}><${Who} p=${d} sub=${d.person} /></button><${Seg} label=${'Roll call for ' + d.name} v=${c.roll[d.id]} on=${v => act('roll', { uid: d.id, v: c.roll[d.id] === v ? null : v })} opts=${[['p', 'Present'], ['pv', 'Present and voting'], ['a', 'Absent']]} /></div>`)}</div>`
    : html`<div class="head"><p class="mute">Marks out of 5. Only chairs and organisers see them.</p><div class="row"><${Seg} label="Sort by" v=${by} on=${setBy} opts=${[['name', 'A to Z'], ['total', 'Highest first']]} /><${Btn} c="sm" on=${exp}>Download<//></div></div><div class="marks"><div class="mh"><span>Delegation</span>${CATS.map(x => html`<span>${x[1]}</span>`)}<span>Total</span><span></span></div>${[...ds].sort((a, b) => by === 'total' ? sum(b.id) - sum(a.id) : 0).map(d => { const m = mk(d.id); return html`<div class="mr" key=${d.id}><${Who} p=${d} sub=${[d.person, did(d.id)].filter(Boolean).join('. ')} />${CATS.map(([k, t]) => html`<label><span>${t}</span><select aria-label=${`${t} for ${d.name}`} value=${m.s[k] ?? ''} onChange=${e => act('mark', { uid: d.id, k, v: e.target.value === '' ? null : +e.target.value })}><option value="">–</option>${[0, 1, 2, 3, 4, 5].map(n => html`<option value=${n}>${n}</option>`)}</select></label>`)}<b>${sum(d.id)}</b><button class=${'btn sm' + (m.note ? ' pri' : '')} onClick=${() => setNote(d.id)}>Note</button></div>`; })}</div>`}
    ${note && html`<${Person} id=${note} text=${mk(note).note} close=${() => setNote(null)} />`}`;
}
function Person({ id, text, close }) {
  const [t, setT] = useState(text), p = person(id), off = com().muted.includes(id);
  return html`<${Modal} title=${p.name} close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('mark', { uid: id, note: t })) close(); }}>${p.person && html`<p><b>${p.person}</b>, ${p.school}<br /><span class="mute">Username: ${p.username}</span></p>`}<${Field} l="Private note" h="Only chairs and organisers see this."><textarea rows="4" maxlength="2000" value=${t} onInput=${e => setT(e.target.value)}></textarea><//><div class="end"><a class="btn" href=${'#/notes/' + id}>Write to them</a><${Btn} type="submit" c="pri">Save<//></div></form><${More}><${Btn} on=${() => act('note.mute', { uid: id, on: !off })}>${off ? 'Let them send notes again' : 'Stop them sending notes'}<//><${Btn} confirm="Their old password stops working" on=${async () => { if (await act('user.reset', { id })) close(); }}>Make a new password<//><//><//>`;
}

/* ---------- projector: the current resolution ---------- */
const useTick = () => { const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f(x => x + 1), 5000); return () => clearInterval(t); }, []); };
function now() { const c = com(), last = list('votes', x => !x.open).sort((x, y) => y.closed - x.closed)[0]; return { c, r: c.now.r && one('resos', c.now.r), a: c.now.a && one('amends', c.now.a), v: list('votes', x => x.open)[0], done: last && serverNow() - last.closed < 60000 ? last : null }; }
const voted = v => v.count ?? Object.keys(v.ballots).length;
function Side({ ballot }) {
  const { r, a, v, done } = now(), ad = r ? list('amends', x => x.rid === r.id && x.status === 'passed') : [];
  return html`${v && html`<section><p>Voting is open</p><h2>${v.title}</h2>${!ballot && html`<strong>${voted(v)} of ${v.elig.length}</strong>`}</section>`}${!v && done && html`<section><p>${done.title}</p><strong>${done.result.pass ? 'Passed' : 'Failed'}</strong><p>${done.result.for} for, ${done.result.against} against, ${done.result.abstain} abstaining</p></section>`}
    ${a && html`<section><p>Amendment by ${name(a.by)}</p><h2>${amTitle(a)}</h2><p class="body">${a.t}</p></section>`}${r && html`<section><p>Main submitter</p><${Who} id=${r.by} w=${34} /></section>${r.co.length > 0 && html`<section><p>Allied countries</p>${r.co.map(x => html`<${Who} id=${x.uid} w=${26} />`)}</section>`}`}${ad.length > 0 && html`<section><p>Adopted amendments</p>${ad.map(x => html`<div><b>${amTitle(x)}</b>${x.t && html`<p class="body">${x.t}</p>`}</div>`)}</section>`}`;
}
// Delegates follow the debate here. Chairs control it under Resolutions, Debate.
export function ProjectorPage() {
  useTick(); const { c, r } = now();
  return html`<div class="head"><h1>Projector</h1>${r && html`<a class="btn" href=${'#/screen/' + c.id} target="_blank"><${Icon} n="screen" />Full screen</a>`}</div>
    ${r ? html`<div class="proj"><header>${r.code}: ${r.title}</header><div><${DocView} f=${r.file} key=${r.file.id} /></div><aside><${Side} ballot /></aside></div>` : html`<${Empty} t="Nothing is being debated right now. The resolution appears here as soon as the chair starts." />`}`;
}
export function Screen() {
  useTick(); const { c, r, v, done } = now(), [z, setZ] = useState(1);
  return html`<div class="screen"><header><b>${r ? `${r.code}: ${r.title}` : c.name}</b><div class="row">${r && html`<button class="btn line" aria-label="Smaller" onClick=${() => setZ(Math.max(.5, z - .15))}>A−</button><button class="btn line" aria-label="Larger" onClick=${() => setZ(Math.min(1.6, z + .15))}>A+</button>`}<button class="btn line" onClick=${() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()}>Full screen</button></div></header>
    ${r ? html`<main><div class="paper"><div style=${`width:${Math.round(z * 100)}%;font-size:${z}em`}><${DocView} f=${r.file} key=${r.file.id} /></div></div><aside><${Side} /></aside></main>` : html`<main class="idle"><div><h1>${D.mun.name}</h1><p>${c.name}</p>${D.mun.schedule && html`<${NowNext} text=${D.mun.schedule} start=${D.mun.start} />`}${(v || done) && html`<${Side} />`}</div></main>`}</div>`;
}
