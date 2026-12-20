(() => {
  const canvas = document.getElementById('v128-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFire = document.getElementById('v128-fire');
  const btnAuto = document.getElementById('v128-auto');
  const sliderSpd = document.getElementById('v128-spd');
  const valSpd = document.getElementById('v128-val-spd');

  const mTunnel = document.getElementById('v128-metric-tunnel');
  const mStep = document.getElementById('v128-metric-step');
  const mCCD = document.getElementById('v128-metric-ccd');
  const mT = document.getElementById('v128-metric-t');

  const W = 720, H = 420;
  const WALL_X = 430, WALL_W = 12, R = 7;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let stepPx = 46; // pixels jumped per discrete physics tick!
  let autoFire = true;
  let tunnelCount = 0;
  let ccdHitCount = 0;
  let lastHitT = 0;

  // Top lane: Discrete bullet; Bottom lane: CCD bullet
  let bDisc = null; // { x, vx, ghosts:[], tunneled, bounced }
  let bCCD = null;  // { x, vx, ghosts:[], hitX, hitT, bounced }
  let stepTimer = 0;
  let autoTimer = 0;

  function firePair() {
    const startX = 68 + Math.random() * 24;
    bDisc = { x: startX, vx: stepPx, ghosts: [startX], tunneled: false, bounced: false };
    bCCD  = { x: startX, vx: stepPx, ghosts: [startX], hitX: null, hitT: null, bounced: false };
  }

  function stepPhysics() {
    if (!bDisc || !bCCD) return;

    // 1. Discrete Detection: simply add velocity and check overlap at end-of-frame!
    bDisc.x += bDisc.vx;
    bDisc.ghosts.push(bDisc.x);
    if (bDisc.x + R >= WALL_X && bDisc.x - R <= WALL_X + WALL_W) {
      bDisc.vx = -bDisc.vx;
      bDisc.x = WALL_X - R;
      bDisc.bounced = true;
    } else if (!bDisc.tunneled && !bDisc.bounced && bDisc.x - R > WALL_X + WALL_W) {
      bDisc.tunneled = true;
      tunnelCount++;
    }

    // 2. Continuous Collision Detection (Swept Ray t ∈ [0, 1])!
    const prevX = bCCD.x;
    const nextX = prevX + bCCD.vx;
    const targetSurface = WALL_X - R;
    if (bCCD.vx > 0 && prevX <= targetSurface && nextX >= targetSurface) {
      const t = (targetSurface - prevX) / (nextX - prevX);
      bCCD.hitT = t;
      bCCD.hitX = targetSurface;
      bCCD.vx = -bCCD.vx;
      // Travel remaining (1 - t) step in reflected direction!
      bCCD.x = targetSurface + bCCD.vx * (1 - t);
      bCCD.bounced = true;
      ccdHitCount++;
      lastHitT = t;
    } else {
      bCCD.x = nextX;
    }
    bCCD.ghosts.push(bCCD.x);

    mTunnel.textContent = `${tunnelCount} 次穿墙！`;
    mStep.textContent = `单帧位移：${stepPx} px ${stepPx > WALL_W + R * 2 ? '> 墙厚 12 px' : '≤ 墙厚安全'}`;
    mCCD.textContent = `${ccdHitCount} 次命中`;
    mT.textContent = bCCD.hitT !== null ? `最近撞击时刻：t = ${lastHitT.toFixed(2)}` : '最近撞击时刻：—';
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(`💥 高速子弹防穿墙对比（薄钢板仅 ${WALL_W}px 厚 · 子弹每帧跨越 ${stepPx}px！）`, 18, 24);

    // Top Lane: Discrete
    const y1 = 44, h1 = 164, cy1 = y1 + 98;
    ctx.fillStyle = 'rgba(30,41,59,0.72)';
    drawRoundedRect(18, y1, W - 36, h1, 10); ctx.fill();
    ctx.strokeStyle = bDisc && bDisc.tunneled ? '#ef4444' : 'rgba(248,113,113,0.35)';
    ctx.lineWidth = bDisc && bDisc.tunneled ? 2.4 : 1.2; ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🔴 离散逐帧检测（Discrete）— 帧终点直接跨过薄墙，瞬间穿模！', 32, y1 + 24);

    // Thin steel wall
    ctx.fillStyle = '#64748b';
    ctx.fillRect(WALL_X, y1 + 42, WALL_W, 106);

    if (bDisc) {
      // Ghost step trail
      ctx.strokeStyle = 'rgba(248,113,113,0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      bDisc.ghosts.forEach((gx, i) => i === 0 ? ctx.moveTo(gx, cy1) : ctx.lineTo(gx, cy1));
      ctx.stroke();
      ctx.setLineDash([]);
      for (const gx of bDisc.ghosts) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(gx, cy1, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(bDisc.x, cy1, R, 0, Math.PI * 2); ctx.fill();
      if (bDisc.tunneled) {
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 14px ui-monospace, monospace';
        ctx.fillText('⚠️ TUNNELING 穿墙逃逸！', WALL_X + 26, cy1 - 22);
      }
    }

    // Bottom Lane: CCD Swept Ray
    const y2 = 224, h2 = 176, cy2 = y2 + 102;
    ctx.fillStyle = 'rgba(30,41,59,0.72)';
    drawRoundedRect(18, y2, W - 36, h2, 10); ctx.fill();
    ctx.strokeStyle = bCCD && bCCD.bounced ? '#34d399' : 'rgba(52,211,153,0.4)';
    ctx.lineWidth = bCCD && bCCD.bounced ? 2.4 : 1.2; ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🟢 连续碰撞检测（CCD 扫掠射线）— 精准算出交点 t ∈ [0,1]，100% 完美反弹！', 32, y2 + 24);

    // Thin steel wall
    ctx.fillStyle = '#64748b';
    ctx.fillRect(WALL_X, y2 + 44, WALL_W, 112);

    if (bCCD) {
      ctx.strokeStyle = 'rgba(52,211,153,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      bCCD.ghosts.forEach((gx, i) => i === 0 ? ctx.moveTo(gx, cy2) : ctx.lineTo(gx, cy2));
      ctx.stroke();
      for (const gx of bCCD.ghosts) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(gx, cy2, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      if (bCCD.hitX !== null) {
        ctx.save();
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(bCCD.hitX, cy2, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillText(`✅ 精确撞击 t = ${bCCD.hitT.toFixed(2)} → 镜面反弹!`, WALL_X + 22, cy2 - 18);
      }
      ctx.fillStyle = '#34d399';
      ctx.beginPath(); ctx.arc(bCCD.x, cy2, R, 0, Math.PI * 2); ctx.fill();
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    // Deliberately tick at chunky 8 Hz so user sees each discrete frame jump clearly!
    stepTimer += dt;
    if (stepTimer >= 0.125) {
      stepTimer = 0;
      stepPhysics();
    }
    if (autoFire && bDisc && (bDisc.x > W + 30 || bDisc.x < -30)) {
      autoTimer += dt;
      if (autoTimer >= 0.6) { autoTimer = 0; firePair(); }
    }
    render();
    requestAnimationFrame(tick);
  }

  btnFire.addEventListener('click', firePair);
  btnAuto.addEventListener('click', () => {
    autoFire = !autoFire; btnAuto.classList.toggle('active', autoFire);
  });
  sliderSpd.addEventListener('input', () => {
    stepPx = Number(sliderSpd.value);
    valSpd.textContent = `${stepPx} px/帧`;
    firePair();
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

  firePair();
  requestAnimationFrame(tick);
})();
