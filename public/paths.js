// The addresses of the public pages, with their titles and descriptions. The server and the browser both use this.
import { COUNTRIES, CNAME } from './countries.js';

const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const BY = new Map(COUNTRIES.filter(([k]) => !['un', 'eu'].includes(k)).map(([k, n]) => [slug(n), k])), SLUG = new Map([...BY].map(([s, k]) => [k, s]));
const HELP = ['chair', 'school', 'delegate', 'organiser'];
export const countryPath = k => '/muns/' + SLUG.get(k);

// "/help/chair" to ["help", "chair"], or null if there is no such page.
export function toRoute(path) {
  let s; try { s = path.split('/').filter(Boolean).map(decodeURIComponent); } catch { return null; }
  const [a, b] = s; if (!a) return ['']; if (s.length > 2) return null;
  if (a === 'muns') return !b ? ['find'] : BY.has(b) ? ['find', BY.get(b)] : null;
  if (a === 'mun') return b ? ['mun', b] : null;
  if (a === 'host') return b ? null : ['apply'];
  if (a === 'help') return !b ? ['help'] : HELP.includes(b) ? ['help', b] : null;
  return ['privacy', 'terms'].includes(a) && !b ? [a] : null;
}
// The other way round, for links shared before the pages had their own addresses.
export function toPath([a, b]) {
  return a === 'find' ? (SLUG.has(b) ? countryPath(b) : '/muns') : a === 'mun' && b ? '/mun/' + encodeURIComponent(b) : a === 'apply' ? '/host' : a === 'help' ? '/help' + (HELP.includes(b) ? '/' + b : '') : ['privacy', 'terms'].includes(a) ? '/' + a : null;
}

const GUIDE = {
  chair: ['How to chair a committee with MUNdesk', 'Step by step with pictures: take the roll, review resolutions, run amendments and votes, check notes, give points and show the winners.'],
  school: ['Bring your school to a MUN: guide for MUN directors', 'How a MUN director signs up a school, chooses countries, adds students and sends each one a login code.'],
  delegate: ['MUN delegate guide: resolutions, notes and voting', 'How delegates log in with a code, upload a resolution, collect allies, pass notes, follow the debate and vote.'],
  organiser: ['How to set up and run a MUN conference with MUNdesk', 'Set up committees and countries, open signups for schools, hand out places and start the conference, step by step.']
};
// mun: { name, short, city, country, when, school, coms, seats } for the page of one MUN.
export function meta([a, b], mun) {
  if (a === 'find') return b ? [`Model UN conferences in ${CNAME[b]}`, `See which MUN conferences in ${CNAME[b]} are open for signups. Check the dates, committees and free countries, then sign up your school or yourself.`] : ['Find a Model UN conference to join', 'Browse MUN conferences by country. See the dates, committees and free countries, then sign up your school or come on your own.'];
  if (a === 'mun') return mun ? [`${mun.name}: ${mun.when}, ${mun.city}`, `${mun.name} is a Model UN conference hosted by ${mun.school} in ${mun.city}, ${CNAME[mun.country]}, ${mun.when}. Committees: ${mun.coms.join(', ')}. See the free countries and sign up.`] : ['This MUN is not listed any more', 'It may have ended. See other Model UN conferences.'];
  if (a === 'apply') return ['Host a MUN: free website for your conference', 'Get a free organiser account for your school’s Model UN conference. Open signups, hand out countries and run every committee from one place.'];
  if (a === 'help') return b ? GUIDE[b] : ['How MUNdesk works, with pictures', 'See how chairs, delegates, MUN directors and organisers use MUNdesk at a Model UN conference, step by step with pictures.'];
  if (a === 'privacy') return ['Privacy', 'What MUNdesk stores about delegates, chairs and organisers, who can see it, and when it is deleted.'];
  if (a === 'terms') return ['Terms', 'The rules for using MUNdesk, the free website for organising Model UN conferences.'];
  if (a === 'login' || a === 'c') return ['Log in', ''];
  return ['Free Model UN software for school conferences', 'Run your whole MUN in one place: school signups, country lists, resolutions, amendments, notes, voting, points and the projector. Free for schools.'];
}
export const full = t => t.length > 48 ? t : `${t} | MUNdesk`;
