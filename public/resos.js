// Resolutions are uploaded files. This page handles allied countries, review, amendments and the projector.
import { html, useState, D, list, one, me, isChair, com, name, person, act, toast, upload, when, plural, Icon, Flag, Who, Btn, Seg, Modal, Empty, Field, Form, Tag, PickMany, More, go, now } from '/ui.js';
import { DocView, PrintBtn } from '/doc.js';
import { ChairResos } from '/chair.js';

// Amendments that still need a decision. Ones on finished resolutions do not.
export const openAmends = rid => list('amends', a => a.status === 'pending' && (!rid || a.rid === rid) && one('resos', a.rid)?.status === 'approved');
// Why a delegate cannot hand in a new resolution right now, or nothing if they can. The server checks the same.
export const shut = () => { const g = com().cfg; return !D.mun.on ? 'You can upload resolutions once the organiser starts the MUN.' : !g.resos ? 'The chair is not accepting resolutions right now.' : g.due && g.due <= now() ? `The deadline was ${when(g.due)}. Ask the chair if you need more time.` : ''; };
// Where a resolution is on its way to a vote.
export function Steps({ r }) {
  const ok = r.co.filter(x => x.ok).length, s = r.status, at = { draft: 0, changes: 0, submitted: 1, rejected: 1, withdrawn: 0, approved: 2, passed: 4, failed: 4 }[s], T = [s === 'changes' ? 'Changes needed' : ok >= com().cfg.minCo || at > 0 ? 'Ready' : `${ok} of ${com().cfg.minCo} allies`, s === 'rejected' ? 'Rejected' : 'With the chair', 'Approved', s === 'passed' ? 'Passed' : s === 'failed' ? 'Failed' : 'Vote'];
  return html`<ol class="steps">${T.map((t, i) => html`<li class=${(i < at ? 'ok' : i === at ? 'now' : '') + (s === 'failed' && i === 3 || s === 'rejected' && i === 1 ? ' bad' : '')}>${t}</li>`)}</ol>`;
}

export const Adopted = ({ rid }) => { const l = list('amends', a => a.rid === rid && a.status === 'passed'); return l.length > 0 && html`<div class="ams"><h3>Adopted amendments</h3>${l.map(a => html`<div class="am"><div><b>${amTitle(a)}</b>${a.t && html`<p class="body">${a.t}</p>`}<small>${name(a.by)}</small></div></div>`)}</div>`; };
export function ResosPage({ tab, id }) {
  return isChair() ? html`<${ChairResos} tab=${tab} id=${id} />` : tab ? html`<${Reso} id=${tab} key=${tab} />` : html`<${Mine} />`;
}
function Mine() {
  const [add, setAdd] = useState(false), u = me(), c = com(), all = list('resos').sort((a, b) => b.updated - a.updated), mine = all.filter(r => r.by === u.id), rest = all.filter(r => r.by !== u.id);
  const row = r => html`<a href=${'#/resolutions/' + r.id} key=${r.id}><${Flag} c=${person(r.by).country} w=${36} /><div><b>${r.code ? r.code + ': ' : ''}${r.title}</b><small>${name(r.by)}${r.co.some(x => x.uid === u.id && x.ok) ? ', you are an ally' : ''}</small></div>${r.co.some(x => x.uid === u.id && x.ok === null) ? html`<span class="tag submitted">Needs your answer</span>` : html`<${Tag} s=${r.status} />`}</a>`;
  return html`<div class="head"><h1>Resolutions</h1>${!u.observer && !shut() && html`<${Btn} c="pri" on=${() => setAdd(true)}>Upload a resolution<//>`}</div>
    ${!u.observer && (shut() ? html`<p class="callout">${shut()}</p>` : c.cfg.due && html`<p class="mute">Due by ${when(c.cfg.due)}.</p>`)}
    ${mine.map(r => html`<a class="mycard" href=${'#/resolutions/' + r.id} key=${r.id}><b>${r.title}</b><${Steps} r=${r} /></a>`)}
    ${rest.length > 0 && html`<section>${mine.length > 0 && html`<h2>Others</h2>`}<div class="rlist">${rest.map(row)}</div></section>`}${!all.length && D.mun.on && html`<${Empty} t=${u.observer || shut() ? 'No resolutions yet.' : 'No resolutions yet. Upload yours as a PDF or Word file.'} />`}${add && html`<${Edit} close=${() => setAdd(false)} />`}`;
}
function Edit({ r, close }) {
  const c = com(), [x, setX] = useState({ title: r?.title || '', topic: r?.topic ?? (c.topics.length === 1 ? c.topics[0] : ''), co: r ? r.co.filter(y => y.ok !== false).map(y => y.uid) : [], file: r?.file || null }), [b, setB] = useState(false), no = r ? '' : shut(), up = v => setX(o => ({ ...o, ...v }));
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setB(true); try { up({ file: await upload(f) }); } catch (er) { toast(er.message, 'bad'); } setB(false); };
  return html`<${Modal} title=${r ? 'Edit resolution' : 'Upload a resolution'} close=${close}>${no && html`<p class="warn">${no}</p>`}<${Form} on=${async () => { if (!x.file) return toast('Attach the resolution file.', 'bad'); const q = await act('reso.save', { id: r?.id, title: x.title, topic: x.topic, co: x.co, file: x.file.id }); if (q) { close(); go('#/resolutions/' + q.id); } }}>
    <div class="drop"><${Icon} n="file" /><div><b>${x.file ? x.file.name : 'Resolution file'}</b><small>PDF or Word (.docx), up to 10 MB</small></div><label class=${'btn' + (x.file ? '' : ' pri') + (b ? ' off' : '')}>${b ? 'Uploading…' : x.file ? 'Replace' : 'Choose file'}<input type="file" hidden disabled=${b} accept=".pdf,.docx" onChange=${pick} /></label></div>
    <${Field} l="Title"><input required maxlength="160" value=${x.title} onInput=${e => up({ title: e.target.value })} /><//>
    ${c.topics.length > 0 && html`<${Field} l="Topic"><select value=${x.topic} onChange=${e => up({ topic: e.target.value })}><option value="">Choose a topic</option>${c.topics.map(t => html`<option value=${t}>${t}</option>`)}</select><//>`}
    <div><b>Allied countries</b> <span class="mute">At least ${c.cfg.minCo}. Each one is asked to agree.</span></div><${PickMany} v=${x.co} on=${co => up({ co })} not=${[r ? r.by : me().id]} /><div class="end"><${Btn} type="submit" c="pri" disabled=${b || !!no}>Save<//></div><//><//>`;
}
function Reso({ id }) {
  const r = one('resos', id), u = me(), c = com(), [dlg, setDlg] = useState(null);
  if (!r) return html`<${Empty} t="This resolution is not available to you, or it was deleted."><a class="btn" href="#/resolutions">All resolutions</a><//>`;
  const s = r.status, mine = r.by === u.id, my = r.co.find(x => x.uid === u.id), ams = list('amends', a => a.rid === id && a.by === u.id && a.status !== 'passed').sort((a, b) => a.at - b.at), ok = r.co.filter(x => x.ok).length, edit = mine && ['draft', 'changes'].includes(s), need = c.cfg.minCo - ok, late = s === 'draft' ? shut() : '', note = r.feedback.at(-1);
  return html`<a class="back" href="#/resolutions">All resolutions</a><section class="work"><header><div><h2>${r.code ? r.code + ': ' : ''}${r.title}</h2>${r.topic && html`<p class="mute">${r.topic}</p>`}</div>${!mine && html`<${Tag} s=${s} />`}</header>${mine && !['withdrawn'].includes(s) && html`<${Steps} r=${r} />`}
    <div class="cols doc"><${DocView} f=${r.file} /><aside>
      ${my?.ok === null && html`<div class="panel hot"><p><b>${name(r.by)}</b> wants you as an allied country.</p><${Btn} c="pri wide" on=${() => act('reso.co', { id, ok: true })}>Agree<//><${Btn} c="wide" on=${() => act('reso.co', { id, ok: false })}>Decline<//></div>`}
      ${s === 'changes' && mine && note && html`<blockquote><b>${note.by} asked for changes</b><br />${note.text}</blockquote>`}
      ${edit && html`<${Btn} c="pri wide tall" disabled=${need > 0 || !!late} on=${() => act('reso.submit', { id }, 'Submitted to the chair')}>Submit to the chair<//>${late && html`<p class="mute">${late}</p>`}${need > 0 && html`<p class="mute">${plural(need, 'more allied country has', 'more allied countries have')} to agree first.</p>`}<${Btn} c="wide" on=${() => setDlg('edit')}>Change file or allies<//>`}
      ${s === 'approved' && !u.observer && !c.cfg.amends && html`<p class="mute">The chair is not accepting amendments right now.</p>`}${s === 'approved' && !u.observer && c.cfg.amends && html`<${Btn} c=${'wide' + (mine ? '' : ' pri')} on=${() => setDlg('amend')}>Send an amendment<//>`}
      <div class="allies"><h3>Allied countries</h3><${Who} id=${r.by} sub="Main submitter" />${r.co.map(x => html`<${Who} id=${x.uid} sub=${x.ok ? '' : x.ok === false ? 'Declined' : 'Has not answered'} />`)}</div>
      ${ams.length > 0 && html`<div class="ams"><h3>Your amendments</h3>${ams.map(a => html`<div class="am" key=${a.id}><div><b>${amTitle(a)}</b><p class="mute">${AST[a.status]}</p>${a.status === 'pending' && html`<${Btn} c="sm" on=${() => act('amend.withdraw', { id: a.id })}>Withdraw<//>`}</div></div>`)}</div>`}<${Adopted} rid=${id} />
      <${More}><${PrintBtn} f=${r.file} title=${r.title} />${mine && ['submitted', 'changes', 'approved'].includes(s) && html`<${Btn} confirm on=${() => act('reso.withdraw', { id })}>Withdraw it<//>`}${mine && ['draft', 'changes', 'withdrawn', 'rejected'].includes(s) && html`<${Btn} c="no" confirm on=${async () => { if (await act('reso.delete', { id })) go('#/resolutions'); }}>Delete it<//>`}<//>
    </aside></div></section>${dlg === 'edit' && html`<${Edit} r=${r} close=${() => setDlg(null)} />`}${dlg === 'amend' && html`<${AmendForm} r=${r} close=${() => setDlg(null)} />`}`;
}
export const amTitle = a => `${{ add: 'Add', strike: 'Strike', modify: 'Modify' }[a.type]} clause ${a.where}`;
const AST = { pending: 'Waiting', passed: 'Adopted', failed: 'Failed', rejected: 'Rejected', withdrawn: 'Withdrawn' };
function AmendForm({ r, close }) {
  const [x, setX] = useState({ type: 'modify', where: '', t: '', reason: '' }), up = k => e => setX({ ...x, [k]: e.target.value });
  return html`<${Modal} title="Send an amendment" close=${close}><${Form} on=${async () => { if (await act('amend.send', { rid: r.id, ...x }, 'Sent to the chair')) close(); }}><${Seg} label="Type of amendment" v=${x.type} on=${type => setX({ ...x, type })} opts=${[['modify', 'Modify'], ['add', 'Add'], ['strike', 'Strike']]} /><${Field} l=${x.type === 'add' ? 'New clause number' : 'Clause number'} h="For example 3 or 4b"><input required maxlength="40" value=${x.where} onInput=${up('where')} /><//>${x.type !== 'strike' && html`<${Field} l="New wording"><textarea rows="5" required maxlength="4000" value=${x.t} onInput=${up('t')}></textarea><//>`}<${Field} l="Reason (optional)"><textarea rows="2" maxlength="1000" value=${x.reason} onInput=${up('reason')}></textarea><//><div class="end"><${Btn} type="submit" c="pri">Send to the chair<//></div><//><//>`;
}
