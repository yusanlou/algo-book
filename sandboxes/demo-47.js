(() => {
  const $ = (id) => document.getElementById('v47-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  let pts = [];
  let lut = [];
  let totalLen = 1;
  let showTicks = true, showDecast = false;
  let speedMul = 1.0, paused = false, isVisible = true, rafId = 0;
  let dragIdx = -1;

  // Two synchronized racers: Red uses naive t, Green uses arc-length LUT!
  let paramT = 0;
  let prevRed = null, prevGreen = null;
  let redSpd = 0, greenSpd = 0;

  function bezier(t) {
    const u = 1 - t;
    const b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
    return {
      x: b0 * pts[0].x + b1 * pts[1].x + b2 * pts[2].x + b3 * pts[3].x,
      y: b0 * pts[0].y + b1 * pts[1].y + b2 * pts[2].y + b3 * pts[3].y
    };
  }

  function bezierTangent(t) {
    const u = 1 - t;
    const dx = 3 * u * u * (pts[1].x - pts[0].x) + 6 * u * t * (pts[2].x - pts[1].x) + 3 * t * t * (pts[3].x - pts[2].x);
    const dy = 3 * u * u * (pts[1].y - pts[0].y) + 6 * u * t * (pts[2].y - pts[1].y) + 3 * t * t * (pts[3].y - pts[2].y);
    return Math.atan2(dy, dx);
  }

  function buildLUT() {
    const N = 160;
    lut = new Float32Array(N + 1);
    let prev = bezier(0), acc = 0;
    lut[0] = 0;
    for (let i = 1; i <= N; i++) {
      const p = bezier(i / N);
      acc += Math.hypot(p.x - prev.x, p.y - prev.y);
      lut[i] = acc;
      prev = p;
    }
    totalLen = Math.max(1, acc);
  }

  function tFromArcFrac(frac) {
    const target = frac * totalLen;
    const N = lut.length - 1;
    let lo = 0, hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lut[mid] < target) lo = mid + 1; else hi = mid;
    }
    const i = Math.max(1, lo);
    const seg = lut[i] - lut[i - 1] || 1;
    const alpha = (target - lut[i - 1]) / seg;
    return ((i - 1) + alpha) / N;
  }

  function loadPreset(kind) {
    if (kind === 's') {
      pts = [{ x: 75, y: 270 }, { x: 650, y: 55 }, { x: 70, y: 365 }, { x: 645, y: 155 }];
    } else if (kind === 'loop') {
      pts = [{ x: 95, y: 315 }, { x: 640, y: 30 }, { x: 80, y: 30 }, { x: 625, y: 315 }];
    } else {
      pts = [{ x: 85, y: 310 }, { x: 220, y: 65 }, { x: 500, y: 65 }, { x: 635, y: 310 }];
    }
    ['preset-s', 'preset-loop', 'preset-arch'].forEach((id) => {
      $(id).className = 'btn' + (id.endsWith(kind) ? ' active-good' : '');
    });
    buildLUT();
    prevRed = null; prevGreen = null;
    draw();
  }

  let lastT = performance.now();
  function step(dt) {
    paramT = (paramT + dt * 0.22 * speedMul) % 1;
    const pRed = bezier(paramT);
    const tGreen = tFromArcFrac(paramT);
    const pGreen = bezier(tGreen);

    if (prevRed && dt > 0.001) {
      const dR = Math.hypot(pRed.x - prevRed.x, pRed.y - prevRed.y);
      const dG = Math.hypot(pGreen.x - prevGreen.x, pGreen.y - prevGreen.y);
      if (dR < 150) redSpd = redSpd * 0.78 + (dR / dt) * 0.22;
      if (dG < 150) greenSpd = greenSpd * 0.78 + (dG / dt) * 0.22;
    }
    prevRed = pRed; prevGreen = pGreen;

    $('metric-vred').textContent = `${Math.round(redSpd)} px/s`;
    $('metric-vgreen').textContent = `${Math.round(greenSpd)} px/s`;
  }

  function drawCar(pos, ang, col, label) {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -8, 28, 16, 5);
    ctx.fill(); ctx.stroke();
    // Headlight
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(10, -5, 4, 3);
    ctx.fillRect(10, 2, 4, 3);
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, pos.x, pos.y - 16);
  }

  function draw() {
    ctx.fillStyle = '#101620'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Control polygon handles
    ctx.save();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
    ctx.moveTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
    ctx.restore();

    // Main glowing curve track
    ctx.save();
    ctx.strokeStyle = 'rgba(56,189,248,0.22)'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = bezier(i / 120);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();

    // Ticks comparison: uniform t (red dots clump!) vs uniform arc-length (green dots evenly spaced!)
    if (showTicks) {
      for (let i = 1; i < 20; i++) {
        const f = i / 20;
        const pr = bezier(f);
        ctx.fillStyle = '#f87171';
        ctx.beginPath(); ctx.arc(pr.x, pr.y - 7, 3.3, 0, Math.PI * 2); ctx.fill();

        const pg = bezier(tFromArcFrac(f));
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.arc(pg.x, pg.y + 7, 3.3, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Optional De Casteljau recursive interpolation visualization
    if (showDecast) {
      const lerpP = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      const q0 = lerpP(pts[0], pts[1], paramT);
      const q1 = lerpP(pts[1], pts[2], paramT);
      const q2 = lerpP(pts[2], pts[3], paramT);
      const r0 = lerpP(q0, q1, paramT);
      const r1 = lerpP(q1, q2, paramT);
      ctx.strokeStyle = 'rgba(250,204,21,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,114,182,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(r1.x, r1.y); ctx.stroke();
    }

    // Draw both racers!
    const pRed = bezier(paramT);
    const aRed = bezierTangent(paramT);
    const tGreen = tFromArcFrac(paramT);
    const pGreen = bezier(tGreen);
    const aGreen = bezierTangent(tGreen);

    drawCar({ x: pRed.x, y: pRed.y - 10 }, aRed, '#ef4444', '🔴 朴素 t 车');
    drawCar({ x: pGreen.x, y: pGreen.y + 10 }, aGreen, '#10b981', '🟢 匀速弧长车');

    // Draggable control points P0..P3
    const pCols = ['#38bdf8', '#f59e0b', '#f59e0b', '#38bdf8'];
    pts.forEach((p, i) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = pCols[i]; ctx.fill();
      ctx.strokeStyle = dragIdx === i ? '#fef08a' : '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('P' + i, p.x, p.y);
    });

    // Top-left HUD
    ctx.fillStyle = 'rgba(15,20,28,0.86)';
    ctx.beginPath(); ctx.roundRect(10, 10, 344, 28, 8); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('🔴 红车=直接按 t 走(忽快忽慢)  🟢 绿车=弧长查表(绝对匀速)', 20, 24);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!paused) step(dt);
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) { lastT = performance.now(); rafId = requestAnimationFrame(loop); } }

  function posOf(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = posOf(e);
    for (let i = 0; i < 4; i++) {
      if (Math.hypot(p.x - pts[i].x, p.y - pts[i].y) <= 18) {
        dragIdx = i; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; break;
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragIdx < 0) return;
    const p = posOf(e);
    pts[dragIdx].x = Math.max(22, Math.min(W - 22, p.x));
    pts[dragIdx].y = Math.max(44, Math.min(H - 22, p.y));
    buildLUT();
    if (paused) draw();
  });
  canvas.addEventListener('pointerup', () => { dragIdx = -1; canvas.style.cursor = 'grab'; });

  $('preset-s').onclick = () => loadPreset('s');
  $('preset-loop').onclick = () => loadPreset('loop');
  $('preset-arch').onclick = () => loadPreset('arch');
  $('spd').oninput = (e) => { speedMul = +e.target.value; $('val-spd').textContent = speedMul.toFixed(1) + '×'; };
  $('opt-ticks').onchange = (e) => { showTicks = e.target.checked; draw(); };
  $('opt-decast').onchange = (e) => { showDecast = e.target.checked; draw(); };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  loadPreset('s');
  ensureLoop();
})();
