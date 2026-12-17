// Word files: is it a whole one, and what does it say. A .docx is a zip with the text in word/document.xml.
import zlib from 'zlib';
import { promisify } from 'util';
import mammoth from 'mammoth';
import zip from 'mammoth/lib/zipfile.js';
const inflate = promisify(zlib.inflateRaw);
export async function docxOk(b) {
  try {
    const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (end < 0) return false;
    for (let i = b.readUInt32LE(end + 16), n = b.readUInt16LE(end + 10); n-- > 0;) {
      if (b.readUInt32LE(i) !== 0x02014b50) return false; const name = b.readUInt16LE(i + 28), size = b.readUInt32LE(i + 20);
      if (b.toString('latin1', i + 46, i + 46 + name) === 'word/document.xml') { const at = b.readUInt32LE(i + 42), from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), part = b.subarray(from, from + size); return (b.readUInt16LE(i + 10) ? await inflate(part, { maxOutputLength: 4e7 }) : part).toString('latin1').search(/<(?:\w+:)?body[\s>]/) >= 0; }
      i += 46 + name + b.readUInt16LE(i + 30) + b.readUInt16LE(i + 32);
    }
  } catch {} return false;
}
// Word saves hundreds of kilobytes of fonts and colours for its styles, and reading them takes longer than everything else together.
// Only their names matter here ("Heading 1", "List Bullet"), so the rest is left out first.
const names = x => { const root = /<w:styles\b[^>]*>/.exec(x)?.[0]; if (!root) return null; return root + [...x.matchAll(/<w:style\b[^>]*>[\s\S]*?<\/w:style>/g)].map(([s]) => /^<w:style\b[^>]*>/.exec(s)[0] + (/<w:name\b[^>]*\/>/.exec(s)?.[0] || '') + (/^[^>]*"numbering"/.test(s) ? `<w:pPr><w:numPr>${/<w:numId\b[^>]*\/>/.exec(s)?.[0] || ''}</w:numPr></w:pPr>` : '') + '</w:style>').join('') + '</w:styles>'; };
const image = { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) };
export async function docxHtml(buffer) {
  try { const z = await zip.openArrayBuffer(buffer), f = 'word/styles.xml', x = z.exists(f) && names(await z.read(f, 'utf-8')); if (x) { z.write(f, x); return (await mammoth.convertToHtml({ file: z }, image)).value; } } catch {}
  return (await mammoth.convertToHtml({ buffer }, image)).value;
}
