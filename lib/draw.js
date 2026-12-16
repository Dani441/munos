// Draws the public pages on the server with the same components the browser uses, so a search engine, a link
// preview and a visitor all get the same text. Preact only needs a very small part of the DOM to do that.
import { register } from 'module';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';

const pub = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public')).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s.startsWith('/') && c.parentURL?.startsWith('${pub}/') ? { url: '${pub}' + s, shortCircuit: true } : next(s, c);
export const load = (u, c, next) => next(u, u.startsWith('${pub}/') ? { ...c, format: 'module' } : c);`));

export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const VOID = new Set(['img', 'input', 'br', 'hr', 'link', 'meta', 'path', 'circle', 'rect', 'line']);
class Node {
  constructor(type, name) { this.nodeType = type; this.localName = this.nodeName = name; this.childNodes = []; this.attrs = new Map(); this.style = { setProperty: (k, v) => { this.css = (this.css || '') + `${k}:${v};`; } }; this.parentNode = null; }
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() { const l = this.parentNode?.childNodes; return l?.[l.indexOf(this) + 1] || null; }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  insertBefore(n, at) { n.parentNode?.removeChild(n); const i = at ? this.childNodes.indexOf(at) : -1; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); n.parentNode = this; return n; }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; }
  remove() { this.parentNode?.removeChild(this); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  setAttribute(k, v) { this.attrs.set(k, v === true ? '' : String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  addEventListener() {} removeEventListener() {}
  get html() {
    if (this.nodeType === 3) return esc(this.data);
    const css = this.css || this.style.cssText, a = [...this.attrs].map(([k, v]) => ` ${k}${v === '' ? '' : `="${esc(v)}"`}`).join('') + (css && !this.attrs.has('style') ? ` style="${esc(css)}"` : '');
    return `<${this.localName}${a}>` + (VOID.has(this.localName) && !this.childNodes.length ? (this.ns ? `</${this.localName}>` : '') : this.childNodes.map(c => c.html).join('') + `</${this.localName}>`);
  }
}
const make = (name, ns) => Object.assign(new Node(1, name), { ns: ns?.endsWith('svg') });
const text = t => Object.assign(new Node(3, '#text'), { data: String(t) });
const doc = { createElement: n => make(n), createElementNS: (ns, n) => make(n, ns), createTextNode: text, documentElement: make('html'), addEventListener() {}, querySelector: () => null, getElementById: () => null, hidden: true, title: '' };

// Only what the modules look at while they load or draw. Nothing that runs after drawing is ever reached.
const fake = { document: doc, location: { hash: '', pathname: '/', origin: '', href: '/' }, matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame: () => 0, cancelAnimationFrame() {}, IntersectionObserver: class { observe() {} disconnect() {} }, innerHeight: 800, scrollY: 0 };
let ui, site, help;
export async function ready() { Object.assign(globalThis, fake, { addEventListener: globalThis.addEventListener || (() => {}) }); ui = await import(pub + '/ui.js'); site = await import(pub + '/site.js'); help = await import(pub + '/help.js'); }
function draw(make_) { const { html, render } = ui, root = make('div'); try { render(make_(html), root); return root.childNodes.map(c => c.html).join(''); } finally { render(null, root); } }
// Draws one public page. zone: whose clock the times are in.
export function page(r, data, zone) {
  const { S } = ui, tz = process.env.TZ; S.ssr = true; S.pub = data; S.page = data.page || null; fake.location.origin = data.origin; if (zone) process.env.TZ = zone;
  try { return draw(h => h`<${site.Site} r=${r} />`); }
  finally { S.pub = null; S.page = null; if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
}
export const piece = { top: () => draw(h => h`<${site.Top} />`), foot: () => draw(h => h`<${site.Foot} />`), FAQ: () => help.FAQ };
