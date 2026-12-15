// Shows an uploaded PDF or Word file inside the page.
import { html, useState, useEffect, useRef, kb, Icon, Btn, Modal, plural, delegates, isChair, com } from '/ui.js';
let lib; const pdf = () => lib ||= import('/vendor/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs'; return m; });
const KEEP = new Set('P,H1,H2,H3,H4,H5,H6,OL,UL,LI,STRONG,EM,B,I,U,S,SUP,SUB,BR,TABLE,THEAD,TBODY,TR,TD,TH,A'.split(','));
// The file came from a delegate, so only plain text tags survive.
function clean(h) { const d = new DOMParser().parseFromString(h, 'text/html'), out = document.createDocumentFragment(); (function copy(from, to) { for (const n of from.childNodes) { if (n.nodeType === 3) to.append(n.data); else if (n.nodeType === 1) { if (KEEP.has(n.tagName)) { const e = document.createElement(n.tagName === 'A' ? 'span' : n.tagName); for (const k of ['colspan', 'rowspan', 'start']) if (/^\d{1,3}$/.test(n.getAttribute(k))) e.setAttribute(k, n.getAttribute(k)); copy(n, e); to.append(e); } else if (!['SCRIPT', 'STYLE'].includes(n.tagName)) copy(n, to); } } })(d.body, out); return out; }
export function DocView({ f }) {
  const box = useRef(), [st, setSt] = useState('load');
  useEffect(() => {
    let off = false, task, ro, wide = 0; setSt('load'); box.current.replaceChildren();
    (async () => {
      if (f.type === 'docx') { const r = await fetch('/api/html/' + f.id); if (!r.ok) throw 0; const { html: h } = await r.json(); if (off) return; const a = document.createElement('article'); a.className = 'word'; a.append(clean(h)); box.current.replaceChildren(a); return setSt('ok'); }
      const L = await pdf(); task = L.getDocument({ url: '/api/file/' + f.id, standardFontDataUrl: '/vendor/fonts/', isEvalSupported: false, useWasm: false }); const doc = await task.promise; if (off) return;
      const paint = async () => { const w = box.current?.clientWidth; if (!w || off || Math.abs(w - wide) < 8) return; wide = w; const list = []; for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i), s = w / p.getViewport({ scale: 1 }).width, dpr = Math.min(devicePixelRatio || 1, 2), vp = p.getViewport({ scale: s * dpr }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i} of ${doc.numPages}`); await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise; if (off || wide !== w) return; list.push(c); if (i === 1) { box.current.replaceChildren(c); setSt('ok'); } else box.current.append(c); } };
      await paint(); let t; ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => paint().catch(() => {}), 250); }); if (!off) ro.observe(box.current);
    })().catch(e => { if (!off) { console.warn(e); setSt('bad'); } });
    return () => { off = true; ro?.disconnect(); task?.destroy?.(); };
  }, [f.id]);
  return html`<div class="docview">${st === 'load' && html`<p class="mute">Opening the file…</p>`}${st === 'bad' && html`<p class="mute">This file cannot be shown here. <a href=${'/api/file/' + f.id} target="_blank">Open it directly</a>.</p>`}<div ref=${box}></div></div>`;
}
export function FileRow({ f, title, sub, children }) {
  const [o, setO] = useState(false);
  return html`<div class="file"><div class="fr"><${Icon} n="file" /><div><b>${title || f.name}</b><small>${sub || `${f.type === 'pdf' ? 'PDF' : 'Word'}, ${kb(f.size)}`}</small></div><button type="button" class="btn sm" onClick=${() => setO(!o)}>${o ? 'Close' : 'Read'}</button>${children}</div>${o && html`<${DocView} f=${f} /><a href=${'/api/file/' + f.id} target="_blank">${f.type === 'pdf' ? 'Open in a new tab' : 'Download the Word file'}</a>`}</div>`;
}

/* ---------- printing, as the second choice ---------- */
async function pagesOf(f) {
  if (f.type === 'docx') { const { html: h } = await fetch('/api/html/' + f.id).then(r => r.json()), a = clean(h), w = (a.textContent.match(/\S+/g) || []).length; return { n: Math.max(1, Math.ceil(w / 420)), about: true }; }
  const L = await pdf(), t = L.getDocument({ url: '/api/file/' + f.id, isEvalSupported: false, useWasm: false }), d = await t.promise, n = d.numPages; t.destroy?.(); return { n };
}
export function PrintBtn({ f, c = '', title }) {
  const [open, setOpen] = useState(false);
  return html`<${Btn} c=${c} on=${() => setOpen(true)}><${Icon} n="print" s=${18} />Print<//>${open && html`<${PrintAsk} f=${f} title=${title} close=${() => setOpen(false)} />`}`;
}
function PrintAsk({ f, title, close }) {
  const [p, setP] = useState(null), n = delegates().length, ch = isChair(); useEffect(() => { pagesOf(f).then(setP, () => setP({})); }, []);
  const sheets = p?.n ? Math.ceil(p.n / 2) : 0;
  const go = async () => {
    if (f.type === 'pdf') { open('/api/file/' + f.id, '_blank', 'noopener'); return close(); }
    const { html: h } = await fetch('/api/html/' + f.id).then(r => r.json()), box = document.createElement('div'); box.className = 'printdoc word'; box.append(clean(h)); document.body.append(box); addEventListener('afterprint', () => box.remove(), { once: true }); close(); setTimeout(() => window.print(), 80);
  };
  return html`<${Modal} title="Do you need it on paper?" close=${close}><div class="eco"><p><b>Everyone can already read ${title ? `“${title}”` : 'this'} on their own screen${ch ? ', and you can put it on the projector' : ' and on the projector'}.</b></p>${sheets > 0 && n > 1 && html`<p>Printing it for all ${n} delegates would use ${p.about ? 'about ' : ''}${plural(sheets * n, 'sheet')} of paper, even double-sided.</p>`}</div>
    <p class="mute">If you do print, choose double-sided and share copies.</p><div class="end"><${Btn} on=${go}>Print anyway<//><${Btn} c="pri" on=${close}>Keep it on screen<//></div><//>`;
}
