// All records live in memory and are written through to Postgres (or a JSON file when there is no DATABASE_URL).
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const URL_ = process.env.DATABASE_URL;
export const persistent = !!URL_;
const DIR = process.env.DATA_DIR || 'data';
const mem = new Map();
let dirty = new Map(), chain = Promise.resolve(), pool;

// Goes up whenever something that public pages show may have changed.
export const stamp = { n: 0 }, PUBLIC = new Set(['muns', 'coms', 'teams', 'users', 'meta']);
const coll = c => { if (!mem.has(c)) mem.set(c, new Map()); return mem.get(c); };
export const get = (c, id) => coll(c).get(id);
export const all = (c, f) => { const a = [...coll(c).values()]; return f ? a.filter(f) : a; };
// Records of one committee, without looking through everybody else's.
const rooms = new Map(), where = new Map(), leave = (c, id) => { const k = where.get(c + '\n' + id); if (k) { rooms.get(k)?.delete(id); where.delete(c + '\n' + id); } };
const seat = (c, d) => { const k = d.cid && c + '\n' + d.cid, w = c + '\n' + d.id; if (where.get(w) !== k) { leave(c, d.id); if (k) { if (!rooms.has(k)) rooms.set(k, new Set()); where.set(w, k); } } if (k) rooms.get(k).add(d.id); };
export const inRoom = (c, cid) => { const m = coll(c), s = rooms.get(c + '\n' + cid); return s ? [...s].map(id => m.get(id)) : []; };
export const put = (c, d) => { coll(c).set(d.id, d); seat(c, d); if (PUBLIC.has(c)) stamp.n++; dirty.set(c + '\n' + d.id, [c, d.id]); return d; };
export const del = (c, id) => { coll(c).delete(id); leave(c, id); if (PUBLIC.has(c)) stamp.n++; dirty.set(c + '\n' + id, [c, id]); };

export async function open() {
  if (URL_) {
    const local = /localhost|127\.0\.0\.1|host=\//.test(URL_);
    pool = new pg.Pool({ connectionString: URL_.replace(/[?&](sslmode|channel_binding)=[^&]*/g, m => m[0] === '?' ? '?' : ''), ssl: local ? false : { rejectUnauthorized: true }, max: 4, idleTimeoutMillis: 20000, connectionTimeoutMillis: 15000 });
    pool.on('error', e => console.error('db idle connection:', e.message));
    await retry(() => pool.query(`create table if not exists munos_docs(coll text, id text, data jsonb not null, primary key(coll,id));
      create table if not exists munos_files(id text primary key, data bytea not null);`));
    for (const r of (await pool.query('select coll,id,data from munos_docs')).rows) { coll(r.coll).set(r.id, r.data); seat(r.coll, r.data); }
  } else {
    fs.mkdirSync(path.join(DIR, 'files'), { recursive: true });
    const f = path.join(DIR, 'store.json');
    if (fs.existsSync(f)) for (const [c, docs] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) for (const d of docs) { coll(c).set(d.id, d); seat(c, d); }
  }
}
async function retry(fn, n = 4) {
  for (let i = 1; ; i++) try { return await fn(); } catch (e) { if (i >= n) throw e; await new Promise(r => setTimeout(r, 300 * i * i)); }
}
async function write(batch) {
  if (!pool) {
    const f = path.join(DIR, 'store.json');
    await fs.promises.writeFile(f + '.tmp', JSON.stringify(Object.fromEntries([...mem].map(([c, m]) => [c, [...m.values()]]))));
    return fs.promises.rename(f + '.tmp', f);
  }
  const up = { c: [], i: [], d: [] }, rm = { c: [], i: [] };
  for (const [c, id] of batch.values()) {
    const d = get(c, id);
    if (d) { up.c.push(c); up.i.push(id); up.d.push(JSON.stringify(d)); } else { rm.c.push(c); rm.i.push(id); }
  }
  await retry(async () => {
    if (up.c.length) await pool.query('insert into munos_docs(coll,id,data) select * from unnest($1::text[],$2::text[],$3::jsonb[]) on conflict(coll,id) do update set data=excluded.data', [up.c, up.i, up.d]);
    if (rm.c.length) await pool.query('delete from munos_docs using unnest($1::text[],$2::text[]) as t(c,i) where coll=t.c and id=t.i', [rm.c, rm.i]);
  });
}
// Resolves once everything changed so far is safely stored. Writes are serialised.
export function flush() {
  const job = chain.then(async () => {
    if (!dirty.size) return;
    const batch = dirty; dirty = new Map();
    try { await write(batch); } catch (e) { for (const [k, v] of batch) if (!dirty.has(k)) dirty.set(k, v); throw e; }
  });
  chain = job.catch(() => {});
  return job;
}
export async function putFile(id, buf) {
  if (pool) await retry(() => pool.query('insert into munos_files values($1,$2) on conflict(id) do update set data=excluded.data', [id, buf]));
  else await fs.promises.writeFile(path.join(DIR, 'files', id), buf);
}
export async function getFile(id) {
  if (pool) return (await pool.query('select data from munos_files where id=$1', [id])).rows[0]?.data;
  return fs.promises.readFile(path.join(DIR, 'files', id)).catch(() => null);
}
export async function delFile(id) {
  if (pool) await pool.query('delete from munos_files where id=$1', [id]);
  else await fs.promises.unlink(path.join(DIR, 'files', id)).catch(() => {});
}
export const collections = () => [...mem.keys()];

// The automatic backup: one copy, made once a day, that replaces the one before. Same format as "Download a backup".
export const backup = { at: 0 };
export async function saveBackup(o) {
  const text = JSON.stringify(o), at = Date.parse(o.at);
  if (pool) await retry(async () => {
    await pool.query('create table if not exists munos_backup(id text primary key, at timestamptz not null, data text not null)');
    await pool.query("insert into munos_backup values('latest', $1, $2) on conflict(id) do update set at=excluded.at, data=excluded.data", [new Date(at), text]);
  });
  else { const f = path.join(DIR, 'backup.json'); await fs.promises.writeFile(f + '.tmp', text); await fs.promises.rename(f + '.tmp', f); }
  backup.at = at;
}
export async function loadBackup(withData) {
  try {
    if (pool) { const r = (await pool.query(`select at${withData ? ', data' : ''} from munos_backup where id='latest'`).catch(() => ({ rows: [] }))).rows[0]; if (r) backup.at = +r.at; return withData ? r?.data : null; }
    const f = path.join(DIR, 'backup.json'); if (!fs.existsSync(f)) return null; backup.at = fs.statSync(f).mtimeMs; return withData ? fs.promises.readFile(f, 'utf8') : null;
  } catch (e) { console.error('backup:', e.message); return null; }
}
