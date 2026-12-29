// Cyber Core Visual Engine: nền Canvas 2D vẽ mạch PCB + gói tin cam-cyan chạy dọc tuyến (60fps, tự nghỉ offscreen),
// hiệu ứng đếm số, lộ dần khi cuộn và nghiêng 3D cho Quốc Lộ IT.

const REDUCED_MQ = matchMedia('(prefers-reduced-motion: reduce)');
const FINE_MQ = matchMedia('(hover: hover) and (pointer: fine)');

/* ---------- Nền Canvas 2D Cyber Core (Mạch PCB & gói tin cam-cyan) ---------- */
export function mountStageCanvas(canvas, variant = 'hero') {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let width = 0, height = 0, dpr = 1;
  let raf = 0, visible = true, stopped = false;
  let mx = 0.5, my = 0.42, tx = 0.5, ty = 0.42, pointerOn = false;
  const start = performance.now();

  // Danh sách các gói tin chạy dọc theo lưới PCB (deterministically seeded)
  const packets = Array.from({ length: 18 }, (_, i) => ({
    horiz: i % 2 === 0,
    lane: (i * 3 + 2) % 24,
    speed: 0.14 + (i % 5) * 0.045,
    offset: (i * 0.19) % 1,
    cyan: i % 3 === 0,
  }));

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    resize();
    if (REDUCED_MQ.matches) drawFrame(0);
  }) : null;
  ro?.observe(canvas);
  resize();

  const host = canvas.parentElement;
  const onMove = e => {
    if (!host) return;
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    pointerOn = true;
  };
  const onLeave = () => { pointerOn = false; };
  if (FINE_MQ.matches && host) {
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);
  }

  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible && !raf && !REDUCED_MQ.matches && !stopped) raf = requestAnimationFrame(loop);
  }, { threshold: 0.02 }) : null;
  io?.observe(canvas);

  function drawCyberCore(t, dark) {
    // Hai nguồn năng lượng đối lập: cam-hổ phách & xanh cyan kỹ thuật
    const gx1 = width * (0.34 + (mx - 0.5) * 0.22);
    const gy1 = variant === 'cta' ? height * 0.95 : height * 0.34;
    const gx2 = width * (0.72 - (mx - 0.5) * 0.18);
    const gy2 = variant === 'cta' ? height * 0.2 : height * 0.62;
    const rad = Math.max(width, height) * 0.62;

    const g1 = ctx.createRadialGradient(gx1, gy1, 8, gx1, gy1, rad);
    g1.addColorStop(0, dark ? 'rgba(255, 107, 53, 0.28)' : 'rgba(234, 88, 12, 0.14)');
    g1.addColorStop(0.45, dark ? 'rgba(255, 107, 53, 0.07)' : 'rgba(234, 88, 12, 0.03)');
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createRadialGradient(gx2, gy2, 8, gx2, gy2, rad * 0.9);
    g2.addColorStop(0, dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(14, 165, 233, 0.13)');
    g2.addColorStop(0.5, dark ? 'rgba(56, 189, 248, 0.05)' : 'rgba(14, 165, 233, 0.02)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);

    // Lưới mạch in PCB + điểm hàn giao mạch
    const cell = 44;
    ctx.lineWidth = 1;
    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.075)' : 'rgba(15, 23, 42, 0.095)';
    ctx.beginPath();
    for (let x = 0; x <= width; x += cell) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
    for (let y = 0; y <= height; y += cell) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
    ctx.stroke();

    // Điểm hàn giao mạch sáng gần con trỏ
    const px = mx * width, py = my * height;
    ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(30, 41, 59, 0.18)';
    for (let y = cell; y < height; y += cell * 2) {
      for (let x = cell; x < width; x += cell * 2) {
        const d = Math.hypot(x - px, y - py);
        if (pointerOn && d < 180) {
          const boost = (1 - d / 180) * (dark ? 0.85 : 0.65);
          ctx.fillStyle = `rgba(56, 189, 248, ${boost.toFixed(2)})`;
          ctx.fillRect(x - 2, y - 2, 5, 5);
          ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(30, 41, 59, 0.18)';
        } else {
          ctx.fillRect(x - 1, y - 1, 2.5, 2.5);
        }
      }
    }

    // Các gói dữ liệu chạy có vệt sáng dọc theo đường mạch
    for (const p of packets) {
      const prog = (t * p.speed + p.offset) % 1;
      const tail = 86;
      const rgb = p.cyan ? (dark ? '56, 189, 248' : '2, 132, 199') : (dark ? '255, 118, 66' : '234, 88, 12');
      if (p.horiz) {
        const y = ((p.lane * cell) % Math.max(cell, height - cell)) + 0.5;
        const x = prog * (width + tail) - tail;
        const grad = ctx.createLinearGradient(x, y, x + tail, y);
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.8, `rgba(${rgb}, ${dark ? 0.72 : 0.55})`);
        grad.addColorStop(1, dark ? 'rgba(255,255,255,0.95)' : `rgba(${rgb}, 0.9)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + tail, y); ctx.stroke();
        ctx.fillStyle = `rgba(${rgb}, 0.95)`;
        ctx.beginPath(); ctx.arc(x + tail, y, 2.3, 0, Math.PI * 2); ctx.fill();
      } else {
        const x = ((p.lane * cell) % Math.max(cell, width - cell)) + 0.5;
        const y = prog * (height + tail) - tail;
        const grad = ctx.createLinearGradient(x, y, x, y + tail);
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.8, `rgba(${rgb}, ${dark ? 0.65 : 0.48})`);
        grad.addColorStop(1, dark ? 'rgba(255,255,255,0.9)' : `rgba(${rgb}, 0.85)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + tail); ctx.stroke();
      }
    }
  }

  function drawFrame(t) {
    ctx.clearRect(0, 0, width, height);
    drawCyberCore(t, document.documentElement.dataset.theme === 'dark');
  }

  function loop(now) {
    if (stopped || !visible) { raf = 0; return; }
    mx += (tx - mx) * 0.08;
    my += (ty - my) * 0.08;
    drawFrame((now - start) / 1000);
    raf = requestAnimationFrame(loop);
  }

  const mo = new MutationObserver(() => { drawFrame((performance.now() - start) / 1000); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (REDUCED_MQ.matches) drawFrame(0);
  else raf = requestAnimationFrame(loop);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    ro?.disconnect();
    io?.disconnect();
    mo.disconnect();
    if (FINE_MQ.matches && host) {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    }
  };
}

/* ---------- Đếm số mượt khi cuộn tới ---------- */
export function wireCountUp(root = document) {
  const els = [...root.querySelectorAll('[data-count]')];
  if (!els.length) return;
  const finish = el => {
    const target = +el.dataset.count || 0;
    el.textContent = target.toLocaleString('vi-VN') + (el.dataset.suffix ?? '');
  };
  if (REDUCED_MQ.matches || typeof IntersectionObserver !== 'function') {
    els.forEach(finish);
    return;
  }
  const animate = el => {
    const target = +el.dataset.count || 0;
    const suffix = el.dataset.suffix ?? '';
    const dur = 620;
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - (1 - p) ** 3;
      el.textContent = Math.round(target * eased).toLocaleString('vi-VN') + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      io.unobserve(el);
      animate(el);
    }
  }, { threshold: 0, rootMargin: '80px 0px 80px 0px' });
  els.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0) finish(el);
    else io.observe(el);
  });
}

/* ---------- Lộ dần mượt theo nhịp cuộn ---------- */
export function wireScrollReveal(root = document) {
  const pending = new Set(root.querySelectorAll('[data-reveal]'));
  if (!pending.size) return () => {};
  const show = el => { el.classList.add('is-in'); pending.delete(el); };
  if (REDUCED_MQ.matches || typeof IntersectionObserver !== 'function') {
    pending.forEach(show);
    return () => {};
  }
  const sweep = () => {
    const vh = window.innerHeight || 800;
    for (const el of pending) {
      const r = el.getBoundingClientRect();
      if (r.top <= vh + 120 && r.bottom >= -120) {
        show(el);
        io.unobserve(el);
      }
    }
    if (!pending.size) cleanup();
  };
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      show(entry.target);
      io.unobserve(entry.target);
    }
    if (!pending.size) cleanup();
  }, { threshold: 0, rootMargin: '120px 0px 120px 0px' });
  pending.forEach(el => io.observe(el));

  let scrollTimer = 0;
  const onScroll = () => {
    if (scrollTimer) return;
    scrollTimer = requestAnimationFrame(() => { scrollTimer = 0; sweep(); });
  };
  const cleanup = () => {
    io.disconnect();
    removeEventListener('scroll', onScroll);
    if (scrollTimer) { cancelAnimationFrame(scrollTimer); scrollTimer = 0; }
  };
  addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(sweep);
  return cleanup;
}

/* ---------- Thẻ nghiêng 3D nhẹ kèm ánh sáng phản chiếu ---------- */
export function wireTilt(root = document) {
  if (!FINE_MQ.matches || REDUCED_MQ.matches || !root) return;
  root.querySelectorAll('[data-tilt]').forEach(el => {
    if (el.dataset.tiltWired) return;
    el.dataset.tiltWired = '1';
    let raf = 0, rx = 0, ry = 0;
    const apply = () => {
      raf = 0;
      el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    };
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      rx = -y * 4;
      ry = x * 5;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    el.addEventListener('pointerleave', () => {
      rx = 0; ry = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      el.style.transform = '';
    });
  });
}
