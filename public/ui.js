// Shared state, server calls and small components.
import { html, render, createContext, useContext, useState, useEffect, useRef, useMemo } from '/vendor/preact-htm.js';
import { CNAME, COUNTRIES, findCountry, matches } from '/countries.js';
import { MOTIONS, RESO_STATUS, PRESETS } from '/rules.js';
export { daysTo } from '/days.js';
export { html, render, useState, useEffect, useRef, useMemo };

/* ---------- live state ---------- */
export const S = { ready: false, live: false, toasts: [], creds: null };
export const D = {}; // everything the server has sent, by key
let offset = 0, redraw = () => {}, es;
export const setRedraw = f => { redraw = f; };
export const draw = () => redraw();
export const now = () => Date.now() + offset;
export const list = (k, f) => { const a = []; for (const x in D) if (x.startsWith(k + '/') && (!f || f(D[x]))) a.push(D[x]); return a; };
export const one = (k, id) => D[k + '/' + id];
export const me = () => D.me || {};
export const isAdm = () => ['admin', 'host', 'owner'].includes(me().role);
export const isOwner = () => me().role === 'owner';
export const isChair = () => ['chair', 'admin', 'host', 'owner'].includes(me().role);
export const com = () => D.com;
export const person = id => id === 'chair' ? { id, name: 'Chair', country: 'un' } : one('people', id) || { id, name: 'Former delegation', country: '' };
export const name = id => person(id).name;
export const delegates = () => list('people', p => p.role === 'delegate').sort((a, b) => a.name.localeCompare(b.name));
export const byTime = (a, b) => b.at - a.at;

export function connect(cid) {
  es?.close(); for (const k in D) delete D[k];
  es = new EventSource(`/api/stream?cid=${cid || ''}&mid=${S.mid || ''}`);
  es.onmessage = e => {
    const m = JSON.parse(e.data); offset = m.now - Date.now(); S.live = true;
    if (m.first) for (const k in D) delete D[k]; // a reconnect starts from a clean copy
    const old = {}; for (const k in m.set) old[k] = D[k];
    Object.assign(D, m.set); m.del.forEach(k => delete D[k]);
    if (!m.first && S.ready) notify(m.set, old);
    S.ready = true; draw();
  };
  es.addEventListener('bye', () => { es.close(); location.reload(); });
  es.onerror = () => { if (S.live) { S.live = false; draw(); } if (es.readyState === 2) setTimeout(async () => { const r = await fetch('/api/public').then(x => x.json()).catch(() => null); r && !r.in ? location.reload() : connect(cid); }, 3000); };
}
const keep = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
export const switchCom = id => { keep('munos-cid', id); S.cid = id; connect(id); };
export const switchMun = id => { keep('munos-mid', id); S.mid = id; switchCom(null); };

// The same request sent again while the first is still on its way, by a double click or a second Enter, counts once. Points are the exception: two quick taps mean two points.
const flying = new Map();
export function api(path, body, raw) {
  if (raw || body?.a === 'point.add') return call(path, body, raw);
  const k = path + JSON.stringify(body || {}); if (flying.has(k)) return flying.get(k);
  const p = call(path, body).finally(() => flying.delete(k)); flying.set(k, p); return p;
}
async function call(path, body, raw) {
  let r; try { r = await fetch('/api/' + path, { method: body === undefined && raw === 'get' ? 'GET' : 'POST', headers: { 'x-munos': '1', ...(raw ? {} : { 'content-type': 'application/json' }) }, body: raw === 'get' ? undefined : raw ? body : JSON.stringify(body || {}) }); }
  catch { throw new Error('No connection. Check the Wi-Fi and try again.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Please try again.'), j); return j;
}
// Runs an action. Shows the reason if it fails, and returns null.
export async function act(a, body = {}, ok) {
  try { const r = await api('do', { cid: S.cid, mid: S.mid, ...body, a }); if (ok) toast(ok); if (r.creds?.length) { S.creds = r; draw(); } return r; }
  catch (e) { toast(e.message, 'bad'); return null; }
}
export async function upload(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('Files can be 10 MB at most.');
  return api(`upload?name=${encodeURIComponent(file.name)}&cid=${S.cid || ''}`, file, true);
}

/* ---------- notifications ---------- */
let tid = 0;
export function toast(text, kind = '', go) { if (S.toasts.some(t => t.text === text)) return; const t = { id: ++tid, text, kind, go }; S.toasts = [...S.toasts.slice(-3), t]; draw(); setTimeout(() => { S.toasts = S.toasts.filter(x => x !== t); draw(); }, kind === 'big' ? 8000 : 4500); }
// Only things that need this person. Nothing pops up for routine changes.
function notify(set, old) {
  if (location.hash.startsWith('#/screen')) return;
  const u = me(), ch = isChair(), say = (t, go) => { if (go !== location.hash) toast(t, '', go); };
  for (const k in set) {
    const [c, id] = k.split('/'), v = set[k], o = old[k];
    if (c === 'notes' && !v.read && v.status === 'delivered' && o?.status !== 'delivered' && v.to === (ch ? 'chair' : u.id)) say(`Note from ${name(v.from)}`, '#/notes/' + v.from);
    if (c === 'resos' && ch && v.status === 'submitted' && o?.status !== 'submitted' && o?.status !== 'rejected') say(`${name(v.by)} submitted a resolution`, '#/resolutions/' + id);
    if (c === 'resos' && ch && v.status === 'withdrawn' && o && o.status !== 'withdrawn') say(`${name(v.by)} withdrew “${v.title}”`, '#/resolutions/' + id);
    if (c === 'resos' && !ch) { const x = v.co.find(x => x.uid === u.id); if (x && x.ok === null && !o?.co.some(y => y.uid === u.id)) say(`${name(v.by)} wants you as an allied country`, '#/resolutions/' + id); if (v.by === u.id && o && o.status !== v.status && ['approved', 'changes', 'rejected'].includes(v.status)) say(`Your resolution: ${RESO_STATUS[v.status].toLowerCase()}`, '#/resolutions/' + id); }
    if (c === 'amends' && ch && !o) say(`Amendment from ${name(v.by)}`, '#/resolutions/' + v.rid);
    if (c === 'motions' && ch && !o) say(`Motion from ${name(v.from)}`, '#/motions');
    if (c === 'votes' && !ch && !v.open && o?.open) say(`${v.title}: ${v.result.pass ? 'passed' : 'failed'}`, '#/motions');
    if (c === 'reqs' && v.status === 'waiting' && !o) say(`${v.school} wants to host a MUN`, '#/schools');
    if (c === 'teams' && isAdm() && !o) say(`${v.school} signed up`, '#/admin/signups');
    if (k === 'team' && o && v.ok && !o.ok) toast('The organisers confirmed your school', 'big', '#/team');
    if (c === 'muns' && isOwner() && !o) say(`New MUN: ${v.name}`, '#/muns');
    if (k === 'mun' && o && v.on && !o.on && !isAdm() && u.role !== 'director') say(ch ? 'The MUN has started' : 'The MUN has started. You can upload resolutions now.', '#/resolutions');
    if (k === 'mun' && o && o.status !== v.status && isAdm() && !isOwner()) say(v.status === 'live' ? 'Your MUN has been approved' : 'Your MUN’s status changed', '#/admin');
  }
}

/* ---------- formatting ---------- */
export const clockAt = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const when = t => new Date(t).toDateString() === new Date().toDateString() ? clockAt(t) : new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + clockAt(t);
export const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
export const plural = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
export function save(nameOf, text, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: type + ';charset=utf-8' })); a.download = nameOf; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
export const csv = rows => rows.map(r => r.map(v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');

/* ---------- components ---------- */
const P = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', muns: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
   floor: 'M3 20h18M5 20v-7l7-4 7 4v7M12 4v5', points: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', resolutions: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7', notes: 'M4 5h16v11H9l-5 4z', voting: 'M4 12l5 5L20 6', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3.5 2.6 3.5 5.5', documents: 'M3 6h6l2 2h10v11H3z', rules: 'M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-5a2 2 0 0 0-2 2', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5', admin: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', more: 'M5 12h.01M12 12h.01M19 12h.01', x: 'M6 6l12 12M18 6L6 18', up: 'M6 14l6-6 6 6', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', down: 'M6 10l6 6 6-6', play: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14', reset: 'M4 5v5h5M4.5 10a8 8 0 1 1-.5 4', screen: 'M3 5h18v11H3zM8 20h8', plus: 'M12 5v14M5 12h14', hand: 'M5 9h14l2 10H3zM8 9V5h8v4', horn: 'M4 10v4h4l7 4V6l-7 4zM18 9c1.5 1.5 1.5 4.5 0 6', sound: 'M4 10v4h4l5 4V6l-5 4zM17 9c1.5 1.5 1.5 4.5 0 6', mute: 'M4 10v4h4l5 4V6l-5 4zM17 10l4 4M21 10l-4 4', out: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4', file: 'M6 3h9l4 4v14H6zM14 3v5h5', print: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z'
};
export const Icon = ({ n, s = 20 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[n]} /></svg>`;
export const Logo = ({ s = 30 }) => html`<span class="lg"><svg width=${s} height=${s} viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="10.5" stroke-linecap="round"><path d="M9 54V31a23 23 0 0 1 46 0V54M32 54V35" /></g></svg>MUNdesk</span>`;
// Less common actions stay folded away.
export const More = ({ t = 'More options', children }) => html`<details class="more"><summary>${t}</summary><div>${children}</div></details>`;
export const Flag = ({ c, w = 24 }) => c ? html`<img class="flag" src=${`/flags/${c}.svg`} width=${w} height=${w * .75} alt="" loading="lazy" />` : html`<span class="flag none" style=${`width:${w}px;height:${w * .75}px`}></span>`;
export const Who = ({ id, p, sub, w = 24 }) => { p = p || person(id); return html`<span class="who"><${Flag} c=${p.country} w=${w} /><span><b>${p.name}</b>${sub && html`<small>${sub}</small>`}</span></span>`; };
export function Placard({ id, big, children }) { const p = person(id); return html`<div class=${'placard' + (big ? ' big' : '')}><${Flag} c=${p.country} w=${big ? 72 : 30} /><b>${p.name}</b>${children}</div>`; }
// A form that cannot be sent twice. Its submit button is off until the answer comes back, and a field that needs attention is never left hidden in a folded section.
const Sending = createContext(false);
export function Form({ on, children, ...rest }) {
  const [busy, setBusy] = useState(false), lock = useRef(false), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const send = async e => { e.preventDefault(); if (lock.current) return; lock.current = true; setBusy(true); try { await on(e); } finally { lock.current = false; alive.current && setBusy(false); } };
  return html`<${Sending.Provider} value=${busy}><form ...${rest} aria-busy=${busy} onSubmit=${send} onInvalidCapture=${e => { for (let d = e.target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }}>${children}</form><//>`;
}
// A button that shows it is working, and asks for a second tap when "confirm" is set.
export function Btn({ on, children, c = '', confirm, disabled, label, type = 'button', ...rest }) {
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), t = useRef(), alive = useRef(true), lock = useRef(false), asked = useRef(0), sending = useContext(Sending) && type === 'submit';
  useEffect(() => () => { alive.current = false; clearTimeout(t.current); }, []);
  const go = async e => {
    if (lock.current || confirm && ask && e.detail > 1 && Date.now() - asked.current < 350) return; // a double click is not a confirmation
    if (confirm && !ask) { asked.current = Date.now(); setAsk(true); t.current = setTimeout(() => setAsk(false), 4000); return; }
    setAsk(false); if (!on) return; lock.current = true; setBusy(true); try { await on(e); } finally { lock.current = false; alive.current && setBusy(false); }
  };
  return html`<button type=${type} class=${'btn ' + c + (ask ? ' ask' : '')} disabled=${disabled || busy || sending} aria-label=${ask ? undefined : label} title=${label} onClick=${go} ...${rest}>${ask ? (typeof confirm === 'string' ? confirm : 'Tap again to confirm') : children}</button>`;
}
export const Seg = ({ v, opts, on, label, c = '' }) => html`<div class=${'seg ' + c} role="group" aria-label=${label}>${opts.map(([k, t, n]) => html`<button type="button" aria-pressed=${v === k} onClick=${() => on(k)}>${t}${n ? html`<i class="n">${n}</i>` : ''}</button>`)}</div>`;
// Also drawn inside dialogs, which sit above everything else on the page.
const drop = t => { S.toasts = S.toasts.filter(x => x !== t); draw(); };
export const Toasts = () => html`<div class="toasts" aria-live="polite">${S.toasts.map(t => html`<div key=${t.id} class=${'toast ' + t.kind}>${t.go ? html`<a href=${t.go} onClick=${() => drop(t)}>${t.text}</a>` : html`<button type="button" onClick=${() => drop(t)}>${t.text}</button>`}</div>`)}</div>`;
export function Modal({ title, close, children, wide }) {
  const r = useRef(); useEffect(() => { const d = r.current; d.showModal(); return () => d.open && d.close(); }, []);
  return html`<dialog ref=${r} class=${wide ? 'wide' : ''} onCancel=${e => { e.preventDefault(); close(); }} onMouseDown=${e => e.target === r.current && close()}><div class="mbody"><header><h2>${title}</h2><button type="button" class="btn icon" aria-label="Close" onClick=${close}><${Icon} n="x" /></button></header>${children}</div><${Toasts} /></dialog>`;
}
export const Empty = ({ t, children }) => html`<div class="empty"><p>${t}</p>${children}</div>`;
export const Field = ({ l, h, children }) => html`<label class="field"><span>${l}</span>${children}${h && html`<small>${h}</small>`}</label>`;
export const Tag = ({ s }) => html`<span class=${'tag ' + s}>${RESO_STATUS[s] || s}</span>`;
export const PickDel = ({ v, on, not = [], ph = 'Choose a delegation', first, required }) => html`<select required=${required} aria-label=${ph} value=${v} onChange=${e => on(e.target.value)}><option value="">${ph}</option>${first}${delegates().filter(d => !not.includes(d.id)).map(d => html`<option value=${d.id}>${d.name}</option>`)}</select>`;
export function PickMany({ v, on, not = [] }) {
  const [q, setQ] = useState(''), ds = delegates().filter(d => !not.includes(d.id) && d.name.toLowerCase().includes(q.toLowerCase()));
  return html`<div class="pick">${delegates().length > 10 && html`<input type="search" placeholder="Find a delegation" aria-label="Find a delegation" value=${q} onInput=${e => setQ(e.target.value)} />`}
    <div class="chips">${ds.map(d => html`<button type="button" aria-pressed=${v.includes(d.id)} onClick=${() => on(v.includes(d.id) ? v.filter(x => x !== d.id) : [...v, d.id])}><${Flag} c=${d.country} w=${20} />${d.name}</button>`)}${!ds.length && html`<p class="mute">No delegation matches.</p>`}</div></div>`;
}
export const fmtDay = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDates = (a, b) => { if (a === b) return fmtDay(a); const x = new Date(a + 'T12:00'), y = new Date(b + 'T12:00'); return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? `${x.getDate()} to ${fmtDay(b)}` : `${fmtDay(a)} to ${fmtDay(b)}`; };
export const HOSTS = COUNTRIES.filter(([k]) => !['un', 'eu'].includes(k));
// Chooses the delegations of a committee: presets, tapping flags, or typing names.
export function SeatPicker({ v, on, lock = [] }) {
  const [q, setQ] = useState(''), [t, setT] = useState(''), [o, setO] = useState(false), has = n => v.some(x => x.n.toLowerCase() === n.toLowerCase()), add = l => on([...v, ...l.filter(x => !has(x.n))]), rm = n => !lock.includes(n) && on(v.filter(x => x.n !== n));
  const typed = () => { const l = t.split(/[\n,]/).map(s => s.trim()).filter(Boolean).map(n => { const k = findCountry(n); return k ? { k: k[0], n: k[1], o: false } : { k: '', n, o }; }); add(l.filter((x, i) => l.findIndex(y => y.n.toLowerCase() === x.n.toLowerCase()) === i)); setT(''); };
  return html`<div class="pick"><div class="chips">${Object.entries(PRESETS).map(([k, l]) => html`<button type="button" onClick=${() => add(l.map(k => ({ k, n: CNAME[k], o: false })))}>+ ${k}</button>`)}${v.length > lock.length && html`<button type="button" onClick=${() => on(v.filter(x => lock.includes(x.n)))}>Clear</button>`}</div>
    <input type="search" placeholder="Find a country" aria-label="Find a country" value=${q} onInput=${e => setQ(e.target.value)} />
    <div class="chips tall">${v.filter(x => !x.k).map(x => html`<button type="button" key=${x.n} aria-pressed="true" onClick=${() => rm(x.n)}>${x.n}${x.o ? ' (observer)' : ''}</button>`)}${COUNTRIES.filter(([k, n]) => k !== 'un' && matches(k, n, q)).map(([k, n]) => html`<button type="button" key=${k} aria-pressed=${has(n)} onClick=${() => has(n) ? rm(n) : add([{ k, n, o: false }])}><${Flag} c=${k} w=${20} />${n}</button>`)}</div>
    <div class="inline"><${Field} l="Other delegations" h="Organisations, press or historical states. Separate them with commas, or paste a whole list."><input value=${t} onInput=${e => setT(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); typed(); } }} /><//><label class="check"><input type="checkbox" checked=${o} onChange=${e => setO(e.target.checked)} />Observers, no vote on resolutions</label><button type="button" class="btn" disabled=${!t.trim()} onClick=${typed}>Add</button></div></div>`;
}
export const dayAfter = d => fmtDay(new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10));
// Rises into place the first time it is scrolled into view. "i" staggers items in a row.
const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.setAttribute('data-in', ''); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
export function Rise({ as = 'div', i = 0, c = '', children, ...rest }) {
  const r = useRef(); useEffect(() => { const e = r.current; if (!seen) { e.setAttribute('data-in', ''); return; } seen.observe(e); return () => seen.unobserve(e); }, []);
  return html`<${as} ref=${r} class=${'rise ' + c} style=${`--i:${i}`} ...${rest}>${children}<//>`;
}
export const go = h => S.nav(h); // app.js decides how to get there
export { CNAME, COUNTRIES, MOTIONS, RESO_STATUS };
