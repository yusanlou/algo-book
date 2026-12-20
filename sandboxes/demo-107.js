(() => {
  const canvas = document.getElementById('v107-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnWave = document.getElementById('v107-mode-wave');
  const btnBH = document.getElementById('v107-mode-bh');
  const btnFire = document.getElementById('v107-fire');
  const sliderStr = document.getElementById('v107-str');
  const valStr = document.getElementById('v107-val-str');

  const mMode = document.getElementById('v107-metric-mode');
  const mWaves = document.getElementById('v107-metric-waves');
  const mStr = document.getElementById('v107-metric-str');

  const W = 720, H = 420;
  const RW = 240, RH = 140; // 3x scale for silky real-time pixel UV refraction!
  const SX = RW / W, SY = RH / H;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Pre-render a crisp cosmic cyber-grid + nebula starfield as the background "screenTex"
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = RW; bgCanvas.height = RH;
  const bctx = bgCanvas.getContext('2d');
  const grad = bctx.createRadialGradient(RW * 0.5, RH * 0.5, 8, RW * 0.5, RH * 0.5, RW * 0.65);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(0.55, '#0f172a');
  grad.addColorStop(1, '#060a14');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, RW, RH);

  // Bright cyan & magenta grid lines so refraction bending is unmistakably clear!
  bctx.strokeStyle = 'rgba(56,189,248,0.42)';
  bctx.lineWidth = 1;
  for (let x = 0; x < RW; x += 14) { bctx.beginPath(); bctx.moveTo(x + 0.5, 0); bctx.lineTo(x + 0.5, RH); bctx.stroke(); }
  for (let y = 0; y < RH; y += 14) { bctx.beginPath(); bctx.moveTo(0, y + 0.5); bctx.lineTo(RW, y + 0.5); bctx.stroke(); }

  // Crisp stars & glowing planet
  for (let i = 0; i < 65; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * RW;
    const y = (Math.cos(i * 47.3) * 0.5 + 0.5) * RH;
    bctx.fillStyle = i % 3 === 0 ? '#fde047' : (i % 2 === 0 ? '#f472b6' : '#e0f2fe');
    bctx.fillRect(x, y, i % 5 === 0 ? 2 : 1.3, i % 5 === 0 ? 2 : 1.3);
  }
  // Glowing nebula ring in corner
  bctx.strokeStyle = 'rgba(244,114,182,0.55)';
  bctx.lineWidth = 2;
  bctx.beginPath(); bctx.arc(RW * 0.72, RH * 0.34, 20, 0, Math.PI * 2); bctx.stroke();

  const srcData = bctx.getImageData(0, 0, RW, RH).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = RW; outCanvas.height = RH;
  const octx = outCanvas.getContext('2d');
  const outImg = octx.createImageData(RW, RH);
  const dstData = outImg.data;

  let mode = 'wave'; // 'wave' | 'bh'
  let strength = 24;
  let waves = []; // { x, y, r, maxR, life }
  let bh = { x: RW / 2, y: RH / 2 };

  function spawnWave(wx, wy) {
    waves.push({ x: wx * SX, y: wy * SY, r: 2, maxR: 130, life: 1.0 });
  }

  function render() {
    const strScaled = strength * 0.36;
    const bhRadius = 14;
    let ptr = 0;

    for (let y = 0; y < RH; y++) {
      for (let x = 0; x < RW; x++) {
        let ox = 0, oy = 0;
        let isEventHorizon = false;
        let ringGlow = 0;

        if (mode === 'bh') {
          const dx = x - bh.x, dy = y - bh.y;
          const d = Math.hypot(dx, dy);
          if (d < bhRadius) {
            isEventHorizon = true;
          } else {
            // Gravitational Lensing: bend rays inward ~ 1/d² creating an Einstein Ring!
            const pull = (strScaled * 22) / (d * 0.9 + 6);
            ox = -(dx / d) * pull;
            oy = -(dy / d) * pull;
            ringGlow = Math.exp(-Math.pow((d - bhRadius - 2) / 4.5, 2)) * 1.1;
          }
        } else {
          for (let k = 0; k < waves.length; k++) {
            const w = waves[k];
            const dx = x - w.x, dy = y - w.y;
            const d = Math.hypot(dx, dy) || 1;
            const diff = d - w.r;
            if (Math.abs(diff) < 18) {
              const env = Math.exp(-(diff * diff) / 42) * w.life;
              const shift = Math.sin(diff * 0.28) * strScaled * env;
              ox += (dx / d) * shift;
              oy += (dy / d) * shift;
              ringGlow += env * 0.45;
            }
          }
        }

        if (isEventHorizon) {
          dstData[ptr++] = 4; dstData[ptr++] = 5; dstData[ptr++] = 10; dstData[ptr++] = 255;
        } else {
          const sx = Math.max(0, Math.min(RW - 1, Math.round(x + ox)));
          const sy = Math.max(0, Math.min(RH - 1, Math.round(y + oy)));
          const sp = (sy * RW + sx) * 4;
          dstData[ptr++] = Math.min(255, srcData[sp] + ringGlow * 170);
          dstData[ptr++] = Math.min(255, srcData[sp + 1] + ringGlow * 130);
          dstData[ptr++] = Math.min(255, srcData[sp + 2] + ringGlow * 210);
          dstData[ptr++] = 255;
        }
      }
    }

    octx.putImageData(outImg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(outCanvas, 0, 0, W, H);

    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(14, 12, 490, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      mode === 'wave'
        ? '💥 点击画布任意位置引爆透明空气震荡波（亲眼看背后赛博网格实时折射弯折！）'
        : '🕳️ 移动鼠标拖动黑洞 — 看 UV 引力透镜公式把背后网格与星光扭成爱因斯坦环！',
      22, 29
    );

    mMode.textContent = mode === 'wave' ? '冲击波折射' : '黑洞引力透镜';
    mWaves.textContent = mode === 'wave' ? `活跃波环：${waves.length} 个` : '爱因斯坦环：已激活';
    mStr.textContent = `${strength} px`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.r += 105 * dt;
      w.life = Math.max(0, 1 - w.r / w.maxR);
      if (w.life <= 0) waves.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    if (mode === 'wave') spawnWave(mx, my);
    else { bh.x = mx * SX; bh.y = my * SY; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'bh') return;
    const rect = canvas.getBoundingClientRect();
    bh.x = (((e.clientX - rect.left) / rect.width) * W) * SX;
    bh.y = (((e.clientY - rect.top) / rect.height) * H) * SY;
  });

  btnWave.addEventListener('click', () => {
    mode = 'wave'; btnWave.classList.add('active-good'); btnBH.classList.remove('active-good');
    spawnWave(W / 2, H / 2);
  });
  btnBH.addEventListener('click', () => {
    mode = 'bh'; btnBH.classList.add('active-good'); btnWave.classList.remove('active-good');
  });
  btnFire.addEventListener('click', () => {
    mode = 'wave'; btnWave.classList.add('active-good'); btnBH.classList.remove('active-good');
    spawnWave(W / 2, H / 2);
  });
  sliderStr.addEventListener('input', () => {
    strength = Number(sliderStr.value);
    valStr.textContent = `${strength} px`;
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

  spawnWave(W / 2, H / 2);
  requestAnimationFrame(tick);
})();
