(() => {
  const L = document.body.dataset.lang || 'tr', en = L === 'en', T = (a, b) => en ? b : a, E = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  let last = 0, st = 'ai', open = false, busy = false, timer, mail = false;
  const btn = E('button', 'cbtn'); btn.type = 'button'; btn.setAttribute('aria-label', T('Canlı sohbeti aç', 'Open live chat')); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg class="crw" viewBox="0 0 64 60" aria-hidden="true"><path d="M8 6h48a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H36L22 58V46H8a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill="#0b0b10" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/><path d="M14 18l9 8 9-13 9 13 9-8-4 16H18zM18 36.5h28V40H18z" fill="#ff2440"/></svg><u></u>';
  const box = E('section', 'cbox'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T('Canlı sohbet', 'Live chat'));
  const hd = E('div', 'chd'), ti = E('img'), sub = E('small'), x = E('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', T('Kapat', 'Close')); ti.src = '/logo.svg'; ti.alt = 'ERO HUB'; const w = E('div', 'cw'); w.append(ti, sub); hd.append(w, x);
  const log = E('div', 'clog'); log.setAttribute('aria-live', 'polite'); log.tabIndex = 0;
  const qs = E('div', 'cq'), f = E('form', 'cf'), inp = E('input'), snd = E('button', '', '➤'), hum = E('button', 'chum', T('Canlı desteğe bağlan', 'Talk to a person')); hum.type = 'button';
  inp.maxLength = 600; inp.placeholder = T('Mesajını yaz...', 'Type a message...'); inp.setAttribute('aria-label', inp.placeholder); inp.autocomplete = 'off'; snd.setAttribute('aria-label', T('Gönder', 'Send')); const clip = E('label', 'cclip', '📎'), pick = E('input'); pick.type = 'file'; pick.accept = EroDosya.accept; pick.className = 'vh'; pick.setAttribute('aria-label', T('Resim veya dosya gönder', 'Send an image or file')); clip.title = T('Resim, GIF veya dosya (en fazla 10 MB)', 'Image, GIF or file (10 MB max)'); clip.append(pick); f.append(clip, inp, snd);
  box.append(hd, log, qs, hum, f); document.body.append(btn, box);
  const U = (id, i) => `/api/chat/dosya?l=${L}&id=${id}&i=${i}&after=${last}`;
  const put = (who, t) => { const d = E('div', 'cm ' + (who === 'uf' ? 'u' : who === 'af' ? 'a' : who)); if (who === 'uf' || who === 'af') EroDosya.show(d, t, (id, i) => `/api/chat/dosya?id=${id}&i=${i}`); else EroDosya.text(d, t, who); log.append(d); log.scrollTop = log.scrollHeight; return d; };
  const state = () => { hd.dataset.s = st; sub.textContent = st === 'ai' ? T('Yapay zekâ yardımcısı', 'AI assistant') : st === 'wait' ? T('Canlı destek bekleniyor', 'Waiting for support') : st === 'live' ? T('Canlı destek bağlı', 'Connected to support') : T('Sohbet kapandı', 'Chat closed'); hum.hidden = st !== 'ai'; qs.hidden = st !== 'ai' || last > 0; };
  const take = r => { if (r.err) return put('s', r.err); st = r.s; mail = r.e; let n = 0; r.m.forEach(m => { if (m.id > last) { last = m.id; put(m.who, m.body); if (m.who[0] !== 'u') n++; } }); state(); if (n && !open) btn.classList.add('new'); };
  const get = async () => { try { take(await (await fetch(`/api/chat?l=${L}&after=${last}`)).json()); } catch {} };
  const loop = () => { clearTimeout(timer); timer = setTimeout(async () => { if (!document.hidden && !busy && (st === 'wait' || st === 'live')) await get(); loop(); }, open ? 5000 : 25000); };
  const send = async b => {
    if (busy) return; busy = true; snd.disabled = true; const p = put('ai dots', '•••');
    try { const r = await (await fetch('/api/chat?l=' + L, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...b, after: last }) })).json(); p.remove(); take(r); if (b.human && !r.err) askMail(); }
    catch { p.remove(); put('s', T('Gönderilemedi. Tekrar dene.', 'Could not send. Try again.')); if (b.text) inp.value = b.text; }
    busy = false; snd.disabled = false; loop();
  };
  const file = async v => {
    if (!v || busy) return; busy = true; const p = put('s', T('Gönderiliyor...', 'Sending...'));
    try { const r = await EroDosya.send(v, async d => (await fetch('/api/chat/dosya?l=' + L, { method: 'POST', body: JSON.stringify(d) })).json(), async (id, i, b) => (await fetch(U(id, i), { method: 'POST', body: b })).json(), n => { p.textContent = T('Gönderiliyor %', 'Sending ') + n + (en ? '%' : ''); }); p.remove(); take(r); askMail(); } catch (e) { p.textContent = e.message || T('Gönderilemedi.', 'Could not send.'); }
    busy = false; loop();
  };
  pick.onchange = () => { const v = pick.files[0]; pick.value = ''; file(v); };
  box.addEventListener('paste', e => { const v = [...(e.clipboardData?.files || [])][0]; if (v) { e.preventDefault(); file(v); } });
  box.addEventListener('dragover', e => e.preventDefault()); box.addEventListener('drop', e => { e.preventDefault(); file(e.dataTransfer.files[0]); });
  const askMail = () => { if (mail || log.querySelector('.cmail')) return; const g = E('form', 'cmail'), e = E('input'), b = E('button', '', T('Kaydet', 'Save')); e.type = 'email'; e.required = true; e.placeholder = T('E-postan (cevabı kaçırma)', 'Your email (so you do not miss the reply)'); e.setAttribute('aria-label', T('E-posta', 'Email')); g.append(e, b); g.onsubmit = async v => { v.preventDefault(); const m = e.value; g.remove(); await send({ text: T('E-postam: ', 'My email: ') + m, email: m }); }; log.append(g); log.scrollTop = log.scrollHeight; };
  [T('Fiyatlar ne kadar?', 'What are the prices?'), T('Nasıl satın alırım?', 'How do I buy?'), T('Kodum ne zaman gelir?', 'When do I get my code?')].forEach(q => { const b = E('button', '', q); b.type = 'button'; b.onclick = () => send({ text: q }); qs.append(b); });
  f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t || busy) return; inp.value = ''; send({ text: t }); };
  hum.onclick = () => send({ human: true });
  let first = true;
  const tog = async v => { open = v; box.hidden = !v; btn.setAttribute('aria-expanded', v); document.body.classList.toggle('chaton', v); if (v) { btn.classList.remove('new'); if (first) { first = false; put('ai', T('Merhaba! Ben ERO HUB’ın yapay zekâ yardımcısıyım. Fiyat, stok ve sipariş hakkında sorabilirsin. İstersen seni canlı desteğe bağlarım.', 'Hi! I am the ERO HUB AI assistant. Ask me about prices, stock and orders, or I can connect you to a person.')); await get(); } inp.focus(); } else btn.focus(); loop(); };
  btn.onclick = () => tog(!open); x.onclick = () => tog(false); box.addEventListener('keydown', e => { if (e.key === 'Escape') tog(false); });
  state(); loop();
})();
