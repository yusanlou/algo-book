(() => {
  const canvas = document.getElementById('v106-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnBurn = document.getElementById('v106-burn');
  const btnSummon = document.getElementById('v106-summon');
  const btnTheme = document.getElementById('v106-theme');
  const sliderT = document.getElementById('v106-t');
  const valT = document.getElementById('v106-val-t');
  const sliderEdge = document.getElementById('v106-edge');
  const valEdge = document.getElementById('v106-val-edge');

  const mT = document.getElementById('v106-metric-t');
  const mRem = document.getElementById('v106-metric-rem');
  const mEdge = document.getElementById('v106-metric-edge');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Pre-bake a crisp 160x160 FBM noise map + Knight Shield emblem RGBA buffer
  const S = 160;
  const noiseMap = new Float32Array(S * S);
  const baseRGBA = new Uint8ClampedArray(S * S * 4);

  function hash(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function buildMaps() {
    // 1. Noise map normalized to [0..1]
    let minN = 9, maxN = -9;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = x / S * 5.2, v = y / S * 5.2;
        const n = 0.55 * vnoise(u, v) + 0.30 * vnoise(u * 2.1 + 7, v * 2.1 + 3) + 0.15 * vnoise(u * 4.3, v * 4.3);
        noiseMap[y * S + x] = n;
        if (n < minN) minN = n;
        if (n > maxN) maxN = n;
      }
    }
    for (let i = 0; i < S * S; i++) noiseMap[i] = (noiseMap[i] - minN) / (maxN - minN);

    // 2. Render ornate Paladin Crest Shield into an offscreen canvas to read pixels
    const tmp = document.createElement('canvas');
    tmp.width = S; tmp.height = S;
    const tctx = tmp.getContext('2d');
    tctx.clearRect(0, 0, S, S);
    // Shield shape
    tctx.beginPath();
    tctx.moveTo(80, 12);
    tctx.lineTo(140, 32);
    tctx.quadraticCurveTo(142, 108, 80, 148);
    tctx.quadraticCurveTo(18, 108, 20, 32);
    tctx.closePath();
    const grad = tctx.createLinearGradient(20, 12, 140, 148);
    grad.addColorStop(0, '#3b82f6');
    grad.addColorStop(0.5, '#1e3a8a');
    grad.addColorStop(1, '#1e1b4b');
    tctx.fillStyle = grad;
    tctx.fill();
    tctx.lineWidth = 7;
    tctx.strokeStyle = '#cbd5e1';
    tctx.stroke();

    // Golden Cross & Star Emblem
    tctx.fillStyle = '#facc15';
    tctx.fillRect(72, 34, 16, 86);
    tctx.fillRect(42, 62, 76, 16);
    tctx.fillStyle = '#fef08a';
    tctx.beginPath(); tctx.arc(80, 70, 14, 0, Math.PI * 2); tctx.fill();

    baseRGBA.set(tctx.getImageData(0, 0, S, S).data);
  }
  buildMaps();

  const outCanvas = document.createElement('canvas');
  outCanvas.width = S; outCanvas.height = S;
  const octx = outCanvas.getContext('2d');
  const outImg = octx.createImageData(S, S);

  const noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = S; noiseCanvas.height = S;
  const nctx = noiseCanvas.getContext('2d');
  const noiseImg = nctx.createImageData(S, S);

  const THEMES = [
    { name: '烈焰余烬', hot: [255, 240, 130], edge: [255, 92, 18], ember: '#fb923c' },
    { name: '星尘传送', hot: [224, 242, 254], edge: [56, 189, 248], ember: '#38bdf8' },
    { name: '深渊毒焰', hot: [217, 249, 157], edge: [34, 197, 94], ember: '#4ade80' }
  ];

  let threshold = 0.35;
  let edgeWidth = 0.08;
  let themeIdx = 0;
  let animDir = 0; // 1 = burn, -1 = summon, 0 = manual
  let embers = [];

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
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, W, H);

    const th = THEMES[themeIdx];
    const tMapped = -edgeWidth + threshold * (1 + edgeWidth * 2);
    const od = outImg.data;
    const nd = noiseImg.data;
    let solidTotal = 0, solidAlive = 0;

    for (let i = 0; i < S * S; i++) {
      const p = i * 4;
      const n = noiseMap[i];
      const a = baseRGBA[p + 3];

      // Right-hand Noise Map preview: highlight threshold band in fiery color!
      const gray = Math.round(n * 225);
      if (n < tMapped) {
        nd[p] = 18; nd[p + 1] = 24; nd[p + 2] = 38; nd[p + 3] = 255;
      } else if (n < tMapped + edgeWidth) {
        nd[p] = th.edge[0]; nd[p + 1] = th.edge[1]; nd[p + 2] = th.edge[2]; nd[p + 3] = 255;
      } else {
        nd[p] = gray; nd[p + 1] = gray; nd[p + 2] = gray; nd[p + 3] = 255;
      }

      if (a < 20) {
        od[p + 3] = 0;
        continue;
      }
      solidTotal++;
      if (n < tMapped) {
        od[p + 3] = 0; // discard!
      } else if (n < tMapped + edgeWidth) {
        solidAlive++;
        const u = (n - tMapped) / edgeWidth; // 0 = hottest inner edge, 1 = outer burn
        od[p]     = th.hot[0] * (1 - u) + th.edge[0] * u;
        od[p + 1] = th.hot[1] * (1 - u) + th.edge[1] * u;
        od[p + 2] = th.hot[2] * (1 - u) + th.edge[2] * u;
        od[p + 3] = 255;
        // Spawn rising ember sparks occasionally along burning front
        if (animDir !== 0 && Math.random() < 0.004 && embers.length < 70) {
          const ex = 66 + (i % S) * 1.75;
          const ey = 66 + Math.floor(i / S) * 1.75;
          embers.push({ x: ex, y: ey, vx: (Math.random() - 0.5) * 35, vy: -35 - Math.random() * 55, life: 0.7, maxLife: 0.7, col: th.ember });
        }
      } else {
        solidAlive++;
        od[p] = baseRGBA[p]; od[p + 1] = baseRGBA[p + 1]; od[p + 2] = baseRGBA[p + 2]; od[p + 3] = a;
      }
    }

    octx.putImageData(outImg, 0, 0);
    nctx.putImageData(noiseImg, 0, 0);

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🔥 噪声消融着色器（左：实时灼烧消散实体 · 右：底层灰度噪声图 + 阈值灼烧带对照）', 18, 24);

    // Left stage
    ctx.fillStyle = '#111827';
    drawRoundedRect(18, 40, 376, 356, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.drawImage(outCanvas, 66, 66, 280, 280);

    // Rising embers
    for (const em of embers) {
      ctx.globalAlpha = Math.max(0, em.life / em.maxLife);
      ctx.fillStyle = em.col;
      ctx.beginPath(); ctx.arc(em.x, em.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Right panel: Noise map preview
    ctx.fillStyle = '#111827';
    drawRoundedRect(410, 40, 292, 356, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('🗺️ 底层 FBM 灰度噪声图（暗区先被抠透）', 426, 66);
    ctx.drawImage(noiseCanvas, 444, 84, 224, 224);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.strokeRect(444, 84, 224, 224);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(`if (noise < ${threshold.toFixed(2)}) discard;`, 444, 336);
    ctx.fillStyle = th.ember;
    ctx.fillText(`灼烧亮边：noise ∈ [${threshold.toFixed(2)}, ${(threshold + edgeWidth).toFixed(2)}]`, 444, 358);

    // Update metrics
    mT.textContent = `t = ${threshold.toFixed(2)}`;
    const pct = solidTotal ? Math.round((solidAlive / solidTotal) * 100) : 0;
    mRem.textContent = `剩余实体像素：${pct}%`;
    mEdge.textContent = edgeWidth.toFixed(2);
    valT.textContent = `${Math.round(threshold * 100)}%`;
    sliderT.value = String(Math.round(threshold * 100));
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (animDir !== 0) {
      threshold += animDir * dt * 0.42;
      if (threshold >= 1) { threshold = 1; animDir = 0; }
      if (threshold <= 0) { threshold = 0; animDir = 0; }
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const em = embers[i];
      em.x += em.vx * dt; em.y += em.vy * dt; em.life -= dt;
      if (em.life <= 0) embers.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btnBurn.addEventListener('click', () => { threshold = 0; animDir = 1; });
  btnSummon.addEventListener('click', () => { threshold = 1; animDir = -1; });
  btnTheme.addEventListener('click', () => {
    themeIdx = (themeIdx + 1) % THEMES.length;
    btnTheme.textContent = `🎨 切换边缘色：${THEMES[themeIdx].name}`;
  });
  sliderT.addEventListener('input', () => {
    animDir = 0;
    threshold = Number(sliderT.value) / 100;
  });
  sliderEdge.addEventListener('input', () => {
    edgeWidth = Number(sliderEdge.value);
    valEdge.textContent = edgeWidth.toFixed(2);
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
