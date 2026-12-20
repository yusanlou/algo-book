(() => {
  const $ = (id) => document.getElementById('v32-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420, COLS = 36, ROWS = 21, CELL = 20;

  // Offscreen smooth heat texture (90x52 scaled smoothly with bilinear interpolation!)
  const HW = 90, HH = 52;
  const heatOff = document.createElement('canvas');
  heatOff.width = HW; heatOff.height = HH;
  const heatCtx = heatOff.getContext('2d');
  const heatImg = heatCtx.createImageData(HW, HH);

  let layer = 'score'; // 'score' | 'danger' | 'ally'
  let fearW = 2.2, allyW = 1.0, showPath = true;
  let dragObj = null, isVisible = true, rafId = 0, animT = 0;

  const dangerMap = new Float32Array(COLS * ROWS);
  const allyMap = new Float32Array(COLS * ROWS);
  const lootMap = new Float32Array(COLS * ROWS);
  let entities = [];
  let path = [];
  let safest = { x: 0, y: 0 };
  // Live scouting runner animating along the computed flank path!
  let runnerDist = 0;

  function resetScene() {
    entities = [
      { kind: 'start', x: 75,  y: 215, icon: '🥷', label: '出发点' },
      { kind: 'goal',  x: 645, y: 210, icon: '🏰', label: '敌方大本营' },
      { kind: 'enemy', x: 300, y: 185, icon: '🔫', label: '敌机枪塔A', power: 1.35 },
      { kind: 'enemy', x: 430, y: 270, icon: '🔫', label: '敌机枪塔B', power: 1.25 },
      { kind: 'ally',  x: 215, y: 82,  icon: '🛡️', label: '友军掩护', power: 1.05 },
      { kind: 'loot',  x: 485, y: 92,  icon: '💚', label: '医疗补给', power: 1.15 }
    ];
    runnerDist = 0;
    recompute();
  }

  function evalFieldAt(px, py) {
    let dSum = 0, aSum = 0, lSum = 0;
    for (const e of entities) {
      const d = Math.hypot(px - e.x, py - e.y) / 96;
      const val = (e.power || 1) / (1 + d * d * 2.1);
      if (e.kind === 'enemy' || e.kind === 'decoy') dSum += val;
      else if (e.kind === 'ally') aSum += val;
      else if (e.kind === 'loot') lSum += val;
    }
    return [dSum, aSum, lSum];
  }

  function renderHeatTexture() {
    const data = heatImg.data;
    for (let y = 0; y < HH; y++) {
      const py = (y + 0.5) * (H / HH);
      for (let x = 0; x < HW; x++) {
        const px = (x + 0.5) * (W / HW);
        const [dSum, aSum, lSum] = evalFieldAt(px, py);
        let r = 15, g = 21, b = 30;
        if (layer === 'danger') {
          const t = Math.min(1, dSum * 0.85);
          r = 18 + t * 218; g = 22 + t * 34; b = 32 + t * 24;
        } else if (layer === 'ally') {
          const t = Math.min(1, (aSum + lSum) * 0.78);
          r = 16 + t * 24; g = 28 + t * 175; b = 42 + t * 120;
        } else {
          const sc = allyW * aSum + 1.1 * lSum - fearW * dSum;
          if (sc >= 0) {
            const t = Math.min(1, sc * 0.58);
            r = 16 + t * 22; g = 24 + t * 168; b = 34 + t * 92;
          } else {
            const t = Math.min(1, -sc * 0.42);
            r = 18 + t * 212; g = 22 + t * 30; b = 30 + t * 22;
          }
        }
        const k = (y * HW + x) * 4;
        data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255;
      }
    }
    heatCtx.putImageData(heatImg, 0, 0);
  }

  function recompute() {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const [dSum, aSum, lSum] = evalFieldAt(x * CELL + CELL / 2, y * CELL + CELL / 2);
        const i = y * COLS + x;
        dangerMap[i] = dSum; allyMap[i] = aSum; lootMap[i] = lSum;
      }
    }

    let bestScore = -1e9, bx = 0, by = 0;
    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        const i = y * COLS + x;
        const sc = allyW * allyMap[i] + 1.2 * lootMap[i] - fearW * dangerMap[i];
        if (sc > bestScore) { bestScore = sc; bx = x; by = y; }
      }
    }
    safest = { x: bx, y: by };
    $('metric-safe').textContent = `(${bx}, ${by})`;

    // Weighted Dijkstra avoiding dangerMap
    const start = entities[0], goal = entities[1];
    const sx = Math.max(0, Math.min(COLS - 1, (start.x / CELL) | 0));
    const sy = Math.max(0, Math.min(ROWS - 1, (start.y / CELL) | 0));
    const gx = Math.max(0, Math.min(COLS - 1, (goal.x / CELL) | 0));
    const gy = Math.max(0, Math.min(ROWS - 1, (goal.y / CELL) | 0));

    const cost = new Float32Array(COLS * ROWS).fill(1e9);
    const prev = new Int32Array(COLS * ROWS).fill(-1);
    const vis = new Uint8Array(COLS * ROWS);
    const si = sy * COLS + sx, gi = gy * COLS + gx;
    cost[si] = 0;
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]];

    for (let step = 0; step < COLS * ROWS; step++) {
      let u = -1, best = 1e9;
      for (let i = 0; i < cost.length; i++) {
        if (!vis[i] && cost[i] < best) { best = cost[i]; u = i; }
      }
      if (u === -1 || u === gi) break;
      vis[u] = 1;
      const ux = u % COLS, uy = (u / COLS) | 0;
      for (const [dx, dy, base] of dirs) {
        const nx = ux + dx, ny = uy + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        const v = ny * COLS + nx;
        const w = Math.max(0.25, base * (1 + dangerMap[v] * fearW * 4.8 - allyMap[v] * allyW * 0.55));
        if (cost[u] + w < cost[v]) { cost[v] = cost[u] + w; prev[v] = u; }
      }
    }

    const rev = [];
    let cur = gi, totalDanger = 0;
    while (cur !== -1) {
      rev.push({ x: (cur % COLS) * CELL + CELL / 2, y: ((cur / COLS) | 0) * CELL + CELL / 2 });
      totalDanger += dangerMap[cur];
      cur = prev[cur];
    }
    path = rev.reverse();
    const avgD = path.length ? totalDanger / path.length : 0;
    $('metric-risk').textContent = avgD < 0.28 ? '极低（安全绕后）' : (avgD < 0.55 ? '中等风险' : '高危硬冲！');

    renderHeatTexture();
  }

  function draw() {
    animT += 0.03;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(heatOff, 0, 0, W, H);

    // Subtle tactical radar grid overlay
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Animated threat radar rings around enemy turrets & decoys
    for (const e of entities) {
      if (e.kind === 'enemy' || e.kind === 'decoy') {
        const sweep = animT * (e.kind === 'enemy' ? 1.4 : 2.6);
        ctx.save();
        ctx.strokeStyle = e.kind === 'enemy' ? 'rgba(248,113,113,0.45)' : 'rgba(251,146,60,0.6)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(e.x, e.y, 92, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // Rotating radar cone
        ctx.fillStyle = e.kind === 'enemy' ? 'rgba(239,68,68,0.14)' : 'rgba(251,146,60,0.16)';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, 92, sweep, sweep + 0.65);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (e.kind === 'ally') {
        ctx.strokeStyle = 'rgba(56,189,248,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, 75, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Safest point pulsing shield target
    const sx = safest.x * CELL + CELL / 2, sy = safest.y * CELL + CELL / 2;
    ctx.save();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(sx, sy, 15 + Math.sin(animT * 3) * 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 10.5px sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('最安全掩体', sx, sy - 20);
    ctx.restore();

    // Optimal flank path + animated moving assassin runner!
    if (showPath && path.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -animT * 36;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Animated live scout running along the path
      runnerDist = (runnerDist + 0.14) % Math.max(1, path.length - 1);
      const idx0 = Math.floor(runnerDist);
      const frac = runnerDist - idx0;
      const p0 = path[idx0], p1 = path[Math.min(path.length - 1, idx0 + 1)];
      const rx = p0.x + (p1.x - p0.x) * frac;
      const ry = p0.y + (p1.y - p0.y) * frac;
      ctx.save();
      ctx.beginPath(); ctx.arc(rx, ry, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a'; ctx.fill();
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }

    // Entities with crisp drop shadow & drag highlight
    for (const e of entities) {
      ctx.save();
      ctx.beginPath(); ctx.arc(e.x, e.y, 20, 0, Math.PI * 2);
      ctx.fillStyle = e.kind === 'enemy' ? '#7f1d1d'
        : (e.kind === 'decoy' ? '#9a3412' : (e.kind === 'ally' ? '#1e3a5f' : '#1e293b'));
      ctx.fill();
      ctx.strokeStyle = dragObj === e ? '#facc15' : '#ffffff';
      ctx.lineWidth = dragObj === e ? 3 : 2;
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(e.icon, e.x, e.y);
      ctx.fillStyle = '#f1f5f9'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(e.label, e.x, e.y + 30);
      ctx.restore();
    }

    // Top-left Legend HUD
    ctx.fillStyle = 'rgba(15, 20, 28, 0.84)';
    ctx.beginPath(); ctx.roundRect(10, 10, 316, 28, 8); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('🔴 红=敌军火力  🟢 绿=安全掩护  🟡 金线=实时绕后路线', 20, 24);
  }

  function loop() {
    draw();
    if (isVisible) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !rafId) rafId = requestAnimationFrame(loop); }

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = getPos(e);
    for (const ent of entities) {
      if (Math.hypot(p.x - ent.x, p.y - ent.y) <= 25) {
        dragObj = ent;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
        break;
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragObj) return;
    const p = getPos(e);
    dragObj.x = Math.max(24, Math.min(W - 24, p.x));
    dragObj.y = Math.max(44, Math.min(H - 28, p.y));
    recompute();
  });
  canvas.addEventListener('pointerup', () => { dragObj = null; canvas.style.cursor = 'grab'; });

  const setLayer = (l) => {
    layer = l;
    $('layer-score').className = 'btn' + (l === 'score' ? ' active-good' : '');
    $('layer-danger').className = 'btn' + (l === 'danger' ? ' active-bad' : '');
    $('layer-ally').className = 'btn' + (l === 'ally' ? ' active' : '');
    renderHeatTexture();
  };
  $('layer-score').onclick = () => setLayer('score');
  $('layer-danger').onclick = () => setLayer('danger');
  $('layer-ally').onclick = () => setLayer('ally');
  $('add-decoy').onclick = () => {
    entities.push({ kind: 'decoy', x: 160 + Math.random() * 400, y: 70 + Math.random() * 270, icon: '🪆', label: '假人诱饵', power: 1.45 });
    recompute();
  };
  $('reset').onclick = resetScene;
  $('fear').oninput = (e) => { fearW = +e.target.value; $('val-fear').textContent = fearW.toFixed(1); recompute(); };
  $('ally').oninput = (e) => { allyW = +e.target.value; $('val-ally').textContent = allyW.toFixed(1); recompute(); };
  $('opt-path').onchange = (e) => { showPath = e.target.checked; };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      isVisible = es[0].isIntersecting;
      if (isVisible) ensureLoop();
    }, { threshold: 0.05 }).observe(canvas);
  }
  resetScene();
  ensureLoop();
})();
