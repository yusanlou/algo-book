(() => {
  const canvas = document.getElementById('v98-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPro = document.getElementById('v98-mode-pro');
  const btnNaive = document.getElementById('v98-mode-naive');
  const btnAuto = document.getElementById('v98-auto');
  const optOverlay = document.getElementById('v98-overlay');
  const sliderAhead = document.getElementById('v98-ahead');
  const valAhead = document.getElementById('v98-val-ahead');
  const sliderDead = document.getElementById('v98-dead');
  const valDead = document.getElementById('v98-val-dead');

  const mFov = document.getElementById('v98-metric-fov');
  const mDir = document.getElementById('v98-metric-dir');
  const mOff = document.getElementById('v98-metric-off');
  const mState = document.getElementById('v98-metric-state');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let proMode = true;
  let autoRun = true;
  let showOverlay = true;
  let lookAheadDist = 125;
  let deadzoneHalf = 55;

  let playerX = 600;
  let playerVx = 0;
  let facing = 1;
  let anchorX = 600;
  let camX = 600;
  let keys = { left: false, right: false };
  let autoPhase = 0;

  // World landmarks (spikes, crystals, pillars along a 2400px corridor)
  const WORLD_W = 2400;
  const landmarks = [];
  for (let x = 160; x < WORLD_W - 120; x += 150) {
    landmarks.push({
      x,
      type: (x / 150) % 2 === 0 ? 'spike' : 'pillar',
      h: 26 + ((x * 17) % 45)
    });
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    const viewLeft = camX - W / 2;

    // Parallax stars
    ctx.fillStyle = 'rgba(148,163,184,0.35)';
    for (let i = 0; i < 45; i++) {
      const sx = (((i * 197 - camX * 0.25) % W) + W) % W;
      const sy = 42 + (i * 67) % 210;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Ground & ruler ticks
    const groundY = 310;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();

    // World landmarks
    for (const lm of landmarks) {
      const sx = lm.x - viewLeft;
      if (sx < -40 || sx > W + 40) continue;
      if (lm.type === 'spike') {
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.moveTo(sx - 12, groundY);
        ctx.lineTo(sx, groundY - 26);
        ctx.lineTo(sx + 12, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠️ 陷阱', sx, groundY - 32);
      } else {
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx - 10, groundY - lm.h, 20, lm.h);
        ctx.fillStyle = '#64748b';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${lm.x}m`, sx, groundY + 18);
      }
    }
    ctx.textAlign = 'left';

    // Player screen X
    const pScreenX = playerX - viewLeft;

    // Optional Deadzone & Look-Ahead HUD Overlay
    if (showOverlay && proMode) {
      // Deadzone box centered on anchorX
      const dzLeft = (anchorX - deadzoneHalf) - viewLeft;
      ctx.fillStyle = 'rgba(56,189,248,0.08)';
      ctx.fillRect(dzLeft, 150, deadzoneHalf * 2, 180);
      ctx.strokeStyle = 'rgba(56,189,248,0.65)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      ctx.strokeRect(dzLeft, 150, deadzoneHalf * 2, 180);
      ctx.setLineDash([]);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('死区框 (微调不晃镜头)', dzLeft + deadzoneHalf, 142);

      // Look-Ahead crosshair at center of screen (camX)
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 12, 240); ctx.lineTo(W / 2 + 12, 240);
      ctx.moveTo(W / 2, 228); ctx.lineTo(W / 2, 252);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillText('🎯 镜头焦点 (领跑预测)', W / 2, 220);

      // Arrow from player to look-ahead center
      ctx.strokeStyle = 'rgba(250,204,21,0.55)';
      ctx.beginPath(); ctx.moveTo(pScreenX, 240); ctx.lineTo(W / 2, 240); ctx.stroke();
      ctx.textAlign = 'left';
    }

    // Player runner character
    ctx.save();
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#34d399';
    ctx.fillRect(pScreenX - 14, groundY - 40, 28, 40);
    // Eye showing facing direction
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(facing > 0 ? pScreenX + 2 : pScreenX - 10, groundY - 32, 8, 6);
    ctx.restore();

    // Forward visibility percentage visual bar at bottom
    const fwdPx = facing > 0 ? (W - pScreenX) : pScreenX;
    const fwdPct = Math.max(0, Math.min(100, Math.round((fwdPx / W) * 100)));

    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(16, H - 56, W - 32, 40);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.strokeRect(16, H - 56, W - 32, 40);
    ctx.fillStyle = fwdPct >= 60 ? '#6ee7b7' : '#fca5a5';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(
      `前方可见视野：${fwdPct}%   |   模式：${proMode ? '🟢 死区 + 领跑预测' : '🔴 焊死中心 (浪费一半视野!)'}   |   方向键 / A D 控制`,
      28, H - 31
    );

    // Top banner
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🎥 实时摄像机追踪实验室（看大师镜头如何在冲刺时提前为你敞开前方 68% 的视野！）', 18, 24);

    // Update DOM metrics
    mFov.textContent = `${fwdPct}%`;
    mDir.textContent = facing > 0 ? '朝向：向右奔跑 →' : '朝向：← 向左奔跑';
    const off = Math.round(camX - playerX);
    mOff.textContent = `${off >= 0 ? '+' : ''}${off} px`;
    mState.textContent = proMode
      ? (Math.abs(playerX - anchorX) < deadzoneHalf - 2 ? '死区内微调（镜头稳如泰山）' : '领跑预测平滑追踪中')
      : '死死焊在主角脑门正中';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (autoRun) {
      autoPhase += dt;
      // Alternating sprint right, small micro-jiggle in place (to showcase deadzone!), then sprint left!
      const cyc = autoPhase % 9.0;
      if (cyc < 2.8) { playerVx = 230; facing = 1; }
      else if (cyc < 4.5) { playerVx = Math.sin(cyc * 10) * 110; } // micro-jiggle inside deadzone!
      else if (cyc < 7.3) { playerVx = -230; facing = -1; }
      else { playerVx = Math.sin(cyc * 10) * 110; }
    } else {
      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      playerVx = dir * 260;
      if (dir !== 0) facing = dir;
    }

    playerX = Math.max(120, Math.min(WORLD_W - 120, playerX + playerVx * dt));

    if (proMode) {
      const dx = playerX - anchorX;
      if (dx > deadzoneHalf) anchorX = playerX - deadzoneHalf;
      if (dx < -deadzoneHalf) anchorX = playerX + deadzoneHalf;
      const targetX = anchorX + facing * lookAheadDist;
      camX += (targetX - camX) * (1 - Math.exp(-5.0 * dt));
    } else {
      anchorX = playerX;
      camX = playerX;
    }

    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      keys.left = true; autoRun = false; btnAuto.classList.remove('active'); e.preventDefault();
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      keys.right = true; autoRun = false; btnAuto.classList.remove('active'); e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  btnPro.addEventListener('click', () => {
    proMode = true; btnPro.classList.add('active-good'); btnNaive.classList.remove('active-good');
  });
  btnNaive.addEventListener('click', () => {
    proMode = false; btnNaive.classList.add('active-good'); btnPro.classList.remove('active-good');
  });
  btnAuto.addEventListener('click', () => {
    autoRun = !autoRun; btnAuto.classList.toggle('active', autoRun);
  });
  optOverlay.addEventListener('change', () => { showOverlay = optOverlay.checked; });
  sliderAhead.addEventListener('input', () => {
    lookAheadDist = Number(sliderAhead.value);
    valAhead.textContent = `${lookAheadDist} px`;
  });
  sliderDead.addEventListener('input', () => {
    deadzoneHalf = Number(sliderDead.value);
    valDead.textContent = `${deadzoneHalf} px`;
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

  requestAnimationFrame(tick);
})();
