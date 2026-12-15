// What people see before they log in: the landing page, MUN listings, delegate registration and MUN applications.
import { html, useState, useEffect, useRef, S, draw, api, toast, plural, Icon, Flag, Btn, Seg, Modal, Empty, Field, Toasts, Logo, when, CNAME, HOSTS, fmtDates, daysTo, go } from '/ui.js';
import { ComFields, MunFields, newCom, Creds, defaultSignup } from '/pages.js';
import { Schedule } from '/schedule.js';
import { HelpPage } from '/help.js';

const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
// A first guess from the device's clock. The visitor can change it and the choice is remembered.
const TZ = { Qatar: 'qa', Dubai: 'ae', Riyadh: 'sa', Kuwait: 'kw', Bahrain: 'bh', Muscat: 'om', Amman: 'jo', Beirut: 'lb', Baghdad: 'iq', Tehran: 'ir', Cairo: 'eg', Istanbul: 'tr', Karachi: 'pk', Kolkata: 'in', Calcutta: 'in', Dhaka: 'bd', Colombo: 'lk', Kathmandu: 'np', London: 'gb', Dublin: 'ie', Paris: 'fr', Berlin: 'de', Madrid: 'es', Rome: 'it', Amsterdam: 'nl', Brussels: 'be', Zurich: 'ch', Vienna: 'at', Lisbon: 'pt', Athens: 'gr', Warsaw: 'pl', Prague: 'cz', Stockholm: 'se', Oslo: 'no', Copenhagen: 'dk', Helsinki: 'fi', Budapest: 'hu', Bucharest: 'ro', Moscow: 'ru', New_York: 'us', Chicago: 'us', Denver: 'us', Los_Angeles: 'us', Phoenix: 'us', Toronto: 'ca', Vancouver: 'ca', Mexico_City: 'mx', Sao_Paulo: 'br', Bogota: 'co', Lima: 'pe', Santiago: 'cl', Buenos_Aires: 'ar', Lagos: 'ng', Nairobi: 'ke', Accra: 'gh', Johannesburg: 'za', Casablanca: 'ma', Tunis: 'tn', Algiers: 'dz', Addis_Ababa: 'et', Singapore: 'sg', Kuala_Lumpur: 'my', Jakarta: 'id', Manila: 'ph', Bangkok: 'th', Ho_Chi_Minh: 'vn', Saigon: 'vn', Shanghai: 'cn', Tokyo: 'jp', Seoul: 'kr', Sydney: 'au', Melbourne: 'au', Brisbane: 'au', Perth: 'au', Auckland: 'nz' };
const guess = () => ls.get('munos-country') ?? (TZ[Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').pop()] || '');

const SEATS = 'br jp ng fr qa in ca ke de mx eg kr za no id ar gb tr au pk cl gh se ph'.split(' ');
export const Hall = () => html`<div class="hall" aria-hidden="true">${[0, 1, 2, 3].map(r => html`<div class=${'tier t' + r}>${SEATS.slice(r * 6, r * 6 + 6).map(c => html`<i><${Flag} c=${c} w=${30} /></i>`)}</div>`)}<div class="dais"><b>CHAIR</b></div></div>`;
const Top = ({ plain }) => html`<nav class=${'top' + (plain ? ' plain' : '')} aria-label="Main"><a class="logo" href="#/" aria-label="Comity home"><${Logo} /></a><a href="#/help">How it works</a><a href="#/apply">Host a MUN</a><a class="btn" href="#/login">Log in</a></nav>`;

export function Site({ r, Login }) {
  const [p, id] = r; let x = null;
  if (p === 'login') return html`<${Login} />`;
  if (p === 'mun' && id) x = html`<${MunPage} id=${id} key=${id} />`; else if (p === 'apply') x = html`<${Apply} />`; else if (p === 'help') x = html`<${Top} plain /><main class="wrap page"><${HelpPage} who=${id} /></main>`;
  return html`${x || html`<${Landing} to=${p} />`}<footer class="foot"><div><b><${Logo} /></b><a href="#/muns">Find a MUN</a><a href="#/apply">Host a MUN</a><a href="#/help">How it works</a></div></footer><${Toasts} />${S.creds && html`<${Creds} r=${S.creds} close=${S.creds.go} />`}`;
}

/* ---------- landing ---------- */
function Landing({ to }) {
  const list = useRef(); useEffect(() => { if (to === 'muns') list.current?.scrollIntoView(); }, [to]);
  return html`<header class="hero"><${Top} /><div class="hin"><h1>Model UN without the paperwork</h1><p>Sign up, hand in resolutions, pass notes and vote, all in one place.</p><div class="row"><a class="btn white" href="#/muns" onClick=${e => { if (to === 'muns') { e.preventDefault(); list.current.scrollIntoView(); } }}>Find a MUN</a><a class="btn line" href="#/apply">Host a MUN</a></div></div><${Hall} /></header>
    <div ref=${list} class="anchor"><${Listing} /></div>
    <section class="wrap host"><div><h2>Hosting a MUN?</h2><p>List it here for free. A person checks every request, which keeps spam out.</p><a class="btn pri" href="#/apply">Host a MUN</a></div><ol><li><b>Fill in the form</b>School, dates, committees, countries and chairs.</li><li><b>Wait for approval</b>Log in at any time to see the answer.</li><li><b>Hand out chair logins</b>Chairs upload their research reports.</li><li><b>Delegates register</b>Each one gets a login straight away.</li></ol></section>`;
}
// What a visitor can do with a MUN right now.
const standing = m => { const left = m.seats - m.taken, on = daysTo(m.start) <= 0; return { on, left, go: m.signup === 'open' && left > 0, tag: on ? 'Ongoing' : m.signup === 'soon' ? 'Opens soon' : m.signup === 'closed' ? 'Signups closed' : left ? '' : 'Full', text: m.signup === 'soon' ? `Signups open ${when(m.opens)}` : m.signup === 'open' && left ? `${plural(left, 'place')} left${m.closes ? `. Closes ${when(m.closes)}` : ''}` : m.signup === 'open' ? 'Every place is taken' : 'Signups have closed' }; };
const LoginLink = ({ c = '' }) => html`<a class=${'btn ' + c} href="#/login">Taking part? Log in</a>`;
function Row({ m, all }) {
  const d = new Date(m.start + 'T12:00'), s = standing(m), h = '#/mun/' + m.id;
  return html`<article><span class="cal"><b>${d.getDate()}</b>${d.toLocaleDateString('en-GB', { month: 'short' })}</span><div class="minfo"><h3><a href=${h}>${m.name}</a>${s.tag && html`<span class=${'tag ' + (s.on ? 'passed' : '')}>${s.tag}</span>`}</h3><span>${m.school}, ${m.city}${all ? ', ' + CNAME[m.country] : ''}</span><span class="mute">${fmtDates(m.start, m.end)}${m.fee ? `. ${m.fee}` : ''}</span></div><div class="mfree">${s.go ? html`<a class="btn pri" href=${h}>Sign up</a>` : m.signup === 'soon' ? html`<a class="btn" href=${h}>View</a>` : html`<${LoginLink} />`}<small>${s.text}</small></div></article>`;
}
function Listing() {
  const rank = m => ({ open: 0, soon: 1, closed: 2 })[m.signup], ms = [...(S.pub.muns || [])].sort((a, b) => rank(a) - rank(b) || a.start.localeCompare(b.start)), [c, setC] = useState(guess), [q, setQ] = useState(''), pick = v => { setC(v); try { localStorage.setItem('munos-country', v); } catch {} }, here = ms.filter(m => !c || m.country === c), show = here.filter(m => [m.name, m.school, m.city, ...m.coms].join(' ').toLowerCase().includes(q.toLowerCase())), away = ms.length - here.length;
  return html`<section class="wrap listing"><div class="lhead"><h2>${c ? `MUNs in ${CNAME[c]}` : 'MUNs everywhere'}</h2><div class="inline"><${Field} l="Your country"><select value=${c} onChange=${e => pick(e.target.value)}><option value="">All countries</option>${HOSTS.map(([k, n]) => html`<option value=${k}>${n}${ms.some(m => m.country === k) ? ` (${ms.filter(m => m.country === k).length})` : ''}</option>`)}</select><//>${here.length > 3 && html`<${Field} l="Find"><input type="search" placeholder="Name, school, city" value=${q} onInput=${e => setQ(e.target.value)} /><//>`}</div></div>
    ${show.length > 0 && html`<div class="mlist">${show.map(m => html`<${Row} m=${m} all=${!c} key=${m.id} />`)}</div>`}
    ${!show.length && html`<${Empty} t=${q ? 'No MUN matches your search.' : c ? `No MUNs are listed in ${CNAME[c]} right now.` : 'No MUNs are listed right now.'}><div class="row">${!q && away > 0 && html`<button class="btn" onClick=${() => pick('')}>Show all ${ms.length} in other countries</button>`}<a class="btn pri" href="#/apply">Host the first one</a></div><//>`}</section>`;
}

/* ---------- one MUN ---------- */
function MunPage({ id }) {
  const [m, setM] = useState(null), [err, setErr] = useState(''), [seat, setSeat] = useState(null), load = () => api('mun/' + id, undefined, 'get').then(setM, e => setErr(e.message));
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 20000); return () => clearInterval(t); }, []);
  if (err && !m) return html`<${Top} plain /><main class="wrap page"><${Empty} t=${err}><a class="btn" href="#/muns">See other MUNs</a><//></main>`;
  if (!m) return html`<${Top} plain /><p class="boot">Loading…</p>`;
  const n = daysTo(m.start), s = standing(m);
  return html`<header class="munhead"><${Top} /><div class="wrap"><p>${m.school}</p><h1>${m.name}</h1><p class="big">${fmtDates(m.start, m.end)}. ${[m.venue, m.city, CNAME[m.country]].filter(Boolean).join(', ')}</p><p>${n > 0 ? `${plural(n, 'day')} to go` : 'Ongoing'}. ${s.text}.${m.fee ? ` Fee: ${m.fee}.` : ''}</p>${!s.go && m.signup !== 'soon' && html`<div><${LoginLink} c="white" /></div>`}</div></header>
    <main class="wrap page"><div class="cols munp"><div><h2>${s.go ? 'Choose your committee and country' : 'Committees'}</h2>${m.coms.map((c, i) => { const f = c.seats.filter(x => !x.t).length; return html`<details class="panel com" key=${c.id} open=${m.coms.length < 3 || !i}><summary><span><b>${c.name}</b><small>${c.abbr}. ${f ? `${f} of ${c.seats.length} free` : 'Full'}</small></span></summary>${c.topics.length > 0 && html`<ol class="topics">${c.topics.map(t => html`<li>${t}</li>`)}</ol>`}<div class="seats pickseat">${[...c.seats].sort((a, b) => a.t - b.t || a.n.localeCompare(b.n)).map(x => html`<button key=${x.n} disabled=${x.t || !s.go} onClick=${() => setSeat({ c, x })}><${Flag} c=${x.k} w=${26} /><span>${x.n}${x.o ? html`<small>Observer</small>` : ''}</span>${x.t && html`<small>Taken</small>`}</button>`)}</div></details>`; })}</div>
      <div>${m.about && html`<section class="panel"><h2>About</h2><p class="body">${m.about}</p></section>`}${m.info && html`<section class="panel"><h2>Important information</h2><p class="body">${m.info}</p></section>`}${m.schedule && html`<section class="panel"><h2>Schedule</h2><${Schedule} text=${m.schedule} start=${m.start} /></section>`}${(m.help || m.website) && html`<section class="panel"><h2>Contact</h2>${m.help && html`<p>${m.help}</p>`}${m.website && html`<p><a href=${m.website} target="_blank" rel="noopener nofollow">${m.website.replace(/^https?:\/\//, '')}</a></p>`}</section>`}</div></div></main>
    ${seat && html`<${Join} m=${m} ...${seat} close=${() => { setSeat(null); load(); }} />`}`;
}
const enter = () => { S.creds = null; S.boot(); };
function Join({ m, c, x, close }) {
  const [f, setF] = useState({ person: '', school: '', code: '', url2: '' }), [err, setErr] = useState(''), up = k => e => setF({ ...f, [k]: e.target.value });
  const send = async e => { e.preventDefault(); setErr(''); try { const r = await api('join', { ...f, com: c.id, seat: x.n }); close(); S.creds = { creds: [r.cred], title: `You are ${x.n}`, intro: `You are signed up for ${c.name} at ${m.name}, ${fmtDates(m.start, m.end)}. Use this login on any phone or laptop.`, next: 'I saved it. Go to my dashboard', go: () => { history.replaceState(null, '', '#/home'); enter(); } }; draw(); } catch (er) { setErr(er.message); } };
  return html`<${Modal} title="Sign up" close=${close}><form onSubmit=${send}><div class="placard big lt"><${Flag} c=${x.k} w=${60} /><b>${x.n}</b></div><p>${c.name}, ${m.name}${x.o ? '. This is an observer seat: you can speak, but not vote on resolutions.' : ''}</p><${Field} l="Your full name"><input required maxlength="80" autocomplete="name" value=${f.person} onInput=${up('person')} /><//><${Field} l="Your school"><input required maxlength="120" autocomplete="organization" value=${f.school} onInput=${up('school')} /><//>${m.code && html`<${Field} l="Signup code" h="The organisers gave this to your school."><input required maxlength="30" value=${f.code} onInput=${up('code')} /><//>`}<${Trap} v=${f.url2} on=${up('url2')} /><p class="mute">Only the chairs and organisers see your name and school.</p>${err && html`<p class="err" role="alert">${err}</p>`}<div class="end"><${Btn} type="submit" c="pri">Sign up and get my login<//></div></form><//>`;
}
const Trap = ({ v, on }) => html`<label class="trap" aria-hidden="true">Leave this empty<input tabindex="-1" autocomplete="off" value=${v} onInput=${on} /></label>`;

/* ---------- apply to list a MUN ---------- */
const blank = () => ({ name: '', short: '', school: '', country: guess(), city: '', venue: '', start: '', end: '', about: '', schedule: '', info: '', fee: '', help: '', website: '', url2: '', contact: { name: '', role: '', email: '', phone: '' }, coms: [{ ...newCom(), id: 1 }] });
function Apply() {
  const [x, setX] = useState(() => { try { return { ...blank(), ...JSON.parse(ls.get('munos-apply')) }; } catch { return blank(); } }), [step, setStep] = useState(0), [err, setErr] = useState(''), [open, setOpen] = useState(0), up = b => setX(v => ({ ...v, ...b })), T = ['About the MUN', 'Committees', 'About you'];
  useEffect(() => { ls.set('munos-apply', JSON.stringify(x)); }, [x]);
  const upC = (i, b) => up({ coms: x.coms.map((c, j) => j === i ? { ...c, ...b } : c) }), move = n => { setErr(''); setStep(n); scrollTo(0, 0); };
  const next = async e => {
    e.preventDefault(); setErr('');
    if (step === 0 && x.end < x.start) return setErr('The last day is before the first day.');
    if (step === 1) { const i = x.coms.findIndex(c => !c.name.trim() || !c.abbr.trim() || !c.seats.length); if (i >= 0) { setOpen(i); return setErr(x.coms[i].name.trim() && x.coms[i].abbr.trim() ? `Choose the countries in ${x.coms[i].abbr}.` : `Committee ${i + 1} needs a name and a short name.`); } }
    if (step === 0 && x.closes <= x.opens) return setErr('Signups must close after they open.');
    if (step < 2) return move(step + 1);
    try { const r = await api('apply', { ...x, ...defaultSignup(x), coms: x.coms.map(c => ({ ...c, topics: c.topics.split('\n') })) }); ls.set('munos-apply', ''); S.creds = { creds: [r.cred], title: 'Your request has been sent', intro: 'This is your organiser login. Use it to see when your MUN is approved and to get your chair logins.', next: 'I saved it. Continue', go: () => { history.replaceState(null, '', '#/admin'); enter(); } }; draw(); } catch (er) { setErr(er.message); }
  };
  return html`<${Top} plain /><main class="wrap page apply"><div><h1>Host a MUN</h1><p class="mute">A person checks every request before it is listed. Your answers are kept on this device until you send them.</p></div>
    <ol class="stepper">${T.map((t, i) => html`<li class=${i === step ? 'now' : i < step ? 'ok' : ''}><button type="button" disabled=${i >= step} onClick=${() => move(i)}>${i + 1}. ${t}</button></li>`)}</ol>
    <form onSubmit=${next}>${step === 0 ? html`<section class="panel"><${MunFields} signup x=${{ ...x, ...defaultSignup(x) }} up=${up} /></section>` : step === 1 ? html`${x.coms.map((c, i) => html`<section class="panel" key=${c.id}><header><button type="button" class="comtog" aria-expanded=${open === i} onClick=${() => setOpen(open === i ? -1 : i)}><b>${c.name || `Committee ${i + 1}`}</b><small>${plural(c.seats.length, 'delegation')}, ${plural(c.chairs, 'chair')}</small></button>${x.coms.length > 1 && html`<${Btn} c="sm no" confirm on=${() => { up({ coms: x.coms.filter((_, j) => j !== i) }); setOpen(-1); }}>Remove<//>`}</header>${open === i && html`<${ComFields} x=${c} up=${b => upC(i, b)} />`}</section>`)}${x.coms.length < 20 && html`<button type="button" class="btn" onClick=${() => { up({ coms: [...x.coms, { ...newCom(), style: x.coms.at(-1).style, id: Date.now() }] }); setOpen(x.coms.length); }}><${Icon} n="plus" />Add another committee</button>`}`
      : html`<section class="panel"><${MunFields} contact x=${x} up=${up} /><${Trap} v=${x.url2} on=${e => up({ url2: e.target.value })} /></section><section class="panel"><h2>Check before you send</h2><dl class="facts"><dt>MUN</dt><dd>${x.name}</dd><dt>School</dt><dd>${x.school}</dd><dt>When</dt><dd>${fmtDates(x.start, x.end)}</dd><dt>Where</dt><dd>${x.city}, ${CNAME[x.country]}</dd><dt>Signups close</dt><dd>${when(defaultSignup(x).closes)}</dd><dt>Committees</dt><dd>${x.coms.map(c => html`<div>${c.abbr}: ${plural(c.seats.length, 'delegation')}, ${plural(c.chairs, 'chair')}</div>`)}</dd></dl></section>`}
      ${err && html`<p class="err" role="alert">${err}</p>`}<div class="end">${step > 0 && html`<button type="button" class="btn" onClick=${() => move(step - 1)}>Back</button>`}<${Btn} type="submit" c="pri">${step < 2 ? 'Continue' : 'Send for approval'}<//></div></form></main>`;
}
