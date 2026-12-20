(() => {
  const canvas = document.getElementById('v204-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFlip = document.getElementById('v204-flip');
  const btnReset = document.getElementById('v204-reset');
  const sliderK = document.getElementById('v204-k');
  const valK = document.getElementById('v204-val-k');

  const boxPol = document.getElementById('v204-box-pol');
  const mPol = document.getElementById('v204-metric-pol');
  const mRule = document.getElementById('v204-metric-rule');
  const mStars = document.getElementById('v204-metric-stars');
  const mSpd = document.getElementById('v204-metric-spd');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const MAGNETS = [
    { x: 185, y: 155, pol: -1, r: 22 }, // Blue S
    { x: 360, y: 275, pol: +1, r: 22 }, // Red N
    { x: 535, y: 155, pol: -1, r: 22 }, // Blue S
    { x: 535, y: 315, pol: +1, r: 20 }, // Red N
    { x: 185, y: 315, pol: +1, r: 20 }  // Red N
  ];

  let fieldK = 1.0;
  let orb = null;
  let stars = [];
  let starCount = 0;
  let boostFlash = 0;

  function spawnStars() {
    stars = [
      { x: 275, y: 120, taken: false },
      { x: 445, y: 120, taken: false },
      { x: 360, y: 185, taken: false },
      { x: 275, y: 330, taken: false },
      { x: 445, y: 330, taken: false },
      { x: 635, y: 215, taken: false }
    ];
  }

  function resetOrb() {
    orb = { x: 90, y: 190, vx: 135, vy: -40, pol: +1, r: 13, trail: [] };
    starCount = 0;
    spawnStars();
    updatePolUI();
  }

  function updatePolUI() {
    const isN = orb.pol > 0;
    btnFlip.textContent = isN ? '🧲 一键翻转磁极！（当前：🔴 N极）' : '🧲 一键翻转磁极！（当前：🔵 S极）';
    boxPol.className = isN ? 'metric-box bad' : 'metric-box good';
    mPol.textContent = isN ? '🔴 N 极 (+1)' : '🔵 S 极 (-1)';
    mRule.textContent = isN ? '吸蓝(S) · 斥红(N)' : '吸红(N) · 斥蓝(S)';
  }

  function flipPolarity() {
    orb.pol *= -1;
    // Give a crisp slingshot boost if flipping right next to a now-repelling magnet!
    for (const m of MAGNETS) {
      const dx = orb.x - m.x, dy = orb.y - m.y;
      const d = Math.hypot(dx, dy);
      if (d < 115 && orb.pol * m.pol > 0) {
        orb.vx += (dx / d) * 210;
        orb.vy += (dy / d) * 210;
        boostFlash = 1.0;
      }
    }
    updatePolUI();
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Draw dipole magnetic field rings & live force tethers
    for (const m of MAGNETS) {
      const col = m.pol > 0 ? '#ef4444' : '#38bdf8';
      const repel = (orb.pol * m.pol) > 0;
      ctx.strokeStyle = m.pol > 0 ? 'rgba(239,68,68,0.14)' : 'rgba(56,189,248,0.14)';
      ctx.lineWidth = 1.2;
      [48, 84, 120].forEach(rad => {
        ctx.beginPath(); ctx.arc(m.x, m.y, rad, 0, Math.PI * 2); ctx.stroke();
      });

      const d = Math.hypot(orb.x - m.x, orb.y - m.y);
      if (d < 220) {
        ctx.strokeStyle = repel ? 'rgba(250,204,21,0.55)' : 'rgba(52,211,153,0.55)';
        ctx.setLineDash(repel ? [6, 4] : []);
        ctx.lineWidth = Math.max(1, (1 - d / 220) * 3.5);
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(orb.x, orb.y); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.pol > 0 ? 'N' : 'S', m.x, m.y + 5);
    }

    // Collectible Gold Stars
    for (const st of stars) {
      if (st.taken) continue;
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⭐', st.x, st.y + 7);
    }

    // Orb trail
    if (orb.trail.length > 1) {
      ctx.strokeStyle = orb.pol > 0 ? 'rgba(248,113,113,0.55)' : 'rgba(56,189,248,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      orb.trail.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }

    // Player Magnetic Orb
    const oCol = orb.pol > 0 ? '#ef4444' : '#38bdf8';
    ctx.save();
    ctx.shadowColor = boostFlash > 0.1 ? '#fde047' : oCol;
    ctx.shadowBlur = boostFlash > 0.1 ? 26 : 16;
    ctx.fillStyle = oCol;
    ctx.beginPath(); ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(orb.pol > 0 ? 'N' : 'S', orb.x, orb.y + 4);

    if (boostFlash > 0.1) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 15px ui-monospace, monospace';
      ctx.fillText('⚡ REPEL SLINGSHOT!', orb.x, orb.y - 22);
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 10, 520, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🧲 点击画布或按空格一键翻极：贴脸瞬间切同色，借恐怖斥力把磁珠弹射飞天！', 22, 27);

    mStars.textContent = `${starCount} 颗`;
    mSpd.textContent = `当前速率：${Math.round(Math.hypot(orb.vx, orb.vy))} px/s`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;

    // Sum inverse-square dipole forces
    for (const m of MAGNETS) {
      const dx = orb.x - m.x, dy = orb.y - m.y;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1;
      const sign = orb.pol * m.pol; // +1 repel, -1 attract
      const f = (sign * 4200000 * fieldK) / (d2 + 1800);
      orb.vx += (dx / d) * f * dt;
      orb.vy += (dy / d) * f * dt;

      // Solid magnet collision bounce
      if (d < orb.r + m.r) {
        const nx = dx / d, ny = dy / d;
        orb.x = m.x + nx * (orb.r + m.r);
        orb.y = m.y + ny * (orb.r + m.r);
        const vn = orb.vx * nx + orb.vy * ny;
        if (vn < 0) { orb.vx -= 1.6 * vn * nx; orb.vy -= 1.6 * vn * ny; }
      }
    }

    // Clamp max speed & gentle air drag
    const sp = Math.hypot(orb.vx, orb.vy);
    if (sp > 520) { orb.vx = (orb.vx / sp) * 520; orb.vy = (orb.vy / sp) * 520; }
    orb.vx *= Math.pow(0.86, dt);
    orb.vy *= Math.pow(0.86, dt);

    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    if (orb.x < orb.r) { orb.x = orb.r; orb.vx = Math.abs(orb.vx) * 0.85; }
    if (orb.x > W - orb.r) { orb.x = W - orb.r; orb.vx = -Math.abs(orb.vx) * 0.85; }
    if (orb.y < orb.r + 36) { orb.y = orb.r + 36; orb.vy = Math.abs(orb.vy) * 0.85; }
    if (orb.y > H - orb.r) { orb.y = H - orb.r; orb.vy = -Math.abs(orb.vy) * 0.85; }

    orb.trail.push({ x: orb.x, y: orb.y });
    if (orb.trail.length > 26) orb.trail.shift();

    // Eat stars
    let left = 0;
    for (const st of stars) {
      if (st.taken) continue;
      if (Math.hypot(orb.x - st.x, orb.y - st.y) < orb.r + 14) {
        st.taken = true; starCount++;
      } else left++;
    }
    if (left === 0) spawnStars();

    boostFlash = Math.max(0, boostFlash - dt * 2.5);
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', flipPolarity);
  btnFlip.addEventListener('click', flipPolarity);
  btnReset.addEventListener('click', resetOrb);
  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.code === 'Space') { flipPolarity(); e.preventDefault(); }
  });
  sliderK.addEventListener('input', () => {
    fieldK = Number(sliderK.value);
    valK.textContent = `${fieldK.toFixed(1)}×`;
  });

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  resetOrb();
  requestAnimationFrame(tick);
})();
