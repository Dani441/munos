// Reads the schedule an organiser typed and shows what is on now and next.
import { html, useState, useEffect, Seg } from '/ui.js';
const T = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?(?:\s*(?:-|–|to)\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?)?\s*[-–:.,]?\s*(.*)$/i;
const mins = (h, m, ap) => { h = +h; if (/pm/i.test(ap || '') && h < 12) h += 12; if (/am/i.test(ap || '') && h === 12) h = 0; return h < 24 && +m < 60 ? h * 60 + +m : null; };
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export function parseSchedule(text, start) {
  const days = []; let n = 0;
  const add = label => { const num = /^day\s*(\d+)/i.exec(label || ''); n = num ? +num[1] : n + 1; const d = new Date(start + 'T00:00'); d.setDate(d.getDate() + n - 1); days.push({ label: label || 'Day ' + n, date: d, items: [] }); return days.at(-1); };
  for (const raw of (text || '').split('\n')) {
    const l = raw.trim(); if (!l) continue; const m = T.exec(l), at = m && mins(m[1], m[2], m[3]);
    if (m && at !== null && m[7]) { const d = days.at(-1) || add(); d.items.push({ at, end: m[4] ? mins(m[4], m[5], m[6]) : null, t: m[7] }); }
    else if (/^(day|mon|tue|wed|thu|fri|sat|sun)/i.test(l) && l.length < 60) add(l.replace(/:$/, ''));
    else { const d = days.at(-1) || add(); const last = d.items.at(-1); last ? last.note = (last.note ? last.note + ' ' : '') + l : d.items.push({ at: null, t: l }); }
  }
  for (const d of days) d.items.forEach((x, i) => { if (x.at !== null && x.end === null) x.end = d.items.slice(i + 1).find(y => y.at !== null)?.at ?? null; });
  return days.filter(d => d.items.length);
}
const useMinute = () => { const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f(x => x + 1), 20000); return () => clearInterval(t); }, []); };
const state = days => {
  const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), i = days.findIndex(d => d.date.toDateString() === now.toDateString()), all = days.flatMap((d, j) => d.items.filter(x => x.at !== null).map(x => ({ ...x, j, d })));
  const cur = i < 0 ? null : all.filter(x => x.j === i && x.at <= m && (x.end === null ? m < x.at + 60 : m < x.end)).at(-1), next = all.find(x => x.d.date.toDateString() === now.toDateString() ? x.at > m : x.d.date > now);
  return { i, m, cur, next, today: i };
};
export function NowNext({ text, start }) {
  useMinute(); const days = parseSchedule(text, start), { cur, next, i } = state(days); if (!cur && !next) return null;
  const soon = next && next.j === i ? hhmm(next.at) : next && `${next.d.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${hhmm(next.at)}`;
  return html`<div class="nn">${cur && html`<div><small>Now${cur.end !== null ? `, until ${hhmm(cur.end)}` : ''}</small><b>${cur.t}</b></div>`}${next && html`<div class=${cur ? 'nx' : ''}><small>Next, ${soon}</small><b>${next.t}</b></div>`}</div>`;
}
export function Schedule({ text, start }) {
  useMinute(); const days = parseSchedule(text, start), s = state(days), [pick, setPick] = useState(null), i = Math.min(pick ?? Math.max(0, s.today >= 0 ? s.today : days.findIndex(d => d.date > new Date())), days.length - 1), d = days[i]; if (!d) return null;
  return html`<div class="sched">${days.length > 1 && html`<${Seg} label="Day" v=${i} on=${setPick} opts=${days.map((x, j) => [j, x.label])} />`}<p class="mute">${d.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${i === s.today ? ', today' : ''}</p>
    <ol>${d.items.map(x => { const on = i === s.today && s.cur && s.cur.at === x.at && s.cur.t === x.t, past = !on && x.at !== null && (d.date.toDateString() !== new Date().toDateString() ? d.date < new Date() : x.at < s.m); return html`<li class=${on ? 'on' : past ? 'past' : ''}><time>${x.at !== null ? hhmm(x.at) : ''}</time><span>${x.t}${x.note && html`<small>${x.note}</small>`}</span>${on && html`<em>Now</em>`}</li>`; })}</ol></div>`;
}
