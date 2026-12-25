import { now } from './db.js';
import { sha } from './auth.js';
// Çerezsiz sayım: IP saklanmaz, her gün değişen geri döndürülemez bir özet kullanılır.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|curl|wget|python|monitor|google-inspection/i;
export async function hit(DB, req, url, path, set, ip) {
  try {
    const ua = req.headers.get('User-Agent') || '';
    if (!ua || BOT.test(ua) || /prefetch|prerender/i.test(req.headers.get('Sec-Purpose') || req.headers.get('Purpose') || '')) return;
    const t = now(), v = (await sha(`${set.salt}|${Math.floor((t + 10800) / 86400)}|${ip}|${ua}`)).slice(0, 16);
    let ref = ''; try { const r = new URL(req.headers.get('Referer') || ''); if (r.host !== url.host) ref = r.hostname.replace(/^www\./, '').slice(0, 80); } catch {}
    const dev = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Telefon' : 'Bilgisayar';
    await DB.prepare(`INSERT INTO hits(t,v,path,ref,country,dev) VALUES(?,?,?,?,?,?)`).bind(t, v, path.slice(0, 120), ref, String(req.cf?.country || '').slice(0, 2), dev).run();
    if (Math.random() < .01) await DB.prepare(`DELETE FROM hits WHERE t<?`).bind(t - 2678400).run();
  } catch (e) { console.warn('hit', e.message); }
}
export async function live(DB) {
  const t = now(), all = async (q, ...b) => (await DB.prepare(q).bind(...b).all()).results;
  const [n, feed] = [await DB.prepare(`SELECT COUNT(DISTINCT v) n FROM hits WHERE t>?`).bind(t - 300).first(), await all(`SELECT id,t,path,ref,country,dev FROM hits ORDER BY id DESC LIMIT 25`)];
  return { n: n.n, f: feed.map(x => ({ id: x.id, a: t - x.t, p: x.path, r: x.ref, c: x.country, d: x.dev })) };
}
export async function summary(DB) {
  const t = now(), day = Math.floor((t + 10800) / 86400) * 86400 - 10800, w = day - 518400, all = async (q, ...b) => (await DB.prepare(q).bind(...b).all()).results;
  const days = await all(`SELECT CAST((t-?1)/86400 AS INTEGER) d, COUNT(*) n, COUNT(DISTINCT v) v FROM hits WHERE t>=?1 GROUP BY 1`, w);
  const top = c => all(`SELECT ${c} k, COUNT(*) n FROM hits WHERE t>=? GROUP BY 1 ORDER BY n DESC LIMIT 8`, w);
  return { day, days: [...Array(7)].map((_, i) => { const x = days.find(y => y.d === i); return { n: x?.n || 0, v: x?.v || 0, t: w + i * 86400 + 43200 }; }), pages: await top('path'), refs: await top('ref'), devs: await top('dev'), geo: await top('country') };
}
