// Login codes: showing them, copying them, and printing cards with them.
import { html, D, toast, save, csv, Icon, Flag, Btn, Modal, plural } from '/ui.js';

// Codes have 8 characters, shown as ABCD-2345. Only the demo ones are words, some longer.
const WORD = /^(DELE|SCHO|CHAI|ORGA)/, bare = t => t.toUpperCase().replace(/[^A-Z0-9]/g, ''), longest = x => WORD.test(x) ? 10 : 8, shape = x => x.length > 4 && !WORD.test(x) ? x.slice(0, 4) + '-' + x.slice(4) : x;
export const pretty = c => c && c.length === 8 ? shape(c) : c || '';
// The box for typing a code. The cursor stays where the person is editing, and a full box takes no more.
export function CodeBox({ v, on }) {
  const type = e => {
    const el = e.target, after = el.value.slice(0, el.selectionStart).includes('-'), link = /#\/c\/([\w-]+)/.exec(el.value), old = bare(v); let x = bare(link ? link[1] : el.value), at = link ? x.length : bare(el.value.slice(0, el.selectionStart)).length;
    if (x.length > longest(x)) { if (x.length === old.length + 1 && old.length === longest(old)) { at = Math.max(0, at - (x.length - old.length)); x = old; } else x = x.slice(0, longest(x)); }
    const s = shape(x), pos = Math.min(s.length, at + (s[4] === '-' && (at > 4 || at === 4 && (e.inputType === 'deleteContentForward' || after)) ? 1 : 0));
    el.value = s; el.setSelectionRange(pos, pos); on(s);
  };
  return html`<input class="codein" required autofocus autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-2345" value=${v} onInput=${type} />`;
}
export const loginLink = c => `${location.origin}/#/c/${c}`;
export const copy = async (t, ok = 'Copied') => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Copying was blocked. Select the text instead.', 'bad'); } };
export const Code = ({ c }) => html`<button type="button" class="code" title="Copy the code" aria-label=${`Copy the code ${pretty(c)}`} onClick=${() => copy(pretty(c), 'Code copied')}>${pretty(c)}</button>`;
export const ROLE = { admin: 'Organiser', chair: 'Chair', delegate: 'Delegate', director: 'MUN director' };

// What a card says: the big line is how the room knows this person.
const top = x => x.role === 'delegate' ? x.name : x.role === 'director' ? x.person || x.name : x.name;
const under = (x, mun) => [x.role === 'delegate' && x.person, x.role === 'director' && x.school, x.committee, x.role !== 'delegate' && ROLE[x.role], mun].filter(Boolean).join(', ');
const Cards = ({ l, mun }) => html`<div class="logins">${l.map(x => html`<div class="login" key=${x.id}><header>${x.country && html`<${Flag} c=${x.country} w=${36} />`}<div><b>${top(x)}</b><small>${under(x, mun)}</small></div></header><p class="bigcode">${pretty(x.code)}</p><small>Type this code at ${location.host}</small></div>`)}</div>`;

// r: { creds, title, intro, next, go }. Used after signing up, and whenever organisers or directors open a set of codes.
export function Codes({ r, close }) {
  const l = r.creds, mun = l[0]?.mun || D.mun?.name || '', one = l.length === 1, text = l.map(x => `${top(x)}${x.committee ? ` (${x.committee})` : ''}: ${pretty(x.code)}\n${loginLink(x.code)}`).join('\n\n');
  const file = () => save('mundesk-codes.csv', csv([['Committee', 'Name', 'Student', 'School', 'Role', 'Code', 'Login link'], ...l.map(x => [x.committee, x.name, x.person, x.school, ROLE[x.role], pretty(x.code), loginLink(x.code)])]));
  return html`<${Modal} wide=${!one} title=${r.title || (one ? 'Login code' : plural(l.length, 'login code'))} close=${close}>${r.intro && html`<p class="noprint">${r.intro}</p>`}
    ${!one && html`<p class="mute noprint">You can open these again at any time under People. To save paper, send each person their code instead of printing.</p>`}<${Cards} l=${l} mun=${mun} />
    <div class="row noprint"><${Btn} c=${r.go ? '' : 'pri'} on=${() => copy(text, 'Copied. Paste it into a message.')}>Copy${one ? ' code and link' : ' all'}<//>${one ? html`<${Btn} on=${() => save('MUNdesk code.txt', `${mun}\n${text}\n`, 'text/plain')}>Save as a file<//>` : html`<${Btn} on=${file}>Download a list<//>`}<${Btn} on=${() => window.print()}><${Icon} n="print" />Print<//></div>
    ${r.go && html`<div class="end noprint"><${Btn} c="pri" on=${r.go}>${r.next}<//></div>`}<//><div class="printcards"><${Cards} l=${l} mun=${mun} /></div>`;
}
