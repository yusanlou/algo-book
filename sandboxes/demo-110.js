(() => {
  const canvas = document.getElementById('v110-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const optBloom = document.getElementById('v110-bloom');
  const optCA = document.getElementById('v110-ca');
  const optVig = document.getElementById('v110-vig');
  const btnCyber = document.getElementById('v110-lut-cyber');
  const btnMatrix = document.getElementById('v110-lut-matrix');
  const btnWarm = document.getElementById('v110-lut-warm');
  const btnRaw = document.getElementById('v110-lut-raw');
  const btnHit = document.getElementById('v110-hit');

  const sliderBloom = document.getElementById('v110-bloom-str');
  const valBloom = document.getElementById('v110-val-bloom');
  const sliderCA = document.getElementById('v110-ca-str');
  const valCA = document.getElementById('v110-val-ca');

  const mLut = document.getElementById('v110-metric-lut');
  const mStack = document.getElementById('v110-metric-stack');
  const mCA = document.getElementById('v110-metric-ca');

  const W = 720, H = 420;
  const RW = 240, RH = 140; // Fast real-time pixel post-processing buffer!
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.width = RW; sceneCanvas.height = RH;
  const sctx = sceneCanvas.getContext('2d');

  const outCanvas = document.createElement('canvas');
  outCanvas.width = RW; outCanvas.height = RH;
  const octx = outCanvas.getContext('2d');
  const outImg = octx.createImageData(RW, RH);

  let bloomOn = true, caOn = true, vigOn = true;
  let lutMode = 'cyber'; // 'cyber' | 'matrix' | 'warm' | 'raw'
  let bloomStr = 1.0;
  let baseCA = 3;
  let hitBurst = 0;
  let simT = 0;

  const LUT_NAMES = { cyber: '赛博霓虹', matrix: '矩阵数字绿', warm: '复古胶片暖橙', raw: '原片无调色' };

  function drawBaseCyberStreet() {
    // Sky
    const sky = sctx.createLinearGradient(0, 0, 0, RH);
    sky.addColorStop(0, '#111625');
    sky.addColorStop(0.65, '#1e263b');
    sky.addColorStop(1, '#0c1018');
    sctx.fillStyle = sky;
    sctx.fillRect(0, 0, RW, RH);

    // Moon / holographic sun
    sctx.fillStyle = '#fef08a';
    sctx.beginPath(); sctx.arc(178, 34, 15, 0, Math.PI * 2); sctx.fill();

    // City skyline buildings
    const bldgs = [
      [8, 42, 34, 72], [46, 26, 38, 88], [90, 52, 30, 62],
      [130, 32, 42, 82], [182, 46, 50, 68]
    ];
    sctx.fillStyle = '#182032';
    for (const [bx, by, bw, bh] of bldgs) sctx.fillRect(bx, by, bw, bh);

    // Bright Neon Signs & Windows (the Bloom targets!)
    const pulse = 0.8 + 0.2 * Math.sin(simT * 4.5);
    sctx.fillStyle = `rgba(255, 65, 165, ${pulse})`;
    sctx.fillRect(52, 42, 26, 11);
    sctx.fillStyle = '#38f8ff';
    sctx.fillRect(136, 48, 30, 10);
    sctx.fillStyle = '#fde047';
    sctx.fillRect(190, 60, 22, 8);

    // Cyber street + moving car headlights
    sctx.fillStyle = '#0d1320';
    sctx.fillRect(0, 104, RW, 36);
    const carX = ((simT * 65) % (RW + 40)) - 20;
    sctx.fillStyle = '#ff3b5c';
    sctx.fillRect(carX, 112, 16, 6);
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(carX + 14, 113, 4, 4);

    // Wet street neon reflection streaks
    sctx.fillStyle = 'rgba(255, 65, 165, 0.45)';
    sctx.fillRect(55, 116, 22, 14);
    sctx.fillStyle = 'rgba(56, 248, 255, 0.45)';
    sctx.fillRect(138, 118, 26, 12);

    // Hero silhouette in foreground
    sctx.fillStyle = '#090d16';
    sctx.fillRect(106, 82, 12, 28);
    sctx.fillStyle = '#38f8ff';
    sctx.fillRect(108, 86, 8, 3); // cyber visor
  }

  function applyLUT(r, g, b) {
    if (lutMode === 'raw') return [r, g, b];
    if (lutMode === 'cyber') {
      // Push shadows teal-blue, highlights neon magenta/cyan
      return [
        Math.min(255, r * 1.18 + 6),
        Math.min(255, g * 0.94 + 4),
        Math.min(255, b * 1.24 + 14)
      ];
    }
    if (lutMode === 'matrix') {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      return [l * 0.28, Math.min(255, l * 1.35 + 8), l * 0.35];
    }
    // Warm vintage film
    return [
      Math.min(255, r * 1.22 + 16),
      Math.min(255, g * 1.04 + 6),
      Math.min(255, b * 0.78)
    ];
  }

  function render() {
    drawBaseCyberStreet();
    const src = sctx.getImageData(0, 0, RW, RH).data;
    const dst = outImg.data;
    const shiftPx = caOn ? Math.round((baseCA + hitBurst * 16) * (RW / W)) : 0;

    for (let y = 0; y < RH; y++) {
      const ny = (y / RH) - 0.5;
      const scanline = vigOn && (y % 2 === 0) ? 0.91 : 1.0;
      for (let x = 0; x < RW; x++) {
        const nx = (x / RW) - 0.5;
        const p = (y * RW + x) * 4;

        // 1. Chromatic Aberration (R shifted left, B shifted right)
        const xr = Math.max(0, Math.min(RW - 1, x - shiftPx));
        const xb = Math.max(0, Math.min(RW - 1, x + shiftPx));
        let r = src[(y * RW + xr) * 4];
        let g = src[p + 1];
        let b = src[(y * RW + xb) * 4 + 2];

        // 2. Color Grading LUT
        [r, g, b] = applyLUT(r, g, b);

        // 3. Film Vignette & Scanline
        if (vigOn) {
          const vig = Math.max(0.42, 1 - (nx * nx + ny * ny) * 1.35) * scanline;
          r *= vig; g *= vig; b *= vig;
        }

        dst[p] = r; dst[p + 1] = g; dst[p + 2] = b; dst[p + 3] = 255;
      }
    }

    octx.putImageData(outImg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(outCanvas, 0, 0, W, H);

    // 4. Real GPU-accelerated Bloom Glow Pass (blurred additive overlay of bright neon highlights!)
    if (bloomOn && bloomStr > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.95, 0.55 * bloomStr);
      ctx.filter = `blur(${Math.round(8 + bloomStr * 7)}px) brightness(${1.2 + bloomStr * 0.4})`;
      ctx.drawImage(outCanvas, 0, 0, W, H);
      ctx.restore();
    }

    // Top HUD
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(14, 12, 495, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      `🎞️ 后处理管线：LUT [${LUT_NAMES[lutMode]}] · Bloom ${bloomOn ? 'ON' : 'OFF'} · RGB色差 ${caOn ? 'ON' : 'OFF'}`,
      22, 29
    );

    const activeCount = (bloomOn ? 1 : 0) + (caOn ? 1 : 0) + (vigOn ? 1 : 0);
    mLut.textContent = LUT_NAMES[lutMode];
    mStack.textContent = `已开启：${activeCount} / 3 层后处理`;
    mCA.textContent = `${(caOn ? baseCA + hitBurst * 16 : 0).toFixed(1)} px`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;
    hitBurst = Math.max(0, hitBurst - dt * 3.8);
    render();
    requestAnimationFrame(tick);
  }

  function setLut(m, btn) {
    lutMode = m;
    [btnCyber, btnMatrix, btnWarm, btnRaw].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
  }
  btnCyber.addEventListener('click', () => setLut('cyber', btnCyber));
  btnMatrix.addEventListener('click', () => setLut('matrix', btnMatrix));
  btnWarm.addEventListener('click', () => setLut('warm', btnWarm));
  btnRaw.addEventListener('click', () => setLut('raw', btnRaw));
  btnHit.addEventListener('click', () => { caOn = true; optCA.checked = true; hitBurst = 1.0; });

  optBloom.addEventListener('change', () => { bloomOn = optBloom.checked; });
  optCA.addEventListener('change', () => { caOn = optCA.checked; });
  optVig.addEventListener('change', () => { vigOn = optVig.checked; });
  sliderBloom.addEventListener('input', () => {
    bloomStr = Number(sliderBloom.value);
    valBloom.textContent = `${bloomStr.toFixed(1)}×`;
  });
  sliderCA.addEventListener('input', () => {
    baseCA = Number(sliderCA.value);
    valCA.textContent = `${baseCA} px`;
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
