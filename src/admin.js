import { html, raw, icon, money, date } from './html.js';
import { now, deliver, settings } from './db.js';
import { ostat, link, art, statusText } from './views.js';
const MODES = [['auto', '🟢 Otomatik (kod varsa Stokta)'], ['upd', '🟡 Stok Güncelleniyor'], ['out', '🔴 Stok Bitti'], ['maint', '🔵 Bakımda'], ['soon', '🟣 Yakında']];
const ICON = { '': 'chart', ziyaret: 'pulse', urunler: 'pad', siparisler: 'cart', kullanicilar: 'user', duyurular: 'bell', sohbet: 'chat', destek: 'help', ayarlar: 'sync' };
const okMode = m => MODES.some(x => x[0] === m) ? m : 'auto';
import { mail } from './auth.js';
import { adminReply } from './chat.js';
import { summary } from './hits.js';
const TABS = [['', 'Özet'], ['ziyaret', 'Ziyaretçiler'], ['urunler', 'Ürünler'], ['siparisler', 'Siparişler'], ['kullanicilar', 'Kullanıcılar'], ['duyurular', 'Duyurular'], ['sohbet', 'Canlı sohbet'], ['destek', 'Destek'], ['ayarlar', 'Ayarlar']];
const shell = (tab, body, msg, o = {}) => '<!DOCTYPE html>' + html`<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>${o.title || TABS.find(t => t[0] === tab)[1]} | ERO HUB Yönetim</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css?v=7"><link rel="stylesheet" href="/admin.css?v=4"><script src="/dosya.js?v=1" defer></script><script src="/app.js?v=7" defer></script></head><body class="ad"><aside><a class="abr" href="/admin"><img src="/logo.svg" alt="ERO HUB" width="266" height="35"></a><nav>${TABS.map(t => html`<a class="${t[0] === tab ? 'on' : ''}" ${raw(t[0] === tab ? 'aria-current="page"' : '')} href="/admin${t[0] && '/' + t[0]}">${icon(ICON[t[0]])}<span>${t[1]}</span>${t[0] === 'sohbet' && html`<em class="bdg" data-chatn hidden></em>`}</a>`)}</nav><a class="see" href="/tr">${icon('home')}<span>Siteyi gör</span></a></aside><main><div class="ttl"><div>${o.back && html`<a class="bk" href="${o.back}">← Geri</a>`}<h1>${o.title || TABS.find(t => t[0] === tab)[1]}</h1>${o.sub && html`<p>${o.sub}</p>`}</div>${o.act}</div>${msg && html`<p class="toast" role="status" data-toast>${icon('check')}${msg}</p>`}${body}</main></body></html>`;
const f = (label, name, v = '', x = '') => html`<label class="f">${label}<input name="${name}" value="${v ?? ''}" ${raw(x)}></label>`;
const ta = (label, name, v = '', rows = 4) => html`<label class="f">${label}<textarea name="${name}" rows="${rows}" maxlength="6000">${v ?? ''}</textarea></label>`;
const sel = (label, name, v, opts) => html`<label class="f">${label}<select name="${name}">${opts.map(o => html`<option value="${o[0]}" ${raw(o[0] === v ? 'selected' : '')}>${o[1]}</option>`)}</select></label>`;
const chk = (label, name, on) => html`<label class="ck"><input type="checkbox" name="${name}" value="1" ${raw(on ? 'checked' : '')}>${label}</label>`;
const act = (a, id, label, cls = 'ghost', ask = '') => html`<form method="post" class="in"><input type="hidden" name="a" value="${a}"><input type="hidden" name="id" value="${id}"><button class="btn sm ${cls}" ${raw(ask ? `data-ask="${ask}"` : '')}>${label}</button></form>`;
export const slugify = s => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => 'cgiosu'['çğıöşü'.indexOf(c)]).normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const kurus = s => { s = String(s || '').trim().replace(/[₺\s]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = Math.round(parseFloat(s) * 100); return n > 0 && n < 1e9 && /^\d+(\.\d{1,2})?$/.test(s) ? n : NaN; };
const go = (p, m) => new Response(null, { status: 303, headers: { Location: `/admin${p}?m=${encodeURIComponent(m)}` } });

const DOT = { pending: 'upd', paid: 'maint', delivered: 'in', cancelled: 'out' };
const pill = (k, t) => html`<span class="b s-${k}"><i></i>${t}</span>`;
const none = (i, t, x) => html`<div class="none">${icon(i)}<p>${t}</p>${x}</div>`;
const orow = o => html`<div class="it"><div class="gr"><b>${o.title}</b><small>#${o.id} · ${o.email} · ${date(o.created)}</small></div><strong>${money(o.price)}</strong>${pill(DOT[o.status], ostat(o.status, 'tr'))}${o.status === 'pending' ? html`<div class="go">${act('pay', o.id, 'Ödeme geldi', 'gn')}${act('cancel', o.id, 'İptal', 'ghost', 'Bu sipariş iptal edilsin mi?')}</div>` : o.status === 'paid' ? html`<div class="go">${act('pay', o.id, 'Kodu teslim et', 'gn')}</div>` : ''}</div>`;

export async function adminGet(DB, tab, id, url) {
  const m = (url.searchParams.get('m') || '').slice(0, 150), all = async (q, ...b) => (await DB.prepare(q).bind(...b).all()).results;
  if (tab === '') {
    const t0 = now() + 10800, day = Math.floor(t0 / 86400) * 86400 - 10800;
    const [s, set, wait, low, days] = [
      await DB.prepare(`SELECT (SELECT COUNT(*) FROM orders WHERE status IN('pending','paid')) p,(SELECT COUNT(*) FROM orders WHERE status='delivered') d,(SELECT COALESCE(SUM(price),0) FROM orders WHERE status='delivered') r,(SELECT COUNT(*) FROM users) u,(SELECT COUNT(*) FROM stock WHERE order_id IS NULL) c,(SELECT COUNT(*) FROM tickets WHERE closed=0) t,(SELECT COUNT(*) FROM packages WHERE price>0) pr`).first(),
      await settings(DB),
      await all(`SELECT * FROM orders WHERE status IN('pending','paid') ORDER BY id DESC LIMIT 6`),
      await all(`SELECT p.name, p.game_id, g.name game, (SELECT COUNT(*) FROM stock WHERE package_id=p.id AND order_id IS NULL) n FROM packages p JOIN games g ON g.id=p.game_id WHERE p.price>0 AND p.active=1 AND g.active=1 ORDER BY n LIMIT 6`),
      await all(`SELECT CAST((created-?)/86400 AS INTEGER) d, SUM(price) s, COUNT(*) n FROM orders WHERE status='delivered' AND created>=? GROUP BY 1`, day - 518400, day - 518400),
    ];
    const steps = [[!!set.pay, 'Ödeme bilgini yaz', 'IBAN veya havale açıklaması', '/admin/ayarlar'], [s.pr > 0, 'Bir pakete fiyat gir', 'Fiyatı olmayan paket satılmaz', '/admin/urunler'], [s.c > 0 || s.d > 0, 'Kodlarını ekle', 'Her satıra bir kod', '/admin/urunler']];
    const done = steps.filter(x => x[0]).length, open = done === 3, mx = Math.max(1, ...days.map(x => x.s));
    const bars = [...Array(7)].map((_, i) => { const x = days.find(y => y.d === i); return { s: x?.s || 0, n: x?.n || 0, l: new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'Europe/Istanbul' }).format(new Date((day - 518400 + i * 86400 + 43200) * 1000)) }; });
    return shell(tab, html`${!open && html`<section class="bx setup"><div class="hdr"><h2>Satışa başlamak için ${3 - done} adım kaldı</h2><span>${done}/3</span></div><progress max="3" value="${done}"></progress><div class="steps">${steps.map(x => html`<a class="${x[0] ? 'ok1' : ''}" href="${x[3]}">${icon(x[0] ? 'check' : 'arrow')}<span><b>${x[1]}</b><small>${x[0] ? 'Tamam' : x[2]}</small></span></a>`)}</div></section>`}
<div class="kpi">${[['cart', s.p, 'Bekleyen sipariş', '/siparisler', s.p ? 'hotk' : ''], ['chart', money(s.r), 'Toplam satış', '/siparisler?d=teslim', ''], ['pad', s.c, 'Stoktaki kod', '/urunler', ''], ['user', s.u, 'Kullanıcı', '/kullanicilar', ''], ['help', s.t, 'Açık destek', '/destek', s.t ? 'hotk' : '']].map(k => html`<a class="${k[4]}" href="/admin${k[3]}">${icon(k[0])}<b>${k[1]}</b><span>${k[2]}</span></a>`)}</div>
<div class="duo"><section class="bx"><div class="hdr"><h2>Bekleyen siparişler</h2><a href="/admin/siparisler">Tümü</a></div>${wait.length ? wait.map(orow) : none('cart', 'Bekleyen sipariş yok.')}</section>
<div><section class="bx"><div class="hdr"><h2>Son 7 gün</h2><span>${money(bars.reduce((x, y) => x + y.s, 0))}</span></div><div class="bars" role="img" aria-label="Son 7 günün satışları">${bars.map(x => html`<div title="${x.n} satış, ${money(x.s)}"><i style="height:${Math.max(3, Math.round(x.s / mx * 100))}%"></i><small>${x.l}</small></div>`)}</div></section>
<section class="bx"><div class="hdr"><h2>Stok uyarısı</h2><a href="/admin/urunler">Ürünler</a></div>${low.length ? low.map(p => html`<a class="it" href="/admin/urunler/${p.game_id}"><div class="gr"><b>${p.name}</b><small>${p.game}</small></div>${pill(p.n ? p.n < 5 ? 'upd' : 'in' : 'out', p.n + ' kod')}</a>`) : none('pad', 'Fiyat girince stoklar burada görünür.')}</section></div></div>`, m, { title: 'Hoş geldin', sub: open ? 'Satış açık, her şey hazır.' : 'Satış şu an kapalı.' });
  }
  if (tab === 'urunler' && id) {
    const g = id === 'yeni' ? { platforms: '', art: 'pad', mode: 'auto', active: 1 } : await DB.prepare(`SELECT * FROM games WHERE id=?`).bind(id).first();
    if (!g) return null;
    const packs = g.id ? await all(`SELECT p.*,(SELECT COUNT(*) FROM stock WHERE package_id=p.id AND order_id IS NULL) n FROM packages p WHERE game_id=? ORDER BY id`, g.id) : [];
    return shell(tab, html`<div class="duo ed">${g.id && html`<section class="bx"><div class="hdr"><h2>Fiyat ve kodlar</h2></div>${packs.map(p => html`<div class="pkr"><form method="post" class="ln"><input type="hidden" name="a" value="pack"><input type="hidden" name="id" value="${p.id}">${f('Paket', 'name', p.name, 'required maxlength="60"')}${f('Fiyat ₺', 'price', p.price ? (p.price / 100).toFixed(2).replace('.', ',') : '', 'inputmode="decimal" placeholder="0,00"')}<label class="sw" title="Satışta"><input type="checkbox" name="active" value="1" ${raw(p.active ? 'checked' : '')}><i></i><span>Satışta</span></label><button class="btn sm">Kaydet</button></form><details><summary>${pill(p.n ? 'in' : 'out', p.n + ' kod')}<span>+ Kod ekle</span></summary><form method="post"><input type="hidden" name="a" value="stock"><input type="hidden" name="id" value="${p.id}">${ta('Her satıra bir kod yaz', 'codes', '', 5)}<button class="btn sm">Stoka ekle</button></form></details></div>`)}<details class="more"><summary>+ Yeni paket ekle</summary><form method="post" class="ln"><input type="hidden" name="a" value="newpack"><input type="hidden" name="id" value="${g.id}">${f('Paket', 'name', '', 'required maxlength="60" placeholder="Örnek: 60 UC"')}${f('Fiyat ₺', 'price', '', 'inputmode="decimal" placeholder="0,00"')}<button class="btn sm">Ekle</button></form></details></section>`}
<form method="post" class="bx"><input type="hidden" name="a" value="game"><input type="hidden" name="id" value="${g.id || ''}"><div class="hdr"><h2>Ürün bilgisi</h2></div><div class="up"><img src="${art(g)}" alt="" data-prev><label class="btn sm ghost">Resim seç<input class="vh" type="file" accept="image/*" data-file></label></div><input type="hidden" name="image">
${f('Ürün adı', 'name', g.name, 'required maxlength="80"')}${sel('Durum', 'mode', g.mode, MODES)}<div class="f">Platform<div class="cks">${chk('Android', 'android', g.platforms.includes('android'))}${chk('iOS', 'ios', g.platforms.includes('ios'))}${chk('PC', 'pc', g.platforms.includes('pc'))}</div></div>${ta('Açıklama', 'desc_tr', g.desc_tr)}<div class="cks">${chk('Yayında', 'active', g.active)}${chk('Popüler rozeti', 'popular', g.popular)}</div>
<details class="more"><summary>Google ve diğer ayarlar</summary>${f('Google başlığı (boşsa otomatik)', 'title_tr', g.title_tr)}${f('Google açıklaması (boşsa otomatik)', 'meta_tr', g.meta_tr)}${ta('Sık sorulanlar (ilk satır soru, altı cevap, araya boş satır)', 'faq_tr', g.faq_tr)}${f('Sayfa adresi (boşsa otomatik)', 'slug', g.slug, 'maxlength="80"')}${sel('Hazır çizim (resim yoksa)', 'art', g.art, [['drop', 'Paraşüt'], ['blade', 'Bıçak'], ['tag', 'Künye'], ['pad', 'Oyun kolu']])}</details>
<details class="more"><summary>İngilizce yazılar</summary>${ta('Açıklama', 'desc_en', g.desc_en)}${ta('Sık sorulanlar', 'faq_en', g.faq_en)}${f('Google başlığı', 'title_en', g.title_en)}${f('Google açıklaması', 'meta_en', g.meta_en)}</details>
<button class="btn big">Kaydet</button></form></div>${g.id && html`<div class="dz">${g.image_id && act('noimg', g.id, 'Hazır çizime dön')}${act('delgame', g.id, 'Ürünü sil', 'ghost', 'Ürün, paketleri ve satılmamış kodları kalıcı olarak silinsin mi?')}</div>`}`, m, { title: g.id ? g.name : 'Yeni ürün', back: '/admin/urunler', sub: g.id ? '' : 'Önce kaydet, sonra fiyat ve kod eklersin.', act: g.id && html`<a class="btn sm ghost" href="/tr/epin/${g.slug}">Sayfayı gör</a>` });
  }
  if (tab === 'urunler') {
    const r = await all(`SELECT g.*,(SELECT COUNT(*) FROM stock s JOIN packages p ON p.id=s.package_id WHERE p.game_id=g.id AND s.order_id IS NULL) n,(SELECT COUNT(*) FROM stock s JOIN packages p ON p.id=s.package_id WHERE p.game_id=g.id AND p.active=1 AND p.price>0 AND s.order_id IS NULL) live,(SELECT MIN(price) FROM packages WHERE game_id=g.id AND active=1 AND price>0) mp FROM games g ORDER BY id`);
    const st = g => g.mode !== 'auto' ? g.mode : g.live ? 'in' : g.mp ? 'out' : 'soon';
    return shell(tab, html`${r.length > 6 && html`<input class="fnd" type="search" placeholder="Ürün ara..." aria-label="Ürün ara" data-find>`}<div class="pgrid">${r.map(g => html`<article class="pcard" data-name="${g.name.toLocaleLowerCase('tr')}"><form method="post" class="pim"><input type="hidden" name="a" value="img"><input type="hidden" name="id" value="${g.id}"><input type="hidden" name="image"><img src="${art(g)}" alt="${g.name}">${pill(st(g), statusText(st(g), 'tr'))}<label class="btn sm">Resmi değiştir<input class="vh" type="file" accept="image/*" data-file data-auto></label></form><div class="pbd"><h2>${g.name}${!g.active && html`<small>Gizli</small>`}</h2><dl><div><dt>Stok</dt><dd>${g.n} kod</dd></div><div><dt>Fiyat</dt><dd>${g.mp ? money(g.mp) : '—'}</dd></div></dl><form method="post"><input type="hidden" name="a" value="mode"><input type="hidden" name="id" value="${g.id}"><select name="mode" aria-label="${g.name} durumu" data-autosel>${MODES.map(o => html`<option value="${o[0]}" ${raw(o[0] === g.mode ? 'selected' : '')}>${o[1]}</option>`)}</select><noscript><button class="btn sm">Kaydet</button></noscript></form><a class="btn sm" href="/admin/urunler/${g.id}">Düzenle</a></div></article>`)}</div>`, m, { sub: 'Resmi ve durumu buradan değiştir. Fiyat ve kod için Düzenle’ye bas.', act: html`<a class="btn sm" href="/admin/urunler/yeni">+ Yeni ürün</a>` });
  }
  if (tab === 'siparisler') {
    const D = { bekleyen: `status IN('pending','paid')`, teslim: `status='delivered'`, iptal: `status='cancelled'`, tumu: '1=1' }, d = D[url.searchParams.get('d')] ? url.searchParams.get('d') : 'bekleyen';
    const r = await all(`SELECT * FROM orders WHERE ${D[d]} ORDER BY id DESC LIMIT 100`);
    return shell(tab, html`<nav class="seg">${[['bekleyen', 'Bekleyen'], ['teslim', 'Teslim edilen'], ['iptal', 'İptal'], ['tumu', 'Tümü']].map(x => html`<a class="${d === x[0] ? 'on' : ''}" href="?d=${x[0]}">${x[1]}</a>`)}</nav><section class="bx">${r.length ? r.map(orow) : none('cart', 'Burada sipariş yok.')}</section>`, m, { sub: 'Para gelince “Ödeme geldi”ye bas, kod otomatik teslim edilir.' });
  }
  if (tab === 'kullanicilar') { const r = await all(`SELECT u.*,(SELECT COUNT(*) FROM orders WHERE user_id=u.id) n FROM users u ORDER BY id DESC LIMIT 200`); return shell(tab, html`<section class="bx">${r.length ? r.map(u => html`<div class="it"><span class="av">${u.email[0].toUpperCase()}</span><div class="gr"><b>${u.name || u.email}</b><small>${u.email} · ${u.n} sipariş · ${date(u.created)}</small></div>${u.blocked ? pill('out', 'Engelli') : u.google_sub ? pill('in', 'Google') : ''}<div class="go">${act('block', u.id, u.blocked ? 'Engeli kaldır' : 'Engelle', 'ghost', u.blocked ? '' : 'Bu kullanıcı engellensin mi?')}</div></div>`) : none('user', 'Henüz kullanıcı yok.')}</section>`, m); }
  if (tab === 'duyurular') { const r = await all(`SELECT * FROM news ORDER BY id DESC LIMIT 50`); return shell(tab, html`<div class="duo"><form method="post" class="bx"><div class="hdr"><h2>Yeni duyuru</h2></div><input type="hidden" name="a" value="news">${f('Türkçe', 'tr', '', 'required maxlength="160" placeholder="Örnek: PUBG Mobile UC stoğa eklendi"')}${f('İngilizce', 'en', '', 'required maxlength="160" placeholder="PUBG Mobile UC restocked"')}<button class="btn sm">Yayınla</button></form><section class="bx"><div class="hdr"><h2>Yayındakiler</h2></div>${r.length ? r.map(n => html`<div class="it"><div class="gr"><b>${n.tr}</b><small>${date(n.created)}</small></div><div class="go">${act('delnews', n.id, 'Sil', 'ghost', 'Duyuru silinsin mi?')}</div></div>`) : none('bell', 'Henüz duyuru yok.')}</section></div>`, m, { sub: 'Ana sayfada ve müşterinin bildirimlerinde görünür.' }); }
  if (tab === 'ziyaret') {
    const s = await summary(DB), mx = Math.max(1, ...s.days.map(x => x.n)), td = s.days[6], N = { '/tr': 'Ana sayfa', '/en': 'Ana sayfa (İngilizce)' };
    let geo; try { geo = new Intl.DisplayNames(['tr'], { type: 'region' }); } catch {}
    const cn = k => { try { return k && k !== 'XX' && k !== 'T1' ? geo.of(k) : 'Bilinmiyor'; } catch { return k; } };
    const lst = (h, r, n) => { const m = Math.max(1, ...r.map(x => x.n)); return html`<section class="bx"><div class="hdr"><h2>${h}</h2><span>7 gün</span></div>${r.length ? r.map(x => html`<div class="mtr"><div><span>${n(x.k)}</span><b>${x.n}</b></div><i style="width:${Math.round(x.n / m * 100)}%"></i></div>`) : none('chart', 'Henüz veri yok.')}</section>`; };
    return shell(tab, html`<div class="kpi k3"><a class="now" href="#akis">${icon('pulse')}<b data-online>…</b><span>Şu an sitede (son 5 dk)</span></a><a href="#akis">${icon('user')}<b>${td.v}</b><span>Bugünkü ziyaretçi</span></a><a href="#akis">${icon('chart')}<b>${td.n}</b><span>Bugünkü sayfa açılışı</span></a></div>
<div class="duo"><section class="bx" id="akis"><div class="hdr"><h2>Canlı akış</h2>${pill('in', 'Canlı')}</div><div data-feed><p class="hint">Yükleniyor...</p></div></section><div><section class="bx"><div class="hdr"><h2>Son 7 gün</h2><span>${s.days.reduce((a, x) => a + x.n, 0)} açılış</span></div><div class="bars" role="img" aria-label="Son 7 günün sayfa açılışları">${s.days.map(x => html`<div title="${x.n} açılış, ${x.v} ziyaretçi"><em>${x.n || ''}</em><i style="height:${Math.max(3, Math.round(x.n / mx * 78))}%"></i><small>${new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(x.t * 1000))}</small></div>`)}</div></section>${lst('En çok açılan sayfalar', s.pages, k => N[k] || k)}${lst('Nereden geldiler', s.refs, k => k || 'Doğrudan')}${lst('Ülke', s.geo, cn)}${lst('Cihaz', s.devs, k => k)}</div></div>`, m, { sub: 'Botlar ve senin kendi ziyaretlerin sayılmaz.' });
  }
  if (tab === 'sohbet' && id) {
    const c = await DB.prepare(`SELECT * FROM chats WHERE id=?`).bind(id).first(); if (!c) return null;
    const ms = await all(`SELECT * FROM msgs WHERE chat_id=? ORDER BY id LIMIT 300`, c.id); await DB.prepare(`UPDATE chats SET unread=0 WHERE id=?`).bind(c.id).run();
    return shell(tab, html`<section class="bx cht"><div class="clog" data-chat="${c.id}" data-last="${ms.at(-1)?.id || 0}">${ms.map(x => html`<div class="cm ${x.who[0] === 'a' && x.who !== 'ai' ? 'a' : x.who[0] === 'u' ? 'u' : x.who}" data-w="${x.who}">${x.body}</div>`)}</div>${c.status !== 'closed' && html`<form method="post" class="cf"><input type="hidden" name="a" value="reply"><input type="hidden" name="id" value="${c.id}"><input name="text" required maxlength="1500" placeholder="Cevabını yaz..." aria-label="Cevap" autocomplete="off" autofocus><label class="btn sm ghost" title="Resim veya dosya gönder">📎<input class="vh" type="file" data-cfile aria-label="Dosya gönder"></label><button class="btn sm">Gönder</button></form>`}</section>`, m, { title: c.email || 'Ziyaretçi #' + c.id, back: '/admin/sohbet', sub: c.status === 'ai' ? 'Şu an yapay zekâ cevaplıyor. Yazarsan sohbeti sen devralırsın.' : c.status === 'closed' ? 'Sohbet kapandı.' : '', act: c.status !== 'closed' && act('chatclose', c.id, 'Sohbeti bitir') });
  }
  if (tab === 'sohbet') {
    const r = await all(`SELECT c.*,(SELECT body FROM msgs WHERE chat_id=c.id AND who IN('u','a','ai') ORDER BY id DESC LIMIT 1) b FROM chats c ORDER BY CASE status WHEN 'wait' THEN 0 WHEN 'live' THEN 1 WHEN 'ai' THEN 2 ELSE 3 END, updated DESC LIMIT 100`), S = { wait: ['out', 'Seni bekliyor'], live: ['in', 'Görüşülüyor'], ai: ['maint', 'Yapay zekâ'], closed: ['soon', 'Bitti'] };
    return shell(tab, html`<section class="bx">${r.length ? r.map(c => html`<a class="it" href="/admin/sohbet/${c.id}"><span class="av">${(c.email || 'Z')[0].toUpperCase()}</span><div class="gr"><b>${c.email || 'Ziyaretçi #' + c.id}</b><small>${(c.b || '').slice(0, 90)} · ${date(c.updated)}</small></div>${c.unread && c.status !== 'ai' ? html`<em class="bdg">${c.unread}</em>` : ''}${pill(...S[c.status])}</a>`) : none('pulse', 'Henüz sohbet yok.')}</section>`, m, { sub: 'Önce yapay zekâ cevaplar. Bilemezse veya müşteri isterse sana aktarılır.', act: html`<button class="btn sm ghost" type="button" data-notify hidden>Bildirimleri aç</button>` });
  }
  if (tab === 'destek') { const r = await all(`SELECT * FROM tickets ORDER BY closed, id DESC LIMIT 100`); return shell(tab, html`<section class="bx">${r.length ? r.map(t => html`<div class="it tk ${t.closed ? 'cl' : ''}"><div class="gr"><b>${t.subject}</b><small>${t.email} · ${date(t.created)}</small><p>${t.body}</p></div><div class="go"><a class="btn sm ghost" href="mailto:${t.email}">E-posta yaz</a>${!t.closed && act('close', t.id, 'Kapat')}</div></div>`) : none('help', 'Destek mesajı yok.')}</section>`, m); }
  if (tab === 'ayarlar') { const s = await settings(DB); return shell(tab, html`<div class="duo"><form method="post" class="bx"><input type="hidden" name="a" value="set"><div class="hdr"><h2>Ödeme bilgisi</h2>${pill(s.pay ? 'in' : 'out', s.pay ? 'Satış açık' : 'Satış kapalı')}</div>${ta('Müşteri sipariş verince bunu görür', 'pay', s.pay, 6)}<details class="more" ${raw(s.gsc ? 'open' : '')}><summary>Google Search Console</summary>${f('Doğrulama kodu', 'gsc', s.gsc, 'maxlength="100"')}</details><button class="btn sm">Kaydet</button></form><section class="bx"><div class="hdr"><h2>Ana sayfa görseli</h2></div>${s.banner ? html`<img class="bnr" src="/img/${s.banner}" alt="Şu anki banner">` : html`<img class="bnr" src="/og.webp" alt="ERO HUB canlı logo">`}<p class="hint">${s.banner ? 'Senin yüklediğin resim gösteriliyor.' : 'Şu an canlı ERO HUB logosu gösteriliyor.'}</p><div class="cks"><form method="post"><input type="hidden" name="a" value="banner"><input type="hidden" name="image"><label class="btn sm">Resim yükle<input class="vh" type="file" accept="image/*" data-file data-auto data-w="1600" data-h="760"></label></form>${s.banner && act('nobanner', 0, 'Canlı logoya dön')}</div></section></div>`, m); }
  return null;
}
export async function adminPost(DB, env, tab, d, url, wait) {
  const id = +d.get('id') || 0, g = k => String(d.get(k) || '').trim().slice(0, 6000), run = (q, ...b) => DB.prepare(q).bind(...b).run();
  const gameOf = async p => (await DB.prepare(`SELECT game_id FROM packages WHERE id=?`).bind(p).first())?.game_id;
  const saveImg = async () => { const x = String(d.get('image') || ''); return /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 900000 ? (await run(`INSERT INTO images(data) VALUES(?)`, x.slice(23))).meta.last_row_id : null; };
  const setImg = (gid, img) => DB.batch([DB.prepare(`DELETE FROM images WHERE id=(SELECT image_id FROM games WHERE id=?)`).bind(gid), DB.prepare(`UPDATE games SET image_id=?, updated=? WHERE id=?`).bind(img, now(), gid)]);
  const setBanner = v => DB.batch([DB.prepare(`DELETE FROM images WHERE id=(SELECT CAST(value AS INTEGER) FROM settings WHERE key='banner')`), DB.prepare(`INSERT OR REPLACE INTO settings VALUES('banner',?)`).bind(v)]);
  switch (g('a')) {
    case 'img': { const i = await saveImg(); if (!i) return go('/urunler', 'Resim kaydedilemedi'); await setImg(id, i); return go('/urunler', 'Resim değişti'); }
    case 'noimg': await setImg(id, null); return go('/urunler/' + id, 'Hazır çizime dönüldü');
    case 'mode': await run(`UPDATE games SET mode=?, updated=? WHERE id=?`, okMode(g('mode')), now(), id); return go('/urunler', 'Durum değişti');
    case 'banner': { const i = await saveImg(); if (!i) return go('/ayarlar', 'Resim kaydedilemedi'); await setBanner(String(i)); return go('/ayarlar', 'Banner değişti'); }
    case 'nobanner': await setBanner(''); return go('/ayarlar', 'Canlı logo geri geldi');
    case 'game': {
      const slug = slugify(g('slug') || g('name')); if (!slug) return go('/urunler', 'Ürün adı gerekli');
      if (await DB.prepare(`SELECT 1 FROM games WHERE slug=? AND id<>?`).bind(slug, id).first()) return go('/urunler', 'Bu adres başka üründe kullanılıyor, kaydedilmedi');
      const img = await saveImg();
      const v = [slug, g('name').slice(0, 80), ['drop', 'blade', 'tag', 'pad'].includes(g('art')) ? g('art') : 'pad', ['android', 'ios', 'pc'].filter(p => d.get(p)).join(','), okMode(g('mode')), d.get('active') ? 1 : 0, d.get('popular') ? 1 : 0, ...['desc_tr', 'desc_en', 'faq_tr', 'faq_en', 'title_tr', 'title_en', 'meta_tr', 'meta_en'].map(g), now()];
      const cols = 'slug,name,art,platforms,mode,active,popular,desc_tr,desc_en,faq_tr,faq_en,title_tr,title_en,meta_tr,meta_en,updated'.split(',');
      let gid = id;
      if (id) await run(`UPDATE games SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`, ...v, id);
      else gid = (await run(`INSERT INTO games(${cols}) VALUES(${cols.map(() => '?')})`, ...v)).meta.last_row_id;
      if (img) await setImg(gid, img);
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
      if (o.status === 'delivered') wait(mail(env, o.email, `ERO HUB #${o.id}`, o.lang === 'en' ? `Your code is ready: ${url.origin}${link('en', 'order', o.token)}` : `Kodun hazır: ${url.origin}${link('tr', 'order', o.token)}`));
      return go('/siparisler', o.status === 'delivered' ? `#${id} teslim edildi` : o.status === 'paid' ? `#${id} ödendi ama stokta kod yok. Kod ekleyip tekrar teslim et.` : 'İşlem yapılmadı');
    }
    case 'cancel': await run(`UPDATE orders SET status='cancelled' WHERE id=? AND status='pending'`, id); return go('/siparisler', 'Sipariş iptal edildi');
    case 'block': await DB.batch([DB.prepare(`UPDATE users SET blocked=1-blocked WHERE id=? AND email<>?`).bind(id, (env.ADMIN_EMAIL || '').trim().toLowerCase())]); return go('/kullanicilar', 'Güncellendi');
    case 'news': if (g('tr') && g('en')) await run(`INSERT INTO news(tr,en,created) VALUES(?,?,?)`, g('tr').slice(0, 160), g('en').slice(0, 160), now()); return go('/duyurular', 'Yayınlandı');
    case 'delnews': await run(`DELETE FROM news WHERE id=?`, id); return go('/duyurular', 'Silindi');
    case 'reply': await adminReply(DB, env, id, g('text'), url, wait); return new Response(null, { status: 303, headers: { Location: '/admin/sohbet/' + id } });
    case 'chatclose': await run(`UPDATE chats SET status='closed', unread=0 WHERE id=?`, id); return go('/sohbet', 'Sohbet bitti');
    case 'close': await run(`UPDATE tickets SET closed=1 WHERE id=?`, id); return go('/destek', 'Kapatıldı');
    case 'set': await DB.batch(['pay', 'gsc'].map(k => DB.prepare(`INSERT OR REPLACE INTO settings VALUES(?,?)`).bind(k, g(k)))); return go('/ayarlar', 'Kaydedildi');
  }
  return go('', 'Bilinmeyen işlem');
}
