const VERSION = '4';
const TABLES = [
`CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT DEFAULT '', pass_hash TEXT, pass_salt TEXT, google_sub TEXT, blocked INTEGER DEFAULT 0, created INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS codes(email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER DEFAULT 0)`,
`CREATE TABLE IF NOT EXISTS rate(k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, art TEXT DEFAULT 'pad', image_id INTEGER, platforms TEXT DEFAULT '', mode TEXT DEFAULT 'auto', active INTEGER DEFAULT 1, popular INTEGER DEFAULT 0, desc_tr TEXT DEFAULT '', desc_en TEXT DEFAULT '', faq_tr TEXT DEFAULT '', faq_en TEXT DEFAULT '', title_tr TEXT DEFAULT '', title_en TEXT DEFAULT '', meta_tr TEXT DEFAULT '', meta_en TEXT DEFAULT '', updated INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS packages(id INTEGER PRIMARY KEY, game_id INTEGER NOT NULL, name TEXT NOT NULL, price INTEGER, active INTEGER DEFAULT 1)`,
`CREATE TABLE IF NOT EXISTS stock(id INTEGER PRIMARY KEY, package_id INTEGER NOT NULL, code TEXT NOT NULL, order_id INTEGER, UNIQUE(package_id, code))`,
`CREATE INDEX IF NOT EXISTS stock_free ON stock(package_id, order_id)`,
`CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, user_id INTEGER NOT NULL, email TEXT NOT NULL, lang TEXT NOT NULL, package_id INTEGER NOT NULL, title TEXT NOT NULL, price INTEGER NOT NULL, status TEXT DEFAULT 'pending', created INTEGER NOT NULL)`,
`CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id)`,
`CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY, tr TEXT NOT NULL, en TEXT NOT NULL, created INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, closed INTEGER DEFAULT 0, created INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY, data TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY, hash TEXT UNIQUE NOT NULL, user_id INTEGER, email TEXT, lang TEXT NOT NULL, status TEXT DEFAULT 'ai', unread INTEGER DEFAULT 0, updated INTEGER NOT NULL, seen INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS msgs(id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL, who TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)`,
`CREATE INDEX IF NOT EXISTS msgs_chat ON msgs(chat_id, id)`,
`CREATE TABLE IF NOT EXISTS hits(id INTEGER PRIMARY KEY, t INTEGER NOT NULL, v TEXT NOT NULL, path TEXT NOT NULL, ref TEXT DEFAULT '', country TEXT DEFAULT '', dev TEXT DEFAULT '')`,
`CREATE INDEX IF NOT EXISTS hits_t ON hits(t)`,
`INSERT OR IGNORE INTO settings VALUES('salt', lower(hex(randomblob(16))))`,
`CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, ext TEXT NOT NULL, size INTEGER NOT NULL, parts INTEGER NOT NULL, done INTEGER DEFAULT 0, created INTEGER NOT NULL)`,
`CREATE TABLE IF NOT EXISTS fparts(file_id INTEGER NOT NULL, i INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(file_id, i))`,
];
// Başlangıç kataloğu: fiyat ve stok BOŞ. Admin panelinden doldurulur.
const SEED = [
  ['pubg-mobile-uc','PUBG Mobile UC','drop','android,ios',1,['60 UC','325 UC','660 UC']],
  ['valorant-vp','Valorant VP','blade','pc',0,['475 VP','1000 VP','2050 VP']],
  ['cod-mobile-cp','COD Mobile CP','tag','android,ios',0,['80 CP','420 CP','880 CP']],
  ['steam-cuzdan-kodu','Steam Cüzdan Kodu','pad','pc',0,['Cüzdan Kodu']],
];
export const now = () => Math.floor(Date.now() / 1000);
let ready = false;
export async function init(DB) {
  if (ready) return;
  let v = null;
  try { v = await DB.prepare(`SELECT value FROM settings WHERE key='schema'`).first(); } catch {}
  if (v?.value !== VERSION) {
    await DB.batch(TABLES.map(s => DB.prepare(s)));
    const t = now(), q = [];
    if (!v) SEED.forEach(([slug, name, art, plat, pop, packs], i) => {
      q.push(DB.prepare(`INSERT OR IGNORE INTO games(id,slug,name,art,platforms,popular,updated) VALUES(?,?,?,?,?,?,?)`).bind(i + 1, slug, name, art, plat, pop, t));
      packs.forEach((p, j) => q.push(DB.prepare(`INSERT OR IGNORE INTO packages(id,game_id,name) VALUES(?,?,?)`).bind(i * 10 + j + 1, i + 1, p)));
    });
    q.push(DB.prepare(`INSERT OR REPLACE INTO settings VALUES('schema',?)`).bind(VERSION));
    await DB.batch(q);
  }
  ready = true;
}
export const resetInit = () => { ready = false; };
export async function settings(DB) {
  const { results } = await DB.prepare(`SELECT key,value FROM settings`).all();
  return Object.fromEntries(results.map(r => [r.key, r.value]));
}
export async function limit(DB, k, max, secs) {
  const t = now();
  const r = await DB.prepare(`INSERT INTO rate VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN reset<?3 THEN 1 ELSE n+1 END, reset=CASE WHEN reset<?3 THEN ?2 ELSE reset END RETURNING n`).bind(k, t + secs, t).first();
  return r.n <= max;
}
const GAMES = `SELECT g.*, (SELECT COUNT(*) FROM stock s JOIN packages p ON p.id=s.package_id WHERE p.game_id=g.id AND p.active=1 AND p.price>0 AND s.order_id IS NULL) AS stock, (SELECT MIN(price) FROM packages p WHERE p.game_id=g.id AND p.active=1 AND p.price>0) AS min_price FROM games g`;
export const listGames = async DB => (await DB.prepare(`${GAMES} WHERE g.active=1 ORDER BY g.popular DESC, g.id`).all()).results.map(addStatus);
export const oneGame = async (DB, slug) => { const g = await DB.prepare(`${GAMES} WHERE g.active=1 AND g.slug=?`).bind(slug).first(); return g && addStatus(g); };
// "Stokta" yalnızca gerçekten teslim edilebilir kod varsa görünür.
function addStatus(g) {
  g.status = g.mode !== 'auto' ? g.mode : g.stock > 0 ? 'in' : g.min_price ? 'out' : 'soon';
  return g;
}
export const packagesOf = async (DB, id) => (await DB.prepare(`SELECT p.*, (SELECT COUNT(*) FROM stock s WHERE s.package_id=p.id AND s.order_id IS NULL) AS stock FROM packages p WHERE p.game_id=? AND p.active=1 ORDER BY p.id`).bind(id).all()).results;

// Ödeme onayı + tek kodun atomik olarak siparişe bağlanması
export async function deliver(DB, id) {
  await DB.batch([
    DB.prepare(`UPDATE orders SET status='paid' WHERE id=? AND status='pending'`).bind(id),
    DB.prepare(`UPDATE stock SET order_id=?1 WHERE id=(SELECT s.id FROM stock s JOIN orders o ON o.package_id=s.package_id WHERE o.id=?1 AND o.status='paid' AND s.order_id IS NULL ORDER BY s.id LIMIT 1) AND NOT EXISTS(SELECT 1 FROM stock WHERE order_id=?1)`).bind(id),
    DB.prepare(`UPDATE orders SET status='delivered' WHERE id=?1 AND status='paid' AND EXISTS(SELECT 1 FROM stock WHERE order_id=?1)`).bind(id),
  ]);
  return DB.prepare(`SELECT * FROM orders WHERE id=?`).bind(id).first();
}
