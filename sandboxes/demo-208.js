(() => {
  const canvas = document.getElementById('v208-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnL = document.getElementById('v208-left');
  const btnR = document.getElementById('v208-right');
  const btnAuto = document.getElementById('v208-auto');
  const btnReset = document.getElementById('v208-reset');

  const mHands = document.getElementById('v208-metric-hands');
  const mPend = document.getElementById('v208-metric-pend');
  const mProg = document.getElementById('v208-metric-prog');
  const mFalls = document.getElementById('v208-metric-falls');

  const W = 720, H = 420;
  const ARM_LEN = 58;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Climbing holds zig-zagging up the cliff face!
  const HOLDS = [
    { x: 315, y: 345 }, { x: 405, y: 345 },
    { x: 300, y: 282 }, { x: 420, y: 266 },
    { x: 312, y: 214 }, { x: 410, y: 196 },
    { x: 320, y: 142 }, { x: 402, y: 124 },
    { x: 360, y: 72, summit: true }
  ];

  let body = null;
  let handL = null, handR = null;
  let falls = 0;
  let autoClimb = false;
  let autoTimer = 0;
  let autoNextSide = 'L';
  let simT = 0;
  let won = false;

  function resetClimber() {
    body = { x: 360, y: 374, vx: 0, vy: 0 };
    handL = { x: HOLDS[0].x, y: HOLDS[0].y, grabbed: true, holdIdx: 0 };
    handR = { x: HOLDS[1].x, y: HOLDS[1].y, grabbed: true, holdIdx: 1 };
    won = false;
  }

  function findReachableHold(hand, otherHoldIdx) {
    let bestIdx = -1, bestD = 38;
    for (let i = 0; i < HOLDS.length; i++) {
      if (i === otherHoldIdx) continue;
      const d = Math.hypot(hand.x - HOLDS[i].x, hand.y - HOLDS[i].y);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    return bestIdx;
  }

  function toggleHand(side) {
    const h = side === 'L' ? handL : handR;
    const other = side === 'L' ? handR : handL;
    if (h.grabbed) {
      h.grabbed = false;
      h.holdIdx = -1;
      // Add a lively pendulum swing impulse toward the free side!
      body.vx += (side === 'L' ? -135 : 135);
      body.vy -= 95;
    } else {
      const idx = findReachableHold(h, other.holdIdx);
      if (idx >= 0) {
        h.grabbed = true;
        h.holdIdx = idx;
        h.x = HOLDS[idx].x;
        h.y = HOLDS[idx].y;
        if (HOLDS[idx].summit) won = true;
      }
    }
  }

  function render() {
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, W, H);

    // Climbing wall backdrop
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(180, 34, 360, H - 34);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(180, 34, 360, H - 34);

    // Draw climbing holds (glow bright emerald when within a free hand's reach!)
    HOLDS.forEach((h, idx) => {
      const nearL = !handL.grabbed && Math.hypot(handL.x - h.x, handL.y - h.y) < 38;
      const nearR = !handR.grabbed && Math.hypot(handR.x - h.x, handR.y - h.y) < 38;
      const canGrab = nearL || nearR;

      ctx.save();
      if (canGrab || h.summit) {
        ctx.shadowColor = h.summit ? '#fde047' : '#34d399';
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = h.summit ? '#facc15' : (canGrab ? '#34d399' : '#475569');
      ctx.beginPath(); ctx.arc(h.x, h.y, h.summit ? 16 : 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = canGrab ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = canGrab ? 2.5 : 1.5;
      ctx.stroke();
      ctx.restore();
      if (h.summit) {
        ctx.font = '16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🚩', h.x, h.y + 6);
      }
    });

    // Draw Arms
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(body.x - 10, body.y - 8); ctx.lineTo(handL.x, handL.y); ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath(); ctx.moveTo(body.x + 10, body.y - 8); ctx.lineTo(handR.x, handR.y); ctx.stroke();

    // Draw Hands (Left = Cyan, Right = Orange)
    [ { h: handL, col: '#38bdf8', lbl: 'L' }, { h: handR, col: '#fb923c', lbl: 'R' } ].forEach(({ h, col, lbl }) => {
      ctx.fillStyle = h.grabbed ? col : '#f8fafc';
      ctx.beginPath(); ctx.arc(h.x, h.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, h.x, h.y + 3.5);
    });

    // Climber Torso & Head
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(body.x, body.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(body.x, body.y - 16, 10, 0, Math.PI * 2); ctx.fill();

    if (won) {
      ctx.fillStyle = 'rgba(6,78,59,0.88)';
      ctx.fillRect(W / 2 - 150, H / 2 - 30, 300, 60);
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 150, H / 2 - 30, 300, 60);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('🏆 登顶成功！双脑协作大师！', W / 2, H / 2 + 6);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 525, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🧗 交替按 A (左手) 与 D (右手) 抓放岩点：单手悬空靠钟摆荡起，绿点亮起立刻抓牢！', 22, 27);

    mHands.textContent = `${handL.grabbed ? '左抓' : '左松'} · ${handR.grabbed ? '右抓' : '右松'}`;
    mPend.textContent = (handL.grabbed && handR.grabbed) ? '状态：双稳悬挂' : ((handL.grabbed || handR.grabbed) ? '状态：单点钟摆荡起！' : '⚠️ 双手全松自由落体！');
    const prog = Math.max(0, Math.min(100, Math.round(((374 - body.y) / (374 - 102)) * 100)));
    mProg.textContent = `${prog}%`;
    mFalls.textContent = `失手跌落：${falls} 次`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    // Gravity on body
    body.vy += 420 * dt;
    body.vx *= Math.pow(0.45, dt);
    body.vy *= Math.pow(0.75, dt);
    body.x += body.vx * dt;
    body.y += body.vy * dt;

    // Pull body smoothly upward when both hands are anchored above it (muscular pull-up!)
    if (handL.grabbed && handR.grabbed) {
      const midX = (handL.x + handR.x) / 2;
      const midY = (handL.y + handR.y) / 2 + 26;
      body.vx += (midX - body.x) * 8 * dt;
      body.vy += (midY - body.y) * 8 * dt;
    }

    // Distance constraints for grabbed hands -> natural pendulum physics!
    for (const h of [handL, handR]) {
      if (!h.grabbed) continue;
      const dx = body.x - h.x, dy = body.y - h.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > ARM_LEN) {
        const nx = dx / d, ny = dy / d;
        body.x = h.x + nx * ARM_LEN;
        body.y = h.y + ny * ARM_LEN;
        const vn = body.vx * nx + body.vy * ny;
        if (vn > 0) { body.vx -= vn * nx; body.vy -= vn * ny; }
      }
    }

    // Free hands naturally reach upward toward the next higher hold while swinging!
    [ { h: handL, side: -1, other: handR }, { h: handR, side: 1, other: handL } ].forEach(({ h, side, other }) => {
      if (h.grabbed) return;
      // Aim toward nearest higher hold
      let targetX = body.x + side * 42;
      let targetY = body.y - 44 + Math.sin(simT * 5) * 14;
      for (const hold of HOLDS) {
        if (hold.y < body.y + 5 && Math.hypot(hold.x - body.x, hold.y - body.y) < 115) {
          targetX = hold.x; targetY = hold.y; break;
        }
      }
      const dx = targetX - body.x, dy = targetY - body.y;
      const d = Math.hypot(dx, dy) || 1;
      const r = Math.min(ARM_LEN + 8, d);
      h.x += (body.x + (dx / d) * r - h.x) * Math.min(1, dt * 10);
      h.y += (body.y + (dy / d) * r - h.y) * Math.min(1, dt * 10);
    });

    // Auto-climber demo helper
    if (autoClimb && !won) {
      autoTimer += dt;
      const activeHand = autoNextSide === 'L' ? handL : handR;
      const otherHand = autoNextSide === 'L' ? handR : handL;
      if (activeHand.grabbed && autoTimer > 0.55) {
        toggleHand(autoNextSide);
        autoTimer = 0;
      } else if (!activeHand.grabbed && findReachableHold(activeHand, otherHand.holdIdx) >= 0) {
        toggleHand(autoNextSide);
        autoNextSide = autoNextSide === 'L' ? 'R' : 'L';
        autoTimer = 0;
      }
    }

    // Fall check
    if (body.y > H + 30) {
      falls++;
      resetClimber();
    }

    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { autoClimb = false; toggleHand('L'); e.preventDefault(); }
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') { autoClimb = false; toggleHand('R'); e.preventDefault(); }
  });
  btnL.addEventListener('click', () => { autoClimb = false; toggleHand('L'); });
  btnR.addEventListener('click', () => { autoClimb = false; toggleHand('R'); });
  btnAuto.addEventListener('click', () => {
    autoClimb = !autoClimb;
    btnAuto.classList.toggle('active-good', autoClimb);
    if (won) resetClimber();
  });
  btnReset.addEventListener('click', () => { autoClimb = false; btnAuto.classList.remove('active-good'); resetClimber(); });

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

  resetClimber();
  requestAnimationFrame(tick);
})();
