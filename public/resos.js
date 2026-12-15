// Resolutions are uploaded files. This page handles allied countries, review, amendments and the projector.
import { html, useState, D, list, one, me, isChair, com, name, person, act, toast, upload, when, plural, Icon, Flag, Who, Btn, Seg, Modal, Empty, Field, Tag, PickMany, go } from '/ui.js';
import { DocView } from '/doc.js';
import { NewVote } from '/session.js';

// Amendments that still need a decision. Ones on finished resolutions do not.
export const openAmends = rid => list('amends', a => a.status === 'pending' && (!rid || a.rid === rid) && one('resos', a.rid)?.status === 'approved');
// Where a resolution is on its way to a vote.
export function Steps({ r }) {
  const ok = r.co.filter(x => x.ok).length, s = r.status, at = { draft: 0, changes: 0, submitted: 1, rejected: 1, withdrawn: 0, approved: 2, passed: 4, failed: 4 }[s], T = [s === 'changes' ? 'Changes needed' : ok >= com().cfg.minCo || at > 0 ? 'Ready' : `${ok} of ${com().cfg.minCo} allies`, s === 'rejected' ? 'Rejected' : 'With the chair', 'Approved', s === 'passed' ? 'Passed' : s === 'failed' ? 'Failed' : 'Vote'];
  return html`<ol class="steps">${T.map((t, i) => html`<li class=${(i < at ? 'ok' : i === at ? 'now' : '') + (s === 'failed' && i === 3 || s === 'rejected' && i === 1 ? ' bad' : '')}>${t}</li>`)}</ol>`;
}

export function ResosPage({ id }) {
  const [add, setAdd] = useState(false), ch = isChair(), u = me(), c = com();
  if (id) return html`<${Reso} id=${id} key=${id} />`;
  const all = list('resos').sort((a, b) => b.updated - a.updated), mine = r => r.by === u.id || r.co.some(x => x.uid === u.id), G = ch ? [['To review', r => r.status === 'submitted'], ['Approved', r => r.status === 'approved'], ['Decided', r => ['passed', 'failed'].includes(r.status)], ['Not submitted yet', r => ['draft', 'changes'].includes(r.status)], ['Closed', () => true]] : [['Yours', mine], ['In this committee', () => true]], seen = new Set();
  return html`<div class="head"><h1>Resolutions</h1>${!ch && !u.observer && html`<${Btn} c="pri" on=${() => setAdd(true)}>Upload a resolution<//>`}</div>
    ${c.cfg.due && html`<p class="mute">${c.cfg.due < Date.now() ? 'The deadline was' : 'Due by'} ${when(c.cfg.due)}.</p>`}
    ${!ch && !c.cfg.resos && html`<p class="callout">The chair is not accepting resolutions right now.</p>`}
    ${G.map(([t, f]) => { const l = all.filter(r => !seen.has(r.id) && f(r)); l.forEach(r => seen.add(r.id)); return l.length > 0 && html`<section><h2>${t}</h2><div class="rlist">${l.map(r => { const n = ch ? openAmends(r.id).length : 0; return html`<a href=${'#/resolutions/' + r.id} key=${r.id}><${Flag} c=${person(r.by).country} w=${36} /><div><b>${r.code ? r.code + ': ' : ''}${r.title}</b><small>${name(r.by)}${r.co.length ? `, with ${plural(r.co.filter(x => x.ok).length, 'ally', 'allies')}` : ''}</small></div>${n > 0 && html`<span class="tag">${plural(n, 'amendment')}</span>`}<${Tag} s=${r.status} /></a>`; })}</div></section>`; })}
    ${!all.length && html`<${Empty} t=${ch ? 'No resolutions yet. They appear here when delegates upload them.' : 'No resolutions yet.'} />`}${add && html`<${Form} close=${() => setAdd(false)} />`}`;
}
function Form({ r, close }) {
  const c = com(), [x, setX] = useState({ title: r?.title || '', topic: r?.topic ?? (c.topics.length === 1 ? c.topics[0] : ''), co: r ? r.co.filter(y => y.ok !== false).map(y => y.uid) : [], file: r?.file || null }), [b, setB] = useState(false), up = v => setX(o => ({ ...o, ...v }));
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setB(true); try { up({ file: await upload(f) }); } catch (er) { toast(er.message, 'bad'); } setB(false); };
  return html`<${Modal} title=${r ? 'Edit resolution' : 'Upload a resolution'} close=${close}><form onSubmit=${async e => { e.preventDefault(); if (!x.file) return toast('Attach the resolution file.', 'bad'); const q = await act('reso.save', { id: r?.id, title: x.title, topic: x.topic, co: x.co, file: x.file.id }); if (q) { close(); go('#/resolutions/' + q.id); } }}>
    <div class="drop"><${Icon} n="file" /><div><b>${x.file ? x.file.name : 'Resolution file'}</b><small>PDF or Word (.docx), up to 5 MB</small></div><label class=${'btn' + (x.file ? '' : ' pri') + (b ? ' off' : '')}>${b ? 'Uploading…' : x.file ? 'Replace' : 'Choose file'}<input type="file" hidden disabled=${b} accept=".pdf,.docx" onChange=${pick} /></label></div>
    <${Field} l="Title"><input required maxlength="160" value=${x.title} onInput=${e => up({ title: e.target.value })} /><//>
    ${c.topics.length > 0 && html`<${Field} l="Topic"><select value=${x.topic} onChange=${e => up({ topic: e.target.value })}><option value="">Choose a topic</option>${c.topics.map(t => html`<option value=${t}>${t}</option>`)}</select><//>`}
    <div><b>Allied countries</b> <span class="mute">At least ${c.cfg.minCo}. Each one is asked to agree.</span></div><${PickMany} v=${x.co} on=${co => up({ co })} not=${[r ? r.by : me().id]} /><div class="end"><${Btn} type="submit" c="pri" disabled=${b}>Save<//></div></form><//>`;
}
function Reso({ id }) {
  const r = one('resos', id), ch = isChair(), u = me(), c = com(), [dlg, setDlg] = useState(null), [t, setT] = useState(''), [uids, setU] = useState([]);
  if (!r) return html`<${Empty} t="This resolution is not available to you, or it was deleted."><a class="btn" href="#/resolutions">All resolutions</a><//>`;
  const s = r.status, mine = r.by === u.id, my = r.co.find(x => x.uid === u.id), A = (x, b, ok) => act('reso.act', { id, act: x, ...b }, ok), ams = list('amends', a => a.rid === id).sort((a, b) => a.at - b.at), ok = r.co.filter(x => x.ok).length, edit = mine && ['draft', 'changes'].includes(s), on = c.now.r === id, ask = k => { setT(''); setDlg(k); };
  const send = async e => { e.preventDefault(); if (await A(dlg, dlg === 'fwd-uids' ? { uids } : { text: t })) setDlg(null); };
  const T = { changes: ['Ask for changes', 'What should they change?', 'Send back'], reject: ['Reject this resolution', 'Reason (optional)', 'Reject'], comment: ['Add a comment', 'Comment', 'Add'], 'fwd-uids': ['Forward to delegations', '', 'Forward'] }[dlg];
  return html`<a class="back" href="#/resolutions">All resolutions</a><div class="head"><div><h1>${r.code ? r.code + ': ' : ''}${r.title}</h1>${r.topic && html`<p class="mute">${r.topic}</p>`}</div><${Tag} s=${s} /></div>${(mine || my || ch) && !['withdrawn'].includes(s) && html`<${Steps} r=${r} />`}
    <div class="cols doc"><div><${DocView} f=${r.file} /></div><div>
      ${my?.ok === null && html`<section class="panel hot"><p><b>${name(r.by)}</b> wants your delegation as an allied country.</p><div class="row"><${Btn} c="pri" on=${() => act('reso.co', { id, ok: true })}>Agree<//><${Btn} on=${() => act('reso.co', { id, ok: false })}>Decline<//></div></section>`}
      ${mine && (edit || ['submitted', 'approved', 'withdrawn', 'rejected'].includes(s)) && html`<section class="panel">${edit && html`<p>${ok} of ${c.cfg.minCo} allied countries needed have agreed.</p><${Btn} c="pri" disabled=${ok < c.cfg.minCo} on=${() => act('reso.submit', { id }, 'Submitted to the chair')}>Submit to the chair<//><${Btn} on=${() => setDlg('edit')}>Edit<//>`}${['submitted', 'approved'].includes(s) && html`<${Btn} confirm on=${() => act('reso.withdraw', { id })}>Withdraw<//>`}${['draft', 'withdrawn', 'rejected'].includes(s) && html`<${Btn} c="no" confirm on=${async () => { if (await act('reso.delete', { id })) go('#/resolutions'); }}>Delete<//>`}</section>`}
      ${ch && html`<section class="panel">
        ${s === 'approved' && html`<${Btn} c="pri" on=${() => on ? act('show', {}) : act('show', { r: id }, 'Now on the projector')}>${on ? 'Take off the projector' : 'Show on the projector'}<//><${Btn} on=${() => setDlg('vote')}>Open the vote<//>`}
        ${['submitted', 'draft', 'changes', 'rejected'].includes(s) && html`<${Btn} c=${s === 'submitted' ? 'pri' : ''} on=${() => A('approve')}>Approve<//>`}${['submitted', 'approved'].includes(s) && html`<${Btn} on=${() => ask('changes')}>Ask for changes<//>`}${['passed', 'failed'].includes(s) && html`<${Btn} on=${() => A('reopen')}>Reopen<//>`}
        <details><summary>More</summary><div class="stack"><${Btn} on=${() => A('fwd-org')}>${r.fwd.org ? 'Recall from the organisers' : 'Forward to the organisers'}<//><${Btn} on=${() => { setU(r.fwd.uids); setDlg('fwd-uids'); }}>Forward to delegations<//><${Btn} on=${() => ask('comment')}>Add a comment<//><${Btn} on=${() => setDlg('edit')}>Edit or replace the file<//>${s === 'submitted' && html`<${Btn} c="no" on=${() => ask('reject')}>Reject<//>`}<${Btn} c="no" confirm on=${async () => { if (await act('reso.delete', { id })) go('#/resolutions'); }}>Delete<//></div></details>
        ${(r.fwd.org || r.fwd.uids.length > 0) && html`<p class="mute">Forwarded to ${[r.fwd.org && 'the organisers', ...r.fwd.uids.map(name)].filter(Boolean).join(', ')}.</p>`}</section>`}
      <section class="panel"><h2>Allied countries</h2><${Who} id=${r.by} sub="Main submitter" />${r.co.map(x => html`<${Who} id=${x.uid} sub=${x.ok ? '' : x.ok === false ? 'Declined' : 'Has not answered'} />`)}</section>
      ${(s === 'approved' || ams.length > 0) && html`<section class="panel"><header><h2>Amendments</h2>${!ch && s === 'approved' && !u.observer && html`<${Btn} c="sm" on=${() => setDlg('amend')}>Send one<//>`}</header>${ams.map(a => html`<${Amend} key=${a.id} a=${a} r=${r} />`)}${!ams.length && html`<p class="mute">None yet.</p>`}</section>`}
      ${r.feedback.length > 0 && html`<section class="panel"><h2>Comments</h2>${[...r.feedback].reverse().map(f => html`<blockquote><b>${f.by}</b> <span class="mute">${when(f.at)}</span><br />${f.text}</blockquote>`)}</section>`}
    </div></div>
    ${dlg === 'vote' && html`<${NewVote} rid=${id} close=${() => setDlg(null)} />`}${dlg === 'edit' && html`<${Form} r=${r} close=${() => setDlg(null)} />`}${dlg === 'amend' && html`<${AmendForm} r=${r} close=${() => setDlg(null)} />`}
    ${T && html`<${Modal} title=${T[0]} close=${() => setDlg(null)}><form onSubmit=${send}>${dlg === 'fwd-uids' ? html`<${PickMany} v=${uids} on=${setU} not=${[r.by]} />` : html`<${Field} l=${T[1]} h="The submitter and allied countries will see this."><textarea rows="5" required=${dlg !== 'reject'} value=${t} onInput=${e => setT(e.target.value)}></textarea><//>`}<div class="end"><${Btn} type="submit" c=${dlg === 'reject' ? 'no' : 'pri'}>${T[2]}<//></div></form><//>`}`;
}
export const amTitle = a => `${{ add: 'Add', strike: 'Strike', modify: 'Modify' }[a.type]} clause ${a.where}`;
const AST = { pending: 'Waiting', passed: 'Adopted', failed: 'Failed', rejected: 'Rejected', withdrawn: 'Withdrawn' };
function Amend({ a, r }) {
  const ch = isChair(), [v, setV] = useState(false), on = com().now.a === a.id;
  return html`<article class="pt"><header><${Who} id=${a.by} sub=${amTitle(a)} /><span class=${'tag ' + a.status}>${AST[a.status]}</span></header>${a.t && html`<p class="body">${a.t}</p>`}${a.reason && html`<p class="mute">Reason: ${a.reason}</p>`}
    ${a.status === 'pending' && (ch ? html`<div class="row">${r.status === 'approved' && html`<${Btn} c="sm pri" on=${() => on ? act('show', { r: r.id }) : act('show', { am: a.id })}>${on ? 'Hide' : 'Show on projector'}<//><${Btn} c="sm" on=${() => setV(true)}>Vote<//>`}<${Btn} c="sm" confirm="Adopt without a vote" on=${() => act('amend.act', { id: a.id, act: 'passed' })}>Adopt<//><${Btn} c="sm no" confirm on=${() => act('amend.act', { id: a.id, act: 'rejected' })}>Reject<//></div>` : a.by === me().id && html`<div class="row"><${Btn} c="sm" on=${() => act('amend.withdraw', { id: a.id })}>Withdraw<//></div>`)}${v && html`<${NewVote} aid=${a.id} close=${() => setV(false)} />`}</article>`;
}
function AmendForm({ r, close }) {
  const [x, setX] = useState({ type: 'modify', where: '', t: '', reason: '' }), up = k => e => setX({ ...x, [k]: e.target.value });
  return html`<${Modal} title="Send an amendment" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('amend.send', { rid: r.id, ...x }, 'Sent to the chair')) close(); }}><${Seg} label="Type of amendment" v=${x.type} on=${type => setX({ ...x, type })} opts=${[['modify', 'Modify'], ['add', 'Add'], ['strike', 'Strike']]} /><${Field} l=${x.type === 'add' ? 'New clause number' : 'Clause number'} h="For example 3 or 4b"><input required maxlength="40" value=${x.where} onInput=${up('where')} /><//>${x.type !== 'strike' && html`<${Field} l="New wording"><textarea rows="5" required maxlength="4000" value=${x.t} onInput=${up('t')}></textarea><//>`}<${Field} l="Reason (optional)"><textarea rows="2" maxlength="1000" value=${x.reason} onInput=${up('reason')}></textarea><//><div class="end"><${Btn} type="submit" c="pri">Send to the chair<//></div></form><//>`;
}
