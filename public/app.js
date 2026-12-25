(() => {
  const L = document.body.dataset.lang || 'tr', $ = (s, r = document) => [...r.querySelectorAll(s)];
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  // Şifre tarayıcıdan düz metin çıkmaz
  $('form[data-auth]').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault(); const b = f.querySelector('button'); if (b.disabled) return; b.disabled = true;
    const en = new TextEncoder(), k = await crypto.subtle.importKey('raw', en.encode(f.querySelector('[data-pw]').value), 'PBKDF2', false, ['deriveBits']);
    f.elements.pw.value = hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: en.encode('ero:' + f.elements.email.value.trim().toLowerCase()), iterations: 300000 }, k, 256));
    f.submit();
  }));
  addEventListener('pageshow', () => $('form[data-auth] button').forEach(b => { b.disabled = false; }));
  const tick = async () => {
    if (document.hidden) return;
    try {
      const r = await (await fetch('/api/status?l=' + L)).json();
      r.forEach(g => $(`[data-game="${g.id}"]`).forEach(x => { x.className = 'b s-' + g.s; x.lastElementChild.textContent = g.t; }));
      $('[data-count]').forEach(x => { x.textContent = $('.s-in', x.closest('section')).length + (L === 'en' ? ' in stock' : ' Stokta'); });
    } catch {}
  };
  if ($('[data-game]').length) setInterval(tick, 60000);
  $('[data-toast]').forEach(x => { setTimeout(() => x.remove(), 5000); const u = new URL(location); u.searchParams.delete('m'); history.replaceState(null, '', u); });
  $('[data-find]').forEach(x => x.addEventListener('input', () => { const q = x.value.toLocaleLowerCase('tr').trim(); $('[data-name]').forEach(c => { c.hidden = !c.dataset.name.includes(q); }); }));
  if ($('.tabs').length && !$('.box, .prod').length) (async () => {
    let off = false; try { off = !!sessionStorage.nobuy; } catch {} if (off) return;
    let r = []; try { r = await (await fetch('/api/recent')).json(); } catch {} if (!r.length) return;
    const en = L === 'en', ago = m => m < 60 ? m + (en ? ' min ago' : ' dk önce') : m < 1440 ? Math.round(m / 60) + (en ? ' h ago' : ' saat önce') : Math.round(m / 1440) + (en ? ' d ago' : ' gün önce');
    let i = 0; const show = () => {
      if (i >= r.length || off) return; const o = r[i++], d = document.createElement('div'); d.className = 'buy'; d.setAttribute('role', 'status');
      const b = document.createElement('b'), p = document.createElement('span'), s = document.createElement('small'), x = document.createElement('button');
      b.textContent = en ? 'New purchase' : 'Yeni satış'; p.textContent = o.t; s.textContent = ago(o.m); x.textContent = '×'; x.setAttribute('aria-label', en ? 'Close' : 'Kapat');
      x.onclick = () => { off = true; d.remove(); try { sessionStorage.nobuy = 1; } catch {} }; d.append(b, p, s, x); document.body.append(d);
      setTimeout(() => { d.remove(); setTimeout(show, 20000); }, 6000);
    }; setTimeout(show, 5000);
  })();
  const feed = $('[data-feed]')[0];
  if (feed) {
    const on = $('[data-online]')[0], ago = s => s < 60 ? 'şimdi' : s < 3600 ? Math.floor(s / 60) + ' dk önce' : s < 86400 ? Math.floor(s / 3600) + ' sa önce' : Math.floor(s / 86400) + ' gün önce'; let top = 0;
    const load = async () => { if (document.hidden) return; try {
      const r = await (await fetch('/admin/api/canli')).json(); on.textContent = r.n; feed.textContent = '';
      if (!r.f.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Henüz ziyaret yok. Biri siteyi açınca burada görünür.'; feed.append(p); }
      r.f.forEach(x => { const d = document.createElement('div'), g = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), t = document.createElement('small'); d.className = 'it' + (top && x.id > top ? ' nw1' : ''); g.className = 'gr'; b.textContent = x.p === '/tr' ? 'Ana sayfa' : x.p; s.textContent = [x.d, x.c, x.r && x.r + ' üzerinden'].filter(Boolean).join(' · '); t.textContent = ago(x.a); g.append(b, s); d.append(g, t); feed.append(d); });
      top = r.f[0]?.id || top;
    } catch {} };
    load(); setInterval(load, 10000);
  }
  // Yönetim: yeni sohbet mesajı bildirimi
  if ($('.ad').length) {
    const say = $('[data-chatn]')[0], box = $('[data-chat]')[0], nb = $('[data-notify]')[0], tt = document.title; let seen = 0;
    if (nb && 'Notification' in window && Notification.permission === 'default') { nb.hidden = false; nb.onclick = async () => { await Notification.requestPermission(); nb.hidden = true; }; }
    const beep = () => { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .18); } catch {} };
    const chk = async () => { try { const r = await (await fetch('/admin/api/sohbet')).json(); say.hidden = !r.n; say.textContent = r.n || ''; document.title = (r.n ? `(${r.n}) ` : '') + tt; let old = 0; try { old = +localStorage.chatu || 0; } catch {} if (r.n && r.u > Math.max(seen, old)) { seen = r.u; try { localStorage.chatu = r.u; } catch {} beep(); if ('Notification' in window && Notification.permission === 'granted') { try { const n = new Notification('ERO HUB canlı destek', { body: 'Bir müşteri cevap bekliyor.', icon: '/favicon.svg', tag: 'chat' }); n.onclick = () => { focus(); location.href = '/admin/sohbet'; }; } catch {} } } } catch {} };
    chk(); setInterval(chk, 15000);
    if (box) { let l = +box.dataset.last; const cid = box.dataset.chat, U = (id, i) => `/admin/api/dosya?c=${cid}&id=${id}&i=${i}`, fill = (d, w, t) => { d.textContent = ''; if (w === 'uf' || w === 'af') EroDosya.show(d, t, U); else EroDosya.text(d, t, w); };
      const put = x => { const d = document.createElement('div'); d.className = 'cm ' + (x.who === 'uf' ? 'u' : x.who === 'af' ? 'a' : x.who); fill(d, x.who, x.body); box.append(d); box.scrollTop = box.scrollHeight; };
      $('.cm', box).forEach(d => fill(d, d.dataset.w, d.textContent));
      const fi = $('[data-cfile]')[0]; if (fi) { fi.accept = EroDosya.accept; fi.onchange = async () => { const f = fi.files[0]; fi.value = ''; if (!f) return; const p = document.createElement('div'); p.className = 'cm s'; p.textContent = 'Gönderiliyor...'; box.append(p); box.scrollTop = box.scrollHeight; try { await EroDosya.send(f, async d => (await fetch('/admin/api/dosya?c=' + cid, { method: 'POST', body: JSON.stringify(d) })).json(), async (id, i, b) => (await fetch(U(id, i), { method: 'POST', body: b })).json(), n => { p.textContent = 'Gönderiliyor %' + n; }); p.remove(); } catch (e) { p.textContent = e.message; } }; }
      box.scrollTop = box.scrollHeight; setInterval(async () => { if (document.hidden) return; try { const r = await (await fetch(`/admin/api/sohbet?id=${box.dataset.chat}&after=${l}`)).json(); r.m.forEach(x => { l = x.id; put(x); }); } catch {} }, 4000); }
  }
  const bell = $('.bell')[0];
  if (bell) { let s = 0; try { s = +localStorage.seen || 0; } catch {} if (+bell.dataset.last > s) bell.classList.add('new'); bell.addEventListener('toggle', () => { bell.classList.remove('new'); try { localStorage.seen = bell.dataset.last; } catch {} }); }
  document.addEventListener('click', e => $('header details[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  $('[data-copybtn]').forEach(b => b.addEventListener('click', async () => { await navigator.clipboard.writeText($('[data-copy]')[0].textContent); b.textContent = '✓'; }));
  $('[data-ask]').forEach(b => b.addEventListener('click', e => { if (!confirm(b.dataset.ask)) e.preventDefault(); }));
  $('[data-autosel]').forEach(x => x.addEventListener('change', () => x.form.submit()));
  $('[data-file]').forEach(i => i.addEventListener('change', async () => {
    const o = i.form.elements.image, W = +i.dataset.w || 800, H = +i.dataset.h || 600; o.value = ''; if (!i.files[0]) return;
    try {
      const m = await createImageBitmap(i.files[0]), c = document.createElement('canvas'), s = Math.max(W / m.width, H / m.height); c.width = W; c.height = H;
      c.getContext('2d').drawImage(m, (W - m.width * s) / 2, (H - m.height * s) / 2, m.width * s, m.height * s);
      let u; for (const q of [.85, .7, .5]) { u = c.toDataURL('image/webp', q); if (u.length < 890000) break; }
      if (!u.startsWith('data:image/webp') || u.length > 890000) throw 0;
      o.value = u; const p = i.form.querySelector('[data-prev]'); if (p) p.src = u;
      if ('auto' in i.dataset) i.form.submit();
    } catch { alert('Bu resim kullanılamadı. JPG veya PNG bir resim dene.'); i.value = ''; }
  }));
})();
