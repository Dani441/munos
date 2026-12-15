// Turns the plain text of a resolution document into header fields and clauses.
import { PRE, OPS } from '../public/rules.js';
import { COUNTRIES } from '../public/countries.js';
const bylen = a => [...a].sort((x, y) => y.length - x.length);
const P = bylen(PRE), O = bylen(OPS);
const starts = (s, list) => list.find(p => s.toLowerCase().startsWith(p.toLowerCase()) && !/[a-z]/i.test(s[p.length] || ''));
export function parseResolution(text) {
  const out = { title: '', topic: '', co: [], pre: [], op: [] };
  let cur = null, coText = null;
  const addCo = s => { for (const [c, n] of COUNTRIES) if (new RegExp('(^|[^\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'iu').test(s) && !out.co.includes(c)) out.co.push(c); };
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim(); if (!line) continue;
    const h = line.match(/^(forum|committee|question of|topic|issue|title|main submitters?|submitted by|co-?submitters?|signatories|sponsors)\s*:\s*(.*)$/i);
    if (h && !out.op.length) {
      const k = h[1].toLowerCase(); coText = null;
      if (/question|topic|issue/.test(k)) out.topic = h[2]; else if (k === 'title') out.title = h[2];
      else if (/co-?sub|signat|sponsors/.test(k)) { coText = true; addCo(h[2]); }
      continue;
    }
    const m = line.match(/^(\(?\d{1,2}[.)]|\(?[a-z][.)]|\(?[ivx]{1,5}[.)]|[-•–o▪]\s)\s*/i);
    const num = m && /\d/.test(m[1]), body = m ? line.slice(m[0].length) : line;
    const op = starts(body, O), pre = starts(body, P);
    const sub = m && !num;
    if (op && !sub) { cur = { p: op, t: body.slice(op.length).trim() }; out.op.push(cur); coText = null; }
    else if (pre && !out.op.length && !sub) { cur = { p: pre, t: body.slice(pre.length).trim() }; out.pre.push(cur); coText = null; }
    else if (coText) addCo(line);
    else if (cur) {
      const deep = m && /^\(?(ii|iii|iv|vi|vii|viii|ix|i)[.)]/i.test(m[1]) && / *- /.test(cur.t) && !/^\(?i[.)]/i.test(m[1]) || (m && /^\(?i[.)]/.test(m[1]) && !/\n- .*(\n- .*){7}$/.test(cur.t) && /\n- /.test(cur.t));
      cur.t += '\n' + (deep ? '-- ' : '- ') + body;
    }
  }
  for (const c of [...out.pre, ...out.op]) c.t = c.t.replace(/[,;.]\s*$/, '').replace(/[,;.]\s*\n/g, '\n');
  return out;
}
