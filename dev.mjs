// Yerel deneme sunucusu: node dev.mjs  →  http://localhost:8787
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { DatabaseSync } from 'node:sqlite'; import app from './src/index.js';
const db = new DatabaseSync(process.env.DB_FILE || 'dev.sqlite');
const st = (q, b = []) => ({ bind: (...x) => st(q, x), all: async () => ({ results: db.prepare(q).all(...b) }), first: async () => db.prepare(q).get(...b) ?? null, run: async () => { const r = db.prepare(q).run(...b); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } });
const DB = { prepare: q => st(q), batch: async a => { db.exec('BEGIN'); try { const r = []; for (const s of a) r.push(await s.run()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
const env = { ...process.env, DB, DEV_MAIL: m => { console.log('MAIL', JSON.stringify(m)); if (process.env.MAIL_LOG) fs.appendFileSync(process.env.MAIL_LOG, JSON.stringify(m) + '\n'); } };
const MT = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp' }, port = process.env.PORT || 8787, root = path.resolve('public');
http.createServer(async (q, r) => {
  const u = new URL(q.url, `http://localhost:${port}`), f = path.join(root, path.normalize(u.pathname));
  if (f.startsWith(root + path.sep) && MT[path.extname(f)] && fs.existsSync(f)) { r.writeHead(200, { 'Content-Type': MT[path.extname(f)] }); return fs.createReadStream(f).pipe(r); }
  const ch = []; for await (const c of q) ch.push(c);
  const res = await app.fetch(new Request(u, { method: q.method, headers: q.headers, body: ch.length ? Buffer.concat(ch) : undefined }), env, { waitUntil: p => p });
  const h = {}; res.headers.forEach((v, k) => { h[k] = v; }); delete h['strict-transport-security'];
  r.writeHead(res.status, h); r.end(Buffer.from(await res.arrayBuffer()));
}).listen(port, () => console.log('http://localhost:' + port));
