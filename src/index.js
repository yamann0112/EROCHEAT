import * as D from './db.js';
import * as A from './auth.js';
import * as V from './views.js';
import { adminGet, adminPost } from './admin.js';
import { chatApi, adminChatApi, adminFile } from './chat.js';
import { hit, live } from './hits.js';
import { GUIDES } from './rehber.js';
const HEAD = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Strict-Transport-Security': 'max-age=31536000', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" };
const page = (b, status = 200) => new Response(b, { status, headers: HEAD });
const go = (l, ck) => { const h = new Headers({ Location: l }); if (ck) h.append('Set-Cookie', ck); return new Response(null, { status: 303, headers: h }); };
const text = (b, t) => new Response(b, { headers: { 'Content-Type': t, 'Cache-Control': 'public, max-age=300' } });

export default {
  async fetch(req, env, ctx) {
    try { return await handle(req, env, ctx); }
    catch (e) { console.error(e); return new Response('Bir hata oluştu, lütfen tekrar dene. / Something went wrong.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  },
};
async function handle(req, env, ctx) {
  const url = new URL(req.url), DB = env.DB, post = req.method === 'POST', path = url.pathname.replace(/\/+$/, '') || '/', wait = p => ctx.waitUntil(p);
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  if (post && req.headers.get('Origin') !== url.origin) return new Response('Bad origin', { status: 403 });
  if (path === '/') return new Response(null, { status: 302, headers: { Location: /^en/i.test(req.headers.get('Accept-Language') || '') ? '/en' : '/tr', Vary: 'Accept-Language' } });
  if (path === '/robots.txt') return text(`User-agent: *\nDisallow: /admin\nDisallow: /auth/\nSitemap: ${url.origin}/sitemap.xml\n`, 'text/plain');
  await D.init(DB);
  if (path === '/sitemap.xml') {
    const g = await D.listGames(DB), e = [...['home', 'games', 'status', 'support', 'faq', 'guides', 'privacy'].map(k => [k, '']), ...Object.keys(GUIDES).map(k => ['guides', k]), ...g.map(x => ['games', x.slug, x.updated])];
    const a = (l, k, s) => url.origin + V.link(l, k, s);
    return text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${e.flatMap(([k, s, u]) => ['tr', 'en'].map(l => `<url><loc>${a(l, k, s)}</loc>${u ? `<lastmod>${new Date(u * 1000).toISOString()}</lastmod>` : ''}${['tr', 'en'].map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${a(x, k, s)}"/>`).join('')}</url>`)).join('')}</urlset>`, 'application/xml');
  }
  if (path === '/api/status') { const l = url.searchParams.get('l') === 'en' ? 'en' : 'tr'; return Response.json((await D.listGames(DB)).map(g => ({ id: g.id, s: g.status, t: V.statusText(g.status, l) })), { headers: { 'Cache-Control': 'no-store' } }); }
  // Yalnızca gerçekten teslim edilmiş siparişler; isim ve e-posta paylaşılmaz.
  if (path === '/api/recent') return Response.json((await DB.prepare(`SELECT title, created FROM orders WHERE status='delivered' AND created>? ORDER BY id DESC LIMIT 5`).bind(D.now() - 604800).all()).results.map(o => ({ t: o.title, m: Math.max(1, Math.round((D.now() - o.created) / 60)) })), { headers: { 'Cache-Control': 'no-store' } });
  if (/^\/img\/\d+$/.test(path)) {
    const r = await DB.prepare(`SELECT data FROM images WHERE id=?`).bind(+path.slice(5)).first();
    return r ? new Response(Uint8Array.from(atob(r.data), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } }) : new Response('', { status: 404 });
  }
  const user = await A.currentUser(DB, env, req), ip = req.headers.get('CF-Connecting-IP') || 'local';
  if (path === '/api/chat' || path === '/api/chat/dosya') return chatApi(DB, env, req, url, user, ip, wait);
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!user) return go('/tr/giris');
    if (!user.admin) return new Response('Yetkin yok', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (path === '/admin/api/dosya') return adminFile(DB, req, url);
    if (path === '/admin/api/canli') return Response.json(await live(DB), { headers: { 'Cache-Control': 'no-store' } });
    if (path === '/admin/api/sohbet') return adminChatApi(DB, url);
    const [, , tab = '', id] = path.split('/');
    if (post) return adminPost(DB, env, tab, await req.formData(), url, wait);
    const b = await adminGet(DB, tab, id, url);
    return b ? page(b) : new Response('Bulunamadı', { status: 404 });
  }
  const set = await D.settings(DB), news = (await DB.prepare(`SELECT * FROM news ORDER BY id DESC LIMIT 8`).all()).results;
  const seg = path.split('/').slice(1), gl = path === '/auth/google/callback' ? (A.cookies(req).gs || '').split('.')[2] : url.searchParams.get('l');
  const l = seg[0] === 'en' || (seg[0] === 'auth' && gl === 'en') ? 'en' : 'tr', T = (a, b) => l === 'en' ? b : a;
  const c = { l, url, user, env, set, news };
  const nf = () => page(V.message(c, T('Sayfa bulunamadı', 'Page not found'), T('Aradığın sayfa yok ya da taşınmış.', 'This page does not exist or has moved.')), 404);
  const slow = T('Çok fazla deneme yaptın. Biraz sonra tekrar dene.', 'Too many attempts. Please try again later.');

  if (path === '/auth/google') return env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? A.googleStart(env, url, l) : nf();
  if (path === '/auth/google/callback') {
    const u = env.GOOGLE_CLIENT_ID && await A.googleFinish(DB, env, req, url);
    return u ? go(V.link(l, 'account'), await A.login(DB, url, u.id)) : page(V.loginPage(c, T('Google ile giriş tamamlanamadı. Tekrar dene.', 'Google sign-in failed. Try again.')), 400);
  }
  if (seg[0] !== 'tr' && seg[0] !== 'en') return nf();
  const d = post ? await req.formData() : null, val = k => String(d?.get(k) || '').trim();
  if (post && seg.length === 2 && seg[1] === 'logout') {
    const t = A.cookies(req).sid; if (t) await DB.prepare(`DELETE FROM sessions WHERE hash=?`).bind(await A.sha(t)).run();
    return go(V.link(l, 'home'), A.cookie(url, 'sid', '', 0));
  }
  if (post && seg.length === 2 && seg[1] === 'buy') {
    const p = await DB.prepare(`SELECT p.*, g.slug, g.name AS game, g.mode, (SELECT COUNT(*) FROM stock WHERE package_id=p.id AND order_id IS NULL) AS stock FROM packages p JOIN games g ON g.id=p.game_id WHERE p.id=? AND p.active=1 AND g.active=1`).bind(+val('package') || 0).first();
    if (!p) return nf();
    const fail = async m => { const g = await D.oneGame(DB, p.slug); return page(V.gamePage(c, g, await D.packagesOf(DB, g.id), m), 400); };
    if (!set.pay || !(p.price > 0) || !p.stock || p.mode !== 'auto') return fail(T('Bu paket şu an satışta değil.', 'This package is not on sale right now.'));
    const email = user ? user.email : A.cleanEmail(val('email'));
    if (!email) return fail(T('Geçerli bir e-posta yaz.', 'Enter a valid email.'));
    if (!await D.limit(DB, 'buy:' + ip, 10, 3600)) return fail(slow);
    const u = user || await A.upsertUser(DB, email);
    if (u.blocked) return fail(T('Bu hesapla sipariş verilemiyor. Desteğe yaz.', 'This account cannot order. Contact support.'));
    const token = A.rand(24);
    await DB.prepare(`INSERT INTO orders(token,user_id,email,lang,package_id,title,price,created) VALUES(?,?,?,?,?,?,?,?)`).bind(token, u.id, email, l, p.id, `${p.game} – ${p.name}`, p.price, D.now()).run();
    const o = url.origin;
    wait(A.mail(env, email, T('ERO HUB siparişin alındı', 'Your ERO HUB order'), T(`Siparişin: ${o}${V.link(l, 'order', token)}\n\nHesabın bu e-postayla açık. Şifre belirlemek için: ${o}${V.link(l, 'reset')}`, `Your order: ${o}${V.link(l, 'order', token)}\n\nYour account uses this email. Set a password: ${o}${V.link(l, 'reset')}`)));
    return go(V.link(l, 'order', token));
  }
  const key = Object.keys(V.PATHS).find(k => V.PATHS[k][l === 'en' ? 1 : 0] === (seg[1] || ''));
  if (!key || seg.length > 3 || (seg[2] && !['games', 'order', 'guides'].includes(key))) return nf();
  if (!post && !user?.admin && !['order', 'account'].includes(key)) wait(hit(DB, req, url, path, set, ip));
  if (post && !['login', 'register', 'reset', 'support'].includes(key)) return new Response('Method not allowed', { status: 405 });
  switch (key) {
    case 'home': {
      c.games = await D.listGames(DB);
      if (user?.admin) c.stats = await DB.prepare(`SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM orders WHERE status='delivered') orders,(SELECT COUNT(*) FROM stock WHERE order_id IS NULL) codes`).first();
      return page(V.home(c));
    }
    case 'games': {
      if (!seg[2]) { c.games = await D.listGames(DB); return page(V.gamesPage(c)); }
      const g = await D.oneGame(DB, seg[2]); return g ? page(V.gamePage(c, g, await D.packagesOf(DB, g.id))) : nf();
    }
    case 'status': c.games = await D.listGames(DB); return page(V.statusPage(c));
    case 'faq': return page(V.faqPage(c));
    case 'guides': return !seg[2] ? page(V.guidesPage(c)) : Object.hasOwn(GUIDES, seg[2]) ? page(V.guidePage(c, seg[2])) : nf();
    case 'privacy': return page(V.privacyPage(c));
    case 'support': {
      if (!post) return page(V.supportPage(c));
      const e = A.cleanEmail(val('email'));
      if (!e || !val('subject') || !val('body')) return page(V.supportPage(c, '', T('Tüm alanları doldur.', 'Fill in all fields.')), 400);
      if (!await D.limit(DB, 'tic:' + ip, 5, 3600)) return page(V.supportPage(c, '', slow), 429);
      await DB.prepare(`INSERT INTO tickets(email,subject,body,created) VALUES(?,?,?,?)`).bind(e, val('subject').slice(0, 120), val('body').slice(0, 3000), D.now()).run();
      return page(V.supportPage(c, T('Mesajın alındı. E-postana dönüş yapacağız.', 'Message received. We will reply by email.')));
    }
    case 'login': {
      if (!post) return user ? go(V.link(l, 'account')) : page(V.loginPage(c));
      const e = A.cleanEmail(val('email')), pw = val('pw');
      if (!await D.limit(DB, 'log:' + ip, 20, 900) || !await D.limit(DB, 'loge:' + e, 10, 900)) return page(V.loginPage(c, slow), 429);
      const u = e && /^[0-9a-f]{64}$/.test(pw) && await A.checkPassword(DB, e, pw);
      return u ? go(V.link(l, 'account'), await A.login(DB, url, u.id)) : page(V.loginPage(c, T('E-posta veya şifre hatalı.', 'Wrong email or password.')), 401);
    }
    case 'register': case 'reset': {
      if (!post) return page(V.codeAsk(c, key));
      const e = A.cleanEmail(val('email')); if (!e) return page(V.codeAsk(c, key, T('Geçerli bir e-posta yaz.', 'Enter a valid email.')), 400);
      if (!d.has('code')) {
        if (!await D.limit(DB, 'code:' + ip, 8, 3600) || !await D.limit(DB, 'codee:' + e, 4, 3600)) return page(V.codeAsk(c, key, slow), 429);
        const code = await A.makeCode(DB, e);
        const sent = await A.mail(env, e, T('ERO HUB doğrulama kodun', 'Your ERO HUB code'), T(`Kodun: ${code}\n10 dakika geçerli. Sen istemediysen bu e-postayı yok say.`, `Your code: ${code}\nValid for 10 minutes. Ignore this email if you did not request it.`));
        return sent ? page(V.codeEnter(c, key, e)) : page(V.codeAsk(c, key, T('E-posta gönderilemedi. Biraz sonra tekrar dene.', 'Email could not be sent. Try again later.')), 503);
      }
      if (!await D.limit(DB, 'use:' + ip, 30, 3600)) return page(V.codeEnter(c, key, e, slow), 429);
      if (!/^[0-9a-f]{64}$/.test(val('pw')) || !await A.useCode(DB, e, val('code'))) return page(V.codeEnter(c, key, e, T('Kod hatalı veya süresi dolmuş.', 'Code is wrong or expired.')), 400);
      const u = await A.upsertUser(DB, e);
      if (u.blocked) return page(V.loginPage(c, T('Bu hesap kapalı.', 'This account is disabled.')), 403);
      await A.setPassword(DB, u.id, val('pw'));
      return go(V.link(l, 'account'), await A.login(DB, url, u.id));
    }
    case 'account': return user ? page(V.accountPage(c, (await DB.prepare(`SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 100`).bind(user.id).all()).results)) : go(V.link(l, 'login'));
    case 'order': {
      const o = seg[2] && await DB.prepare(`SELECT o.*, s.code FROM orders o LEFT JOIN stock s ON s.order_id=o.id WHERE o.token=?`).bind(seg[2]).first();
      return o ? page(V.orderPage(c, o, o.status === 'delivered' ? o.code : null)) : nf();
    }
  }
  return nf();
}
