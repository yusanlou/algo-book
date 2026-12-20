(() => {
  const canvas = document.getElementById('v94-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnMoveEnemy = document.getElementById('v94-move-enemy');
  const btnGod = document.getElementById('v94-god');
  const btnReset = document.getElementById('v94-reset');
  const sliderRad = document.getElementById('v94-rad');
  const valRad = document.getElementById('v94-val-rad');

  const mExp = document.getElementById('v94-metric-exp');
  const mVis = document.getElementById('v94-metric-vis');
  const boxIntel = document.getElementById('v94-box-intel');
  const mIntel = document.getElementById('v94-metric-intel');
  const mGhost = document.getElementById('v94-metric-ghost');

  const W = 720, H = 420;
  const COLS = 36, ROWS = 21;
  const CW = W / COLS, CH = H / ROWS;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // 0 = Unexplored (black), 1 = Explored Shroud (grey), 2 = Currently Visible (bright)
  let fog = new Uint8Array(COLS * ROWS);
  let scout = { x: 120, y: 210, tx: 120, ty: 210 };
  let visionRadius = 105;
  let godMode = false;

  // Real enemy buildings + remembered ghost snapshots
  let realBases = [
    { id: 1, x: 310, y: 120, icon: '🏭', name: '敌方兵营' },
    { id: 2, x: 540, y: 290, icon: '🏰', name: '敌方主基地' },
    { id: 3, x: 520, y: 110, icon: '⚡', name: '水晶矿塔' }
  ];
  // Remembered ghost snapshots (id -> { x, y, icon, name, stale })
  let ghosts = new Map();

  function updateFog() {
    // Step 1: Demote 2 -> 1
    for (let i = 0; i < fog.length; i++) {
      if (fog[i] === 2) fog[i] = 1;
    }
    // Step 2: Illuminate visible cells within radius
    const r2 = visionRadius * visionRadius;
    let explored = 0, visible = 0;
    for (let r = 0; r < ROWS; r++) {
      const cy = (r + 0.5) * CH;
      for (let c = 0; c < COLS; c++) {
        const cx = (c + 0.5) * CW;
        const idx = r * COLS + c;
        const d2 = (cx - scout.x) ** 2 + (cy - scout.y) ** 2;
        if (d2 <= r2) fog[idx] = 2;
        if (fog[idx] >= 1) explored++;
        if (fog[idx] === 2) visible++;
      }
    }

    // Step 3: Update Ghost Memory Layer!
    // If a real base is currently visible, refresh its ghost snapshot to real position
    for (const b of realBases) {
      if (Math.hypot(b.x - scout.x, b.y - scout.y) <= visionRadius) {
        ghosts.set(b.id, { x: b.x, y: b.y, icon: b.icon, name: b.name, stale: false });
      }
    }
    // If a ghost snapshot location is currently visible AND the real base is no longer there -> dispel ghost!
    for (const [id, g] of ghosts.entries()) {
      if (Math.hypot(g.x - scout.x, g.y - scout.y) <= visionRadius) {
        const real = realBases.find(b => b.id === id);
        if (!real || Math.hypot(real.x - g.x, real.y - g.y) > 20) {
          ghosts.delete(id);
        }
      }
    }

    // Count stale ghosts
    let staleCount = 0;
    for (const [id, g] of ghosts.entries()) {
      const real = realBases.find(b => b.id === id);
      if (real && Math.hypot(real.x - g.x, real.y - g.y) > 20) staleCount++;
    }

    const total = COLS * ROWS;
    mExp.textContent = `${Math.round((explored / total) * 100)}%`;
    mVis.textContent = `实时视野占比：${Math.round((visible / total) * 100)}%`;
    mGhost.textContent = `记忆幻影：${ghosts.size} 处（过时 ${staleCount}）`;
    if (staleCount > 0) {
      boxIntel.className = 'metric-box bad';
      mIntel.textContent = '⚠️ 迷雾情报已过时！';
    } else {
      boxIntel.className = 'metric-box good';
      mIntel.textContent = '✅ 情报与现实同步';
    }
  }

  function relocateEnemies() {
    // Secretly move any base NOT currently in scout vision!
    let moved = 0;
    for (const b of realBases) {
      if (Math.hypot(b.x - scout.x, b.y - scout.y) > visionRadius + 15) {
        b.x = 180 + Math.random() * 480;
        b.y = 70 + Math.random() * 280;
        // Keep away from current scout vision so it's truly sneaky
        if (Math.hypot(b.x - scout.x, b.y - scout.y) < visionRadius + 25) {
          b.x = scout.x > W / 2 ? 120 : 590;
        }
        moved++;
      }
    }
    if (moved === 0) {
      realBases[0].x = scout.x > W / 2 ? 110 : 600;
      realBases[0].y = scout.y > H / 2 ? 90 : 330;
    }
    updateFog();
  }

  function resetFog() {
    fog.fill(0);
    ghosts.clear();
    scout = { x: 110, y: 210, tx: 110, ty: 210 };
    updateFog();
  }

  function render() {
    // 1. Base terrain map
    ctx.fillStyle = '#182c25';
    ctx.fillRect(0, 0, W, H);
    // Decorative terrain contours & mineral patches
    ctx.strokeStyle = 'rgba(52,211,153,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // 2. Draw Real Enemy Bases (only visible in vision OR god mode)
    for (const b of realBases) {
      const inVis = Math.hypot(b.x - scout.x, b.y - scout.y) <= visionRadius;
      if (inVis || godMode) {
        ctx.save();
        ctx.fillStyle = 'rgba(239,68,68,0.22)';
        ctx.beginPath(); ctx.arc(b.x, b.y, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.icon, b.x, b.y + 8);
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.fillText(b.name + (godMode && !inVis ? ' (真实位置)' : ''), b.x, b.y + 36);
        ctx.restore();
      }
    }

    // 3. Overlay 3-state Fog of War grid (unless godMode dims it)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const st = fog[r * COLS + c];
        if (st === 2) continue;
        if (st === 0) {
          ctx.fillStyle = godMode ? 'rgba(5,10,18,0.52)' : 'rgba(5,10,18,0.96)';
        } else {
          ctx.fillStyle = godMode ? 'rgba(15,23,42,0.25)' : 'rgba(15,23,42,0.68)';
        }
        ctx.fillRect(c * CW, r * CH, CW + 0.6, CH + 0.6);
      }
    }

    // 4. Draw Ghost Memory Snapshots in Shroud (State 1)!
    for (const g of ghosts.values()) {
      const inVis = Math.hypot(g.x - scout.x, g.y - scout.y) <= visionRadius;
      if (!inVis) {
        ctx.save();
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(g.x, g.y, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(g.icon, g.x, g.y + 7);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText(`👻 记忆：${g.name}`, g.x, g.y + 34);
        ctx.restore();
      }
    }

    // 5. Scout unit & crisp glowing vision ring
    ctx.save();
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(scout.x, scout.y, visionRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(scout.x, scout.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👁️', scout.x, scout.y + 4);
    ctx.restore();

    // Top HUD
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(10, 10, 470, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('移动鼠标指挥侦察兵探图：黑=未探索 · 灰=幽灵记忆快照 · 亮=实时视野', 18, 27);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    scout.x += (scout.tx - scout.x) * Math.min(1, dt * 8);
    scout.y += (scout.ty - scout.y) * Math.min(1, dt * 8);
    updateFog();
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    scout.tx = ((e.clientX - rect.left) / rect.width) * W;
    scout.ty = ((e.clientY - rect.top) / rect.height) * H;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    scout.tx = ((e.clientX - rect.left) / rect.width) * W;
    scout.ty = ((e.clientY - rect.top) / rect.height) * H;
  });

  btnMoveEnemy.addEventListener('click', relocateEnemies);
  btnGod.addEventListener('click', () => {
    godMode = !godMode;
    btnGod.classList.toggle('active-good', godMode);
    btnGod.textContent = godMode ? '🙈 关闭上帝视角' : '👁️ 上帝视角偷看真相';
  });
  btnReset.addEventListener('click', resetFog);
  sliderRad.addEventListener('input', () => {
    visionRadius = Number(sliderRad.value);
    valRad.textContent = `${visionRadius} px`;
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

  resetFog();
  requestAnimationFrame(tick);
})();
