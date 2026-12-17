// Scripts, styles, fonts and pictures, kept in memory and already compressed. When a whole conference opens the site in the
// same minute, reading and sending these is most of the work, so this goes before everything else.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { promisify } from 'util';

const TYPE = { js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', webmanifest: 'application/manifest+json', ico: 'image/x-icon', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' }, SMALLER = /\.(js|mjs|css|svg|webmanifest)$/, br = promisify(zlib.brotliCompress);
const files = new Map();
export async function load(dir) {
  for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const f = path.join(e.parentPath, e.name), url = '/' + path.relative(dir, f).split(path.sep).join('/'), type = TYPE[e.name.split('.').pop()]; if (!e.isFile() || !type) continue;
    const raw = fs.readFileSync(f); files.set(url, { raw, type, tag: `"${crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16)}"`, keep: /^\/(flags|fonts|vendor)\//.test(url) ? 'public, max-age=604800' : 'no-cache' });
  }
  for (const [url, f] of files) if (SMALLER.test(url) && !/^\/(flags|vendor\/pdf)/.test(url)) await small(f);
}
const small = async f => { f.br = await br(f.raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: f.raw.length } }); };
// Answers if it is one of these files. Anything unusual is left to the normal server.
export function file(q, r, hidden) {
  if (q.method !== 'GET' || q.headers.range) return false; const i = q.url.indexOf('?'), url = i < 0 ? q.url : q.url.slice(0, i), f = files.get(url); if (!f) return false;
  const h = { 'Content-Type': f.type, 'Cache-Control': f.keep, ETag: f.tag, Vary: 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', ...(hidden ? { 'X-Robots-Tag': 'noindex' } : {}) };
  if ((q.headers['if-none-match'] || '').replace(/^W\//, '') === f.tag) { r.writeHead(304, h); r.end(); return true; }
  let b = f.raw; if (SMALLER.test(url) && /\bbr\b/.test(q.headers['accept-encoding'] || '')) { if (f.br) { b = f.br; h['Content-Encoding'] = 'br'; } else if (!f.busy) { f.busy = true; small(f).catch(() => {}); } }
  h['Content-Length'] = b.length; r.writeHead(200, h); r.end(b); return true;
}
