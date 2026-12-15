// Counting days and reading a typed schedule. Nothing here needs a browser, so the tests use it directly.
// Counts calendar days, so a 23 or 25 hour day when the clocks change is still one day.
export const daysTo = d => { const n = new Date(); return Math.round((Date.parse(d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
const T = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?(?:\s*(?:-|–|to)\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?)?\s*[-–:.,]?\s*(.*)$/i;
const mins = (h, m, ap) => { h = +h; if (/pm/i.test(ap || '') && h < 12) h += 12; if (/am/i.test(ap || '') && h === 12) h = 0; return h < 24 && +m < 60 ? h * 60 + +m : null; };
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// A line starts a new day only if it is a day: "Day 2", "Day 2: Debates", "Friday", "Fri 5 March", "Friday, 5/3/2027". "Friday prayers" and "Sunset dinner" are not.
const NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', DM = '\\d{1,2}(?:st|nd|rd|th)?';
const DAYN = new RegExp(`^day\\s*(\\d{1,2}|${NUM.join('|')})\\b`, 'i'), WEEK = new RegExp(`^(?:mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\\.?(?:[\\s,]+(?:the\\s+)?(?:${DM}(?:\\s+(?:of\\s+)?${MON})?|${MON}\\s+${DM}|\\d{1,2}[/.-]\\d{1,2})(?:[\\s,/.-]+\\d{2,4})?)?\\s*:?$`, 'i');
export const isDay = l => l.length < 60 && (DAYN.test(l) || WEEK.test(l));
export function parseSchedule(text, start) {
  const days = []; let n = 0;
  const add = label => { const num = DAYN.exec(label || ''); n = num ? +num[1] || NUM.indexOf(num[1].toLowerCase()) + 1 : n + 1; const d = new Date(start + 'T00:00'); d.setDate(d.getDate() + n - 1); days.push({ n, label: label || 'Day ' + n, date: d, items: [] }); return days.at(-1); };
  for (const raw of (text || '').split('\n')) {
    const l = raw.trim(); if (!l) continue; const m = T.exec(l), at = m && mins(m[1], m[2], m[3]);
    if (m && at !== null && m[7]) { const d = days.at(-1) || add(); d.items.push({ at, end: m[4] ? mins(m[4], m[5], m[6]) : null, t: m[7] }); }
    else if (isDay(l)) add(l.replace(/:$/, ''));
    else { const d = days.at(-1) || add(); const last = d.items.at(-1); last ? last.note = (last.note ? last.note + ' ' : '') + l : d.items.push({ at: null, t: l }); }
  }
  for (const d of days) d.items.forEach((x, i) => { if (x.at !== null && x.end === null) x.end = d.items.slice(i + 1).find(y => y.at !== null)?.at ?? null; });
  return days.filter(d => d.items.length);
}
