(() => {
  const canvas = document.getElementById('v101-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnWater = document.getElementById('v101-mode-water');
  const btnLava = document.getElementById('v101-mode-lava');
  const btnShield = document.getElementById('v101-mode-shield');
  const optDots = document.getElementById('v101-dots');
  const sliderScale = document.getElementById('v101-scale');
  const valScale = document.getElementById('v101-val-scale');
  const sliderSpeed = document.getElementById('v101-speed');
  const valSpeed = document.getElementById('v101-val-speed');

  const mFn = document.getElementById('v101-metric-fn');
  const mLook = document.getElementById('v101-metric-look');
  const mCells = document.getElementById('v101-metric-cells');

  const W = 720, H = 420;
  const RW = 180, RH = 105; // Fast real-time software pixel shader upscaled smoothly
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

  let mode = 'water'; // 'water' | 'lava' | 'shield'
  let showDots = false;
  let scale = 6;
  let speed = 1.0;
  let simT = 0;

  function hash2(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    const m = Math.sin(ix * 269.5 + iy * 183.3) * 43758.5453;
    return [n - Math.floor(n), m - Math.floor(m)];
  }

  function updateUI() {
    valScale.textContent = String(scale);
    valSpeed.textContent = `${speed.toFixed(1)}×`;
    mCells.textContent = `${scale} × ${Math.round(scale * (RH / RW))} 晶胞`;
    if (mode === 'water') {
      mFn.textContent = 'pow(F1, 2.2)';
      mLook.textContent = '效果：明亮水下焦散网';
    } else if (mode === 'lava') {
      mFn.textContent = 'smooth(F2 - F1)';
      mLook.textContent = '效果：炙热干裂岩浆缝';
    } else {
      mFn.textContent = 'edge(F2 - F1) + F1';
      mLook.textContent = '效果：科幻蜂窝能量盾';
    }
  }

  function render() {
    const aspect = RH / RW;
    const sx = scale;
    const sy = scale * aspect;

    // Precompute drifting feature points for grid [0..sx+1] x [0..sy+1]
    const gxMax = Math.ceil(sx) + 2;
    const gyMax = Math.ceil(sy) + 2;
    const ptsX = new Float32Array((gxMax + 2) * (gyMax + 2));
    const ptsY = new Float32Array((gxMax + 2) * (gyMax + 2));
    const stride = gxMax + 2;

    for (let cy = -1; cy <= gyMax; cy++) {
      for (let cx = -1; cx <= gxMax; cx++) {
        const [rx, ry] = hash2(cx, cy);
        const idx = (cy + 1) * stride + (cx + 1);
        ptsX[idx] = cx + 0.5 + 0.38 * Math.sin(simT * 1.4 + rx * 6.283);
        ptsY[idx] = cy + 0.5 + 0.38 * Math.cos(simT * 1.2 + ry * 6.283);
      }
    }

    let ptr = 0;
    for (let y = 0; y < RH; y++) {
      const uy = (y / RH) * sy;
      const iy = Math.floor(uy);
      for (let x = 0; x < RW; x++) {
        const ux = (x / RW) * sx;
        const ix = Math.floor(ux);

        let f1 = 99, f2 = 99;
        for (let dy = -1; dy <= 1; dy++) {
          const rowOff = (iy + dy + 1) * stride;
          for (let dx = -1; dx <= 1; dx++) {
            const idx = rowOff + (ix + dx + 1);
            const ddx = ptsX[idx] - ux;
            const ddy = ptsY[idx] - uy;
            const d = ddx * ddx + ddy * ddy;
            if (d < f1) { f2 = f1; f1 = d; }
            else if (d < f2) { f2 = d; }
          }
        }
        const d1 = Math.sqrt(f1);
        const d2 = Math.sqrt(f2);
        const edge = d2 - d1;

        let r = 0, g = 0, b = 0;
        if (mode === 'water') {
          const c = Math.min(1, Math.pow(d1, 2.2) * 1.35);
          r = 8 + c * 155;
          g = 46 + c * 200;
          b = 98 + c * 157;
        } else if (mode === 'lava') {
          const crack = Math.max(0, 1 - edge / 0.14);
          const hot = crack * crack;
          const rock = 24 + d1 * 28;
          r = Math.min(255, rock + hot * 255);
          g = Math.min(255, rock * 0.7 + hot * hot * 200);
          b = Math.min(255, rock * 0.6 + hot * hot * hot * 90);
        } else {
          // Sci-fi hexagonal/cellular energy shield
          const border = Math.max(0, 1 - edge / 0.09);
          const pulse = 0.55 + 0.45 * Math.sin(simT * 3 - d1 * 5);
          r = 12 + border * 110 + (1 - d1) * 18;
          g = 28 + border * 215 * pulse + (1 - d1) * 45;
          b = 62 + border * 255 + (1 - d1) * 80;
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

    // Optional overlay of underlying drifting feature points
    if (showDots) {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      for (let cy = 0; cy < gyMax; cy++) {
        for (let cx = 0; cx < gxMax; cx++) {
          const idx = (cy + 1) * stride + (cx + 1);
          const px = (ptsX[idx] / sx) * W;
          const py = (ptsY[idx] / sy) * H;
          ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
    }

    // Crisp HUD pill
    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    ctx.fillRect(14, 12, 430, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      mode === 'water' ? '🌊 Worley F1²：实时水下焦散光斑（零贴图，纯距离场！）'
      : (mode === 'lava' ? '🌋 Worley (F2 - F1)：精准提取晶胞边界生成干裂岩浆缝！'
      : '🛡️ Worley 能量护盾：晶胞边界高亮 + 动态脉冲！'),
      22, 29
    );
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt * speed;
    render();
    requestAnimationFrame(tick);
  }

  function setMode(m, btn) {
    mode = m;
    [btnWater, btnLava, btnShield].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
    updateUI();
  }
  btnWater.addEventListener('click', () => setMode('water', btnWater));
  btnLava.addEventListener('click', () => setMode('lava', btnLava));
  btnShield.addEventListener('click', () => setMode('shield', btnShield));
  optDots.addEventListener('change', () => { showDots = optDots.checked; });
  sliderScale.addEventListener('input', () => { scale = Number(sliderScale.value); updateUI(); });
  sliderSpeed.addEventListener('input', () => { speed = Number(sliderSpeed.value); updateUI(); });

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

  updateUI();
  requestAnimationFrame(tick);
})();
