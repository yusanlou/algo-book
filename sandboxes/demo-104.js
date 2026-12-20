(() => {
  const canvas = document.getElementById('v104-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnStep = document.getElementById('v104-step');
  const btnRun = document.getElementById('v104-run');
  const btnPreset = document.getElementById('v104-preset');
  const btnClear = document.getElementById('v104-clear');
  const sliderView = document.getElementById('v104-view');
  const valView = document.getElementById('v104-val-view');

  const mStep = document.getElementById('v104-metric-step');
  const mPass = document.getElementById('v104-metric-pass');

  const W = 720, H = 420;
  const RW = 180, RH = 105; // 4x scale
  const STEPS = [64, 32, 16, 8, 4, 2, 1];

  const off = document.createElement('canvas');
  off.width = RW; off.height = RH;
  const octx = off.getContext('2d');
  const imgData = octx.createImageData(RW, RH);
  const data = imgData.data;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Seed mask & JFA ping-pong buffers storing nearest seed (sx, sy) or -1
  const mask = new Uint8Array(RW * RH);
  let sxA = new Int16Array(RW * RH);
  let syA = new Int16Array(RW * RH);
  let sxB = new Int16Array(RW * RH);
  let syB = new Int16Array(RW * RH);

  let passIdx = 0; // 0..7
  let viewMode = 0; // 0=ripples+outline, 1=smooth SDF heatmap, 2=Voronoi color ID
  let drawing = false;
  let lastPt = null;
  let simT = 0;

  const VIEW_NAMES = ['发光结界波纹 + 粗描边', '平滑 SDF 距离热力图', '纯描边 + 种子坐标场'];

  function resetJFAFromMask() {
    for (let y = 0; y < RH; y++) {
      for (let x = 0; x < RW; x++) {
        const i = y * RW + x;
        if (mask[i]) { sxA[i] = x; syA[i] = y; }
        else { sxA[i] = -1; syA[i] = -1; }
      }
    }
    passIdx = 0;
  }

  function runOneJFAPass() {
    if (passIdx >= STEPS.length) return;
    const step = STEPS[passIdx++];
    for (let y = 0; y < RH; y++) {
      for (let x = 0; x < RW; x++) {
        const i = y * RW + x;
        let bestX = sxA[i], bestY = syA[i];
        let bestD = bestX >= 0 ? (bestX - x) ** 2 + (bestY - y) ** 2 : 1e9;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy * step;
          if (ny < 0 || ny >= RH) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx * step;
            if (nx < 0 || nx >= RW) continue;
            const ni = ny * RW + nx;
            const candX = sxA[ni];
            if (candX < 0) continue;
            const candY = syA[ni];
            const d = (candX - x) ** 2 + (candY - y) ** 2;
            if (d < bestD) { bestD = d; bestX = candX; bestY = candY; }
          }
        }
        sxB[i] = bestX;
        syB[i] = bestY;
      }
    }
    // Swap Ping-Pong buffers
    [sxA, sxB] = [sxB, sxA];
    [syA, syB] = [syB, syA];
    updateUI();
  }

  function runAllJFA() {
    resetJFAFromMask();
    while (passIdx < STEPS.length) runOneJFAPass();
  }

  function paintBrush(x, y, rad = 2) {
    const ix = Math.round(x), iy = Math.round(y);
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const nx = ix + dx, ny = iy + dy;
        if (nx >= 0 && nx < RW && ny >= 0 && ny < RH) mask[ny * RW + nx] = 1;
      }
    }
  }

  function drawLineOnMask(x0, y0, x1, y1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      paintBrush(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 2);
    }
  }

  function loadStarPreset() {
    mask.fill(0);
    const cx = RW / 2, cy = RH / 2 + 2;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 34 : 15;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    for (let i = 0; i < 10; i++) {
      const a = pts[i], b = pts[(i + 1) % 10];
      drawLineOnMask(a.x, a.y, b.x, b.y);
    }
    runAllJFA();
  }

  function updateUI() {
    if (passIdx === 0) {
      mStep.textContent = '初始种子 (未扩散)';
    } else if (passIdx < STEPS.length) {
      mStep.textContent = `step = ${STEPS[passIdx - 1]} px`;
    } else {
      mStep.textContent = '已完成 (step = 1)';
    }
    mPass.textContent = `总迭代：${passIdx} / ${STEPS.length} 步`;
    valView.textContent = VIEW_NAMES[viewMode];
  }

  function render() {
    let ptr = 0;
    for (let y = 0; y < RH; y++) {
      for (let x = 0; x < RW; x++) {
        const i = y * RW + x;
        const sx = sxA[i], sy = syA[i];
        if (mask[i]) {
          data[ptr++] = 254; data[ptr++] = 249; data[ptr++] = 195; data[ptr++] = 255;
          continue;
        }
        if (sx < 0) {
          data[ptr++] = 11; data[ptr++] = 17; data[ptr++] = 32; data[ptr++] = 255;
          continue;
        }
        const d = Math.hypot(sx - x, sy - y);
        let r = 11, g = 17, b = 32;
        if (viewMode === 0) {
          // Thick crisp golden-cyan outline + animated magic contour ripples!
          if (d <= 4.5) {
            r = 56; g = 189; b = 248;
          } else {
            const wave = 0.5 + 0.5 * Math.sin(d * 0.72 - simT * 4.2);
            const fade = Math.exp(-d * 0.032);
            r = 12 + fade * (35 + wave * 60);
            g = 22 + fade * (95 + wave * 135);
            b = 45 + fade * (140 + wave * 115);
          }
        } else if (viewMode === 1) {
          const norm = Math.max(0, 1 - d / 55);
          r = 15 + norm * norm * 235;
          g = 20 + norm * 165;
          b = 45 + (1 - norm) * 140;
        } else {
          // Seed UV color map (Voronoi regions)
          r = Math.round((sx / RW) * 235);
          g = Math.round((sy / RH) * 215);
          b = 110 + (d < 5 ? 140 : 0);
        }
        data[ptr++] = r > 255 ? 255 : r;
        data[ptr++] = g > 255 ? 255 : g;
        data[ptr++] = b > 255 ? 255 : b;
        data[ptr++] = 255;
      }
    }
    octx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, W, H);

    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(14, 12, 470, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`⚡ 按住鼠标任意涂鸦！JFA 跳跃洪水进度：${passIdx}/${STEPS.length} 步 (64→32→16→8→4→2→1)`, 22, 29);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;
    render();
    requestAnimationFrame(tick);
  }

  function ptFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * RW,
      y: ((e.clientY - rect.top) / rect.height) * RH
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    lastPt = ptFromEvent(e);
    paintBrush(lastPt.x, lastPt.y, 2);
    runAllJFA();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !lastPt) return;
    const pt = ptFromEvent(e);
    drawLineOnMask(lastPt.x, lastPt.y, pt.x, pt.y);
    lastPt = pt;
    runAllJFA();
  });
  const endDraw = () => { drawing = false; lastPt = null; };
  canvas.addEventListener('pointerup', endDraw);
  canvas.addEventListener('pointercancel', endDraw);

  btnStep.addEventListener('click', () => {
    if (passIdx >= STEPS.length) resetJFAFromMask();
    runOneJFAPass();
  });
  btnRun.addEventListener('click', runAllJFA);
  btnPreset.addEventListener('click', loadStarPreset);
  btnClear.addEventListener('click', () => {
    mask.fill(0);
    resetJFAFromMask();
    updateUI();
  });
  sliderView.addEventListener('input', () => {
    viewMode = Number(sliderView.value);
    updateUI();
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

  loadStarPreset();
  requestAnimationFrame(tick);
})();
