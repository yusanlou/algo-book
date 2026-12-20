(() => {
  const $ = (id) => document.getElementById('v31-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420, COLS = 36, ROWS = 21, CELL = 20;

  const walls = new Uint8Array(COLS * ROWS);
  const dist = new Float32Array(COLS * ROWS);
  const fx = new Float32Array(COLS * ROWS);
  const fy = new Float32Array(COLS * ROWS);

  // Spatial hash for crisp, smooth unit-unit separation (prevents clumping!)
  const buckets = Array.from({ length: COLS * ROWS }, () => []);

  let mode = 'chase'; // 'chase' | 'flee'
  let tool = 'goal';
  let goalX = 29, goalY = 10;
  let showArrows = true, showHeat = true;
  let paused = false, isVisible = true, rafId = 0;
  let pointerDown = false;
  let animTime = 0;
  const ripples = [];

  const units = Array.from({ length: 260 }, () => ({
    x: 24 + Math.random() * 210,
    y: 24 + Math.random() * (H - 48),
    vx: 0, vy: 0,
    angle: 0,
    px: 0, py: 0,
    speedMul: 0.88 + Math.random() * 0.26
  }));
  units.forEach((u) => { u.px = u.x; u.py = u.y; });

  function idx(x, y) { return y * COLS + x; }

  function initWalls() {
    walls.fill(0);
    // Clean tactical fortress corridors with choke points
    for (let y = 2; y < 17; y++) walls[idx(12, y)] = 1;
    walls[idx(12, 8)] = 0; walls[idx(12, 9)] = 0; walls[idx(12, 10)] = 0;
    for (let y = 4; y < 19; y++) walls[idx(22, y)] = 1;
    walls[idx(22, 13)] = 0; walls[idx(22, 14)] = 0;
    for (let x = 13; x <= 19; x++) walls[idx(x, 16)] = 1;
    for (let x = 15; x <= 21; x++) walls[idx(x, 5)] = 1;
  }

  function computeField() {
    const t0 = performance.now();
    dist.fill(1e9);
    const q = new Int32Array(COLS * ROWS * 2);
    let head = 0, tail = 0;

    if (!walls[idx(goalX, goalY)]) {
      dist[idx(goalX, goalY)] = 0;
      q[tail++] = goalX; q[tail++] = goalY;
    }

    const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      const cx = q[head++], cy = q[head++];
      const cd = dist[idx(cx, cy)] + 1;
      for (const [dx, dy] of dirs4) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
        const ni = idx(nx, ny);
        if (walls[ni] || dist[ni] <= cd) continue;
        dist[ni] = cd;
        q[tail++] = nx; q[tail++] = ny;
      }
    }

    if (mode === 'flee') {
      for (let i = 0; i < dist.length; i++) {
        if (dist[i] < 1e8) dist[i] *= -1.2;
      }
      // Brogue Dijkstra Map relaxation pass: escapes dead-ends cleanly!
      for (let iter = 0; iter < 24; iter++) {
        let changed = false;
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            const i = idx(x, y);
            if (walls[i] || dist[i] > 1e8) continue;
            let best = dist[i];
            for (const [dx, dy] of dirs4) {
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
              const ni = idx(nx, ny);
              if (!walls[ni] && dist[ni] + 1 < best) best = dist[ni] + 1;
            }
            if (best < dist[i] - 1e-4) { dist[i] = best; changed = true; }
          }
        }
        if (!changed) break;
      }
    }

    const dirs8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        if (walls[i] || dist[i] > 1e8) { fx[i] = 0; fy[i] = 0; continue; }
        let bestD = dist[i], bx = 0, by = 0;
        for (const [dx, dy] of dirs8) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
          if (walls[idx(nx, ny)]) continue;
          // No corner cutting through diagonal walls
          if (dx !== 0 && dy !== 0 && (walls[idx(x + dx, y)] || walls[idx(x, y + dy)])) continue;
          const nd = dist[idx(nx, ny)];
          if (nd < bestD) { bestD = nd; bx = dx; by = dy; }
        }
        const len = Math.hypot(bx, by) || 1;
        fx[i] = bx / len;
        fy[i] = by / len;
      }
    }
    $('metric-ms').textContent = (performance.now() - t0).toFixed(2) + ' ms';
  }

  function stepUnits() {
    for (let i = 0; i < buckets.length; i++) buckets[i].length = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const gx = Math.max(0, Math.min(COLS - 1, (u.x / CELL) | 0));
      const gy = Math.max(0, Math.min(ROWS - 1, (u.y / CELL) | 0));
      buckets[idx(gx, gy)].push(i);
    }

    const gcx = goalX * CELL + CELL / 2, gcy = goalY * CELL + CELL / 2;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.px = u.x; u.py = u.y;
      const gx = Math.max(0, Math.min(COLS - 1, (u.x / CELL) | 0));
      const gy = Math.max(0, Math.min(ROWS - 1, (u.y / CELL) | 0));
      const gi = idx(gx, gy);
      const speed = 2.55 * u.speedMul;

      let tx = fx[gi] * speed, ty = fy[gi] * speed;
      // Smooth arrival near goal in chase mode
      if (mode === 'chase') {
        const dg = Math.hypot(gcx - u.x, gcy - u.y);
        if (dg < 26) { tx *= dg / 26; ty *= dg / 26; }
      }

      // Local spatial separation (checks 3x3 cell neighborhood)
      let sx = 0, sy = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = gy + oy;
        if (ny < 0 || ny >= ROWS) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = gx + ox;
          if (nx < 0 || nx >= COLS) continue;
          const b = buckets[idx(nx, ny)];
          for (let k = 0; k < b.length; k++) {
            const j = b[k];
            if (j === i) continue;
            const o = units[j];
            const dx = u.x - o.x, dy = u.y - o.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.01 && d2 < 110) {
              const d = Math.sqrt(d2);
              const push = (10.5 - d) / 10.5;
              sx += (dx / d) * push * 0.85;
              sy += (dy / d) * push * 0.85;
            }
          }
        }
      }

      u.vx += (tx + sx - u.vx) * 0.22;
      u.vy += (ty + sy - u.vy) * 0.22;
      const vLen = Math.hypot(u.vx, u.vy);
      if (vLen > 3.4) { u.vx = (u.vx / vLen) * 3.4; u.vy = (u.vy / vLen) * 3.4; }
      if (vLen > 0.25) u.angle = Math.atan2(u.vy, u.vx);

      const nx = Math.max(8, Math.min(W - 8, u.x + u.vx));
      const ny = Math.max(8, Math.min(H - 8, u.y + u.vy));
      if (!walls[idx((nx / CELL) | 0, (u.y / CELL) | 0)]) u.x = nx; else u.vx *= -0.35;
      if (!walls[idx((u.x / CELL) | 0, (ny / CELL) | 0)]) u.y = ny; else u.vy *= -0.35;
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].r += 2.6;
      ripples[i].a -= 0.03;
      if (ripples[i].a <= 0) ripples.splice(i, 1);
    }
  }

  function draw() {
    animTime += 0.05;
    ctx.fillStyle = '#0f141c';
    ctx.fillRect(0, 0, W, H);

    let minD = 1e9, maxD = -1e9;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < 1e8) {
        if (dist[i] < minD) minD = dist[i];
        if (dist[i] > maxD) maxD = dist[i];
      }
    }
    const span = Math.max(1, maxD - minD);

    // Draw heat map + crisp arrowheads + beveled walls
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        const px = x * CELL, py = y * CELL;
        if (walls[i]) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 1, py + 1, CELL - 2, 3);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 1, py + CELL - 3, CELL - 2, 2);
          continue;
        }
        if (showHeat && dist[i] < 1e8) {
          const t = (dist[i] - minD) / span;
          const hue = mode === 'chase' ? 42 + t * 182 : 8 + t * 195;
          const light = 42 - t * 24;
          ctx.fillStyle = `hsla(${hue}, 72%, ${light}%, 0.48)`;
          ctx.fillRect(px, py, CELL, CELL);
        }
        // Subtle grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        if (showArrows && (fx[i] !== 0 || fy[i] !== 0)) {
          const cx = px + CELL / 2, cy = py + CELL / 2;
          const ax = fx[i], ay = fy[i];
          const tipX = cx + ax * 6.5, tipY = cy + ay * 6.5;
          const tailX = cx - ax * 5.5, tailY = cy - ay * 5.5;
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          // Real crisp arrowhead!
          const pxv = -ay * 3.1, pyv = ax * 3.1;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(tipX - ax * 4.2 + pxv, tipY - ay * 4.2 + pyv);
          ctx.lineTo(tipX - ax * 4.2 - pxv, tipY - ay * 4.2 - pyv);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Ripples on goal change
    for (const rp of ripples) {
      ctx.strokeStyle = mode === 'chase'
        ? `rgba(250, 204, 21, ${rp.a})`
        : `rgba(248, 113, 113, ${rp.a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pulsing goal / torch beacon
    const gcx = goalX * CELL + CELL / 2, gcy = goalY * CELL + CELL / 2;
    const pulse = 15 + Math.sin(animTime * 2.2) * 3.5;
    const grad = ctx.createRadialGradient(gcx, gcy, 3, gcx, gcy, pulse + 12);
    if (mode === 'chase') {
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
      grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.35)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    } else {
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.95)');
      grad.addColorStop(0.5, 'rgba(251, 146, 60, 0.38)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(gcx, gcy, pulse + 12, 0, Math.PI * 2); ctx.fill();

    ctx.beginPath();
    ctx.arc(gcx, gcy, 10, 0, Math.PI * 2);
    ctx.fillStyle = mode === 'chase' ? '#facc15' : '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

    // Directional units with motion trails
    const bodyCol = mode === 'chase' ? '#4ade80' : '#fb923c';
    const trailCol = mode === 'chase' ? 'rgba(74,222,128,0.26)' : 'rgba(251,146,60,0.32)';
    ctx.strokeStyle = trailCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const u of units) {
      ctx.moveTo(u.px - u.vx * 1.4, u.py - u.vy * 1.4);
      ctx.lineTo(u.x, u.y);
    }
    ctx.stroke();

    ctx.fillStyle = bodyCol;
    for (const u of units) {
      const ca = Math.cos(u.angle), sa = Math.sin(u.angle);
      ctx.beginPath();
      ctx.moveTo(u.x + ca * 5.2, u.y + sa * 5.2);
      ctx.lineTo(u.x - ca * 3.4 - sa * 2.8, u.y - sa * 3.4 + ca * 2.8);
      ctx.lineTo(u.x - ca * 3.4 + sa * 2.8, u.y - sa * 3.4 - ca * 2.8);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp HUD banner
    ctx.fillStyle = mode === 'chase' ? 'rgba(27, 127, 86, 0.9)' : 'rgba(201, 59, 59, 0.9)';
    ctx.beginPath(); ctx.roundRect(10, 10, 278, 28, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(
      mode === 'chase'
        ? '🎯 追击流场 · 260 单位 O(1) 查表跟箭头'
        : '🔥 逃生流场 (× -1.2) · 自动绕开死胡同逃命',
      20, 24
    );
  }

  function loop() {
    if (!paused) stepUnits();
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) rafId = requestAnimationFrame(loop); }

  function handlePointer(e) {
    const r = canvas.getBoundingClientRect();
    const gx = Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - r.left) / r.width) * COLS)));
    const gy = Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - r.top) / r.height) * ROWS)));
    if (tool === 'goal') {
      if (!walls[idx(gx, gy)]) {
        goalX = gx; goalY = gy;
        ripples.push({ x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2, r: 8, a: 0.9 });
        computeField();
      }
    } else if (tool === 'wall') {
      if (gx !== goalX || gy !== goalY) { walls[idx(gx, gy)] = 1; computeField(); }
    } else {
      walls[idx(gx, gy)] = 0; computeField();
    }
    if (paused) draw();
  }

  canvas.addEventListener('pointerdown', (e) => { pointerDown = true; canvas.setPointerCapture(e.pointerId); handlePointer(e); });
  canvas.addEventListener('pointermove', (e) => { if (pointerDown) handlePointer(e); });
  canvas.addEventListener('pointerup', () => { pointerDown = false; });

  $('mode-chase').onclick = () => {
    mode = 'chase';
    $('mode-chase').className = 'btn active-good';
    $('mode-flee').className = 'btn';
    ripples.push({ x: goalX * CELL + CELL / 2, y: goalY * CELL + CELL / 2, r: 8, a: 0.95 });
    computeField(); draw();
  };
  $('mode-flee').onclick = () => {
    mode = 'flee';
    $('mode-flee').className = 'btn active-bad';
    $('mode-chase').className = 'btn';
    ripples.push({ x: goalX * CELL + CELL / 2, y: goalY * CELL + CELL / 2, r: 8, a: 0.95 });
    computeField(); draw();
  };
  document.querySelectorAll('[data-v31-tool]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-v31-tool]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      tool = b.dataset.v31Tool;
    };
  });
  $('opt-arrows').onchange = (e) => { showArrows = e.target.checked; draw(); };
  $('opt-heat').onchange = (e) => { showHeat = e.target.checked; draw(); };
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    ensureLoop();
  };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      isVisible = es[0].isIntersecting;
      if (isVisible) ensureLoop();
    }, { threshold: 0.05 }).observe(canvas);
  }

  initWalls();
  computeField();
  draw();
  ensureLoop();
})();
