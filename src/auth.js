import { now } from './db.js';
const enc = new TextEncoder();
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
// Tarayıcı 300.000 tur PBKDF2 uygular; sunucu tuzlayıp tekrar özetler.
// Böylece ücretsiz plandaki 10 ms işlemci sınırı aşılmaz.
async function stretch(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 5000 }, k, 256));
}
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export const cleanEmail = s => { s = String(s || '').trim().toLowerCase(); return s.length < 200 && /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]+$/.test(s) ? s : null; };

export async function upsertUser(DB, email, name = '') {
  await DB.prepare(`INSERT OR IGNORE INTO users(email,name,created) VALUES(?,?,?)`).bind(email, name, now()).run();
  return DB.prepare(`SELECT * FROM users WHERE email=?`).bind(email).first();
}
export async function checkPassword(DB, email, pw) {
  const u = await DB.prepare(`SELECT * FROM users WHERE email=?`).bind(email).first();
  const h = await stretch(pw, u?.pass_salt || 'x');
  return u?.pass_hash && !u.blocked && same(h, u.pass_hash) ? u : null;
}
export async function setPassword(DB, id, pw) {
  const salt = rand(16);
  await DB.batch([
    DB.prepare(`UPDATE users SET pass_hash=?, pass_salt=? WHERE id=?`).bind(await stretch(pw, salt), salt, id),
    DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(id),
  ]);
}
export async function makeCode(DB, email) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await DB.prepare(`INSERT OR REPLACE INTO codes VALUES(?,?,?,0)`).bind(email, await sha(email + code), now() + 600).run();
  return code;
}
export async function useCode(DB, email, code) {
  const r = await DB.prepare(`UPDATE codes SET tries=tries+1 WHERE email=? AND expires>? AND tries<5 RETURNING hash`).bind(email, now()).first();
  if (!r || !same(r.hash, await sha(email + code))) return false;
  const d = await DB.prepare(`DELETE FROM codes WHERE email=? AND hash=?`).bind(email, r.hash).run();
  return d.meta.changes === 1;
}
export const cookies = req => Object.fromEntries((req.headers.get('Cookie') || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
export const cookie = (url, k, v, age) => `${k}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;
export async function login(DB, url, id) {
  const t = rand();
  await DB.batch([
    DB.prepare(`DELETE FROM sessions WHERE expires<?`).bind(now()),
    DB.prepare(`INSERT INTO sessions VALUES(?,?,?)`).bind(await sha(t), id, now() + 2592000),
  ]);
  return cookie(url, 'sid', t, 2592000);
}
export async function currentUser(DB, env, req) {
  const t = cookies(req).sid;
  if (!t) return null;
  const u = await DB.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>? AND u.blocked=0`).bind(await sha(t), now()).first();
  if (u) u.admin = !!env.ADMIN_EMAIL && u.email === env.ADMIN_EMAIL.trim().toLowerCase();
  return u;
}
export async function googleStart(env, url, lang) {
  const state = rand(16), nonce = rand(16);
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: url.origin + '/auth/google/callback', response_type: 'code', scope: 'openid email profile', state, nonce, prompt: 'select_account' });
  return new Response(null, { status: 302, headers: { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, 'Set-Cookie': cookie(url, 'gs', `${state}.${nonce}.${lang}`, 600) } });
}
export async function googleFinish(DB, env, req, url) {
  const [state, nonce] = (cookies(req).gs || '').split('.');
  if (!state || state !== url.searchParams.get('state') || !url.searchParams.get('code')) return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: url.origin + '/auth/google/callback', grant_type: 'authorization_code' }) });
  if (!r.ok) return null;
  const jwt = (await r.json()).id_token;
  if (!jwt) return null;
  // Belirteç doğrudan Google'dan TLS ile alındığı için alan kontrolleri yeterli.
  const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const email = cleanEmail(p.email);
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(p.iss) || p.aud !== env.GOOGLE_CLIENT_ID || p.nonce !== nonce || p.exp < now() || p.email_verified !== true || !email) return null;
  let u = await DB.prepare(`SELECT * FROM users WHERE google_sub=?`).bind(p.sub).first();
  if (!u) {
    u = await upsertUser(DB, email, String(p.name || '').slice(0, 80));
    if (u.google_sub && u.google_sub !== p.sub) return null;
    await DB.prepare(`UPDATE users SET google_sub=?, name=CASE WHEN name='' THEN ? ELSE name END WHERE id=?`).bind(p.sub, String(p.name || '').slice(0, 80), u.id).run();
  }
  return u.blocked ? null : u;
}
export async function mail(env, to, subject, text) {
  if (env.DEV_MAIL) { env.DEV_MAIL({ to, subject, text }); return true; }
  if (!env.MAIL_URL || !env.MAIL_KEY) return false;
  try {
    const r = await fetch(env.MAIL_URL, { method: 'POST', body: JSON.stringify({ key: env.MAIL_KEY, to, subject, text }) });
    return r.ok && (await r.text()).trim() === 'ok';
  } catch { return false; }
}
