// Fare ve parmak izi: ışıltılı kuyruk. Hareket yoksa hiç çalışmaz.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'); if (!x) return;
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  const D = Math.min(devicePixelRatio || 1, 1.5), size = () => { c.width = innerWidth * D; c.height = innerHeight * D; }; size(); addEventListener('resize', size);
  const glow = [[255, 40, 70], [175, 50, 255], [255, 150, 90], [255, 235, 235]].map(k => { const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${k},1)`); r.addColorStop(.25, `rgba(${k},.55)`); r.addColorStop(1, `rgba(${k},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s; });
  const P = [], T = [], rings = [], MAX = 170; let raf = 0, last = 0, px = null, py = null;
  const add = (a, b, vx, vy, big) => { if (P.length < MAX) P.push({ x: a, y: b, vx: vx + (Math.random() - .5) * 46, vy: vy + (Math.random() - .5) * 46, l: 1, d: 1.1 + Math.random() * 1.2, s: (big ? 9 : 5) + Math.random() * 9, g: glow[Math.random() * 4 | 0], r: Math.random() * 6, star: Math.random() < .35 }); };
  const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };
  const move = (a, b) => { const dx = px === null ? 0 : a - px, dy = py === null ? 0 : b - py, n = Math.min(5, 1 + Math.hypot(dx, dy) / 14 | 0); for (let i = 0; i < n; i++) add(a - dx * i / n, b - dy * i / n, dx * .7, dy * .7); px = a; py = b; T.push({ x: a, y: b, l: 1 }); if (T.length > 26) T.shift(); go(); };
  const burst = (a, b) => { for (let i = 0; i < 22; i++) { const t = i / 22 * 6.283, v = 90 + Math.random() * 130; add(a, b, Math.cos(t) * v, Math.sin(t) * v, true); } rings.push({ x: a, y: b, l: 1 }); go(); };
  function draw(n) {
    const dt = Math.min(.04, (n - last) / 1000); last = n; raf = 0; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], k = b.l * i / T.length; if (Math.hypot(a.x - b.x, a.y - b.y) > 260) continue; [[13, .1, '255,24,56'], [5, .35, '190,40,255'], [2, .85, '255,120,140']].forEach(w => { x.strokeStyle = `rgba(${w[2]},${w[1] * k})`; x.lineWidth = w[0] * k + .3; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }); }
    for (const t of T) t.l -= dt * 2.6; while (T.length && T[0].l <= 0) T.shift();
    for (let i = P.length; i--;) { const p = P[i]; p.l -= dt * p.d; if (p.l <= 0) { P.splice(i, 1); continue; } p.vx *= .955; p.vy = p.vy * .955 + 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 3; const s = p.s * (.4 + p.l) * 1.5; x.globalAlpha = p.l; x.drawImage(p.g, p.x - s, p.y - s, s * 2, s * 2);
      if (p.star) { x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = '#fff'; const q = s * .62, w = q * .13; x.beginPath(); x.moveTo(0, -q); x.lineTo(w, -w); x.lineTo(q, 0); x.lineTo(w, w); x.lineTo(0, q); x.lineTo(-w, w); x.lineTo(-q, 0); x.lineTo(-w, -w); x.fill(); x.restore(); } }
    x.globalAlpha = 1; for (let i = rings.length; i--;) { const r = rings[i]; r.l -= dt * 1.9; if (r.l <= 0) { rings.splice(i, 1); continue; } x.strokeStyle = `rgba(255,50,80,${r.l * .8})`; x.lineWidth = 3 * r.l; x.beginPath(); x.arc(r.x, r.y, (1 - r.l) * 70 + 4, 0, 6.283); x.stroke(); }
    if (P.length || T.length || rings.length) raf = requestAnimationFrame(draw); else x.clearRect(0, 0, innerWidth, innerHeight);
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); }, { passive: true });
  addEventListener('pointerdown', e => { px = py = null; burst(e.clientX, e.clientY); }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
  addEventListener('touchend', () => { px = py = null; }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) P.length = T.length = rings.length = 0; });
})();
