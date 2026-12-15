// The live session: stage, speakers' list, points and motions, voting, roll call.
import { html, useState, useEffect, D, S, list, one, me, isChair, isAdm, com, person, name, delegates, act, toast, byTime, when, mmss, plural, Icon, Flag, Who, Placard, Btn, Seg, Modal, Clock, Empty, Field, PickDel, PickMany, MODES, POINTS, MOTIONS, go, csv, save } from '/ui.js';
import { THRESH, motionVote } from '/rules.js';

const POI = { any: 'Open to any and all points', 1: 'Open to 1 point', 2: 'Open to 2 points', 3: 'Open to 3 points', none: 'Not open to points' };
export const rollStats = () => {
  const c = com(), ds = delegates(), r = c.session.roll, n = { p: 0, pv: 0, a: 0 }; ds.forEach(d => r[d.id] && n[r[d.id]]++);
  const here = n.p + n.pv, q = Math.ceil(ds.length * { quarter: .25, third: 1 / 3, half: .5 }[c.cfg.quorum]);
  return { ...n, here, total: ds.length, q, ok: here >= q && here > 0, simple: Math.floor(here / 2) + 1, two: Math.ceil(here * 2 / 3) };
};

/* ---------- stage ---------- */
export function Stage() {
  const c = com(), s = c.session, ch = isChair(), r = s.resoId && one('resos', s.resoId), a = s.amendId && one('amends', s.amendId), [t, setT] = useState(false), mineNow = s.speaker?.uid === me().id;
  const clk = (w, op, x) => act('clock', { w, op, ...x });
  return html`<section class="stage" aria-label="Live session">
    <div class="st-main">
      <p class="st-mode">${MODES[s.mode]}</p>
      <h1>${s.mode === 'mod' && s.label ? s.label : s.topic || c.name}</h1>
      <${Clock} k=${s.clock} c="huge" bell=${ch} />
      ${ch && html`<div class="ctl">
        ${s.clock.end ? html`<${Btn} c="white" on=${() => clk('clock', 'pause')}><${Icon} n="pause" />Pause<//>` : html`<${Btn} c="white" on=${() => clk('clock', 'start')}><${Icon} n="play" />Start<//>`}
        <${Btn} c="line" on=${() => clk('clock', 'add', { sec: 60 })}>+1 min<//><${Btn} c="line" on=${() => clk('clock', 'reset')} label="Reset the clock"><${Icon} n="reset" /><//><${Btn} c="line" on=${() => setT('clock')}>Set time<//></div>`}
      ${r && html`<a class="st-reso" href=${'#/resolutions/' + r.id}>${a ? html`Amendment by <b>${name(a.by)}</b> to <b>${r.code}</b>` : html`On the floor: <b>${r.code}</b> ${r.title}`}</a>`}
    </div>
    <div class="st-speak">
      ${s.speaker ? html`<${Placard} id=${s.speaker.uid} big />
        <div class="st-row"><${Clock} k=${s.sp} c="mid" bell=${ch || mineNow} /><span>${mineNow && !ch ? 'You have the floor' : POI[s.speaker.pois]}</span></div>
        ${(ch || mineNow) && html`<${Seg} c="onblue" label="Points of information" v=${s.speaker.pois} on=${v => act('speaker.pois', { v })} opts=${[['any', 'Any and all'], ['1', '1'], ['2', '2'], ['3', '3'], ['none', 'None']]} />`}
        ${ch && html`<div class="ctl">${s.sp.end ? html`<${Btn} c="white" on=${() => clk('sp', 'pause')}><${Icon} n="pause" />Pause<//>` : html`<${Btn} c="white" on=${() => clk('sp', 'start')}><${Icon} n="play" />Start<//>`}<${Btn} c="line" on=${() => clk('sp', 'add', { sec: 15 })}>+15 s<//><${Btn} c="line" on=${() => act('speaker', { end: true })}>End speech<//></div>`}`
      : html`<div class="placard big blank"><b>Nobody has the floor</b></div>${ch && html`<p class="st-hint">${s.queue.length ? `Next: ${name(s.queue[0])}` : 'Add a delegation to the speakers’ list or call on a raised placard.'}</p>`}`}
      ${ch && html`<${Btn} c="white wide" disabled=${!s.queue.length} on=${() => act('speaker')}>Next speaker${s.queue.length ? `: ${name(s.queue[0])}` : ''}<//>`}
    </div>
    ${t && html`<${SetTime} w=${t} close=${() => setT(false)} />`}
  </section>`;
}
function SetTime({ w, close }) {
  const [m, setM] = useState(10), [x, setX] = useState(0);
  const set = async sec => { if (await act('clock', { w, op: 'set', sec })) close(); };
  return html`<${Modal} title="Set the clock" close=${close}><div class="chips">${[5, 10, 15, 20, 30, 45, 60].map(n => html`<button type="button" onClick=${() => set(n * 60)}>${n} min</button>`)}</div>
    <form class="inline" onSubmit=${e => { e.preventDefault(); set(m * 60 + +x); }}><${Field} l="Minutes"><input type="number" min="0" max="360" value=${m} onInput=${e => setM(+e.target.value)} /><//><${Field} l="Seconds"><input type="number" min="0" max="59" value=${x} onInput=${e => setX(+e.target.value)} /><//><${Btn} type="submit" c="pri">Set<//></form><//>`;
}
export function FloorBar() {
  const s = com().session, r = s.resoId && one('resos', s.resoId);
  return html`<a class="bar" href="#/floor"><span class="b-mode">${MODES[s.mode]}</span><${Clock} k=${s.clock} /><span class="b-sp">${s.speaker ? html`<${Flag} c=${person(s.speaker.uid).country} w=${22} /><b>${name(s.speaker.uid)}</b><${Clock} k=${s.sp} />` : r ? html`<b>${r.code}</b>` : ''}</span></a>`;
}

/* ---------- speakers' list ---------- */
function Speakers() {
  const c = com(), s = c.session, ch = isChair(), u = me(), q = (op, uid) => act('queue', { op, uid });
  return html`<section class="panel"><header><h2>Speakers’ list</h2>${ch ? html`<${Btn} c="sm" on=${() => act('session.set', { queueOpen: !s.queueOpen })}>${s.queueOpen ? 'Close list' : 'Open list'}<//>` : html`<span class="mute">${s.queueOpen ? 'Open' : 'Closed'}</span>`}</header>
    ${ch && html`<${PickDel} v="" ph="Add a delegation…" not=${[...s.queue, s.speaker?.uid]} on=${uid => uid && q('add', uid)} />`}
    ${s.queue.length ? html`<ol class="queue">${s.queue.map((id, i) => html`<li key=${id} class=${id === u.id ? 'me' : ''}><span class="num">${i + 1}</span><${Who} id=${id} />
      ${ch && html`<span class="acts"><button class="btn icon sm" aria-label=${'Move up ' + name(id)} disabled=${!i} onClick=${() => q('up', id)}><${Icon} n="up" s=${16} /></button><button class="btn sm" onClick=${() => act('speaker', { uid: id })}>Call</button><button class="btn icon sm" aria-label=${'Remove ' + name(id)} onClick=${() => q('remove', id)}><${Icon} n="x" s=${16} /></button></span>`}</li>`)}</ol>`
    : html`<p class="mute">${ch ? s.queueOpen ? 'The list is open. Delegations will appear here as they join.' : 'The list is empty.' : 'No speakers are waiting.'}</p>`}</section>`;
}

/* ---------- floor page ---------- */
export function FloorPage() { return isChair() ? html`<${ChairFloor} />` : html`<${DelFloor} />`; }
function Anns() {
  const [hide, setHide] = useState(() => { try { return JSON.parse(localStorage.getItem('munos-ann')) || []; } catch { return []; } });
  const a = list('anns').filter(x => !hide.includes(x.id)).sort(byTime).slice(0, 3), ch = isChair();
  return a.map(x => html`<div class=${'ann ' + x.kind} key=${x.id}><${Icon} n="horn" /><div><b>${{ info: 'Announcement', urgent: 'Urgent', crisis: 'Crisis update' }[x.kind]}</b> <span class="mute">${x.by}, ${when(x.at)}</span><p>${x.text}</p></div>${ch && (x.cid || isAdm()) && html`<${Btn} c="sm" on=${() => act('ann.delete', { id: x.id })}>Take down<//>`}<button class="btn icon sm" aria-label="Hide" onClick=${() => { const h = [...hide, x.id].slice(-60); setHide(h); try { localStorage.setItem('munos-ann', JSON.stringify(h)); } catch {} }}><${Icon} n="x" s=${16} /></button></div>`);
}
function ChairFloor() {
  const c = com(), s = c.session, [ann, setAnn] = useState(false), pend = list('points', p => p.status === 'pending').sort((a, b) => !!b.urgent - !!a.urgent || a.at - b.at), rs = rollStats(), inbox = list('resos', r => r.status === 'submitted').length, v = list('votes', v => v.open)[0];
  const modes = c.style === 'una' ? ['closed', 'roll', 'gsl', 'mod', 'unmod', 'amend', 'voting', 'break'] : ['closed', 'roll', 'lobby', 'open', 'for', 'against', 'amend', 'unmod', 'voting', 'break'];
  return html`<${Anns} />
    <div class="modes"><${Seg} label="Stage of debate" v=${s.mode} opts=${modes.map(m => [m, MODES[m]])} on=${mode => act('session.set', { mode })} /></div>
    <${Stage} />
    ${v && html`<a class="callout" href="#/voting">Voting is open: <b>${v.title}</b>. ${Object.keys(v.ballots).length} of ${v.elig.length} have voted.</a>`}
    <div class="cols">
      <div>
        <section class="panel"><header><h2>Waiting for you</h2><a href="#/points">See all</a></header>
          ${inbox > 0 && html`<a class="callout" href="#/resolutions">${plural(inbox, 'resolution')} to review</a>`}
          ${pend.length ? pend.slice(0, 6).map(p => html`<${PointCard} key=${p.id} p=${p} />`) : html`<p class="mute">No points or motions are waiting.</p>`}</section>
      </div>
      <div>
        ${s.placards.length > 0 && html`<section class="panel"><header><h2>Placards raised</h2><${Btn} c="sm" on=${() => act('placards.clear')}>Lower all<//></header><ol class="queue">${s.placards.map((id, i) => html`<li key=${id}><span class="num">${i + 1}</span><${Who} id=${id} /><span class="acts"><button class="btn sm" onClick=${() => act('queue', { op: 'add', uid: id })}>To list</button><button class="btn sm pri" onClick=${() => act('speaker', { uid: id })}>Call</button></span></li>`)}</ol></section>`}
        <${Speakers} />
        <section class="panel"><header><h2>Attendance</h2><a href="#/people">Take roll</a></header><${Quorum} r=${rs} /></section>
        <div class="row"><${Btn} on=${() => setAnn(true)}><${Icon} n="horn" />Announce<//><a class="btn" href=${'#/screen/' + (c.id)} target="_blank"><${Icon} n="screen" />Projector view</a></div>
      </div>
    </div>${ann && html`<${Announce} close=${() => setAnn(false)} />`}`;
}
const Quorum = ({ r }) => html`<div class="quorum"><div class="meter" role="img" aria-label=${`${r.here} of ${r.total} present`}><i style=${`width:${r.total ? r.here / r.total * 100 : 0}%`}></i><u style=${`left:${r.total ? r.q / r.total * 100 : 0}%`}></u></div><p><b>${r.here} of ${r.total}</b> present. ${r.ok ? 'Quorum is met.' : `Quorum needs ${r.q}.`}</p>${r.here > 0 && html`<p class="mute">Simple majority ${r.simple}, two-thirds ${r.two}, if everyone votes.</p>`}</div>`;
export function Announce({ close, all }) {
  const [t, setT] = useState(''), [k, setK] = useState('info'), [every, setE] = useState(!!all);
  return html`<${Modal} title="Make an announcement" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('ann.send', { text: t, kind: k, all: every }, 'Announcement sent')) close(); }}>
    <${Seg} label="Type" v=${k} on=${setK} opts=${[['info', 'Notice'], ['urgent', 'Urgent'], ['crisis', 'Crisis update']]} />
    <${Field} l="Message"><textarea rows="4" required maxlength="1500" value=${t} onInput=${e => setT(e.target.value)}></textarea><//>
    ${isAdm() && com() && html`<label class="check"><input type="checkbox" checked=${every} onChange=${e => setE(e.target.checked)} />Send to every committee</label>`}
    <div class="end"><${Btn} type="submit" c="pri">Send<//></div></form><//>`;
}
function DelFloor() {
  const c = com(), s = c.session, u = me(), [dlg, setDlg] = useState(null), inQ = s.queue.indexOf(u.id), up = s.placards.includes(u.id), has = s.speaker?.uid === u.id;
  const forMe = list('points', p => !p.motion && p.from !== u.id && (p.fwd || p.to) === u.id && ['accepted', 'forwarded'].includes(p.status)), mot = list('points', p => p.motion && p.status === 'pending' && p.from !== u.id), ask = list('resos', r => r.co.some(x => x.uid === u.id && x.ok === null)), roll = s.roll[u.id];
  return html`<${Anns} /><${Stage} />
    <div class="pads">
      <button class=${up ? 'on' : ''} aria-pressed=${up} onClick=${() => act('placard', { up: !up })}><${Icon} n="hand" s=${28} /><b>${up ? 'Lower placard' : 'Raise placard'}</b><span>${up ? `You are number ${s.placards.indexOf(u.id) + 1} in line` : 'Ask to be recognised'}</span></button>
      <button class=${inQ >= 0 ? 'on' : ''} disabled=${inQ < 0 && (!s.queueOpen || has)} onClick=${() => act(inQ >= 0 ? 'queue.leave' : 'queue.join')}><${Icon} n="people" s=${28} /><b>${inQ >= 0 ? 'Leave speakers’ list' : 'Join speakers’ list'}</b><span>${inQ >= 0 ? `You are number ${inQ + 1}` : s.queueOpen ? `${s.queue.length} waiting` : 'The list is closed'}</span></button>
      <button onClick=${() => setDlg('poi')}><${Icon} n="points" s=${28} /><b>Send a POI</b><span>Question a delegation</span></button>
      <button onClick=${() => setDlg('motion')}><${Icon} n="horn" s=${28} /><b>Raise a motion</b><span>Caucus, close debate…</span></button>
      <button onClick=${() => setDlg('order')}><${Icon} n="admin" s=${28} /><b>Other points</b><span>Order, inquiry, privilege</span></button>
    </div>
    <div class="cols"><div>
      ${ask.map(r => html`<section class="panel hot"><p><b>${name(r.by)}</b> wants your delegation to co-submit <a href=${'#/resolutions/' + r.id}>${r.title}</a>.</p><div class="row"><${Btn} c="pri" on=${() => act('reso.co', { id: r.id, ok: true })}>Agree<//><${Btn} on=${() => act('reso.co', { id: r.id, ok: false })}>Decline<//></div></section>`)}
      ${forMe.length > 0 && html`<section class="panel hot"><h2>Questions for you</h2>${forMe.map(p => html`<${PointCard} key=${p.id} p=${p} />`)}</section>`}
      <section class="panel"><h2>Motions on the table</h2>${mot.length ? mot.map(p => html`<${PointCard} key=${p.id} p=${p} />`) : html`<p class="mute">No motions are waiting. You can second or object to motions here.</p>`}</section>
    </div><div><${Speakers} />
      <section class="panel"><h2>Your delegation</h2><${Placard} id=${u.id} /><p>${roll ? { p: 'Marked present.', pv: 'Marked present and voting. You cannot abstain on resolutions.', a: 'Marked absent. Send the chair a note if this is wrong.' }[roll] : 'The roll has not been taken yet.'}</p></section></div></div>
    ${dlg && html`<${SendPoint} kind=${dlg} close=${() => setDlg(null)} />`}`;
}

/* ---------- points and motions ---------- */
export function SendPoint({ kind, close, to: to0 }) {
  const c = com(), s = c.session, u = me(), ks = Object.keys(MOTIONS).filter(k => MOTIONS[k].s.includes(c.style === 'una' ? 'u' : 't'));
  const [type, setType] = useState(kind), [to, setTo] = useState(to0 || (s.speaker && s.speaker.uid !== u.id && s.speaker.pois !== 'none' ? 'speaker' : '')), [text, setText] = useState(''), [k, setK] = useState(kind === 'motion' ? 'unmod' : ''), [total, setTotal] = useState(10), [per, setPer] = useState(60), [topic, setTopic] = useState(''), [urgent, setU] = useState(false);
  const m = MOTIONS[k], f = m?.f || [], mo = type === 'motion', other = !['poi', 'motion'].includes(kind);
  const send = async e => { e.preventDefault(); if (await act('point.send', { type, to, text, k, total, per, topic, urgent }, mo ? 'Motion sent to the chair' : 'Sent to the chair')) close(); };
  return html`<${Modal} title=${mo ? 'Raise a motion' : type === 'poi' ? 'Point of information' : 'Raise a point'} close=${close}><form onSubmit=${send}>
    ${other && html`<div class="radio">${['order', 'inquiry', 'privilege', 'chair', 'reply'].map(x => html`<label><input type="radio" name="pt" checked=${type === x} onChange=${() => setType(x)} /><span><b>${POINTS[x].name}</b>${POINTS[x].about}</span></label>`)}</div>`}
    ${type === 'poi' && html`<${Field} l="To"><${PickDel} required v=${to} on=${setTo} not=${[u.id]} first=${s.speaker && s.speaker.uid !== u.id && s.speaker.pois !== 'none' ? html`<option value="speaker">The speaker, ${name(s.speaker.uid)}</option>` : ''} /><//>`}
    ${mo && html`<${Field} l="Motion"><select value=${k} onChange=${e => setK(e.target.value)}>${ks.map(x => html`<option value=${x}>${MOTIONS[x].name}</option>`)}</select><//><p class="mute">${m.about} Decided by: ${THRESH[motionVote(k, c.style)].toLowerCase()}.${m.second ? ' Usually needs a second.' : ''}</p>
      <div class="inline">${f.includes('total') && html`<${Field} l="Total minutes"><input type="number" min="1" max="180" required value=${total} onInput=${e => setTotal(e.target.value)} /><//>`}${f.includes('per') && html`<${Field} l="Seconds per speaker"><input type="number" min="10" max="600" required value=${per} onInput=${e => setPer(e.target.value)} /><//>`}</div>
      ${f.includes('topic') && html`<${Field} l="Topic"><input required maxlength="200" value=${topic} onInput=${e => setTopic(e.target.value)} /><//>`}`}
    <${Field} l=${mo ? 'Reason (optional)' : type === 'poi' ? 'Your question' : type === 'privilege' ? 'What is wrong? (optional)' : 'Your point'} h=${type === 'poi' ? 'It must be a question. A short statement before it is fine.' : ''}><textarea rows="3" maxlength="1000" required=${!mo && type !== 'privilege'} value=${text} onInput=${e => setText(e.target.value)}></textarea><//>
    ${type === 'privilege' && html`<label class="check"><input type="checkbox" checked=${urgent} onChange=${e => setU(e.target.checked)} />I cannot hear. Alert the chair now.</label>`}
    <div class="end"><${Btn} type="submit" c="pri">Send to the chair<//></div></form><//>`;
}
const PST = { pending: 'Waiting', accepted: 'Accepted', forwarded: 'Forwarded', answered: 'Answered', rejected: 'Not accepted', withdrawn: 'Withdrawn', done: 'Done', voting: 'Being voted on' };
export function PointCard({ p }) {
  const ch = isChair(), u = me(), c = com(), [dlg, setDlg] = useState(null), [t, setT] = useState(''), [to, setTo] = useState(''), m = p.motion && MOTIONS[p.motion.k], x = p.motion, pend = p.status === 'pending', A = (act_, b) => act('point.act', { id: p.id, act: act_, ...b });
  const meAns = !ch && !p.motion && p.from !== u.id && (p.fwd || p.to) === u.id && ['accepted', 'forwarded'].includes(p.status), th = m && motionVote(x.k, c.style);
  const send = async e => { e.preventDefault(); const r = dlg === 'forward' ? await A('forward', { to }) : dlg === 'reply' ? await act('point.reply', { id: p.id, text: t }, 'Answer sent') : await A(dlg, { text: t }); if (r) setDlg(null); };
  return html`<article class=${'pt' + (p.urgent && pend ? ' urgent' : '')}>
    <header><${Who} id=${p.from} sub=${m ? 'Motion' : POINTS[p.type].name + (p.to !== 'chair' ? ` to ${name(p.to)}` : '')} /><span class=${'pst ' + p.status}>${pend ? when(p.at) : PST[p.status]}</span></header>
    ${m && html`<h3>${m.name}${x.total ? `, ${x.total / 60} min` : ''}${x.per ? `, ${x.per} s each` : ''}</h3>${x.topic && html`<p>Topic: ${x.topic}</p>`}`}
    ${p.urgent && html`<p><b>Cannot hear the speaker.</b></p>`}${p.text && html`<p class="body">${p.text}</p>`}
    ${p.fwd && html`<p class="mute">Forwarded to ${p.fwd === u.id ? 'you' : name(p.fwd)}</p>`}
    ${p.reply && html`<blockquote><b>${name(p.replyBy)}:</b> ${p.reply}</blockquote>`}${p.answer && html`<blockquote><b>Chair:</b> ${p.answer}</blockquote>`}
    ${m && (pend || p.status === 'voting') && html`<p class="mute">${p.seconds.length ? `Seconded by ${p.seconds.map(name).join(', ')}` : 'Nobody has seconded it yet'}. ${p.objections.length ? `${plural(p.objections.length, 'objection')}. ` : ''} ${ch ? THRESH[th] + '.' : ''}</p>`}
    ${ch && pend && html`<div class="row">${m ? html`<${Btn} c=${'sm ' + (th === 'chair' ? 'pri' : '')} on=${() => A('accept')}>${m.fx ? 'Accept and start' : 'Accept'}<//><${Btn} c=${'sm ' + (th !== 'chair' ? 'pri' : '')} on=${async () => { if (await A('vote')) go('#/voting'); }}>Put to a vote<//>` : html`${p.to !== 'chair' ? html`<${Btn} c="sm pri" on=${() => A('forward', { to: p.to })}>Send to ${name(p.to)}<//><${Btn} c="sm" on=${() => A('accept')}>Accept, ask aloud<//>` : html`<${Btn} c="sm pri" on=${() => setDlg('answer')}>Answer<//><${Btn} c="sm" on=${() => A('accept')}>Accept<//>`}<${Btn} c="sm" on=${() => setDlg('forward')}>Forward…<//>${p.to !== 'chair' && html`<${Btn} c="sm" on=${() => setDlg('answer')}>Answer<//>`}`}<${Btn} c="sm no" on=${() => setDlg('reject')}>Reject<//></div>`}
    ${ch && !pend && !m && html`<div class="row"><${Btn} c="sm" on=${() => A('screen')}>${c.session.pointId === p.id ? 'Remove from screen' : 'Show on projector'}<//>${['accepted', 'forwarded'].includes(p.status) && html`<${Btn} c="sm" on=${() => setDlg('forward')}>Forward…<//><${Btn} c="sm" on=${() => A('done')}>Done<//>`}</div>`}
    ${!ch && p.from === u.id && pend && html`<div class="row"><${Btn} c="sm" on=${() => act('point.withdraw', { id: p.id })}>Withdraw<//></div>`}
    ${!ch && m && pend && p.from !== u.id && html`<div class="row"><${Btn} c=${'sm' + (p.seconds.includes(u.id) ? ' pri' : '')} on=${() => act('point.second', { id: p.id })}>${p.seconds.includes(u.id) ? 'Seconded' : 'Second'}<//><${Btn} c=${'sm' + (p.objections.includes(u.id) ? ' no' : '')} on=${() => act('point.second', { id: p.id, object: true })}>${p.objections.includes(u.id) ? 'Objected' : 'Object'}<//></div>`}
    ${meAns && html`<div class="row"><${Btn} c="sm pri" on=${() => setDlg('reply')}>Answer in writing<//></div>`}
    ${dlg && html`<${Modal} title=${{ forward: 'Forward this point', answer: 'Answer this point', reject: 'Reject this', reply: `Answer ${name(p.from)}` }[dlg]} close=${() => setDlg(null)}><form onSubmit=${send}>${p.text && html`<blockquote>${p.text}</blockquote>`}${dlg === 'forward' ? html`<${Field} l="Forward to"><${PickDel} v=${to} on=${setTo} not=${[p.from]} /><//>` : html`<${Field} l=${dlg === 'reject' ? 'Reason (optional)' : 'Your answer'}><textarea rows="4" required=${dlg !== 'reject'} maxlength="2000" value=${t} onInput=${e => setT(e.target.value)}></textarea><//>`}<div class="end"><${Btn} type="submit" c=${dlg === 'reject' ? 'no' : 'pri'} disabled=${dlg === 'forward' && !to}>${{ forward: 'Forward', answer: 'Send answer', reject: 'Reject', reply: 'Send answer' }[dlg]}<//></div></form><//>`}
  </article>`;
}
export function PointsPage() {
  const ch = isChair(), u = me(), [tab, setTab] = useState('points'), [dlg, setDlg] = useState(null), all = list('points'), pend = all.filter(p => p.status === 'pending');
  if (!ch) { const forMe = all.filter(p => !p.motion && p.from !== u.id && (p.fwd || p.to) === u.id), mine = all.filter(p => p.from === u.id).sort(byTime), mot = pend.filter(p => p.motion && p.from !== u.id);
    return html`<div class="head"><h1>Points and motions</h1><div class="row"><${Btn} c="pri" on=${() => setDlg('poi')}>Send a POI<//><${Btn} on=${() => setDlg('order')}>Other points<//><${Btn} on=${() => setDlg('motion')}>Raise a motion<//></div></div>
      <div class="cols even"><div><section class="panel"><h2>For you</h2>${forMe.length ? forMe.sort(byTime).map(p => html`<${PointCard} key=${p.id} p=${p} />`) : html`<p class="mute">Questions the chair forwards to you appear here.</p>`}</section>${mot.length > 0 && html`<section class="panel"><h2>Motions on the table</h2>${mot.map(p => html`<${PointCard} key=${p.id} p=${p} />`)}</section>`}</div>
      <section class="panel"><h2>Sent by you</h2>${mine.length ? mine.map(p => html`<${PointCard} key=${p.id} p=${p} />`) : html`<p class="mute">You have not raised anything yet.</p>`}</section></div>${dlg && html`<${SendPoint} kind=${dlg} close=${() => setDlg(null)} />`}`; }
  const pts = pend.filter(p => !p.motion).sort((a, b) => !!b.urgent - !!a.urgent || a.at - b.at), mot = pend.filter(p => p.motion).sort((a, b) => MOTIONS[a.motion.k].rank - MOTIONS[b.motion.k].rank || (b.motion.total || 0) - (a.motion.total || 0)), live = all.filter(p => ['accepted', 'forwarded'].includes(p.status) && !p.motion).sort(byTime), past = all.filter(p => !['pending'].includes(p.status) && !live.includes(p)).sort(byTime), show = { points: pts, motions: mot, live, past }[tab];
  return html`<div class="head"><h1>Points and motions</h1><${Btn} on=${() => act('cfg', { points: !com().cfg.points })}>${com().cfg.points ? 'Pause new ones' : 'Accept new ones'}<//></div>
    <${Seg} label="Show" v=${tab} on=${setTab} opts=${[['points', 'Points', pts.length], ['motions', 'Motions', mot.length], ['live', 'In progress', live.length], ['past', 'Dealt with']]} />
    ${tab === 'motions' && mot.length > 1 && html`<p class="mute">Most disruptive first, which is the order they are normally voted on.</p>`}
    <div class="cards">${show.slice(0, 80).map(p => html`<${PointCard} key=${p.id} p=${p} />`)}</div>
    ${!show.length && html`<${Empty} t=${{ points: 'No points are waiting.', motions: 'No motions are waiting.', live: 'Nothing is in progress.', past: 'Nothing has been dealt with yet.' }[tab]} />`}
    ${['points', 'motions'].includes(tab) && show.length > 1 && html`<${Btn} c="no" confirm on=${() => act('points.clear', { kind: tab === 'motions' ? 'motion' : 'point' })}>Reject all ${show.length}<//>`}`;
}

/* ---------- voting ---------- */
export function VoteSheet() {
  const v = list('votes', v => v.open)[0], u = me(), [big, setBig] = useState(true); useEffect(() => setBig(true), [v?.id]);
  if (!v || isChair() || !v.elig.includes(u.id)) return null; const b = v.ballots[u.id], no = v.noAbstain || com().session.roll[u.id] === 'pv', r = v.ref?.t === 'reso' && v.ref.id;
  if (!big) return html`<button class="votetab" onClick=${() => setBig(true)}>Voting is open. ${b ? `You voted ${b}.` : 'Cast your vote'}</button>`;
  const cast = x => act('vote.cast', { id: v.id, v: x });
  return html`<div class="votewrap"><section class="vote" role="dialog" aria-label="Cast your vote"><p>${v.kind === 'procedural' ? 'Procedural vote' : 'Vote'}</p><h2>${v.title}</h2>
    <div class="ballot"><button aria-pressed=${b === 'for'} onClick=${() => cast('for')}>For</button><button class="ag" aria-pressed=${b === 'against'} onClick=${() => cast('against')}>Against</button>${!no && html`<button class="ab" aria-pressed=${b === 'abstain'} onClick=${() => cast('abstain')}>Abstain</button>`}</div>
    <p>${b ? `You voted ${b}. You can change it until the chair closes voting.` : no ? 'Your delegation cannot abstain on this vote.' : 'Your vote is sent as soon as you tap.'}</p><div class="row">${r && html`<a class="btn" href=${'#/resolutions/' + r} onClick=${() => setBig(false)}>Read the resolution</a>`}<button class="btn" onClick=${() => setBig(false)}>${b ? 'Close' : 'Not yet'}</button></div></section></div>`;
}
export const Result = ({ v }) => { const n = v.result, t = n.for + n.against + n.abstain || 1; return html`<div class="result"><div class="rbar"><i class="f" style=${`flex:${n.for}`}></i><i class="g" style=${`flex:${n.against}`}></i><i class="b" style=${`flex:${n.abstain}`}></i></div><p><b>${n.for}</b> for, <b>${n.against}</b> against, <b>${n.abstain}</b> abstaining${n.veto.length ? `. Vetoed by ${n.veto.map(name).join(', ')}` : ''}</p></div>`; };
export function VotingPage() {
  const ch = isChair(), vs = list('votes').sort(byTime), v = vs.find(x => x.open), [n, setN] = useState(false), c = com();
  return html`<div class="head"><h1>Voting</h1>${ch && !v && html`<${Btn} c="pri" on=${() => setN(true)}>Open a vote<//>`}</div>
    ${v && (ch ? html`<${LiveVote} v=${v} />` : html`<p class="callout">${v.title}: ${v.count} of ${v.elig.length} delegations have voted.</p>`)}
    ${vs.filter(x => !x.open).map(x => html`<details class="panel past" key=${x.id}><summary><span class=${'tag ' + (x.result.pass ? 'passed' : 'failed')}>${x.result.pass ? 'Passed' : 'Failed'}</span><b>${x.title}</b><span class="mute">${when(x.closed)}</span><${Result} v=${x} /></summary><div class="three">${[['for', 'For'], ['against', 'Against'], ['abstain', 'Abstained']].map(([k, t]) => html`<div><h3>${t}</h3>${Object.entries(x.ballots).filter(([, b]) => b === k).map(([id]) => html`<${Who} id=${id} />`)}</div>`)}</div></details>`)}
    ${!vs.length && html`<${Empty} t=${ch ? 'No votes yet. Open one here, from a resolution or from a motion.' : 'No votes yet. When the chair opens one, it appears on your screen.'} />`}
    ${n && html`<${NewVote} close=${() => setN(false)} />`}`;
}
function LiveVote({ v }) {
  const c = com(), n = { for: 0, against: 0, abstain: 0 }; Object.values(v.ballots).forEach(b => n[b]++); const wait = v.elig.filter(id => !v.ballots[id]);
  return html`<section class="panel live"><header><div><p class="mute">${v.kind === 'procedural' ? 'Procedural' : 'Substantive'}, ${THRESH[v.threshold].toLowerCase()}${v.veto ? ', veto applies' : ''}</p><h2>${v.title}</h2></div><div class="row"><${Btn} c="pri" confirm=${wait.length ? `${wait.length} have not voted. Close anyway` : false} on=${() => act('vote.close', { id: v.id })}>Close voting<//><${Btn} confirm on=${() => act('vote.close', { id: v.id, cancel: true })}>Cancel vote<//></div></header>
    <div class="tally"><div><b>${n.for}</b>For</div><div class="g"><b>${n.against}</b>Against</div><div class="b"><b>${n.abstain}</b>Abstain</div><div class="w"><b>${wait.length}</b>Waiting</div></div>
    <p class="mute">Delegates vote on their own screens. You can also record a raised placard here.</p>
    <div class="rows">${v.elig.map(person).sort((a, b) => a.name.localeCompare(b.name)).map(p => html`<div class="rw" key=${p.id}><${Who} p=${p} /><${Seg} c="vs" label=${'Vote of ' + p.name} v=${v.ballots[p.id]} on=${x => act('vote.cast', { id: v.id, uid: p.id, v: v.ballots[p.id] === x ? null : x })} opts=${[['for', 'For'], ['against', 'Against'], ...(v.noAbstain || c.session.roll[p.id] === 'pv' ? [] : [['abstain', 'Abstain']])]} /></div>`)}</div></section>`;
}
export function NewVote({ close, rid, aid }) {
  const rs = list('resos', r => ['floor', 'approved'].includes(r.status)), am = list('amends', a => ['accepted', 'floor'].includes(a.status)), [on, setOn] = useState(rid ? 'r' + rid : aid ? 'a' + aid : com().session.amendId ? 'a' + com().session.amendId : com().session.resoId ? 'r' + com().session.resoId : 'q'), [title, setTitle] = useState(''), [kind, setKind] = useState('procedural'), [th, setTh] = useState('simple'), [noA, setNoA] = useState(false), free = on === 'q';
  return html`<${Modal} title="Open a vote" close=${close}><form onSubmit=${async e => { e.preventDefault(); if (await act('vote.open', { kind: free ? kind : 'substantive', threshold: th, title, noAbstain: noA, rid: on[0] === 'r' ? on.slice(1) : undefined, aid: on[0] === 'a' ? on.slice(1) : undefined })) { close(); go('#/voting'); } }}>
    <${Field} l="Vote on"><select value=${on} onChange=${e => setOn(e.target.value)}>${rs.map(r => html`<option value=${'r' + r.id}>${r.code}: ${r.title}</option>`)}${am.map(a => html`<option value=${'a' + a.id}>Amendment by ${name(a.by)} to ${one('resos', a.rid)?.code}</option>`)}<option value="q">Another question</option></select><//>
    ${free && html`<${Field} l="Question"><input required maxlength="200" value=${title} onInput=${e => setTitle(e.target.value)} /><//><${Seg} label="Type" v=${kind} on=${setKind} opts=${[['procedural', 'Procedural, no abstentions'], ['substantive', 'Substantive']]} />`}
    <${Field} l="Majority needed"><select value=${th} onChange=${e => setTh(e.target.value)}><option value="simple">Simple majority</option><option value="twothirds">Two-thirds majority</option><option value="unanimous">Unanimous</option></select><//>
    ${!(free && kind === 'procedural') && html`<label class="check"><input type="checkbox" checked=${noA} onChange=${e => setNoA(e.target.checked)} />Divide the house: no abstentions</label>`}
    <div class="end"><${Btn} type="submit" c="pri">Open voting<//></div></form><//>`;
}

/* ---------- delegations: roll call and marks ---------- */
const CATS = [['speaking', 'Speaking'], ['diplomacy', 'Diplomacy'], ['writing', 'Writing'], ['rules', 'Procedure']];
export function PeoplePage() {
  const c = com(), ds = delegates(), r = c.session.roll, [tab, setTab] = useState('roll'), [edit, setEdit] = useState(null), pts = list('points'), rs = list('resos'), am = list('amends'), st = d => { const s = D.speech[d.id] || [0, 0]; return { sp: s[0], sec: s[1], pt: pts.filter(p => p.from === d.id && p.status !== 'withdrawn').length, rs: rs.filter(x => x.by === d.id && !['draft', 'withdrawn'].includes(x.status)).length, co: rs.filter(x => x.status !== 'draft' && x.co.some(y => y.uid === d.id && y.ok)).length, am: am.filter(a => a.by === d.id).length }; };
  const total = d => { const m = one('marks', d.id); return m ? Object.values(m.s).reduce((a, b) => a + b, 0) : 0; };
  const exp = () => save(`${c.abbr}-delegates.csv`, csv([['Delegation', 'Delegate', 'School', 'Roll', 'Speeches', 'Speaking seconds', 'Points and motions', 'Resolutions', 'Co-submitted', 'Amendments', ...CATS.map(x => x[1]), 'Total', 'Note'], ...ds.map(d => { const s = st(d), m = one('marks', d.id) || { s: {} }; return [d.name, d.person, d.school, { p: 'Present', pv: 'Present and voting', a: 'Absent' }[r[d.id]] || '', s.sp, s.sec, s.pt, s.rs, s.co, s.am, ...CATS.map(x => m.s[x[0]] ?? ''), total(d), m.note]; })]));
  if (!ds.length) return html`<h1>Delegations</h1><${Empty} t="This committee has no delegates yet. They appear here as they register, or the organiser can add them." />`;
  return html`<div class="head"><h1>Delegations</h1><${Btn} on=${exp}>Download CSV<//></div>
    <${Seg} label="Show" v=${tab} on=${setTab} opts=${[['roll', 'Roll call'], ['marks', 'Activity and marks']]} />
    ${tab === 'roll' ? html`<section class="panel"><${Quorum} r=${rollStats()} /><div class="row"><${Btn} c="sm" on=${() => act('roll', { all: true, v: 'p' })}>Mark all present<//><${Btn} c="sm" confirm on=${() => act('roll', { all: true })}>Clear roll<//></div></section>
      <section class="panel rows">${ds.map(d => html`<div class="rw" key=${d.id}><${Who} p=${d} sub=${[d.person, d.on ? 'Online' : 'Offline', d.observer && 'Observer'].filter(Boolean).join(', ')} /><${Seg} c="roll" label=${'Roll call for ' + d.name} v=${r[d.id]} on=${v => act('roll', { uid: d.id, v: r[d.id] === v ? null : v })} opts=${[['p', 'Present'], ['pv', 'Present and voting'], ['a', 'Absent']]} /><button class="btn sm" onClick=${() => setEdit(d.id)}>More</button></div>`)}</section>`
    : html`<section class="panel rows"><p class="mute">Only chairs and admins see marks. Highest total first.</p>${[...ds].sort((a, b) => total(b) - total(a)).map(d => { const s = st(d); return html`<div class="rw" key=${d.id}><${Who} p=${d} sub=${`${plural(s.sp, 'speech', 'speeches')} (${mmss(s.sec)}), ${plural(s.pt, 'point')}, ${plural(s.rs, 'resolution')}, ${plural(s.am, 'amendment')}`} /><b class="total">${total(d)}<small> / 20</small></b><button class="btn sm" onClick=${() => setEdit(d.id)}>Mark</button></div>`; })}</section>`}
    ${edit && html`<${DelDialog} id=${edit} s=${st(person(edit))} close=${() => setEdit(null)} />`}`;
}
function DelDialog({ id, s, close }) {
  const p = person(id), m = one('marks', id) || { s: {}, note: '' }, [note, setNote] = useState(m.note), muted = (com().session.noNotes || []).includes(id);
  return html`<${Modal} title=${p.name} close=${close}>${p.person && html`<p><b>${p.person}</b>, ${p.school}</p>`}<p class="mute">Username: ${p.username}. ${plural(s.sp, 'speech', 'speeches')}, ${plural(s.pt, 'point')}, ${plural(s.rs, 'resolution')}, ${s.co} co-submitted.</p>
    ${CATS.map(([k, t]) => html`<div class="rw"><b>${t}</b><${Seg} label=${t} v=${m.s[k]} on=${v => act('mark', { uid: id, k, v })} opts=${[0, 1, 2, 3, 4, 5].map(n => [n, n])} /></div>`)}
    <${Field} l="Private note"><textarea rows="3" value=${note} onInput=${e => setNote(e.target.value)} onBlur=${() => note !== m.note && act('mark', { uid: id, note })}></textarea><//>
    <div class="row"><a class="btn" href=${'#/notes/' + id} onClick=${close}>Send a note</a><${Btn} on=${() => act('note.mute', { uid: id, on: !muted })}>${muted ? 'Allow their notes' : 'Pause their notes'}<//><${Btn} confirm="Reset? Their old password stops working" on=${() => act('user.reset', { id })}>New password<//></div><//>`;
}

/* ---------- projector ---------- */
export function Screen() {
  const c = com(), s = c.session, r = s.resoId && one('resos', s.resoId), a = s.amendId && one('amends', s.amendId), v = list('votes', x => x.open)[0], last = list('votes', x => !x.open).sort((x, y) => y.closed - x.closed)[0], fresh = last && Date.now() - last.closed < 45000 ? last : null, pt = s.pointId && one('points', s.pointId), q = rollStats(), [, f] = useState(0); useEffect(() => { const t = setInterval(() => f(x => x + 1), 5000); return () => clearInterval(t); }, []);
  return html`<div class="screen"><header><b>${D.mun.name}</b><span>${c.name}</span><button class="btn line" onClick=${() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()}>Full screen</button></header>
    <main><div class="s-left"><p class="st-mode">${MODES[s.mode]}</p><h1>${s.mode === 'mod' && s.label ? s.label : s.topic || c.name}</h1>
      ${v ? html`<div class="s-vote"><p>Now voting</p><h2>${v.title}</h2><strong>${Object.keys(v.ballots).length} of ${v.elig.length}</strong></div>` : fresh ? html`<div class="s-vote"><p>${fresh.title}</p><strong>${fresh.result.pass ? 'Passed' : 'Failed'}</strong><${Result} v=${fresh} /></div>` : html`<${Clock} k=${s.clock} c="giant" />`}
      ${r && html`<p class="s-reso">${a ? `Amendment by ${name(a.by)} to ` : ''}<b>${r.code}</b> ${r.title}. Main submitter: ${name(r.by)}</p>`}</div>
    <div class="s-right">${pt ? html`<div class="s-pt"><p>${name(pt.from)} asks${pt.fwd || pt.to !== 'chair' ? ' ' + name(pt.fwd || pt.to) : ''}</p><h2>${pt.text || POINTS[pt.type]?.name}</h2>${(pt.reply || pt.answer) && html`<blockquote>${pt.reply || pt.answer}</blockquote>`}</div>` : s.speaker ? html`<${Placard} id=${s.speaker.uid} big /><${Clock} k=${s.sp} c="huge" /><p>${POI[s.speaker.pois]}</p>` : html`<div class="placard big blank"><b>${c.abbr}</b></div>`}
      ${s.queue.length > 0 && html`<ol>${s.queue.slice(0, 6).map(id => html`<li><${Who} id=${id} w=${34} /></li>`)}</ol>`}</div></main>
    <footer>${q.here} of ${q.total} present${q.here ? `. Simple majority ${q.simple}, two-thirds ${q.two}` : ''}</footer></div>`;
}
