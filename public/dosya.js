// Sohbet dosyaları: tarayıcıda parçalanıp gönderilir ve yine tarayıcıda birleştirilir.
window.EroDosya = (() => {
  const MAX = 10 * 1024 * 1024, PART = 720000, OK = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', txt: 'text/plain', mp4: 'video/mp4' };
  const en = document.body.dataset.lang === 'en', T = (a, b) => en ? b : a, b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(b); });
  const boy = s => s < 1048576 ? Math.max(1, Math.round(s / 1024)) + ' KB' : (s / 1048576).toFixed(1) + ' MB';
  async function send(file, start, part, prog) {
    let ext = (file.name.split('.').pop() || '').toLowerCase(), name = file.name, blob = file;
    if (!OK[ext]) throw Error(T('Bu dosya türü olmuyor. Resim, GIF, PDF, TXT veya MP4 gönder.', 'File type not allowed. Send an image, GIF, PDF, TXT or MP4.'));
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) && file.size > 400000) try { const m = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = m.width * k; c.height = m.height * k; c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); const z = await new Promise(r => c.toBlob(r, 'image/webp', .85)); if (z && z.type === 'image/webp' && z.size < file.size) { blob = z; name = name.replace(/\.\w+$/, '.webp'); ext = 'webp'; } } catch {}
    if (blob.size > MAX) throw Error(T('Dosya çok büyük, en fazla 10 MB.', 'File too large, 10 MB maximum.'));
    if (!blob.size) throw Error(T('Dosya boş.', 'File is empty.'));
    const d = await b64(blob), n = Math.ceil(d.length / PART), r = await start({ name, ext, size: blob.size, parts: n }); if (r.err) throw Error(r.err);
    let last; for (let i = 0; i < n; i++) { last = await part(r.id, i, d.slice(i * PART, (i + 1) * PART)); if (last.err) throw Error(last.err); prog?.(Math.round((i + 1) / n * 100)); } return last;
  }
  function show(el, body, url) {
    let f; try { f = JSON.parse(body); } catch { return; } const img = /^(png|jpe?g|webp|gif)$/.test(f.t), get = async () => { let s = ''; for (let i = 0; i < f.p; i++) { const r = await fetch(url(f.id, i)); if (!r.ok) throw 0; s += await r.text(); } const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: OK[f.t] })); };
    const gone = () => { el.textContent = f.n + ' – ' + T('dosyanın süresi doldu', 'file expired'); };
    if (img) { const i = new Image(); i.alt = f.n; i.className = 'cimg'; get().then(u => { i.src = u; i.onload = () => { const l = el.closest('.clog'); if (l) l.scrollTop = l.scrollHeight; }; const a = document.createElement('a'); a.href = u; a.download = f.n; a.append(i); el.append(a); }).catch(gone); }
    else { const b = document.createElement('button'); b.type = 'button'; b.className = 'cfile'; b.textContent = `📎 ${f.n} (${boy(f.s)})`; b.onclick = async () => { b.disabled = true; try { const a = document.createElement('a'); a.href = await get(); a.download = f.n; a.click(); } catch { gone(); } b.disabled = false; }; el.append(b); }
  }
  // Metin asla HTML sayılmaz. Dış bağlantılar yalnızca insan mesajlarında tıklanabilir.
  function text(el, t, who) { t.split(who === 'ai' ? /(\/(?:tr|en)(?:\/[a-z0-9-]+)*)/g : /(https?:\/\/[^\s<>"']+)/g).forEach((p, i) => { if (i % 2) { const a = document.createElement('a'); a.href = p; a.textContent = p; if (who !== 'ai') { a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; } el.append(a); } else el.append(p); }); }
  return { send, show, text, accept: Object.keys(OK).map(k => '.' + k).join(',') };
})();
