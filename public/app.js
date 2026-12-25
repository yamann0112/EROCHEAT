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
