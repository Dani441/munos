// Points that chairs add during the day, the winners they choose from them, and how those are shown to the room.
import { html, useState, useRef, useEffect, D, list, one, com, act, person, delegates, name, plural, when, go, csv, save, Icon, Flag, Who, Btn, Seg, Empty, Field, More } from '/ui.js';
import { POINTS, autoPoints } from '/rules.js';

const worked = () => ({ resos: list('resos'), amends: list('amends'), motions: list('motions') });
export function scores() {
  const c = com(), all = c.cfg.auto === false ? null : worked(), given = list('points'), out = {};
  for (const d of delegates()) { const g = given.filter(p => p.uid === d.id), a = all ? autoPoints(d.id, all) : []; out[d.id] = { g, a, total: g.reduce((n, p) => n + p.v, 0) + a.reduce((n, p) => n + p.v, 0), n: k => g.filter(p => p.k === k).length }; }
  return out;
}
const ranked = s => delegates().sort((a, b) => s[b.id].total - s[a.id].total || a.name.localeCompare(b.name));

/* ---------- giving points ---------- */
export function PointsTab() {
  const s = scores(), [by, setBy] = useState('name'), [open, setOpen] = useState(null), ds = delegates(), top = Math.max(1, ...ds.map(d => s[d.id].total)), frozen = useRef([]);
  // While a delegate is open the order stays put, so rows never jump under the chair's finger.
  const want = by === 'top' ? ranked(s) : by === 'quiet' ? [...ds].sort((a, b) => s[a.id].n('speech') - s[b.id].n('speech') || a.name.localeCompare(b.name)) : ds;
  if (!open || frozen.current.by !== by || frozen.current.length !== ds.length) { frozen.current = want.map(d => d.id); frozen.current.by = by; }
  const order = frozen.current.map(id => ds.find(d => d.id === id)).filter(Boolean);
  const exp = () => save(`${com().abbr}-points.csv`, csv([['Country', 'Student', 'School', ...Object.values(POINTS).map(p => p.name), 'Automatic', 'Total', 'Note'], ...ranked(s).map(d => [d.name, d.person, d.school, ...Object.keys(POINTS).map(k => s[d.id].g.filter(p => p.k === k).reduce((n, p) => n + p.v, 0)), s[d.id].a.reduce((n, p) => n + p.v, 0), s[d.id].total, one('marks', d.id)?.note || ''])]));
  return html`<div class="head"><p class="mute">Tap a country, then tap the points. Only chairs and organisers see them.</p><${Seg} label="Order" v=${by} on=${setBy} opts=${[['name', 'A to Z'], ['top', 'Most points'], ['quiet', 'Fewest speeches']]} /></div>
    <div class="pts">${order.map(d => { const x = s[d.id], on = open === d.id, sp = x.n('speech'), q = x.n('question'), off = com().roll[d.id] === 'a'; return html`<div class=${'pr' + (on ? ' on' : '') + (off ? ' away' : '')} key=${d.id}><button type="button" aria-expanded=${on} onClick=${() => setOpen(on ? null : d.id)}><${Flag} c=${d.country} w=${32} /><span class="pn"><b>${d.name}</b><small>${[d.person, off ? 'absent' : sp || q ? [sp && plural(sp, 'speech', 'speeches'), q && plural(q, 'question')].filter(Boolean).join(', ') : 'has not spoken yet'].filter(Boolean).join(', ')}</small><span class="meter"><i style=${`width:${Math.max(0, x.total) / top * 100}%`}></i></span></span><strong key=${x.total} class="bump">${x.total}</strong></button>${on && html`<${Give} d=${d} x=${x} />`}</div>`; })}</div>
    <div class="row"><a class="btn pri" href="#/people/winners">Choose the winners</a><${Btn} on=${exp}>Download<//></div>`;
}
function Give({ d, x }) {
  const m = one('marks', d.id), [t, setT] = useState(m?.note || ''), h = [...x.g].sort((a, b) => b.at - a.at), add = (k, v) => act('point.add', { uid: d.id, k, v });
  return html`<div class="give">${Object.entries(POINTS).map(([k, p]) => html`<div class="gk" key=${k}><span><b>${p.name}</b><small>${p.tip}</small></span><div>${(p.minus ? [-1, -2] : [1, 2, 3]).map(v => html`<button type="button" class=${p.minus ? 'minus' : ''} aria-label=${`${p.name} ${v > 0 ? '+' : ''}${v} for ${d.name}`} onClick=${() => add(k, v)}>${v > 0 ? '+' + v : '−' + -v}</button>`)}</div></div>`)}
    ${h.length > 0 && html`<div class="gh">${h.slice(0, 4).map(p => html`<div key=${p.id}><span><b>${p.v > 0 ? '+' + p.v : '−' + -p.v}</b> ${POINTS[p.k]?.name || p.k} <small>${when(p.at)}</small></span><button type="button" class="lnk" onClick=${() => act('point.undo', { id: p.id })}>Undo</button></div>`)}</div>`}
    ${x.a.length > 0 && html`<p class="mute">Added automatically: ${x.a.map(a => `${a.t} (+${a.v})`).join(', ')}.</p>`}
    <${More} t=${m?.note ? 'Private note (written)' : 'Private note'}><textarea rows="2" maxlength="2000" aria-label=${`Private note about ${d.name}`} value=${t} onInput=${e => setT(e.target.value)} onBlur=${() => t !== (m?.note || '') && act('mark.note', { uid: d.id, note: t }, 'Note saved')}></textarea><//></div>`;
}

/* ---------- choosing the winners ---------- */
export function WinnersTab() {
  const c = com(), s = scores(), r = ranked(s), aw = c.award, [win, setWin] = useState(aw?.win || r[0]?.id), [run, setRun] = useState(aw?.run || r.slice(1, 3).map(d => d.id)), [edit, setEdit] = useState(!aw);
  useEffect(() => { if (!aw) setEdit(true); }, [!aw]);
  if (r.length < 2) return html`<${Empty} t="Winners can be chosen once at least two delegates have signed up." />`;
  const pick = (id, as) => { if (as === 'win') { setWin(id); setRun(run.filter(x => x !== id)); } else if (as === 'run') { if (win === id) return; setRun(run.includes(id) ? run.filter(x => x !== id) : [...run, id].slice(-3)); } };
  if (!edit && aw) return html`<section class="aw"><h2>Winners</h2><div class="awl"><div><small>Winner</small><${Who} id=${aw.win} w=${40} /></div>${aw.run.length > 0 && html`<div><small>${aw.run.length > 1 ? 'Runners-up' : 'Runner-up'}</small>${aw.run.map(id => html`<${Who} key=${id} id=${id} w=${32} />`)}</div>`}</div>
    <h2>Show them to the room</h2><p class="mute">The projector shows only these names. No points, no ranking.</p><div class="row">${aw.stage === 0 ? html`<${Btn} c="pri" on=${() => act('award', { stage: aw.run.length ? 1 : 2 })}>${aw.run.length ? 'Show the runners-up' : 'Show the winner'}<//>` : aw.stage === 1 ? html`<${Btn} c="pri" on=${() => act('award', { stage: 2 })}>Now show the winner<//>` : html`<b>Everyone can see the winners now.</b>`}${aw.stage > 0 && html`<${Btn} on=${() => act('award', { stage: 0 })}>Hide them again<//>`}<a class="btn" href=${'#/screen/' + c.id} target="_blank"><${Icon} n="screen" />Open projector</a></div>
    <div class="row"><${Btn} c="sm" on=${async () => { if (aw.stage) await act('award', { stage: 0 }); setWin(aw.win); setRun(aw.run); setEdit(true); }}>Choose again<//></div></section>`;
  return html`<section class="aw"><h2>Choose the winner and runners-up</h2><p class="mute">We filled in the delegates with the most points. Change them if you see it differently. You can have up to three runners-up.</p>
    <div class="awp">${r.map(d => html`<div key=${d.id} class=${d.id === win ? 'w' : run.includes(d.id) ? 'r' : ''}><${Who} p=${d} sub=${[d.person, plural(s[d.id].total, 'point')].filter(Boolean).join(', ')} /><div class="seg"><button type="button" aria-pressed=${d.id === win} onClick=${() => pick(d.id, 'win')}>Winner</button><button type="button" aria-pressed=${run.includes(d.id)} disabled=${d.id === win} onClick=${() => pick(d.id, 'run')}>Runner-up</button></div></div>`)}</div>
    <div class="end">${aw && html`<${Btn} on=${() => setEdit(false)}>Cancel<//>`}<${Btn} c="pri" disabled=${!win} on=${async () => { if (await act('award', { win, run }, 'Winners saved')) setEdit(false); }}>Save the winners<//></div></section>`;
}

/* ---------- what the room sees: runners-up, then the winner, and nothing else ---------- */
const Name = ({ p, w }) => html`<div class="an"><${Flag} c=${p.country} w=${w} /><div><b>${p.name}</b>${p.person && html`<span>${p.person}${p.school ? `, ${p.school}` : ''}</span>`}</div></div>`;
export function AwardShow({ title, run, win, find = person }) {
  return html`<div class="show"><p class="at">${title}</p>${win && html`<section class="aw1" key="w"><h2>Winner</h2><${Name} p=${find(win)} w=${120} /></section>`}${run?.length > 0 && html`<section class=${'aw2' + (win ? ' low' : '')} key="r"><h2>${run.length > 1 ? 'Runners-up' : 'Runner-up'}</h2><div>${run.map(id => html`<${Name} key=${id} p=${find(id)} w=${win ? 48 : 84} />`)}</div></section>`}</div>`;
}
// The closing ceremony: an organiser steps through every committee.
export function Ceremony() {
  const cs = list('coms', c => c.award).sort((a, b) => a.at - b.at), steps = cs.flatMap(c => [...(c.award.run.length ? [{ c, run: c.award.run }] : []), { c, run: c.award.run, win: c.award.win }]), [i, setI] = useState(-1), x = steps[i], move = n => setI(v => Math.max(-1, Math.min(steps.length - 1, v + n)));
  useEffect(() => { const h = e => { if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); move(1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); move(-1); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, [steps.length]);
  return html`<div class="screen cer"><header><b>${D.mun.name}</b><div class="row"><button class="btn line" disabled=${i < 0} onClick=${() => move(-1)}>Back</button><button class="btn white" disabled=${i >= steps.length - 1} onClick=${() => move(1)}>Next</button><button class="btn line" onClick=${() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()}>Full screen</button><button class="btn line" onClick=${() => go('#/admin/winners')}>Close</button></div></header><main class="idle">${x ? html`<${AwardShow} key=${x.c.id + !!x.win} title=${x.c.name} run=${x.run} win=${x.win} find=${id => one('users', id) || { name: 'Former delegation' }} />` : html`<div><h1>Awards</h1><p>${steps.length ? 'Press Next to begin' : 'No committee has chosen its winners yet'}</p></div>`}</main></div>`;
}
