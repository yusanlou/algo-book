(() => {
  const canvas = document.getElementById('v102-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnStarry = document.getElementById('v102-pal-starry');
  const btnVoid = document.getElementById('v102-pal-void');
  const btnLava = document.getElementById('v102-pal-lava');
  const sliderWarp = document.getElementById('v102-warp');
  const valWarp = document.getElementById('v102-val-warp');
  const sliderSpd = document.getElementById('v102-spd');
  const valSpd = document.getElementById('v102-val-spd');

  const mLvl = document.getElementById('v102-metric-lvl');
  const mSan = document.getElementById('v102-metric-san');
  const mK = document.getElementById('v102-metric-k');

  const W = 720, H = 420;
  const RW = 160, RH = 94;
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

  // Fast smooth 2D value noise + 3-octave FBM
  function hash(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y) {
    let v = 0, amp = 0.5;
    for (let i = 0; i < 3; i++) {
      v += amp * vnoise(x, y);
      x = x * 2.02 + 13.7;
      y = y * 2.02 + 27.1;
      amp *= 0.5;
    }
    return v;
  }

  let palette = 'starry'; // 'starry' | 'void' | 'lava'
  let warpK = 1.6;
  let speed = 0.8;
  let simT = 0;

  function updateUI() {
    valWarp.textContent = warpK.toFixed(2);
    valSpd.textContent = `${speed.toFixed(1)}×`;
    mK.textContent = `k = ${warpK.toFixed(2)}`;
    if (warpK < 0.15) {
      mLvl.textContent = '0 层（普通烟雾）';
      mSan.textContent = '视觉冲击：平淡灰雾';
    } else if (warpK < 1.1) {
      mLvl.textContent = '轻度域扭曲';
      mSan.textContent = '视觉冲击：柔和丝绸纹';
    } else {
      mLvl.textContent = '2 层深度套娃';
      mSan.textContent = '视觉冲击：梵高流体艺术！';
    }
  }

  function render() {
    let ptr = 0;
    const t = simT * 0.35;
    for (let y = 0; y < RH; y++) {
      const py = (y / RH) * 3.0;
      for (let x = 0; x < RW; x++) {
        const px = (x / RW) * 5.0;

        // Domain Warping: q = fbm(p), r = fbm(p + k*q + t), f = fbm(p + k*r)
        let f, qx = 0, qy = 0, rx = 0;
        if (warpK <= 0.01) {
          f = fbm(px + t, py);
        } else {
          qx = fbm(px, py);
          qy = fbm(px + 5.2, py + 1.3);
          rx = fbm(px + warpK * qx + t, py + warpK * qy + 0.6 * t);
          const ry = fbm(px + warpK * qx + 8.3 - 0.5 * t, py + warpK * qy + 2.8);
          f = fbm(px + warpK * rx, py + warpK * ry);
        }

        let r = 0, g = 0, b = 0;
        if (palette === 'starry') {
          r = 12 + f * 95 + rx * rx * 170;
          g = 22 + f * 155 + qx * 85;
          b = 58 + f * 195 + qy * 55;
        } else if (palette === 'void') {
          r = 18 + rx * 175 + f * 60;
          g = 10 + f * 75 + qy * 65;
          b = 38 + f * 195 + qx * 70;
        } else {
          // Boiling magma marble
          const hot = Math.max(0, Math.min(1, f * 1.45 - 0.15));
          r = 25 + hot * 235 + rx * 45;
          g = 10 + hot * hot * 195 + qx * 35;
          b = 14 + hot * hot * hot * 120;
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

    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    ctx.fillRect(14, 12, 460, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      warpK < 0.1
        ? '普通单层 FBM 噪声（无扭曲）— 把滑块拉高瞬间变梵高漩涡！'
        : `🌀 Domain Warping 实时流体漩涡（k = ${warpK.toFixed(2)} · 零流体物理模拟！）`,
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

  function setPal(p, btn) {
    palette = p;
    [btnStarry, btnVoid, btnLava].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
  }
  btnStarry.addEventListener('click', () => setPal('starry', btnStarry));
  btnVoid.addEventListener('click', () => setPal('void', btnVoid));
  btnLava.addEventListener('click', () => setPal('lava', btnLava));
  sliderWarp.addEventListener('input', () => { warpK = Number(sliderWarp.value); updateUI(); });
  sliderSpd.addEventListener('input', () => { speed = Number(sliderSpd.value); updateUI(); });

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
