// Whole pages, as a search engine, a link preview or a visitor's browser gets them.
// Nothing may be listed by a search engine until the site owner allows it (site().google).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { page, piece, esc } from './draw.js';
import { GUIDES, PRODUCT } from './guides.js';
import { toRoute, toPath, meta, full, countryPath } from '../public/paths.js';
import { CNAME } from '../public/countries.js';
import { zoneFor } from '../public/zones.js';
import { listed, pubMun, munPage } from './logic.js';
import { site, search } from './hosts.js';
import { get } from './store.js';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), shell = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
// The modules the app needs first, so the browser can fetch them together instead of one after the other.
const mods = new Set(), walk = f => { if (mods.has(f)) return; mods.add(f); for (const [, g] of fs.readFileSync(path.join(pub, f), 'utf8').matchAll(/^(?:import|export)[^;]*?from '(\.?\/[^']+)'/gm)) walk('/' + g.replace(/^\.?\//, '')); };
walk('/app.js'); const PRELOAD = [...mods].map(m => `<link rel="modulepreload" fetchpriority="low" href="${m}">`).join('');

// One address for the site, also when it can be reached under two names. Set PUBLIC_URL after moving to your own domain.
const FIXED = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
export const origin = q => FIXED || (/^[\w.:-]+$/.test(q.get('host') || '') ? `${q.protocol}://${q.get('host')}` : '');
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

function build(q, { title, desc, at, index = true, ld = [], type = 'website', app, data, script = true, status }) {
  const o = origin(q), s = search(), ok = s.on && index, head = `<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}<meta name="robots" content="${ok ? 'index, follow, max-image-preview:large' : 'noindex'}">
${at ? `<link rel="canonical" href="${esc(o + at)}">\n<meta property="og:url" content="${esc(o + at)}">\n` : ''}<meta property="og:type" content="${type}">
<meta property="og:site_name" content="MUNdesk">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc || 'Free Model UN software for school conferences.')}">
<meta property="og:image" content="${esc(o)}/preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="MUNdesk: Model UN without the paperwork">
<meta name="twitter:card" content="summary_large_image">
${at === '/' && s.code ? `<meta name="google-site-verification" content="${esc(s.code)}">\n` : ''}${ld.map(x => `<script type="application/ld+json">${json({ '@context': 'https://schema.org', ...x })}</script>`).join('\n')}`;
  return { status: status || 200, index: ok, html: shell.replace('<!--head-->', () => head).replace('<!--app-->', () => app ?? '<p class="boot">Opening MUNdesk…</p>').replace('<!--data-->', () => data ? `<script type="application/json" id="data">${json(data)}</script>` : '').replace('<!--early-->', () => script ? '<script src="/early.js"></script>' : '').replace('<!--app.js-->', () => script ? PRELOAD + '<script type="module" src="/app.js"></script>' : '') };
}

/* ---------- descriptions for machines ---------- */
const org = o => ({ '@type': 'Organization', '@id': o + '/#org', name: 'MUNdesk', url: o + '/', logo: o + '/icon-512.png' });
const product = o => ({ '@type': 'SoftwareApplication', name: 'MUNdesk', url: o + '/mun-software', applicationCategory: 'EducationalApplication', operatingSystem: 'Any device with a web browser', description: PRODUCT.desc, isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'QAR' }, audience: { '@type': 'EducationalAudience', educationalRole: 'teacher, student' }, publisher: { '@id': o + '/#org' } });
const crumbs = (o, ...l) => ({ '@type': 'BreadcrumbList', itemListElement: l.map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: o + at })) });
const day = d => new Date(d + 'T12:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const when = m => { const [a, b] = [day(m.start), day(m.end)]; return a === b ? a : a.slice(-4) !== b.slice(-4) ? `${a} to ${b}` : a.split(' ')[1] === b.split(' ')[1] ? `${a.split(' ')[0]} to ${b}` : `${a.replace(/ \d{4}$/, '')} to ${b}`; };
const event = (o, m) => ({ '@type': 'EducationEvent', name: m.name, url: `${o}/mun/${m.id}`, description: m.about || `Model UN conference hosted by ${m.school}.`, startDate: m.start, endDate: m.end, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', image: o + '/preview.png', location: { '@type': 'Place', name: m.venue || m.school, address: { '@type': 'PostalAddress', addressLocality: m.city, addressCountry: m.country.toUpperCase() } }, organizer: { '@type': 'Organization', name: m.school, ...(m.website ? { url: m.website } : {}) } });

/* ---------- pages ---------- */
const real = () => listed().filter(m => !m.demo); // the demo is for trying the site out, not for searching
// For someone who is logged in: the app draws everything itself.
export const inside = q => build(q, { title: 'MUNdesk', index: false });
export function open_(q, r) {
  const o = origin(q), [a, b] = r, at = a ? toPath(r) : '/', ms = listed().map(pubMun), data = { in: false, site: site(), muns: ms, origin: o }, ld = []; let m = null, index = true, zone = 'Asia/Qatar', status;
  if (a === 'mun') {
    const x = munPage(b); m = x && get('muns', b); data.page = x ? { id: b, mun: x } : { id: b, err: 'This MUN is not listed any more.' };
    if (x) { zone = zoneFor(m.country, m.zone); index = !m.demo; ld.push(event(o, { ...m, id: b }), crumbs(o, ['Find a MUN', '/muns'], [CNAME[m.country], countryPath(m.country)], [m.name, at])); m = { ...x, school: m.school, when: when(m), coms: x.coms.map(c => c.abbr) }; } else { index = false; status = 404; }
  }
  if (!a) ld.push({ '@type': 'VideoObject', name: 'MUNdesk in 30 seconds', description: 'A whole Model UN conference with MUNdesk, from the first signup to the winners.', thumbnailUrl: o + '/media/mundesk-film.webp', contentUrl: o + '/media/mundesk-30s.mp4', uploadDate: '2026-12-18', duration: 'PT32S', inLanguage: 'en' }, { '@type': 'WebSite', '@id': o + '/#site', name: 'MUNdesk', alternateName: 'MUNdesk Model UN', url: o + '/', publisher: { '@id': o + '/#org' } }, org(o), product(o));
  if (a === 'find') { const l = real().filter(x => !b || x.country === b); index = !b || l.length > 0; if (l.length) ld.push({ '@type': 'ItemList', itemListElement: l.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: `${o}/mun/${x.id}`, name: x.name })) }); if (b) ld.push(crumbs(o, ['Find a MUN', '/muns'], [CNAME[b], at])); }
  if (a === 'help') ld.push({ '@type': 'FAQPage', mainEntity: faq().map(([q, t]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: t } })) });
  const [t, desc] = meta(r, m), app = page(r, data, zone); delete data.origin;
  return build(q, { title: full(t), desc, at, index, ld, app, data, status });
}
let FAQ; const faq = () => FAQ ||= piece.FAQ();
const plain = (q, o) => build(q, { script: false, ...o, app: `${piece.top()}<main class="wrap page">${o.app}</main>${piece.foot()}` });
const card = ([k, g]) => `<li><a href="/guides/${k}">${esc(g.t)}</a><p>${esc(g.sum)}</p></li>`;
const art = (g, more) => `<article class="art"><h1>${esc(g.t)}</h1>${g.body}<p class="mute">Last updated ${day(g.day)}</p></article>${more}`;
export function text(q, p) {
  const o = origin(q), G = Object.entries(GUIDES);
  if (p === '/guides') return plain(q, { title: full('Model UN guides for students and teachers'), desc: 'Free Model UN guides: hosting a conference, writing resolutions, chairing a committee, points and motions, and marking delegates.', at: p, ld: [{ '@type': 'ItemList', itemListElement: G.map(([k, g], i) => ({ '@type': 'ListItem', position: i + 1, name: g.t, url: `${o}/guides/${k}` })) }], app: `<div class="art"><h1>Model UN guides</h1><p class="lead2">Short, practical guides for people who run, chair or join a MUN.</p></div><ul class="glist">${G.map(card).join('')}</ul>` });
  if (p === '/mun-software') return plain(q, { title: PRODUCT.title, desc: PRODUCT.desc, at: p, ld: [product(o), org(o)], app: art(PRODUCT, '') });
  const k = p.startsWith('/guides/') && p.slice(8), g = k && Object.hasOwn(GUIDES, k) && GUIDES[k]; if (!g) return null;
  return plain(q, { title: g.title.length > 48 ? g.title : `${g.title} | MUNdesk`, desc: g.desc, at: p, type: 'article', ld: [{ '@type': 'Article', headline: g.title, description: g.desc, datePublished: g.day, dateModified: g.day, image: o + '/preview.png', author: org(o), publisher: org(o), mainEntityOfPage: o + p }, crumbs(o, ['Guides', '/guides'], [g.t, p])],
    app: `<nav class="crumbs" aria-label="Where you are"><a href="/guides">Guides</a></nav>` + art(g, `<aside class="cta"><div><h2>Run your whole MUN in one place</h2><p>MUNdesk is free for schools. Signups, resolutions, notes and voting in one place.</p></div><a class="btn pri" href="/mun-software">See what it does</a></aside><section><h2>More guides</h2><ul class="glist">${G.filter(([x]) => x !== k).map(card).join('')}</ul></section>`) });
}
export const lost = q => plain(q, { title: full('Page not found'), index: false, status: 404, app: '<div class="art"><h1>There is no page here</h1><p>The address may be mistyped, or the page may have been removed.</p><p class="row"><a class="btn pri" href="/">Go to the start page</a><a class="btn" href="/muns">Find a MUN</a></p></div>' });

/* ---------- robots.txt and the sitemap ---------- */
// While the site is hidden, crawlers may still open pages. That is on purpose: they have to see "noindex" to obey it.
export const robots = q => search().on ? `User-agent: *\nDisallow: /api/\n\nSitemap: ${origin(q)}/sitemap.xml\n` : 'User-agent: *\nDisallow: /api/\n';
export function sitemap(q) {
  const o = origin(q), ms = real(), l = [['/'], ['/mun-software', PRODUCT.day], ['/muns'], ['/host'], ['/guides'], ...Object.entries(GUIDES).map(([k, g]) => ['/guides/' + k, g.day]), ['/help'], ...['chair', 'school', 'delegate', 'organiser'].map(k => ['/help/' + k]), ...[...new Set(ms.map(m => m.country))].map(c => [countryPath(c)]), ...ms.map(m => ['/mun/' + m.id, new Date(m.decided || m.at).toISOString().slice(0, 10)]), ['/privacy'], ['/terms']];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${l.map(([p, d]) => `<url><loc>${esc(o + p)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}
export { toRoute };
