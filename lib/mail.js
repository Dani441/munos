// Email for organiser requests: ask the school to confirm, tell the owner, send the password link.
//
// OFF until it is given a way to send. While it is off the site works as if this file did not exist and says nothing
// about email. To switch it on, set NOTIFY_EMAIL (who approves) and one of these on the host:
//   MAIL_URL and MAIL_SECRET        a Gmail account, through the small script in tools/mundesk-mail.gs (steps are in there)
//   RESEND_API_KEY and MAIL_FROM    resend.com, which needs a domain of your own
// Free hosts block normal email (SMTP), so both of these go over the web.
import crypto from 'crypto';
import { get, put } from './store.js';

const E = process.env, GMAIL = !!(E.MAIL_URL && E.MAIL_SECRET), RESEND = !GMAIL && !!(E.RESEND_API_KEY && E.MAIL_FROM), ON = !!(E.NOTIFY_EMAIL && (GMAIL || RESEND));
export const HOME = (E.PUBLIC_URL || E.RENDER_EXTERNAL_URL || 'http://localhost:' + (E.PORT || 3000)).replace(/\/+$/, ''), OWNER = E.NOTIFY_EMAIL || '';
export const mail = () => ON ? { on: true, to: OWNER, bad: get('meta', 'mail')?.bad || '' } : { on: false };
export const via = ON ? { via: GMAIL ? 'Google' : 'Resend' } : {}; // named on the privacy page

// Links in emails are signed with a secret that is only on the host, so neither the database nor a backup is enough to make one.
// They are the same each time, so an email that has to be sent again carries the same link.
const sign = s => crypto.createHmac('sha256', 'mundesk|' + (E.MAIL_SECRET || E.RESEND_API_KEY)).update(s).digest('base64url');
export const token = (kind, id, more = '') => `${id}.${sign(`${kind}|${id}|${more}`)}`;
export const opens = (t, kind) => { const id = String(t).split('.')[0], a = Buffer.from(String(t)), b = Buffer.from(token(kind, id)); return ON && a.length === b.length && crypto.timingSafeEqual(a, b) ? id : null; };

// The form on the page needs a ticket that is a few seconds old and works once. Programs that only post the form have none.
const used = new Map();
export const ticket = () => { if (!ON) return {}; const x = `${Date.now()}-${crypto.randomBytes(9).toString('hex')}`; return { ticket: token('form', x) }; };
export function checkTicket(t) {
  const x = opens(t, 'form'), age = x ? Date.now() - +x.split('-')[0] : NaN, now = Date.now(); for (const [k, at] of used) if (at < now - 864e5) used.delete(k);
  return !x || used.has(x) || !(age < 864e5) ? 'old' : age < (+E.FORM_WAIT || 3000) ? 'fast' : (used.set(x, now), '');
}

// How many of each kind may go out in one day. Gmail allows 100 a day, and this leaves room for the invites.
const day = () => new Date().toISOString().slice(0, 10), MAX = { confirm: 40, tell: 10 };
const sentToday = () => { const m = get('meta', 'mail'); return m?.day === day() ? m.sent : {}; };
export const room = kind => MAX[kind] - (sentToday()[kind] || 0);
const save = (bad, kind) => put('meta', { id: 'mail', bad: bad.slice(0, 300), day: day(), sent: { ...sentToday(), ...(kind ? { [kind]: (sentToday()[kind] || 0) + 1 } : {}) } });

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// A message is a list of paragraphs, facts and buttons. It is written once and sent as plain text and as a simple page.
export function page(parts) {
  const P = 'margin:0 0 16px;font:16px/1.5 Arial,sans-serif;color:#10233f';
  return { text: parts.map(p => p.go ? `${p.go}:\n${p.url}` : p.facts ? p.facts.map(([k, v]) => `${k}: ${v}`).join('\n') : p.line ? '----------' : p.quote || p).join('\n\n'),
    html: `<div style="max-width:560px;padding:8px">${parts.map(p => p.go ? `<p style="${P}"><a href="${esc(p.url)}" style="display:inline-block;background:#0b4fc4;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px">${esc(p.go)}</a></p>` : p.facts ? `<p style="${P}">${p.facts.map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join('<br>')}</p>` : p.line ? '<hr style="border:0;border-top:1px solid #c9d6ea;margin:24px 0">' : p.quote ? `<p style="${P};padding-left:12px;border-left:3px solid #c9d6ea">${esc(p.quote).replace(/\n/g, '<br>')}</p>` : `<p style="${P}">${esc(p)}</p>`).join('')}</div>` };
}
// Sends one email to one address. `once` stops the same email going out twice when an answer gets lost on the way.
export async function send(kind, to, subject, parts, once) {
  const m = { to, subject: subject.replace(/\s+/g, ' ').slice(0, 150), ...page(parts) };
  try {
    const r = GMAIL ? await fetch(E.MAIL_URL, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: E.MAIL_SECRET, once, ...m }) })
      : await fetch(E.RESEND_URL || 'https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { authorization: 'Bearer ' + E.RESEND_API_KEY, 'content-type': 'application/json', 'Idempotency-Key': once }, body: JSON.stringify({ from: E.MAIL_FROM, ...m, to: [to] }) });
    const a = await r.json().catch(() => null);
    if (GMAIL ? a?.ok !== true : !r.ok) throw new Error(String(a?.error || a?.message || (GMAIL ? 'The Gmail script did not answer. Check that it is deployed for “Anyone”.' : `The mail service answered ${r.status}.`)));
    save('', kind);
  } catch (e) { console.error('mail:', e.message); save(e.name === 'TimeoutError' ? 'The mail service took too long to answer.' : e.message === 'fetch failed' ? 'The mail service could not be reached.' : e.message); throw e; }
}
