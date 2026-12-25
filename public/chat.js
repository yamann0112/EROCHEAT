(() => {
  const L = document.body.dataset.lang || 'tr', en = L === 'en', T = (a, b) => en ? b : a, E = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  let last = 0, st = 'ai', open = false, busy = false, timer, mail = false;
  const btn = E('button', 'cbtn'); btn.type = 'button'; btn.setAttribute('aria-label', T('Canlı sohbeti aç', 'Open live chat')); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 12.5h5"/></svg><u></u>';
  const box = E('section', 'cbox'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T('Canlı sohbet', 'Live chat'));
  const hd = E('div', 'chd'), ti = E('b', '', 'ERO HUB ' + T('Destek', 'Support')), sub = E('small'), x = E('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', T('Kapat', 'Close')); const w = E('div'); w.append(ti, sub); hd.append(w, x);
  const log = E('div', 'clog'); log.setAttribute('aria-live', 'polite'); log.tabIndex = 0;
  const qs = E('div', 'cq'), f = E('form', 'cf'), inp = E('input'), snd = E('button', '', '➤'), hum = E('button', 'chum', T('Canlı desteğe bağlan', 'Talk to a person')); hum.type = 'button';
  inp.maxLength = 600; inp.placeholder = T('Mesajını yaz...', 'Type a message...'); inp.setAttribute('aria-label', inp.placeholder); inp.autocomplete = 'off'; snd.setAttribute('aria-label', T('Gönder', 'Send')); f.append(inp, snd);
  box.append(hd, log, qs, hum, f); document.body.append(btn, box);
  // Yalnızca site içi bağlantılar tıklanabilir olur; metin hiçbir zaman HTML sayılmaz.
  const put = (who, t) => { const d = E('div', 'cm ' + who); t.split(/(\/(?:tr|en)(?:\/[a-z0-9-]+)*)/g).forEach((p, i) => { if (i % 2) { const a = E('a', '', p); a.href = p; d.append(a); } else d.append(p); }); log.append(d); log.scrollTop = log.scrollHeight; return d; };
  const state = () => { sub.textContent = st === 'ai' ? T('Yapay zekâ yardımcısı', 'AI assistant') : st === 'wait' ? T('Canlı destek bekleniyor', 'Waiting for support') : st === 'live' ? T('Canlı destek bağlı', 'Connected to support') : T('Sohbet kapandı', 'Chat closed'); hum.hidden = st !== 'ai'; qs.hidden = st !== 'ai' || last > 0; };
  const take = r => { if (r.err) return put('s', r.err); st = r.s; mail = r.e; let n = 0; r.m.forEach(m => { if (m.id > last) { last = m.id; put(m.who, m.body); if (m.who !== 'u') n++; } }); state(); if (n && !open) btn.classList.add('new'); };
  const get = async () => { try { take(await (await fetch(`/api/chat?l=${L}&after=${last}`)).json()); } catch {} };
  const loop = () => { clearTimeout(timer); timer = setTimeout(async () => { if (!document.hidden && !busy && (st === 'wait' || st === 'live')) await get(); loop(); }, open ? 5000 : 25000); };
  const send = async b => {
    if (busy) return; busy = true; snd.disabled = true; const p = put('ai dots', '•••');
    try { const r = await (await fetch('/api/chat?l=' + L, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...b, after: last }) })).json(); p.remove(); take(r); if (b.human && !r.err) askMail(); }
    catch { p.remove(); put('s', T('Gönderilemedi. Tekrar dene.', 'Could not send. Try again.')); if (b.text) inp.value = b.text; }
    busy = false; snd.disabled = false; loop();
  };
  const askMail = () => { if (mail || log.querySelector('.cmail')) return; const g = E('form', 'cmail'), e = E('input'), b = E('button', '', T('Kaydet', 'Save')); e.type = 'email'; e.required = true; e.placeholder = T('E-postan (cevabı kaçırma)', 'Your email (so you do not miss the reply)'); e.setAttribute('aria-label', T('E-posta', 'Email')); g.append(e, b); g.onsubmit = async v => { v.preventDefault(); const m = e.value; g.remove(); await send({ text: T('E-postam: ', 'My email: ') + m, email: m }); }; log.append(g); log.scrollTop = log.scrollHeight; };
  [T('Fiyatlar ne kadar?', 'What are the prices?'), T('Nasıl satın alırım?', 'How do I buy?'), T('Kodum ne zaman gelir?', 'When do I get my code?')].forEach(q => { const b = E('button', '', q); b.type = 'button'; b.onclick = () => send({ text: q }); qs.append(b); });
  f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t || busy) return; inp.value = ''; send({ text: t }); };
  hum.onclick = () => send({ human: true });
  let first = true;
  const tog = async v => { open = v; box.hidden = !v; btn.setAttribute('aria-expanded', v); document.body.classList.toggle('chaton', v); if (v) { btn.classList.remove('new'); if (first) { first = false; put('ai', T('Merhaba! Ben ERO HUB’ın yapay zekâ yardımcısıyım. Fiyat, stok ve sipariş hakkında sorabilirsin. İstersen seni canlı desteğe bağlarım.', 'Hi! I am the ERO HUB AI assistant. Ask me about prices, stock and orders, or I can connect you to a person.')); await get(); } inp.focus(); } else btn.focus(); loop(); };
  btn.onclick = () => tog(!open); x.onclick = () => tog(false); box.addEventListener('keydown', e => { if (e.key === 'Escape') tog(false); });
  state(); loop();
})();
