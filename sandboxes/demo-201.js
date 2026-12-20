(() => {
  const canvas = document.getElementById('v201-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnAuto = document.getElementById('v201-auto');
  const btnReset = document.getElementById('v201-reset');

  const mR = document.getElementById('v201-metric-r');
  const mCap = document.getElementById('v201-metric-cap');
  const mCnt = document.getElementById('v201-metric-cnt');
  const mTier = document.getElementById('v201-metric-tier');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const ITEM_TIERS = [
    { icon: '📌', r: 7,  col: '#fde047', count: 14 },
    { icon: '🍬', r: 10, col: '#f472b6', count: 12 },
    { icon: '🍎', r: 13, col: '#fb7185', count: 9 },
    { icon: '📦', r: 18, col: '#fb923c', count: 6 },
    { icon: '🚗', r: 24, col: '#38bdf8', count: 4 },
    { icon: '🏠', r: 32, col: '#a78bfa', count: 3 }
  ];

  let ball = null;
  let items = [];
  let target = { x: W / 2, y: H / 2 };
  let autoMode = true;
  let sparks = [];

  function initWorld() {
    ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 20, rot: 0, stuck: [] };
    items = [];
    sparks = [];
    for (const tier of ITEM_TIERS) {
      for (let i = 0; i < tier.count; i++) {
        let x, y;
        for (let tries = 0; tries < 20; tries++) {
          x = 40 + Math.random() * (W - 80);
          y = 52 + Math.random() * (H - 92);
          if (Math.hypot(x - ball.x, y - ball.y) > 55 + tier.r) break;
        }
        items.push({ x, y, r: tier.r, icon: tier.icon, col: tier.col, stuck: false });
      }
    }
  }

  function tierName(r) {
    if (r < 26) return '阶段：桌角图钉糖果';
    if (r < 36) return '阶段：水果箱子收割机';
    if (r < 48) return '阶段：吞噬街头小汽车';
    return '阶段：吞并整座小镇！🌟';
  }

  function render() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    // Subtle tabletop grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const stickLimit = ball.r * 0.64;

    // Draw loose world items
    for (const it of items) {
      if (it.stuck) continue;
      const canStick = it.r <= stickLimit;
      ctx.save();
      ctx.fillStyle = canStick ? 'rgba(52,211,153,0.18)' : 'rgba(239,68,68,0.15)';
      ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = canStick ? '#34d399' : '#f87171';
      ctx.lineWidth = canStick ? 1.6 : 1.3;
      ctx.stroke();

      ctx.font = `${Math.round(it.r * 1.35)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(it.icon, it.x, it.y + it.r * 0.45);
      ctx.restore();
    }

    // Draw Katamari Sticky Ball!
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rot);

    // Core sphere with cute Katamari stripe
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Stripes to make rotation unmistakably juicy
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ball.r, 0); ctx.lineTo(ball.r, 0);
    ctx.moveTo(0, -ball.r); ctx.lineTo(0, ball.r);
    ctx.stroke();

    // Draw every welded object rotating in the ball's local coordinate space!
    for (const s of ball.stuck) {
      // Skip tiny buried pins once ball grows huge
      if (s.r < ball.r * 0.14) continue;
      const lx = Math.cos(s.ang) * s.dist;
      const ly = Math.sin(s.ang) * s.dist;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(s.ang);
      ctx.font = `${Math.round(s.r * 1.45)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(s.icon, 0, s.r * 0.45);
      ctx.restore();
    }
    ctx.restore();

    // Sparks
    for (const sp of sparks) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.col;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 10, 520, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('⚽ 移动鼠标滚雪球：绿圈物品一碰就焊死在球面上长大，红圈物品太大先撞弹开！', 22, 27);

    mR.textContent = `${ball.r.toFixed(1)} cm`;
    mCap.textContent = `可粘上限：≤ ${stickLimit.toFixed(1)} cm`;
    mCnt.textContent = `${ball.stuck.length} / ${items.length} 件`;
    mTier.textContent = tierName(ball.r);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const stickLimit = ball.r * 0.64;

    if (autoMode) {
      // Steer toward closest stickable item!
      let best = null, bestD = 1e9;
      for (const it of items) {
        if (it.stuck || it.r > stickLimit) continue;
        const d = Math.hypot(it.x - ball.x, it.y - ball.y);
        if (d < bestD) { bestD = d; best = it; }
      }
      if (best) { target.x = best.x; target.y = best.y; }
    }

    const dx = target.x - ball.x, dy = target.y - ball.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const accel = Math.min(260, d * 3.5);
      ball.vx += (dx / d) * accel * dt * 4;
      ball.vy += (dy / d) * accel * dt * 4;
    }
    ball.vx *= Math.pow(0.08, dt);
    ball.vy *= Math.pow(0.08, dt);
    ball.x = Math.max(ball.r + 6, Math.min(W - ball.r - 6, ball.x + ball.vx * dt));
    ball.y = Math.max(ball.r + 36, Math.min(H - ball.r - 6, ball.y + ball.vy * dt));
    // Spin proportionally to distance rolled!
    const spd = Math.hypot(ball.vx, ball.vy);
    ball.rot += (spd * dt) / Math.max(14, ball.r) * (ball.vx >= 0 ? 1 : -1);

    // Collide with world items
    for (const it of items) {
      if (it.stuck) continue;
      const ix = it.x - ball.x, iy = it.y - ball.y;
      const dist = Math.hypot(ix, iy) || 1;
      if (dist < ball.r + it.r * 0.78) {
        if (it.r <= stickLimit) {
          // Weld onto ball in local rotating coordinate frame!
          it.stuck = true;
          const localAng = Math.atan2(iy, ix) - ball.rot;
          ball.stuck.push({ icon: it.icon, r: it.r, ang: localAng, dist: Math.max(6, ball.r * 0.85) });
          // Volume-conserving cube root expansion: R_new = cbrt(R^3 + r^3 * 1.45)!
          ball.r = Math.min(68, Math.cbrt(ball.r ** 3 + (it.r ** 3) * 1.45));
          for (let k = 0; k < 6; k++) {
            const a = Math.random() * Math.PI * 2;
            sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, life: 0.4, maxLife: 0.4, col: '#fde047' });
          }
        } else {
          // Too big! Bounce the ball back!
          const nx = -ix / dist, ny = -iy / dist;
          ball.vx = nx * 180;
          ball.vy = ny * 180;
          ball.x = it.x + nx * (ball.r + it.r * 0.82);
          ball.y = it.y + ny * (ball.r + it.r * 0.82);
        }
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    target.x = ((e.clientX - rect.left) / rect.width) * W;
    target.y = ((e.clientY - rect.top) / rect.height) * H;
    autoMode = false;
    btnAuto.classList.remove('active-good');
  });
  btnAuto.addEventListener('click', () => {
    autoMode = !autoMode;
    btnAuto.classList.toggle('active-good', autoMode);
  });
  btnReset.addEventListener('click', initWorld);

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

  initWorld();
  requestAnimationFrame(tick);
})();
