// Resolutions: list, document view, editor, amendments.
import { html, useState, useEffect, useRef, D, list, one, me, isChair, com, name, person, act, toast, upload, when, kb, plural, Icon, Flag, Who, Btn, Seg, Modal, Empty, Field, Tag, PickDel, PickMany, delegates, go } from '/ui.js';
import { PRE, OPS } from '/rules.js';
import { NewVote } from '/floor.js';

const roman = n => ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'][n] || n + 1;
// Clause text: first lines are the clause, "- " starts a sub-clause, "-- " a sub-sub-clause.
function split(t) { const o = { head: '', subs: [] }; for (const l of t.split('\n')) { const s = l.trim(); if (!s) continue; if (s.startsWith('-- ') && o.subs.length) o.subs.at(-1).subs.push(s.slice(3)); else if (/^--? /.test(s)) o.subs.push({ t: s.replace(/^--? /, ''), subs: [] }); else if (o.subs.length) o.subs.at(-1).t += ' ' + s; else o.head += (o.head ? ' ' : '') + s; } return o; }
const bare = s => s.replace(/[\s,;:.]+$/, '');
function Clause({ c, end, op }) {
  const x = split(c.t || ''), n = x.subs.length;
  return html`${op ? html`<u>${c.p}</u>` : html`<i>${c.p}</i>`} ${bare(x.head)}${n ? ':' : end}${n > 0 && html`<ol class="la">${x.subs.map((s, i) => html`<li>${bare(s.t)}${s.subs.length ? ':' : i === n - 1 ? end : ','}${s.subs.length > 0 && html`<ol class="lr">${s.subs.map((y, j) => html`<li>${bare(y)}${i === n - 1 && j === s.subs.length - 1 ? end : ','}</li>`)}</ol>`}</li>`)}</ol>`}`;
}
export function Sheet({ r, hot }) {
  const c = com(), co = r.co.filter(x => x.ok !== false).map(x => name(x.uid)).sort();
  return html`<article class="sheet"><header>${r.code && html`<p class="code">${r.code}</p>`}<dl><dt>Forum</dt><dd>${c.name}</dd>${r.topic && html`<dt>Question of</dt><dd>${r.topic}</dd>`}<dt>Main submitter</dt><dd>${name(r.by)}</dd><dt>Co-submitters</dt><dd>${co.length ? co.join(', ') : 'None yet'}</dd></dl><h1>${r.title || 'Untitled resolution'}</h1></header>
    ${(r.pre.length > 0 || r.op.length > 0) && html`<p class="org">The ${c.name.replace(/^the /i, '')},</p>`}
    ${r.pre.map(x => html`<p class="pre" key=${x.id}><${Clause} c=${x} end="," /></p>`)}
    ${r.op.length > 0 && html`<ol class="ops">${r.op.map((x, i) => html`<li key=${x.id} class=${(hot === x.id ? 'hot ' : '') + (x.am ? 'am' : '')}><${Clause} c=${x} op end=${i === r.op.length - 1 ? '.' : ';'} />${x.am && html`<small class="amd">Amended</small>`}</li>`)}</ol>`}
    ${!r.op.length && !r.file && html`<p class="org">No clauses yet.</p>`}</article>`;
}
function FileBox({ f }) {
  const [t, setT] = useState(null);
  return html`<div class="filebox"><${Icon} n="file" /><div><b>${f.name}</b><small>${kb(f.size)}</small></div><a class="btn sm" href=${'/api/file/' + f.id} target="_blank">${f.type === 'pdf' ? 'Open' : 'Download'}</a>${f.text && html`<button class="btn sm" onClick=${async () => setT(t === null ? (await fetch('/api/filetext/' + f.id).then(r => r.json()).catch(() => ({ text: 'The text could not be loaded.' }))).text : null)}>${t === null ? 'Read here' : 'Hide text'}</button>`}${t !== null && html`<pre>${t}</pre>`}</div>`;
}
export { FileBox };

export function ResosPage({ id, sub }) {
  if (sub === 'edit' || id === 'new') return html`<${Editor} key="ed" id=${id} />`;
  if (id) return html`<${ResoPage} id=${id} key=${id} />`;
  const ch = isChair(), u = me(), all = list('resos').sort((a, b) => b.updated - a.updated), G = ch ? [['Needs your review', r => r.status === 'submitted'], ['On the floor', r => r.status === 'floor'], ['Under review', r => ['review', 'changes'].includes(r.status)], ['Approved, waiting for debate', r => r.status === 'approved'], ['Decided', r => ['passed', 'failed', 'tabled'].includes(r.status)], ['Being drafted', r => r.status === 'draft'], ['Closed', r => ['rejected', 'withdrawn'].includes(r.status)]]
    : [['On the floor', r => r.status === 'floor'], ['Waiting for your answer', r => r.co.some(x => x.uid === u.id && x.ok === null)], ['Your resolutions', r => r.by === u.id], ['You co-submitted', r => r.co.some(x => x.uid === u.id && x.ok)], ['In this committee', () => true]];
  const seen = new Set(), c = com();
  return html`<div class="head"><h1>Resolutions</h1>${ch ? html`<${Btn} on=${() => act('cfg', { resos: !c.cfg.resos })}>${c.cfg.resos ? 'Stop accepting resolutions' : 'Accept resolutions'}<//>` : html`<a class="btn pri" href="#/resolutions/new"><${Icon} n="plus" />New resolution</a>`}</div>
    ${!c.cfg.resos && !ch && html`<p class="callout">The chair is not accepting submissions right now. You can still write drafts.</p>`}
    ${G.map(([t, f]) => { const l = all.filter(r => !seen.has(r.id) && f(r)); l.forEach(r => seen.add(r.id)); return l.length > 0 && html`<section class="panel"><h2>${t}</h2><div class="rlist">${l.map(r => html`<a href=${'#/resolutions/' + r.id} key=${r.id}><${Flag} c=${person(r.by).country} w=${36} /><div><b>${r.code ? r.code + ': ' : ''}${r.title}</b><small>${name(r.by)}${r.co.length ? `, with ${plural(r.co.filter(x => x.ok).length, 'co-submitter')}` : ''}${r.topic ? `. ${r.topic}` : ''}</small></div><${Tag} s=${r.status} />${ch && r.fwd.sec === 'waiting' && html`<span class="tag">With the panel</span>`}</a>`)}</div></section>`; })}
    ${!all.length && html`<${Empty} t=${ch ? 'No resolutions yet. They appear here as soon as a delegate starts a draft.' : 'No resolutions yet. Start one and invite your allies.'} />`}`;
}

function ResoPage({ id }) {
  const r = one('resos', id), ch = isChair(), u = me(), [dlg, setDlg] = useState(null), [t, setT] = useState(''), [uids, setU] = useState([]), [am, setAm] = useState(null);
  if (!r) return html`<${Empty} t="This resolution is not available to you, or it was deleted."><a class="btn" href="#/resolutions">Back to resolutions</a><//>`;
  const mine = r.by === u.id, myCo = r.co.find(x => x.uid === u.id), A = (x, b, ok) => act('reso.act', { id, act: x, ...b }, ok), ams = list('amends', a => a.rid === id).sort((a, b) => a.at - b.at), min = com().cfg.minCo, ok = r.co.filter(x => x.ok).length, s = r.status, edit = mine && ['draft', 'changes'].includes(s), live = ['approved', 'floor'].includes(s), hot = com().session.amendId && one('amends', com().session.amendId);
  const ask = (k, x) => { setDlg(k); setT(x || ''); };
  const send = async e => { e.preventDefault(); const b = { changes: { text: t }, reject: { text: t }, comment: { text: t }, code: { code: t }, 'fwd-uids': { uids } }[dlg]; if (await A(dlg, b)) setDlg(null); };
  return html`<div class="head noprint"><a class="btn" href="#/resolutions">Back</a><div class="row"><${Tag} s=${s} />${(edit || ch) && html`<a class="btn" href=${`#/resolutions/${id}/edit`}>Edit</a>`}<${Btn} on=${() => window.print()}><${Icon} n="print" />Print or save PDF<//></div></div>
    <div class="cols doc"><div>${r.file && html`<${FileBox} f=${r.file} />`}<${Sheet} r=${r} hot=${hot?.rid === id && hot.clause} /></div>
    <div class="noprint">
      ${myCo && myCo.ok === null && html`<section class="panel hot"><p><b>${name(r.by)}</b> wants your delegation as a co-submitter.</p><div class="row"><${Btn} c="pri" on=${() => act('reso.co', { id, ok: true })}>Agree<//><${Btn} on=${() => act('reso.co', { id, ok: false })}>Decline<//></div></section>`}
      ${mine && html`<section class="panel"><h2>${{ draft: 'Not submitted yet', changes: 'The chair asked for changes', submitted: 'With the chair', review: 'The chair is reviewing it', approved: 'Approved for debate', floor: 'On the floor now', passed: 'Passed', failed: 'Failed', tabled: 'Tabled', rejected: 'Rejected', withdrawn: 'Withdrawn' }[s]}</h2>
        ${edit && html`<p>${ok} of ${min} required co-submitters have agreed.</p><div class="row"><${Btn} c="pri" on=${() => act('reso.submit', { id }, 'Submitted to the chair')}>Submit to the chair<//></div>`}
        <div class="row">${['submitted', 'review', 'approved', 'changes'].includes(s) && html`<${Btn} confirm on=${() => act('reso.withdraw', { id })}>Withdraw<//>`}${['draft', 'withdrawn', 'rejected'].includes(s) && html`<${Btn} c="no" confirm on=${async () => { if (await act('reso.delete', { id })) go('#/resolutions'); }}>Delete<//>`}</div></section>`}
      ${ch && html`<section class="panel"><h2>Chair actions</h2><div class="stack">
        ${s === 'submitted' && html`<${Btn} on=${() => A('review')}>Mark as under review<//>`}
        ${['submitted', 'review', 'changes', 'rejected', 'draft'].includes(s) && html`<${Btn} c="pri" on=${() => A('approve')}>Approve for debate<//>`}
        ${s === 'approved' && html`<${Btn} c="pri" on=${() => A('floor')}>Bring to the floor<//>`}
        ${live && html`<${Btn} c=${s === 'floor' ? 'pri' : ''} on=${() => setDlg('vote')}>Open the vote<//>`}
        ${s === 'floor' && html`<${Btn} on=${() => A('unfloor')}>Take off the floor<//>`}
        ${['submitted', 'review', 'approved'].includes(s) && html`<${Btn} on=${() => ask('changes')}>Ask for changes…<//>`}
        ${live && html`<${Btn} on=${() => A('table')}>Table it<//>`}
        ${['passed', 'failed', 'tabled'].includes(s) && html`<${Btn} on=${() => A('reopen')}>Reopen for debate<//>`}
        ${['submitted', 'review'].includes(s) && html`<${Btn} c="no" on=${() => ask('reject')}>Reject…<//>`}</div>
        <h3>Forward</h3><div class="stack"><${Btn} on=${() => A('fwd-sec')}>${r.fwd.sec === 'waiting' ? 'Recall from the approval panel' : 'Send to the approval panel'}<//>
          <${Btn} on=${() => A('fwd-house')}>${r.fwd.house ? 'Stop sharing with the committee' : 'Share with the whole committee'}<//><${Btn} on=${() => { setU(r.fwd.uids); setDlg('fwd-uids'); }}>Send to delegations…<//></div>
        ${r.fwd.uids.length > 0 && html`<p class="mute">Sent to ${r.fwd.uids.map(name).join(', ')}.</p>`}
        <h3>More</h3><div class="row"><${Btn} c="sm" on=${() => ask('comment')}>Comment<//><${Btn} c="sm" on=${() => ask('code', r.code)}>${r.code ? 'Renumber' : 'Set number'}<//>${live && html`<${Btn} c="sm" confirm on=${() => A('pass')}>Mark passed<//><${Btn} c="sm" confirm on=${() => A('fail')}>Mark failed<//>`}<${Btn} c="sm no" confirm on=${async () => { if (await act('reso.delete', { id })) go('#/resolutions'); }}>Delete<//></div></section>`}
      <section class="panel"><h2>Allied countries</h2><div class="stack"><${Who} id=${r.by} sub="Main submitter" />${r.co.map(x => html`<${Who} id=${x.uid} sub=${x.ok ? 'Agreed' : x.ok === false ? 'Declined' : 'Waiting for an answer'} />`)}</div>${!r.co.length && html`<p class="mute">No co-submitters yet.</p>`}${ch && html`<p class="mute">${ok} confirmed, ${min} required.</p>`}</section>
      ${(live || ams.length > 0) && html`<section class="panel"><header><h2>Amendments</h2>${!ch && live && !u.observer && html`<${Btn} c="sm pri" on=${() => setAm({})}>Send one<//>`}</header>${ams.length ? ams.map(a => html`<${Amend} key=${a.id} a=${a} r=${r} second=${() => setAm({ parent: a })} />`) : html`<p class="mute">No amendments yet.</p>`}</section>`}
      ${r.feedback.length > 0 && html`<section class="panel"><h2>Comments</h2>${[...r.feedback].reverse().map(f => html`<blockquote><b>${f.by}</b> <span class="mute">${when(f.at)}</span><br />${f.text}</blockquote>`)}</section>`}
      ${r.history.length > 0 && html`<details class="panel"><summary>History</summary>${[...r.history].reverse().map(h => html`<p class="mute">${when(h.at)}: ${h.what} (${h.by})</p>`)}</details>`}
    </div></div>
    ${dlg === 'vote' && html`<${NewVote} rid=${id} close=${() => setDlg(null)} />`}
    ${dlg && dlg !== 'vote' && html`<${Modal} title=${{ changes: 'Ask for changes', reject: 'Reject this resolution', comment: 'Add a comment', code: 'Resolution number', 'fwd-uids': 'Send to delegations' }[dlg]} close=${() => setDlg(null)}><form onSubmit=${send}>${dlg === 'fwd-uids' ? html`<${PickMany} v=${uids} on=${setU} not=${[r.by]} />` : dlg === 'code' ? html`<${Field} l="Number"><input required maxlength="24" value=${t} onInput=${e => setT(e.target.value)} /><//>` : html`<${Field} l=${dlg === 'reject' ? 'Reason (optional)' : dlg === 'changes' ? 'What should they change?' : 'Comment'} h="The submitter and co-submitters will see this."><textarea rows="5" required=${dlg !== 'reject'} value=${t} onInput=${e => setT(e.target.value)}></textarea><//>`}<div class="end"><${Btn} type="submit" c=${dlg === 'reject' ? 'no' : 'pri'}>${{ changes: 'Send back', reject: 'Reject', comment: 'Add comment', code: 'Save', 'fwd-uids': 'Save' }[dlg]}<//></div></form><//>`}
    ${am && html`<${AmendForm} r=${r} parent=${am.parent} close=${() => setAm(null)} />`}`;
}

/* ---------- amendments ---------- */
const AST = { pending: 'Waiting', accepted: 'Accepted for debate', floor: 'On the floor', passed: 'Passed', failed: 'Failed', rejected: 'Rejected', withdrawn: 'Withdrawn' };
function Amend({ a, r, second }) {
  const ch = isChair(), u = me(), i = r.op.findIndex(x => x.id === a.clause), par = a.parent && one('amends', a.parent), A = x => act('amend.act', { id: a.id, act: x }), [v, setV] = useState(false), where = i >= 0 ? `clause ${i + 1}` : a.where ? `clause ${a.where}` : 'the end', set = ['passed', 'failed', 'withdrawn', 'rejected'].includes(a.status);
  return html`<article class="pt"><header><${Who} id=${a.by} sub=${par ? `Second degree, to ${name(par.by)}’s amendment` : { add: i >= 0 ? `Add after ${where}` : 'Add a clause', strike: `Strike ${where}`, modify: `Modify ${where}` }[a.type]} /><span class=${'tag ' + a.status}>${AST[a.status]}</span></header>
    ${a.t && html`<p class="atext"><u>${a.p}</u> ${a.t.split('\n').map((l, i) => html`${i ? html`<br />` : ''}${l}`)}</p>`}${a.reason && html`<p class="mute">Reason: ${a.reason}</p>`}${a.friendly && html`<p class="mute">Sent by the main submitter.</p>`}${a.note && html`<p class="mute">Chair: ${a.note}</p>`}
    ${ch && !set && html`<div class="row">${a.status === 'pending' && html`<${Btn} c="sm pri" on=${() => A('accept')}>Accept for debate<//>`}${a.status === 'accepted' && html`<${Btn} c="sm pri" on=${() => A('floor')}>Bring to the floor<//>`}${['accepted', 'floor'].includes(a.status) && html`<${Btn} c=${'sm' + (a.status === 'floor' ? ' pri' : '')} on=${() => setV(true)}>Open the vote<//>`}${a.status === 'floor' && html`<${Btn} c="sm" on=${() => A('unfloor')}>Take off<//>`}<${Btn} c="sm" confirm="Adopt without a vote" on=${() => A('pass')}>Adopt<//><${Btn} c="sm no" confirm on=${() => A('reject')}>Reject<//></div>`}
    ${!ch && html`<div class="row">${a.by === u.id && ['pending', 'accepted'].includes(a.status) && html`<${Btn} c="sm" on=${() => act('amend.withdraw', { id: a.id })}>Withdraw<//>`}${!a.parent && a.type !== 'strike' && ['accepted', 'floor'].includes(a.status) && a.by !== u.id && !u.observer && html`<${Btn} c="sm" on=${second}>Amend this<//>`}</div>`}
    ${v && html`<${NewVote} aid=${a.id} close=${() => setV(false)} />`}</article>`;
}
function AmendForm({ r, parent, close }) {
  const [type, setType] = useState(parent || r.op.length ? 'modify' : 'add'), [cl, setCl] = useState(parent ? parent.clause : r.op[0]?.id || ''), pick = id => { setCl(id); const o = r.op.find(x => x.id === id); if (o && type === 'modify') { setP(o.p); setT(o.t); } }, [p, setP] = useState((parent || r.op[0])?.p || ''), [t, setT] = useState((parent || r.op[0])?.t || ''), [where, setW] = useState(''), [reason, setR] = useState('');
  const kind = k => { setType(k); const o = r.op.find(x => x.id === cl); if (k === 'modify' && o) { setP(o.p); setT(o.t); } if (k === 'add') { setP(''); setT(''); setCl(r.op.at(-1)?.id || ''); } if (k === 'strike' && !cl) setCl(r.op[0]?.id || ''); };
  return html`<${Modal} title=${parent ? `Amend ${name(parent.by)}’s amendment` : 'Send an amendment'} close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('amend.send', { rid: r.id, type, clause: cl, where, p, t, reason, parent: parent?.id }, 'Amendment sent to the chair')) close(); }}>
    ${!parent && html`<${Seg} label="Type of amendment" v=${type} on=${kind} opts=${[['modify', 'Modify'], ['add', 'Add'], ['strike', 'Strike']]} />
      ${r.op.length ? html`<${Field} l=${type === 'add' ? 'Add after' : 'Clause'}><select value=${cl} onChange=${e => pick(e.target.value)}>${r.op.map((o, i) => html`<option value=${o.id}>${i + 1}. ${o.p} ${o.t.slice(0, 60)}</option>`)}</select><//>` : html`<${Field} l="Clause number" h="For example 3 or 4b"><input value=${where} required=${type !== 'add'} onInput=${e => setW(e.target.value)} /><//>`}`}
    ${type !== 'strike' && html`<${Field} l="Opening phrase"><input list="ops" maxlength="60" value=${p} onInput=${e => setP(e.target.value)} /><//><${Field} l="New wording" h="Start a line with “- ” for a sub-clause."><textarea rows="5" required value=${t} onInput=${e => setT(e.target.value)}></textarea><//>`}
    <${Field} l="Reason (optional)"><textarea rows="2" value=${reason} onInput=${e => setR(e.target.value)}></textarea><//><div class="end"><${Btn} type="submit" c="pri">Send to the chair<//></div></form><${Lists} /><//>`;
}
const Lists = () => html`<datalist id="pres">${PRE.map(x => html`<option value=${x} />`)}</datalist><datalist id="ops">${OPS.map(x => html`<option value=${x} />`)}</datalist>`;

/* ---------- editor ---------- */
const rid = () => Math.random().toString(36).slice(2, 12), blank = () => ({ id: rid(), p: '', t: '' });
function Editor({ id }) {
  const r0 = id !== 'new' && one('resos', id), ch = isChair(), c = com(), rid_ = useRef(r0 ? r0.id : null), [x, setX] = useState(() => r0 ? { title: r0.title, topic: r0.topic, co: r0.co.filter(y => y.ok !== false).map(y => y.uid), pre: r0.pre, op: r0.op, file: r0.file } : { title: '', topic: c.session.topic || c.topics[0] || '', co: [], pre: [blank()], op: [blank()], file: null }), [st, setSt] = useState(''), dirty = useRef(0), busy = useRef(false), cur = useRef(x), [imp, setImp] = useState(null); cur.current = x;
  const up = b => { dirty.current++; setSt('Not saved yet'); setX(v => ({ ...v, ...b })); };
  const save = async quiet => {
    if (busy.current) return; const v = cur.current, n = dirty.current; if (!v.title.trim()) { if (!quiet) toast('Give the resolution a title first.', 'bad'); return; }
    busy.current = true; setSt('Saving…'); const r = await act('reso.save', { ...v, id: rid_.current || undefined, file: v.file?.id }); busy.current = false;
    if (!r) { setSt('Not saved'); return; } if (!rid_.current) { rid_.current = r.id; history.replaceState(null, '', `#/resolutions/${r.id}/edit`); }
    if (dirty.current === n) { dirty.current = 0; setSt('Saved'); } else setSt('Not saved yet'); return r.id;
  };
  useEffect(() => { if (ch || !dirty.current) return; const t = setTimeout(() => save(true), 1500); return () => clearTimeout(t); }, [x]);
  useEffect(() => { const f = e => { if (dirty.current) { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', f); return () => { removeEventListener('beforeunload', f); if (dirty.current && !ch) save(true); }; }, []);
  if (id !== 'new' && !r0) return html`<${Empty} t="This resolution is not available." />`;
  const attach = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { setSt('Uploading…'); const u = await upload(f, true); up({ file: u }); const p = u.parsed; if (p && (p.op.length || p.pre.length)) setImp(p); else toast('File attached. Add a title, then submit.'); } catch (er) { setSt(''); toast(er.message, 'bad'); } };
  const fill = () => { const p = imp, by = r0 ? r0.by : me().id, co = delegates().filter(d => p.co.includes(d.country) && d.id !== by).map(d => d.id); up({ title: cur.current.title || p.title || p.topic, topic: p.topic || cur.current.topic, co: [...new Set([...cur.current.co, ...co])], pre: p.pre.map(y => ({ ...y, id: rid() })), op: p.op.map(y => ({ ...y, id: rid() })) }); setImp(null); };
  const done = async () => { const i = await save(); if (i) go('#/resolutions/' + i); }, by = r0 ? r0.by : me().id;
  return html`<div class="head"><h1>${r0 ? 'Edit resolution' : 'New resolution'}</h1><div class="row"><span class="mute" aria-live="polite">${st}</span><${Btn} c="pri" on=${done}>Save and review<//></div></div>
    <div class="cols edit"><div>
      <section class="panel"><${Field} l="Title"><input maxlength="160" value=${x.title} onInput=${e => up({ title: e.target.value })} placeholder="Measures to improve access to clean water" /><//><${Field} l="Question of"><input list="topics" maxlength="300" value=${x.topic} onInput=${e => up({ topic: e.target.value })} /><//><datalist id="topics">${c.topics.map(t => html`<option value=${t} />`)}</datalist></section>
      <section class="panel"><h2>Already written it?</h2><p>Attach a Word, PDF or text file. Clauses in a Word or text file can fill in this form.</p>${x.file && html`<${FileBox} f=${x.file} />`}<div class="row"><label class="btn">${x.file ? 'Replace file' : 'Attach a file'}<input type="file" hidden accept=".pdf,.docx,.doc,.odt,.txt,.rtf" onChange=${attach} /></label>${x.file && html`<${Btn} on=${() => up({ file: null })}>Remove file<//>`}</div></section>
      <section class="panel"><h2>Allied countries</h2><p>Choose your co-submitters. Each one is asked to agree. You need ${c.cfg.minCo}${c.cfg.maxCo ? `, and can have ${c.cfg.maxCo} at most` : ''}.</p><${PickMany} v=${x.co} on=${co => up({ co })} not=${[by]} /></section>
      <${Clauses} t="Preambulatory clauses" h="Background and reasons." l="pres" v=${x.pre} on=${pre => up({ pre })} /><${Clauses} t="Operative clauses" h="What should happen. These are numbered." l="ops" num v=${x.op} on=${op => up({ op })} /><${Lists} />
    </div><div class="preview"><${Sheet} r=${{ ...x, code: r0?.code, by, co: x.co.map(uid => ({ uid })), pre: x.pre.filter(y => y.p || y.t), op: x.op.filter(y => y.p || y.t) }} /></div></div>
    ${imp && html`<${Modal} title="Fill in the form from this file?" close=${() => setImp(null)}><p>MUNOS found ${plural(imp.pre.length, 'preambulatory clause')} and ${plural(imp.op.length, 'operative clause')}${imp.co.length ? ` and ${plural(imp.co.length, 'country', 'countries')} listed as co-submitters` : ''}. This replaces the clauses in the form. Check them afterwards.</p><div class="end"><${Btn} on=${() => setImp(null)}>Just attach it<//><${Btn} c="pri" on=${fill}>Fill in the form<//></div><//>`}`;
}
function Clauses({ t, h, l, v, on, num }) {
  const set = (i, b) => on(v.map((c, j) => j === i ? { ...c, ...b } : c)), mv = (i, d) => { const a = [...v], [c] = a.splice(i, 1); a.splice(i + d, 0, c); on(a); };
  return html`<section class="panel"><h2>${t}</h2><p>${h}</p>${v.map((c, i) => html`<div class="cl" key=${c.id}><div class="clh"><b>${num ? i + 1 + '.' : ''}</b><input list=${l} aria-label="Opening phrase" placeholder=${num ? 'Urges' : 'Recalling'} maxlength="60" value=${c.p} onInput=${e => set(i, { p: e.target.value })} /><button type="button" class="btn icon sm" aria-label="Move up" disabled=${!i} onClick=${() => mv(i, -1)}><${Icon} n="up" s=${16} /></button><button type="button" class="btn icon sm" aria-label="Move down" disabled=${i === v.length - 1} onClick=${() => mv(i, 1)}><${Icon} n="down" s=${16} /></button><button type="button" class="btn icon sm" aria-label="Delete clause" onClick=${() => on(v.filter((_, j) => j !== i))}><${Icon} n="x" s=${16} /></button></div>
    <textarea rows=${Math.min(12, Math.max(2, c.t.split('\n').length + Math.floor(c.t.length / 75)))} aria-label="Clause text" placeholder="Write the rest of the clause. Punctuation at the end is added for you." value=${c.t} onInput=${e => set(i, { t: e.target.value })}></textarea>${num && html`<div class="row"><button type="button" class="btn sm" onClick=${() => set(i, { t: c.t.trimEnd() + '\n- ' })}>Add sub-clause</button>${/^- /m.test(c.t) && html`<button type="button" class="btn sm" onClick=${() => set(i, { t: c.t.trimEnd() + '\n-- ' })}>Add a level below</button>`}</div>`}</div>`)}
    <button type="button" class="btn" onClick=${() => on([...v, blank()])}><${Icon} n="plus" />Add clause</button></section>`;
}
