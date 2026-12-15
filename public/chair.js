// How a chair handles resolutions: 1 Review, 2 Debate, 3 Results. Each step shows one thing at a time.
import { html, useState, list, one, com, name, act, when, plural, Icon, Who, Btn, Modal, Empty, Field, Tag, Seg, PickMany, More, go } from '/ui.js';
import { DocView, PrintBtn } from '/doc.js';
import { LiveVote } from '/session.js';
import { openAmends, amTitle, Adopted } from '/resos.js';

const STEPS = [['review', 'Review'], ['debate', 'Debate'], ['results', 'Results']];
export function ChairResos({ tab, id }) {
  const wait = list('resos', r => r.status === 'submitted').sort((a, b) => a.updated - b.updated), ready = list('resos', r => r.status === 'approved');
  if (tab && !STEPS.some(s => s[0] === tab)) { const r = one('resos', tab); id = tab; tab = r?.status === 'submitted' ? 'review' : r?.status === 'approved' ? 'debate' : 'results'; }
  tab ||= com().now.r || !wait.length && ready.length ? 'debate' : 'review'; const n = { review: wait.length, debate: ready.length };
  return html`<h1>Resolutions</h1><nav class="flow" aria-label="Steps">${STEPS.map(([k, t], i) => html`<a href=${'#/resolutions/' + k} aria-current=${k === tab ? 'step' : undefined}><b>${i + 1}</b><span>${t}<small>${{ review: n.review ? plural(n.review, 'waiting', 'waiting') : 'Nothing waiting', debate: n.debate ? plural(n.debate, 'ready', 'ready') : 'None ready', results: 'Decided' }[k]}</small></span></a>`)}</nav>
    ${tab === 'review' ? html`<${Review} wait=${wait} id=${id} />` : tab === 'debate' ? html`<${Debate} ready=${ready} />` : html`<${Results} id=${id} />`}`;
}
const Allies = ({ r }) => html`<div class="allies"><${Who} id=${r.by} sub="Main submitter" /><p class="mute">With ${r.co.filter(x => x.ok).map(x => name(x.uid)).join(', ') || 'no allies yet'}</p></div>`;

/* ---------- 1 Review ---------- */
function Review({ wait, id }) {
  const [at, setAt] = useState(0), found = wait.findIndex(r => r.id === id), [seen, setSeen] = useState(false), i = Math.min(!seen && found >= 0 ? found : at, wait.length - 1), r = wait[i], [back, setBack] = useState(false), [t, setT] = useState(''), [dlg, setDlg] = useState(false), drafts = list('resos', x => ['draft', 'changes'].includes(x.status)), A = (a, b, ok) => act('reso.act', { id: r.id, act: a, ...b }, ok), step = n => { setSeen(true); setAt(n); setBack(false); };
  if (!r) return html`<${Empty} t=${drafts.length ? `Nothing to review. Delegates are still working on ${plural(drafts.length, 'resolution')}.` : 'Nothing to review. Resolutions appear here when delegates submit them.'} />`;
  return html`<section class="work" key=${r.id}><header><div><h2>${r.title}</h2>${r.topic && html`<p class="mute">${r.topic}</p>`}</div>${wait.length > 1 && html`<div class="pager"><button class="btn icon sm" aria-label="Previous" disabled=${!i} onClick=${() => step(i - 1)}><${Icon} n="left" s=${16} /></button>${i + 1} of ${wait.length}<button class="btn icon sm" aria-label="Next" disabled=${i === wait.length - 1} onClick=${() => step(i + 1)}><${Icon} n="right" s=${16} /></button></div>`}</header>
    <div class="cols doc"><${DocView} f=${r.file} /><aside><${Allies} r=${r} />
      ${back ? html`<form onSubmit=${async e => { e.preventDefault(); if (await A('changes', { text: t }, 'Sent back')) { setT(''); setBack(false); } }}><${Field} l="What should they change?"><textarea rows="5" required autofocus value=${t} onInput=${e => setT(e.target.value)}></textarea><//><${Btn} type="submit" c="pri wide">Send back<//><button type="button" class="btn wide" onClick=${() => setBack(false)}>Cancel</button></form>`
      : html`<${Btn} c="pri wide tall" on=${() => A('approve', {}, 'Approved. It is ready for debate.')}>Approve<//><${Btn} c="wide tall" on=${() => setBack(true)}>Send back for changes<//>
        <${More}><${Btn} on=${() => A('fwd-org', {}, r.fwd.org ? 'Taken back' : 'Sent to the organisers')}>${r.fwd.org ? 'Take back from the organisers' : 'Ask the organisers to check it'}<//><${Btn} on=${() => setDlg(true)}>Forward to delegations<//><${PrintBtn} f=${r.file} title=${r.title} /><${Btn} c="no" confirm on=${() => A('reject', {}, 'Rejected')}>Reject completely<//><//>`}
      ${r.fwd.org && html`<p class="callout">The organisers are checking this one.</p>`}</aside></div>${dlg && html`<${Forward} r=${r} close=${() => setDlg(false)} />`}</section>`;
}
function Forward({ r, close }) { const [v, setV] = useState(r.fwd.uids); return html`<${Modal} title="Forward to delegations" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('reso.act', { id: r.id, act: 'fwd-uids', uids: v }, 'Forwarded')) close(); }}><p>They can read it before it is approved.</p><${PickMany} v=${v} on=${setV} not=${[r.by]} /><div class="end"><${Btn} type="submit" c="pri">Forward<//></div></form><//>`; }

/* ---------- 2 Debate ---------- */
const Proj = () => html`<a class="btn" href=${'#/screen/' + com().id} target="_blank"><${Icon} n="screen" />Open projector</a>`;
function Debate({ ready }) {
  const c = com(), r = c.now.r && one('resos', c.now.r), [two, setTwo] = useState(false), [noA, setNoA] = useState(false);
  if (!r) return ready.length ? html`<section><header class="sh"><h2>Choose what to debate</h2><${Proj} /></header><div class="pickr">${ready.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })).map(x => html`<div key=${x.id}><div><b>${x.code}: ${x.title}</b><small>${name(x.by)}${openAmends(x.id).length ? `, ${plural(openAmends(x.id).length, 'amendment')} waiting` : ''}</small></div><${Btn} c="pri" on=${() => act('show', { r: x.id })}>Start debate<//></div>`)}</div></section>` : html`<${Empty} t="Nothing is ready for debate. Approve a resolution in step 1 first." />`;
  const ams = openAmends(r.id).sort((a, b) => a.at - b.at), v = list('votes', x => x.open)[0], mine = v && ['reso', 'amend'].includes(v.ref?.t), over = r.status !== 'approved', stop = async () => { if (ready.length) go('#/resolutions/debate'); await act('show', {}); }, vote = b => act('vote.open', { kind: 'substantive', threshold: two ? 'twothirds' : 'simple', noAbstain: noA, ...b });
  return html`<section class="work"><header><div><h2>${r.code}: ${r.title}</h2><p class="mute">Everyone sees this on the projector now.</p></div><div class="row"><${Proj} />${!over && !mine && html`<${Btn} on=${stop}>Stop debate<//>`}</div></header>
    <div class="cols doc"><${DocView} f=${r.file} /><aside>
      ${mine ? html`<${LiveVote} v=${v} />` : over ? html`<div class=${'verdict ' + r.status}><b>${r.status === 'passed' ? 'Passed' : 'Failed'}</b><${Btn} c="white wide" on=${stop}>Choose the next resolution<//></div>`
      : html`<${Allies} r=${r} /><${Btn} c="pri wide tall" disabled=${!!v} on=${() => vote({ rid: r.id })}>Vote on the resolution<//>${v && html`<p class="mute">Close the vote that is open under Motions first.</p>`}
        <${More} t="Vote options and printing"><label class="check"><input type="checkbox" checked=${two} onChange=${e => setTwo(e.target.checked)} />Needs two-thirds</label><label class="check"><input type="checkbox" checked=${noA} onChange=${e => setNoA(e.target.checked)} />No abstentions</label><${PrintBtn} f=${r.file} title=${r.title} /><//>
        <div class="ams"><h3>Amendments</h3>${ams.length ? html`<p class="mute">Tap one to put it on the projector.</p>${ams.map(a => { const on = c.now.a === a.id; return html`<div class=${'am' + (on ? ' on' : '')} key=${a.id}><button aria-expanded=${on} onClick=${() => act('show', on ? { r: r.id } : { am: a.id })}><b>${amTitle(a)}</b><small>${name(a.by)}</small></button>${on && html`<div>${a.t && html`<p class="body">${a.t}</p>`}${a.reason && html`<p class="mute">Reason: ${a.reason}</p>`}<${Btn} c="pri wide" disabled=${!!v} on=${() => vote({ aid: a.id })}>Vote on it<//><div class="row"><${Btn} c="sm" confirm="Adopt without a vote" on=${() => act('amend.act', { id: a.id, act: 'passed' }, 'Adopted')}>Adopt<//><${Btn} c="sm no" confirm on=${() => act('amend.act', { id: a.id, act: 'rejected' }, 'Rejected')}>Reject<//></div></div>`}</div>`; })}` : html`<p class="mute">None waiting. New ones appear here.</p>`}</div>`}
      <${Adopted} rid=${r.id} /></aside></div></section>`;
}

/* ---------- 3 Results ---------- */
function Results({ id }) {
  const r = id && one('resos', id), rs = list('resos', x => ['passed', 'failed', 'rejected', 'withdrawn', 'changes'].includes(x.status)).sort((a, b) => b.updated - a.updated);
  if (r) return html`<section class="work"><a class="back" href="#/resolutions/results">All results</a><header><div><h2>${r.code ? r.code + ': ' : ''}${r.title}</h2></div><${Tag} s=${r.status} /></header><div class="cols doc"><${DocView} f=${r.file} /><aside><${Allies} r=${r} /><${Adopted} rid=${r.id} />${['passed', 'failed', 'rejected', 'changes'].includes(r.status) && html`<${Btn} c="wide" confirm="Send it back to Debate" on=${async () => { if (await act('reso.act', { id: r.id, act: 'reopen' })) go('#/resolutions/debate'); }}>Reopen<//>`}<${PrintBtn} c="wide" f=${r.file} title=${r.title} /><${Btn} c="no wide" confirm on=${async () => { if (await act('reso.delete', { id: r.id })) go('#/resolutions/results'); }}>Delete<//></aside></div></section>`;
  return rs.length ? html`<div class="rlist">${rs.map(x => html`<a href=${'#/resolutions/' + x.id} key=${x.id}><div><b>${x.code ? x.code + ': ' : ''}${x.title}</b><small>${name(x.by)}, ${when(x.updated)}</small></div><${Tag} s=${x.status} /></a>`)}</div>` : html`<${Empty} t="Nothing has been decided yet." />`;
}
