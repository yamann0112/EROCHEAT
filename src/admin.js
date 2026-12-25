import { html, raw, money, date } from './html.js';
import { now, deliver, settings } from './db.js';
import { ostat, link } from './views.js';
import { mail } from './auth.js';
const TABS = [['', 'Özet'], ['urunler', 'Ürünler'], ['siparisler', 'Siparişler'], ['kullanicilar', 'Kullanıcılar'], ['duyurular', 'Duyurular'], ['destek', 'Destek'], ['ayarlar', 'Ayarlar']];
const shell = (tab, body, msg) => '<!DOCTYPE html>' + html`<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Admin | ERO UC</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head><body class="adm"><header class="wrap"><b>ERO <em>UC</em> Admin</b><a href="/tr">Siteye dön</a></header><nav class="wrap flt">${TABS.map(t => html`<a class="${t[0] === tab ? 'on' : ''}" href="/admin${t[0] && '/' + t[0]}">${t[1]}</a>`)}</nav><main class="wrap">${msg && html`<p class="ok" role="status">${msg}</p>`}${body}</main></body></html>`;
const f = (label, name, v = '', x = '') => html`<label class="f">${label}<input name="${name}" value="${v ?? ''}" ${raw(x)}></label>`;
const ta = (label, name, v = '', rows = 4) => html`<label class="f">${label}<textarea name="${name}" rows="${rows}" maxlength="6000">${v ?? ''}</textarea></label>`;
const sel = (label, name, v, opts) => html`<label class="f">${label}<select name="${name}">${opts.map(o => html`<option value="${o[0]}" ${raw(o[0] === v ? 'selected' : '')}>${o[1]}</option>`)}</select></label>`;
const chk = (label, name, on) => html`<label class="ck"><input type="checkbox" name="${name}" value="1" ${raw(on ? 'checked' : '')}>${label}</label>`;
const act = (a, id, label, cls = 'ghost', ask = '') => html`<form method="post" class="in"><input type="hidden" name="a" value="${a}"><input type="hidden" name="id" value="${id}"><button class="btn sm ${cls}" ${raw(ask ? `data-ask="${ask}"` : '')}>${label}</button></form>`;
export const slugify = s => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => 'cgiosu'['çğıöşü'.indexOf(c)]).normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const kurus = s => { s = String(s || '').trim().replace(/[₺\s]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = Math.round(parseFloat(s) * 100); return n > 0 && n < 1e9 && /^\d+(\.\d{1,2})?$/.test(s) ? n : NaN; };
const go = (p, m) => new Response(null, { status: 303, headers: { Location: `/admin${p}?m=${encodeURIComponent(m)}` } });

export async function adminGet(DB, tab, id, url) {
  const m = (url.searchParams.get('m') || '').slice(0, 150), all = async (q, ...b) => (await DB.prepare(q).bind(...b).all()).results;
  if (tab === '') {
    const s = await DB.prepare(`SELECT (SELECT COUNT(*) FROM orders WHERE status='pending') p,(SELECT COUNT(*) FROM orders WHERE status='paid') w,(SELECT COUNT(*) FROM orders WHERE status='delivered') d,(SELECT COALESCE(SUM(price),0) FROM orders WHERE status='delivered') r,(SELECT COUNT(*) FROM users) u,(SELECT COUNT(*) FROM stock WHERE order_id IS NULL) c,(SELECT COUNT(*) FROM tickets WHERE closed=0) t`).first();
    const set = await settings(DB);
    return shell(tab, html`${!set.pay && html`<p class="err">Satış kapalı: önce <a href="/admin/ayarlar">Ayarlar</a> bölümüne ödeme bilgisini yaz.</p>`}<div class="kp">${[['Ödeme bekleyen', s.p], ['Kod bekleyen', s.w], ['Teslim edilen', s.d], ['Toplam satış', money(s.r)], ['Kullanıcı', s.u], ['Stoktaki kod', s.c], ['Açık destek', s.t]].map(k => html`<div class="panel"><b>${k[1]}</b>${k[0]}</div>`)}</div>`, m);
  }
  if (tab === 'urunler' && id) {
    const g = id === 'yeni' ? { platforms: '', art: 'pad', mode: 'auto', active: 1 } : await DB.prepare(`SELECT * FROM games WHERE id=?`).bind(id).first();
    if (!g) return null;
    const packs = g.id ? await all(`SELECT p.*,(SELECT COUNT(*) FROM stock WHERE package_id=p.id AND order_id IS NULL) n FROM packages p WHERE game_id=? ORDER BY id`, g.id) : [];
    return shell(tab, html`<h1>${g.id ? g.name : 'Yeni ürün'}</h1><div class="two"><form method="post" class="panel" data-upload><input type="hidden" name="a" value="game"><input type="hidden" name="id" value="${g.id || ''}">${f('Ürün adı', 'name', g.name, 'required maxlength="80"')}${f('Adres (boşsa otomatik)', 'slug', g.slug, 'maxlength="80"')}
${sel('Durum', 'mode', g.mode, [['auto', 'Otomatik (stoktan)'], ['maint', 'Bakımda'], ['soon', 'Yakında']])}${sel('Hazır görsel', 'art', g.art, [['drop', 'Paraşüt'], ['blade', 'Bıçak'], ['tag', 'Künye'], ['pad', 'Oyun kolu']])}
<label class="f">Kendi görselin (isteğe bağlı)<input type="file" accept="image/*" data-file></label><input type="hidden" name="image">
<p class="cks">${chk('Android', 'android', g.platforms.includes('android'))}${chk('iOS', 'ios', g.platforms.includes('ios'))}${chk('PC', 'pc', g.platforms.includes('pc'))}${chk('Popüler', 'popular', g.popular)}${chk('Yayında', 'active', g.active)}</p>
${ta('Açıklama (Türkçe)', 'desc_tr', g.desc_tr)}${ta('Açıklama (İngilizce)', 'desc_en', g.desc_en)}${ta('SSS Türkçe (ilk satır soru, altı cevap, araya boş satır)', 'faq_tr', g.faq_tr)}${ta('SSS İngilizce', 'faq_en', g.faq_en)}
<details><summary>SEO (boş bırakırsan otomatik oluşur)</summary>${f('Başlık TR', 'title_tr', g.title_tr)}${f('Başlık EN', 'title_en', g.title_en)}${f('Meta açıklama TR', 'meta_tr', g.meta_tr)}${f('Meta açıklama EN', 'meta_en', g.meta_en)}</details><button class="btn big">Kaydet</button></form>
<div>${g.id && html`${packs.map(p => html`<section class="panel"><h2>${p.name}<span class="cnt">${p.n} kod</span></h2><form method="post"><input type="hidden" name="a" value="pack"><input type="hidden" name="id" value="${p.id}">${f('Paket adı', 'name', p.name, 'required maxlength="60"')}${f('Fiyat (₺)', 'price', p.price ? (p.price / 100).toFixed(2).replace('.', ',') : '', 'inputmode="decimal" placeholder="Boşsa satılmaz"')}${chk('Satışta', 'active', p.active)}<button class="btn sm">Kaydet</button></form><form method="post"><input type="hidden" name="a" value="stock"><input type="hidden" name="id" value="${p.id}">${ta('Kod ekle (her satıra bir kod)', 'codes', '', 3)}<button class="btn sm">Stoka ekle</button></form></section>`)}<section class="panel"><h2>Yeni paket</h2><form method="post"><input type="hidden" name="a" value="newpack"><input type="hidden" name="id" value="${g.id}">${f('Paket adı', 'name', '', 'required maxlength="60"')}${f('Fiyat (₺)', 'price', '', 'inputmode="decimal"')}<button class="btn sm">Ekle</button></form></section>${act('delgame', g.id, 'Ürünü sil', 'ghost', 'Ürün, paketleri ve satılmamış kodları kalıcı olarak silinsin mi?')}`}</div></div>`, m);
  }
  if (tab === 'urunler') { const r = await all(`SELECT g.*,(SELECT COUNT(*) FROM stock s JOIN packages p ON p.id=s.package_id WHERE p.game_id=g.id AND s.order_id IS NULL) n FROM games g ORDER BY id`); return shell(tab, html`<h1>Ürünler</h1><a class="btn sm" href="/admin/urunler/yeni">+ Yeni ürün</a><section class="panel">${r.map(g => html`<a class="row" href="/admin/urunler/${g.id}"><span>${g.name}<small>${g.active ? 'Yayında' : 'Gizli'}</small></span><span class="b">${g.n} kod</span></a>`)}</section>`, m); }
  if (tab === 'siparisler') { const r = await all(`SELECT * FROM orders ORDER BY id DESC LIMIT 100`); return shell(tab, html`<h1>Siparişler</h1><p class="mut">Son 100 sipariş. “Ödeme geldi” dediğinde stoktan bir kod otomatik teslim edilir.</p><section class="panel">${r.length ? r.map(o => html`<div class="row"><span>#${o.id} ${o.title} · ${money(o.price)}<small>${o.email} · ${date(o.created)} · ${ostat(o.status, 'tr')}</small></span>${o.status === 'pending' ? html`${act('pay', o.id, 'Ödeme geldi', '')}${act('cancel', o.id, 'İptal')}` : o.status === 'paid' ? act('pay', o.id, 'Kodu teslim et', '') : ''}</div>`) : 'Sipariş yok.'}</section>`, m); }
  if (tab === 'kullanicilar') { const r = await all(`SELECT u.*,(SELECT COUNT(*) FROM orders WHERE user_id=u.id) n FROM users u ORDER BY id DESC LIMIT 200`); return shell(tab, html`<h1>Kullanıcılar</h1><section class="panel">${r.map(u => html`<div class="row"><span>${u.email}<small>${u.google_sub ? 'Google · ' : ''}${u.pass_hash ? 'Şifreli · ' : ''}${u.n} sipariş · ${date(u.created)}</small></span>${act('block', u.id, u.blocked ? 'Engeli kaldır' : 'Engelle')}</div>`)}</section>`, m); }
  if (tab === 'duyurular') { const r = await all(`SELECT * FROM news ORDER BY id DESC LIMIT 50`); return shell(tab, html`<h1>Duyurular</h1><form method="post" class="panel"><input type="hidden" name="a" value="news">${f('Türkçe', 'tr', '', 'required maxlength="160"')}${f('İngilizce', 'en', '', 'required maxlength="160"')}<button class="btn sm">Yayınla</button></form><section class="panel">${r.map(n => html`<div class="row"><span>${n.tr}<small>${date(n.created)}</small></span>${act('delnews', n.id, 'Sil')}</div>`)}</section>`, m); }
  if (tab === 'destek') { const r = await all(`SELECT * FROM tickets ORDER BY closed, id DESC LIMIT 100`); return shell(tab, html`<h1>Destek mesajları</h1><section class="panel">${r.length ? r.map(t => html`<div class="row"><span><b>${t.subject}</b><small>${t.email} · ${date(t.created)}${t.closed ? ' · Kapalı' : ''}</small><span class="txt">${t.body}</span></span>${!t.closed && act('close', t.id, 'Kapat')}</div>`) : 'Mesaj yok.'}</section>`, m); }
  if (tab === 'ayarlar') { const s = await settings(DB); return shell(tab, html`<h1>Ayarlar</h1><form method="post" class="panel"><input type="hidden" name="a" value="set">${ta('Ödeme bilgisi (sipariş sayfasında müşteriye görünür; boşsa satış kapalı)', 'pay', s.pay)}${f('Google Search Console doğrulama kodu', 'gsc', s.gsc, 'maxlength="100"')}<button class="btn sm">Kaydet</button></form>`, m); }
  return null;
}
export async function adminPost(DB, env, tab, d, url, wait) {
  const id = +d.get('id') || 0, g = k => String(d.get(k) || '').trim().slice(0, 6000), run = (q, ...b) => DB.prepare(q).bind(...b).run();
  const gameOf = async p => (await DB.prepare(`SELECT game_id FROM packages WHERE id=?`).bind(p).first())?.game_id;
  switch (g('a')) {
    case 'game': {
      const slug = slugify(g('slug') || g('name')); if (!slug) return go('/urunler', 'Ürün adı gerekli');
      if (await DB.prepare(`SELECT 1 FROM games WHERE slug=? AND id<>?`).bind(slug, id).first()) return go('/urunler', 'Bu adres başka üründe kullanılıyor, kaydedilmedi');
      let img = null; const data = String(d.get('image') || '');
      if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(data) && data.length < 900000) img = (await run(`INSERT INTO images(data) VALUES(?)`, data.slice(23))).meta.last_row_id;
      const v = [slug, g('name').slice(0, 80), ['drop', 'blade', 'tag', 'pad'].includes(g('art')) ? g('art') : 'pad', ['android', 'ios', 'pc'].filter(p => d.get(p)).join(','), ['maint', 'soon'].includes(g('mode')) ? g('mode') : 'auto', d.get('active') ? 1 : 0, d.get('popular') ? 1 : 0, ...['desc_tr', 'desc_en', 'faq_tr', 'faq_en', 'title_tr', 'title_en', 'meta_tr', 'meta_en'].map(g), now()];
      const cols = 'slug,name,art,platforms,mode,active,popular,desc_tr,desc_en,faq_tr,faq_en,title_tr,title_en,meta_tr,meta_en,updated'.split(',');
      let gid = id;
      if (id) await run(`UPDATE games SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, ...v, id);
      else gid = (await run(`INSERT INTO games(${cols}) VALUES(${cols.map(() => '?')})`, ...v)).meta.last_row_id;
      if (img) await run(`UPDATE games SET image_id=? WHERE id=?`, img, gid);
      return go('/urunler/' + gid, 'Kaydedildi');
    }
    case 'pack': case 'newpack': {
      const p = kurus(g('price')), gid = g('a') === 'pack' ? await gameOf(id) : id;
      if (Number.isNaN(p) || !g('name')) return go('/urunler/' + gid, 'Fiyat geçersiz, örnek: 349,90');
      if (g('a') === 'pack') await run(`UPDATE packages SET name=?,price=?,active=? WHERE id=?`, g('name').slice(0, 60), p, d.get('active') ? 1 : 0, id);
      else await run(`INSERT INTO packages(game_id,name,price) VALUES(?,?,?)`, id, g('name').slice(0, 60), p);
      return go('/urunler/' + gid, 'Paket kaydedildi');
    }
    case 'stock': {
      const c = [...new Set(String(d.get('codes') || '').split(/\r?\n/).map(x => x.trim()).filter(x => x && x.length < 300))].slice(0, 500);
      const r = await run(`INSERT OR IGNORE INTO stock(package_id,code) SELECT ?, value FROM json_each(?)`, id, JSON.stringify(c));
      const gid = await gameOf(id); await run(`UPDATE games SET updated=? WHERE id=?`, now(), gid);
      return go('/urunler/' + gid, `${r.meta.changes} kod eklendi`);
    }
    case 'delgame':
      await DB.batch([DB.prepare(`DELETE FROM stock WHERE order_id IS NULL AND package_id IN (SELECT id FROM packages WHERE game_id=?)`).bind(id), DB.prepare(`DELETE FROM packages WHERE game_id=?`).bind(id), DB.prepare(`DELETE FROM games WHERE id=?`).bind(id)]);
      return go('/urunler', 'Ürün silindi');
    case 'pay': {
      const o = await deliver(DB, id); if (!o) return go('/siparisler', 'Sipariş bulunamadı');
      if (o.status === 'delivered') wait(mail(env, o.email, `ERO UC #${o.id}`, o.lang === 'en' ? `Your code is ready: ${url.origin}${link('en', 'order', o.token)}` : `Kodun hazır: ${url.origin}${link('tr', 'order', o.token)}`));
      return go('/siparisler', o.status === 'delivered' ? `#${id} teslim edildi` : o.status === 'paid' ? `#${id} ödendi ama stokta kod yok. Kod ekleyip tekrar teslim et.` : 'İşlem yapılmadı');
    }
    case 'cancel': await run(`UPDATE orders SET status='cancelled' WHERE id=? AND status='pending'`, id); return go('/siparisler', 'Sipariş iptal edildi');
    case 'block': await DB.batch([DB.prepare(`UPDATE users SET blocked=1-blocked WHERE id=? AND email<>?`).bind(id, (env.ADMIN_EMAIL || '').trim().toLowerCase())]); return go('/kullanicilar', 'Güncellendi');
    case 'news': if (g('tr') && g('en')) await run(`INSERT INTO news(tr,en,created) VALUES(?,?,?)`, g('tr').slice(0, 160), g('en').slice(0, 160), now()); return go('/duyurular', 'Yayınlandı');
    case 'delnews': await run(`DELETE FROM news WHERE id=?`, id); return go('/duyurular', 'Silindi');
    case 'close': await run(`UPDATE tickets SET closed=1 WHERE id=?`, id); return go('/destek', 'Kapatıldı');
    case 'set': await DB.batch(['pay', 'gsc'].map(k => DB.prepare(`INSERT OR REPLACE INTO settings VALUES(?,?)`).bind(k, g(k)))); return go('/ayarlar', 'Kaydedildi');
  }
  return go('', 'Bilinmeyen işlem');
}
