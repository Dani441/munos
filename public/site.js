// What people see before they log in: the landing page, MUN listings, delegate registration and MUN applications.
import { html, me, useState, useEffect, useRef, S, draw, api, toast, plural, Icon, Flag, Btn, Seg, Modal, Empty, Field, Toasts, Logo, when, CNAME, HOSTS, fmtDates, daysTo, go } from '/ui.js';
import { Creds } from '/pages.js';
import { Ask, Invite, Trap } from '/schools.js';
import { Schedule } from '/schedule.js';
import { HelpPage } from '/help.js';

const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
// A first guess from the device's clock. The visitor can change it and the choice is remembered.
const TZ = { Qatar: 'qa', Dubai: 'ae', Riyadh: 'sa', Kuwait: 'kw', Bahrain: 'bh', Muscat: 'om', Amman: 'jo', Beirut: 'lb', Baghdad: 'iq', Tehran: 'ir', Cairo: 'eg', Istanbul: 'tr', Karachi: 'pk', Kolkata: 'in', Calcutta: 'in', Dhaka: 'bd', Colombo: 'lk', Kathmandu: 'np', London: 'gb', Dublin: 'ie', Paris: 'fr', Berlin: 'de', Madrid: 'es', Rome: 'it', Amsterdam: 'nl', Brussels: 'be', Zurich: 'ch', Vienna: 'at', Lisbon: 'pt', Athens: 'gr', Warsaw: 'pl', Prague: 'cz', Stockholm: 'se', Oslo: 'no', Copenhagen: 'dk', Helsinki: 'fi', Budapest: 'hu', Bucharest: 'ro', Moscow: 'ru', New_York: 'us', Chicago: 'us', Denver: 'us', Los_Angeles: 'us', Phoenix: 'us', Toronto: 'ca', Vancouver: 'ca', Mexico_City: 'mx', Sao_Paulo: 'br', Bogota: 'co', Lima: 'pe', Santiago: 'cl', Buenos_Aires: 'ar', Lagos: 'ng', Nairobi: 'ke', Accra: 'gh', Johannesburg: 'za', Casablanca: 'ma', Tunis: 'tn', Algiers: 'dz', Addis_Ababa: 'et', Singapore: 'sg', Kuala_Lumpur: 'my', Jakarta: 'id', Manila: 'ph', Bangkok: 'th', Ho_Chi_Minh: 'vn', Saigon: 'vn', Shanghai: 'cn', Tokyo: 'jp', Seoul: 'kr', Sydney: 'au', Melbourne: 'au', Brisbane: 'au', Perth: 'au', Auckland: 'nz' };
const guess = () => ls.get('munos-country') ?? (TZ[Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').pop()] || '');

export const Hall = () => html`<img src="/hall.svg" alt="" width="2100" height="1000" />`;
const Top = () => html`<nav class="pnav" aria-label="Main"><div><a class="logo" href="#/" aria-label="Comity home"><${Logo} /></a><a href="#/help">How it works</a><a href="#/apply">Host a MUN</a>${S.ready ? html`<a class="btn pri" href="#/">My dashboard</a>` : html`<a class="btn pri" href="#/login">Log in</a>`}</div></nav>`;

export function Site({ r, Login }) {
  const [p, id] = r; let x = null;
  if (p === 'login') return html`<${Login} to=${id} />`;
  if (p === 'mun' && id) x = html`<${MunPage} id=${id} key=${id} />`; else if (p === 'apply' || p === 'invite' && id) x = html`<${Top} /><main class="wrap page apply">${p === 'apply' ? html`<${Ask} country=${guess()} />` : html`<${Invite} token=${id} key=${id} />`}</main>`; else if (p === 'help') x = html`<${Top} /><main class="wrap page"><${HelpPage} who=${id} /></main>`;
  return html`${x || html`<${Landing} to=${p} />`}<footer class="pfoot"><div><a class="logo" href="#/" aria-label="Comity home"><${Logo} s=${26} /></a><a href="#/muns">Find a MUN</a><a href="#/apply">Host a MUN</a><a href="#/help">How it works</a><a href="#/login">Log in</a></div></footer><${Toasts} />${S.creds && html`<${Creds} r=${S.creds} close=${S.creds.go} />`}`;
}

/* ---------- landing ---------- */
const WHO = {
  delegate: ['Delegates', 'd-proj', 'A delegate’s screen while the committee votes on an amendment', [['Choose a country', 'Sign up and your login is on the screen straight away.'], ['Hand in your resolution', 'Upload a PDF or Word file and ask your allies to agree.'], ['Vote from your seat', 'Follow the debate on your own screen and vote when the chair opens it.']]],
  chair: ['Chairs', 'c-review', 'A chair reading a resolution before approving it', [['Read, then approve', 'Resolutions open one at a time. Approve them or send them back.'], ['Run the debate from one page', 'Amendments, voting and the projector sit next to the resolution.'], ['Take the roll and give marks', 'Sort by highest total when it is time for awards.']]],
  organiser: ['Organisers', 'o-coms', 'An organiser’s list of committees', [['See every committee', 'Check who has signed up and what still needs a report.'], ['Control signups', 'Set when they open and close, and send schools one link.'], ['Hand out logins', 'Every chair gets one, ready to print.']]]
};
const HOW = [['Ask for an account', 'Use your school email address.'], ['Open your invite', 'It arrives by email once your school is checked.'], ['Set up your MUN', 'Add dates, committees and countries.'], ['Send schools the link', 'Delegates sign up by themselves.']];
function Landing({ to }) {
  const list = useRef(), [w, setW] = useState('delegate'), show = () => list.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  useEffect(() => { if (to === 'muns') list.current?.scrollIntoView(); }, [to]);
  return html`<${Top} /><header class="lhero"><${Hall} /><div class="lfloor"><h1>Model UN without the paperwork</h1><p>Signups, resolutions, notes and voting for your whole conference, in one place.</p><div class="row"><a class="btn pri" href="#/muns" onClick=${e => { if (to === 'muns') { e.preventDefault(); show(); } }}>Find a MUN</a><a class="btn" href="#/apply">Host a MUN</a></div></div></header>
    <div ref=${list} class="lband"><${Listing} /></div>
    <section class="wrap lwho"><header><h2 class="big">One site for everyone in the room</h2><${Seg} label="Who it is for" v=${w} on=${setW} opts=${Object.entries(WHO).map(([k, x]) => [k, x[0]])} /></header>
      <div class="lrole"><div><ul>${WHO[w][3].map(([t, d]) => html`<li key=${t}><b>${t}</b>${d}</li>`)}</ul><a class="btn" href=${'#/help/' + w}>See it step by step</a></div><figure class="lshot"><img key=${w} src=${`/help/${WHO[w][1]}.webp`} alt=${WHO[w][2]} width="1100" height="690" loading="lazy" /></figure></div></section>
    <section class="lhost"><div class="wrap"><header><div><h2 class="big">Hosting a MUN?</h2><p>It is free. Every school is checked before it gets an account, which keeps fake MUNs off the site.</p></div><a class="btn white" href="#/apply">Host a MUN</a></header><ol>${HOW.map(([t, d]) => html`<li key=${t}><i></i><b>${t}</b>${d}</li>`)}</ol></div></section>`;
}
// What a visitor can do with a MUN right now.
const standing = m => { const left = m.seats - m.taken, on = m.on; return { on, left, go: m.signup === 'open' && left > 0, tag: on ? 'Ongoing' : m.today ? 'Starts today' : m.signup === 'soon' ? 'Opens soon' : m.signup === 'closed' ? 'Signups closed' : left ? '' : 'Full', text: m.signup === 'soon' ? `Signups open ${when(m.opens)}` : m.signup === 'open' && left ? `${plural(left, 'place')} left${m.closes ? `. Closes ${when(m.closes)}` : ''}` : m.signup === 'open' ? 'Every place is taken' : on ? '' : 'Signups have closed' }; };
const LoginLink = ({ c = '' }) => html`<a class=${'btn ' + c} href="#/login">Taking part? Log in</a>`;
function Row({ m, all }) {
  const d = new Date(m.start + 'T12:00'), s = standing(m), h = '#/mun/' + m.id;
  return html`<article><span class="cal"><b>${d.getDate()}</b>${d.toLocaleDateString('en-GB', { month: 'short' })}</span><div class="minfo"><h3><a href=${h}>${m.name}</a>${s.tag && html`<span class=${'tag ' + (s.on ? 'passed' : '')}>${s.tag}</span>`}</h3><span>${m.school}, ${m.city}${all ? ', ' + CNAME[m.country] : ''}</span><span class="mute">${fmtDates(m.start, m.end)}${m.fee ? `. ${m.fee}` : ''}</span></div><div class="mfree">${s.go ? html`<a class="btn pri" href=${h}>Sign up</a>` : m.signup === 'soon' ? html`<a class="btn" href=${h}>View</a>` : html`<${LoginLink} />`}${s.text && html`<small>${s.text}</small>`}</div></article>`;
}
function Listing() {
  const rank = m => ({ open: 0, soon: 1, closed: 2 })[m.signup], ms = [...(S.pub.muns || [])].sort((a, b) => rank(a) - rank(b) || a.start.localeCompare(b.start)), [c, setC] = useState(guess), [q, setQ] = useState(''), pick = v => { setC(v); try { localStorage.setItem('munos-country', v); } catch {} }, here = ms.filter(m => !c || m.country === c), show = here.filter(m => [m.name, m.school, m.city, ...m.coms].join(' ').toLowerCase().includes(q.toLowerCase())), away = ms.length - here.length;
  return html`<section class="wrap lmuns"><header><h2 class="big">${c ? `MUNs in ${CNAME[c]}` : 'MUNs everywhere'}</h2><div class="inline"><${Field} l="Your country"><select value=${c} onChange=${e => pick(e.target.value)}><option value="">All countries</option>${HOSTS.map(([k, n]) => html`<option value=${k}>${n}${ms.some(m => m.country === k) ? ` (${ms.filter(m => m.country === k).length})` : ''}</option>`)}</select><//>${here.length > 3 && html`<${Field} l="Find"><input type="search" placeholder="Name, school, city" value=${q} onInput=${e => setQ(e.target.value)} /><//>`}</div></header>
    ${show.length > 0 && html`<div class="mlist">${show.map(m => html`<${Row} m=${m} all=${!c} key=${m.id} />`)}</div>`}
    ${!show.length && html`<${Empty} t=${q ? 'No MUN matches your search.' : c ? `No MUNs are listed in ${CNAME[c]} right now.` : 'No MUNs are listed right now.'}><div class="row">${!q && away > 0 && html`<button class="btn" onClick=${() => pick('')}>Show all ${ms.length} in other countries</button>`}<a class="btn pri" href="#/apply">Host the first one</a></div><//>`}</section>`;
}

/* ---------- one MUN ---------- */
function MunPage({ id }) {
  const [m, setM] = useState(null), [err, setErr] = useState(''), [seat, setSeat] = useState(null), load = () => api('mun/' + id, undefined, 'get').then(setM, e => setErr(e.message));
  useEffect(() => { load(); const t = setInterval(() => document.hidden || load(), 20000); return () => clearInterval(t); }, []);
  if (err && !m) return html`<${Top} /><main class="wrap page"><${Empty} t=${err}><a class="btn" href="#/muns">See other MUNs</a><//></main>`;
  if (!m) return html`<${Top} /><p class="boot">Loading…</p>`;
  const n = daysTo(m.start), s = standing(m);
  return html`<${Top} /><header class="munhead"><div class="wrap"><p>${m.school}</p><h1>${m.name}</h1><p class="lead">${fmtDates(m.start, m.end)}. ${[m.venue, m.city, CNAME[m.country]].filter(Boolean).join(', ')}</p><p>${s.on ? 'Ongoing. Signups are closed' : n > 0 ? `${plural(n, 'day')} to go. ${s.text}` : `Starting soon. ${s.text}`}.${m.fee ? ` Fee: ${m.fee}.` : ''}</p>${!s.go && m.signup !== 'soon' && html`<div><${LoginLink} c="white" /></div>`}</div></header>
    <main class="wrap page"><div class="cols munp"><div><h2>${s.go ? 'Choose your committee and country' : 'Committees'}</h2>${m.coms.map((c, i) => { const f = c.seats.filter(x => !x.t).length; return html`<details class="panel com" key=${c.id} open=${m.coms.length < 3 || !i}><summary><span><b>${c.name}</b><small>${c.abbr}. ${f ? `${f} of ${c.seats.length} free` : 'Full'}</small></span></summary>${c.topics.length > 0 && html`<ol class="topics">${c.topics.map(t => html`<li>${t}</li>`)}</ol>`}<div class="seats pickseat">${[...c.seats].sort((a, b) => a.t - b.t || a.n.localeCompare(b.n)).map(x => html`<button key=${x.n} disabled=${x.t || !s.go} onClick=${() => setSeat({ c, x })}><${Flag} c=${x.k} w=${26} /><span>${x.n}${x.o ? html`<small>Observer</small>` : ''}</span>${x.t && html`<small>Taken</small>`}</button>`)}</div></details>`; })}</div>
      <div>${m.about && html`<section class="panel"><h2>About</h2><p class="body">${m.about}</p></section>`}${m.info && html`<section class="panel"><h2>Important information</h2><p class="body">${m.info}</p></section>`}${m.schedule && html`<section class="panel"><h2>Schedule</h2><${Schedule} text=${m.schedule} start=${m.start} /></section>`}${(m.help || m.website) && html`<section class="panel"><h2>Contact</h2>${m.help && html`<p>${m.help}</p>`}${m.website && html`<p><a href=${m.website} target="_blank" rel="noopener nofollow">${m.website.replace(/^https?:\/\//, '')}</a></p>`}</section>`}</div></div></main>
    ${seat && html`<${Join} m=${m} ...${seat} close=${() => { setSeat(null); load(); }} />`}`;
}
const enter = () => { S.creds = null; if (S.ready) location.reload(); else S.boot(); };
function Join({ m, c, x, close }) {
  const [f, setF] = useState({ person: '', school: '', code: '', url2: '' }), [err, setErr] = useState(''), up = k => e => setF({ ...f, [k]: e.target.value });
  const send = async e => { e.preventDefault(); setErr(''); try { const r = await api('join', { ...f, com: c.id, seat: x.n }); close(); S.creds = { creds: [r.cred], title: `You are ${x.n}`, intro: `You are signed up for ${c.name} at ${m.name}, ${fmtDates(m.start, m.end)}. Use this login on any phone or laptop.`, next: 'I saved it. Go to my dashboard', go: () => { try { localStorage.removeItem('munos-cid'); localStorage.removeItem('munos-mid'); } catch {} go('#/home'); enter(); } }; draw(); } catch (er) { setErr(er.message); } };
  return html`<${Modal} title="Sign up" close=${close}><form onSubmit=${send}><div class="placard big lt"><${Flag} c=${x.k} w=${60} /><b>${x.n}</b></div><p>${c.name}, ${m.name}${x.o ? '. This is an observer seat: you can speak, but not vote on resolutions.' : ''}</p><${Field} l="Your full name"><input required maxlength="80" autocomplete="name" value=${f.person} onInput=${up('person')} /><//><${Field} l="Your school"><input required maxlength="120" autocomplete="organization" value=${f.school} onInput=${up('school')} /><//>${m.code && html`<${Field} l="Signup code" h="The organisers gave this to your school."><input required maxlength="30" value=${f.code} onInput=${up('code')} /><//>`}${S.ready && html`<p class="warn">You are logged in as <b>${me().name}</b>. Signing up logs you out of that account.</p>`}<${Trap} v=${f.url2} on=${up('url2')} /><p class="mute">Only the chairs and organisers see your name and school.</p>${err && html`<p class="err" role="alert">${err}</p>`}<div class="end"><${Btn} type="submit" c="pri">Sign up and get my login<//></div></form><//>`;
}
