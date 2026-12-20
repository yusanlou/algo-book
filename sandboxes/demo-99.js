(() => {
  const canvas = document.getElementById('v99-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnAuto = document.getElementById('v99-auto');
  const btnSpawn = document.getElementById('v99-spawn');
  const btnClear = document.getElementById('v99-clear');

  const mArea = document.getElementById('v99-metric-area');
  const mPct = document.getElementById('v99-metric-pct');
  const mCaught = document.getElementById('v99-metric-caught');
  const mTotal = document.getElementById('v99-metric-total');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let enemies = [];
  let drawing = false;
  let path = [];
  let closedPolys = []; // { pts, area, caught, life, maxLife }
  let sparks = [];
  let totalScore = 0;

  function spawnEnemies(n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 55;
      enemies.push({
        x: 60 + Math.random() * (W - 120),
        y: 60 + Math.random() * (H - 120),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 8
      });
    }
  }

  // Shoelace Formula: exact area of any simple polygon in O(N)
  function shoelaceArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum) * 0.5;
  }

  // Even-Odd Ray-Casting Point-in-Polygon
  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function closeAndDetonate(pts) {
    if (pts.length < 4) return;
    const area = shoelaceArea(pts);
    if (area < 400) return;

    let caught = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (pointInPoly(e.x, e.y, pts)) {
        caught++;
        for (let k = 0; k < 10; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 50 + Math.random() * 140;
          sparks.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.65, maxLife: 0.65, col: '#fde047' });
        }
        enemies.splice(i, 1);
      }
    }

    const pct = (area / (W * H)) * 100;
    const ptsEarned = Math.round(caught * 120 + area / 180);
    totalScore += ptsEarned;

    closedPolys.push({ pts: pts.slice(), area, caught, life: 1.6, maxLife: 1.6 });
    mArea.textContent = `${Math.round(area).toLocaleString()} px²`;
    mPct.textContent = `占战场面积：${pct.toFixed(1)}%`;
    mCaught.textContent = `${caught} 只怪`;
    mTotal.textContent = `累计吞并积分：${totalScore.toLocaleString()}`;

    if (enemies.length < 5) spawnEnemies(10);
  }

  function autoLasso() {
    if (enemies.length === 0) spawnEnemies(12);
    // Find densest cluster center around first enemy
    const target = enemies[Math.floor(Math.random() * enemies.length)];
    const cx = Math.max(110, Math.min(W - 110, target.x));
    const cy = Math.max(100, Math.min(H - 100, target.y));
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rad = 85 + Math.sin(i * 2.5) * 18;
      pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad });
    }
    closeAndDetonate(pts);
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Recently detonated polygons
    for (const poly of closedPolys) {
      const alpha = Math.max(0, poly.life / poly.maxLife);
      ctx.save();
      ctx.fillStyle = poly.caught > 0 ? `rgba(52,211,153,${alpha * 0.28})` : `rgba(56,189,248,${alpha * 0.2})`;
      ctx.strokeStyle = poly.caught > 0 ? `rgba(52,211,153,${alpha})` : `rgba(56,189,248,${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      poly.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Centroid area label
      let cx = 0, cy = 0;
      for (const p of poly.pts) { cx += p.x; cy += p.y; }
      cx /= poly.pts.length; cy /= poly.pts.length;
      ctx.fillStyle = `rgba(254,240,138,${alpha})`;
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`面积 ${Math.round(poly.area)} px² · 💥 捕获 ${poly.caught} 只！`, cx, cy);
      ctx.restore();
    }

    // Wandering enemy orbs
    for (const e of enemies) {
      ctx.save();
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(e.x - 2.5, e.y - 2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Active player lasso trail
    if (path.length > 1) {
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      // Dashed closing preview line back to start
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(250,204,21,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(path[path.length - 1].x, path[path.length - 1].y);
      ctx.lineTo(path[0].x, path[0].y);
      ctx.stroke();
      ctx.restore();
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('✨ 按住鼠标画一圈把红球怪物框住！松手用鞋带公式算面积 + 射线法引爆圈内目标！', 16, 24);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    for (const e of enemies) {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.x < 24 || e.x > W - 24) e.vx *= -1;
      if (e.y < 36 || e.y > H - 24) e.vy *= -1;
    }
    for (let i = closedPolys.length - 1; i >= 0; i--) {
      closedPolys[i].life -= dt;
      if (closedPolys[i].life <= 0) closedPolys.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    render();
    requestAnimationFrame(tick);
  }

  function ptFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    path = [ptFromEvent(e)];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const pt = ptFromEvent(e);
    const last = path[path.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 8) {
      path.push(pt);
    }
  });
  const endLasso = () => {
    if (!drawing) return;
    drawing = false;
    closeAndDetonate(path);
    path = [];
  };
  canvas.addEventListener('pointerup', endLasso);
  canvas.addEventListener('pointercancel', endLasso);

  btnAuto.addEventListener('click', autoLasso);
  btnSpawn.addEventListener('click', () => spawnEnemies(12));
  btnClear.addEventListener('click', () => {
    enemies = []; closedPolys = []; totalScore = 0;
    spawnEnemies(12);
    mArea.textContent = '0 px²'; mPct.textContent = '占战场面积：0.0%';
    mCaught.textContent = '0 只怪'; mTotal.textContent = '累计吞并积分：0';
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

  spawnEnemies(14);
  requestAnimationFrame(tick);
})();
