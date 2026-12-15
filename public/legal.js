// Privacy and terms. Written to match what the server really does: change these when that changes.
import { html, S, D, useState, act, go, Icon, Btn, Field } from '/ui.js';

const who = () => D.site || S.pub?.site || S.site || {};
const Contact = () => { const w = who(); return w.email ? html`${w.name}, at <a href=${'mailto:' + w.email}>${w.email}</a>` : html`the site owner, through the <a href="#/apply">Host a MUN</a> form`; };
const DATE = '15 December 2026';
const P = {
  privacy: ['Privacy', html`MUNdesk helps schools run Model UN conferences. Many of the people using it are students, so it asks for as little as possible and deletes it soon after.`, [
    ['What is stored', html`<ul><li><b>Delegates:</b> name, school, country and committee. No email address, phone number or date of birth.</li><li><b>MUN directors:</b> name, school and email address, so the organisers can reach them.</li><li><b>Organisers:</b> name, role, school, school website, email address, and a phone number if they add one. Passwords are stored scrambled, so nobody can read them.</li><li><b>What happens in a MUN:</b> resolutions and research reports that people upload, amendments, motions, votes, notes, attendance, points, private notes written by chairs, and the winners.</li></ul>`],
    ['Who can see it', html`<ul><li><b>Other delegates</b> in your committee see your country, not your name.</li><li><b>Chairs</b> see the names and schools in their committee, and the points. Depending on the MUN’s settings, they also read notes between delegates before passing them on.</li><li><b>Your MUN director</b> sees your name, country, login code and attendance. They do not see points or notes.</li><li><b>Organisers</b> of your MUN, and the site owner, can see everything in that MUN.</li><li><b>Winners and runners-up</b> are shown to the room, with their name and school.</li><li>Visitors who are not logged in see only a MUN’s public page and which countries are taken.</li></ul>`],
    ['How long it is kept', html`<p>A MUN and everything in it is deleted one full day after its last day. That includes every delegate, director and chair account, file, note, vote and point. The database service keeps a short recovery history for about six hours after that.</p><p>Organiser accounts stay until the owner of the account asks for them to be deleted, so schools can host again. Requests for an organiser account are deleted after 30 days. Organisers can download a record of their own MUN, and the site owner can download a backup in case something breaks. Those copies are theirs to look after and delete.</p>`],
    ['Where it is kept', html`<p>The website runs on Render and the database on Neon, both in Frankfurt, Germany. They store it for us and keep technical logs, which include internet addresses, to keep the service running and safe.</p>`],
    ['Cookies', html`<p>One cookie keeps you logged in, for 14 days at most. Your browser also remembers small choices such as your country. There are no adverts, no tracking, and nothing is sold or shared for marketing.</p>`],
    ['Students under 18', html`<p>Schools decide who takes part. Directors and organisers should only add students whose school or parents have agreed to it. A first name is enough if a school prefers that.</p>`],
    ['Seeing, correcting or deleting your details', html`<p>Ask your chair, MUN director or organiser first, because they can do it straight away. You can also write to <${Contact} />.</p>`]]],
  terms: ['Terms', html`These are the rules for using MUNdesk. By using it you agree to them. If you are under 18, your school or a parent agrees for you.`, [
    ['What MUNdesk is', html`<p>A free website for the organising side of Model UN: signups, resolutions, notes, voting and points. It is not connected to the United Nations or to any conference listed on it. Each MUN is run by its own organisers, who are responsible for it, for its fees, and for the people taking part.</p>`],
    ['Your code or password', html`<p>Keep it to yourself. Anyone who has it can act as you. If someone else has seen it, ask for a new one.</p>`],
    ['What you may not do', html`<ul><li>Pretend to be someone else, or sign up a school you do not represent.</li><li>Upload or write anything illegal, hateful, sexual or bullying, or anything that belongs to someone else without permission.</li><li>Try to get into other people’s accounts, or to slow down or break the site.</li></ul><p>Chairs and organisers can remove what breaks these rules. The site owner can pause or delete a MUN or an account.</p>`],
    ['What you upload', html`<p>It stays yours. You only allow MUNdesk to store it and show it to the people in your MUN.</p>`],
    ['No guarantees', html`<p>MUNdesk is offered as it is. It can be slow, go offline or lose something. Keep your own copy of important files, and have a plan for running your committee without it. As far as the law allows, the site owner is not responsible for losses that come from using it.</p>`],
    ['Changes', html`<p>These terms and the privacy page can change. The date at the top shows when. Questions go to <${Contact} />.</p>`]]]
};
export function Legal({ k }) {
  const [t, intro, parts] = P[k];
  return html`<article class="legal"><header><div><h1>${t}</h1><p class="mute">Last changed ${DATE}</p></div><button type="button" class="btn" onClick=${() => go(S.back || '#/')}><${Icon} n="x" s=${18} />Close</button></header><p class="lead2">${intro}</p>${parts.map(([h, b]) => html`<section key=${h}><h2>${h}</h2>${b}</section>`)}<p><a href=${k === 'privacy' ? '#/terms' : '#/privacy'}>${k === 'privacy' ? 'Read the terms' : 'Read the privacy page'}</a></p></article>`;
}
// The owner says who runs the site.
export function SiteContact() {
  const [x, setX] = useState({ name: D.site?.name || '', email: D.site?.email || '' }), b = k => ({ value: x[k], onInput: e => setX({ ...x, [k]: e.target.value }) });
  return html`<form onSubmit=${e => { e.preventDefault(); act('site.set', x, 'Saved. It is on the privacy and terms pages.'); }}><div class="inline"><${Field} l="Your name"><input required maxlength="80" placeholder="Your name or organisation" ...${b('name')} /><//><${Field} l="Contact email"><input required type="email" maxlength="120" ...${b('email')} /><//><${Btn} type="submit">Save<//></div></form>`;
}
