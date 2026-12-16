// Email to the site owner when a school asks for an organiser account.
// Free hosts block normal email (SMTP), so this uses the web service of resend.com. It needs two settings on the host:
// RESEND_API_KEY, and NOTIFY_EMAIL for the address. Without your own domain, Resend only delivers to the address of
// the Resend account itself, so both must be the same.
import { get, all, put, flush } from './store.js';
import { CNAME } from '../public/countries.js';

const KEY = () => process.env.RESEND_API_KEY || '', TO = () => process.env.NOTIFY_EMAIL || '', URL_ = process.env.RESEND_URL || 'https://api.resend.com/emails', LINK = () => (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
export const mail = () => ({ on: !!(KEY() && TO()), to: TO(), bad: get('meta', 'mail')?.bad || '' });
async function send(subject, text, { reply, once } = {}) {
  const r = await fetch(URL_, { method: 'POST', signal: AbortSignal.timeout(12000), headers: { authorization: 'Bearer ' + KEY(), 'content-type': 'application/json', ...(once ? { 'Idempotency-Key': once } : {}) }, body: JSON.stringify({ from: process.env.MAIL_FROM || 'MUNdesk <onboarding@resend.dev>', to: [TO()], subject: subject.replace(/\s+/g, ' ').slice(0, 150), text, ...(reply ? { reply_to: reply } : {}) }) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(String(e.message || `Resend answered ${r.status}`).slice(0, 300)); }
}
const note = async bad => { if ((get('meta', 'mail')?.bad || '') !== bad) { put('meta', { id: 'mail', bad, at: Date.now() }); await flush(); } };
const CHECK = { match: 'The email address matches the school’s website.', school: 'It is a school email address.', personal: 'It is a personal email address, so check who this is.', other: 'The email address does not match the website, so check it.' };
const about = (r, signal) => `${r.school}\n${r.person}, ${r.title}\n${CNAME[r.country] || ''}\nEmail: ${r.email}\nWebsite: ${r.website || 'none given'}\n${CHECK[signal] || ''}${r.about ? `\n\nTheir message:\n${r.about}` : ''}`;

// Tells the owner about every request they have not been told about. One that fails is tried again later, so none is lost.
let busy = false, again = false;
export async function tell(signal) {
  if (busy) { again = true; return; } busy = true; // one at a time; a request that arrives meanwhile goes in the next round
  try {
    do {
      again = false; const l = all('reqs', r => r.status === 'waiting' && !r.told).sort((a, b) => a.at - b.at).slice(0, 20); if (!mail().on || !l.length) break;
      await send(l.length === 1 ? `New organiser request: ${l[0].school}` : `${l.length} new organiser requests`, `${l.length === 1 ? 'Someone has asked' : `${l.length} people have asked`} for an organiser account on MUNdesk.\n\n${l.map(r => about(r, signal(r.email, r.website))).join('\n\n----------\n\n')}\n\nApprove or decline: ${LINK()}/#/schools\n\nDo not open links in their message unless you trust them.`, { reply: l.length === 1 ? l[0].email : undefined, once: 'req-' + l.map(r => r.id).join('').slice(0, 200) });
      for (const { id } of l) { const r = get('reqs', id); if (r) put('reqs', { ...r, told: Date.now() }); }
      await flush(); await note('');
    } while (again || all('reqs', r => r.status === 'waiting' && !r.told).length);
  } catch (e) { console.error('mail:', e.message); await note(e.message).catch(() => {}); } finally { busy = false; }
}
export async function test() { try { await send('Test from MUNdesk', `Email alerts work. You get one like this each time a school asks for an organiser account.\n\n${LINK()}/#/schools`); await note(''); } catch (e) { await note(e.message); throw e; } }
