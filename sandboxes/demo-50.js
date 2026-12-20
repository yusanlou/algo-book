(() => {
  const $ = (id) => document.getElementById('v50-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  const PALETTES = {
    obra:  [[24, 34, 28], [229, 245, 224]],                                      // Obra Dinn 1-bit crisp parchment/ink
    gb:    [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]],         // Classic GameBoy 4-shade green
    amber: [[24, 15, 6],  [255, 176, 48]],                                       // Retro CRT Amber 2-color
    cyber: [[17, 14, 36], [92, 36, 118], [45, 212, 191], [251, 113, 133]]        // Cyberpunk 4-color
  };

  const BAYER4 = [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
  ];

  let algo = 'fs'; // 'raw' | 'thresh' | 'fs' | 'bayer'
  let palKey = 'obra';
  let pxScale = 3;
  let strength = 1.0;
  let lightX = 0.28, lightY = 0.25; // Normalized sun position

  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');

  // Procedurally ray-shade a rich lighthouse + 3D sphere + ocean sunset scene!
  function sampleSceneLuma(nx, ny) {
    // Sky gradient + sun glow
    const dxS = nx - lightX, dyS = (ny - lightY) * (H / W);
    const dSun = Math.hypot(dxS, dyS);
    let luma = 0.22 + (1 - ny) * 0.42 + Math.exp(-dSun * 6.5) * 0.72;
    if (dSun < 0.055) luma = 1.0;

    // 3D Lit Sphere in center-right (shows smooth diffuse + specular shading!)
    const sx = 0.62, sy = 0.48, sr = 0.20;
    const dx = (nx - sx), dy = (ny - sy) * (H / W);
    const r2 = dx * dx + dy * dy;
    if (r2 < sr * sr) {
      const nz = Math.sqrt(sr * sr - r2) / sr;
      const nnx = dx / sr, nny = dy / sr;
      const lx = lightX - sx, ly = (lightY - sy) * (H / W), lz = 0.45;
      const ll = Math.hypot(lx, ly, lz) || 1;
      const diff = Math.max(0, (nnx * lx + nny * ly + nz * lz) / ll);
      const spec = Math.pow(Math.max(0, (nnx * lx + nny * ly + nz * (lz + 1)) / (ll + 1)), 22);
      return Math.min(1, 0.08 + diff * 0.78 + spec * 0.45);
    }

    // Lighthouse silhouette on left rock
    if (nx > 0.17 && nx < 0.26 && ny > 0.28 && ny < 0.72) {
      const cx = 0.215;
      const halfW = 0.022 + (ny - 0.28) * 0.045;
      if (Math.abs(nx - cx) < halfW) {
        const sideShade = ((nx - cx) / halfW) * (lightX > cx ? 0.35 : -0.35);
        const stripe = Math.floor(ny * 18) % 2 === 0 ? 0.72 : 0.28;
        return Math.max(0.05, Math.min(0.98, stripe + sideShade));
      }
    }
    // Lighthouse lantern dome
    if (Math.hypot(nx - 0.215, (ny - 0.26) * (H / W)) < 0.026) return 0.96;

    // Ocean waves below horizon (ny > 0.68)
    if (ny > 0.68) {
      const wave = Math.sin(nx * 46 + ny * 22) * 0.06 + Math.sin(nx * 19 - ny * 40) * 0.05;
      const refl = Math.exp(-Math.abs(nx - lightX) * 9.5) * 0.62 * (0.65 + 0.35 * Math.sin(ny * 95));
      luma = 0.14 + (1 - (ny - 0.68) / 0.32) * 0.24 + wave + refl;
    }

    return Math.max(0, Math.min(1, luma));
  }

  function render() {
    const rw = Math.floor(W / pxScale);
    const rh = Math.floor(H / pxScale);
    off.width = rw; off.height = rh;
    const img = offCtx.createImageData(rw, rh);
    const data = img.data;

    const pal = PALETTES[palKey];
    const levels = pal.length - 1;
    const buf = new Float32Array(rw * rh);

    for (let y = 0; y < rh; y++) {
      const ny = (y + 0.5) / rh;
      for (let x = 0; x < rw; x++) {
        buf[y * rw + x] = sampleSceneLuma((x + 0.5) / rw, ny);
      }
    }

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const i = y * rw + x;
        const oldVal = buf[i];
        let r, g, b;

        if (algo === 'raw') {
          const v = Math.max(0, Math.min(255, Math.round(oldVal * 255)));
          r = Math.min(255, v * 0.92 + 12); g = Math.min(255, v * 0.96 + 10); b = Math.min(255, v * 1.05 + 14);
        } else if (algo === 'thresh') {
          const idx = Math.max(0, Math.min(levels, Math.round(oldVal * levels)));
          [r, g, b] = pal[idx];
        } else if (algo === 'bayer') {
          const bVal = (BAYER4[y & 3][x & 3] / 16 - 0.5) * (strength / Math.max(1, levels));
          const idx = Math.max(0, Math.min(levels, Math.round((oldVal + bVal) * levels)));
          [r, g, b] = pal[idx];
        } else {
          // Floyd-Steinberg error diffusion!
          const idx = Math.max(0, Math.min(levels, Math.round(oldVal * levels)));
          const newVal = idx / levels;
          const err = (oldVal - newVal) * strength;
          if (x + 1 < rw) buf[i + 1] += err * (7 / 16);
          if (y + 1 < rh) {
            if (x > 0) buf[i + rw - 1] += err * (3 / 16);
            buf[i + rw] += err * (5 / 16);
            if (x + 1 < rw) buf[i + rw + 1] += err * (1 / 16);
          }
          [r, g, b] = pal[idx];
        }

        const k = i * 4;
        data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255;
      }
    }

    offCtx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, W, H);

    // Crisp HUD pill
    const algoName = { raw: '原图真彩对照', thresh: '🔴 粗暴阈值(死黑死白)', fs: '🟢 Floyd-Steinberg 误差扩散', bayer: '✨ 4×4 Bayer 有序抖动' }[algo];
    ctx.fillStyle = 'rgba(12, 16, 22, 0.84)';
    ctx.beginPath(); ctx.roundRect(10, 10, 290, 28, 8); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${algoName} · ${algo === 'raw' ? '全彩' : pal.length + ' 色'}`, 20, 24);

    $('metric-cols').textContent = algo === 'raw' ? '全彩 24-bit' : `${pal.length} 色 (${pal.length === 2 ? '1-bit' : '2-bit'})`;
    $('metric-px').textContent = `${pxScale}× 复古像素`;
  }

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    lightX = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / r.width));
    lightY = Math.max(0.05, Math.min(0.65, (e.clientY - r.top) / r.height));
    render();
  });

  const setAlgo = (a) => {
    algo = a;
    ['raw', 'thresh', 'fs', 'bayer'].forEach((k) => {
      $('algo-' + k).className = 'btn' + (k === a ? (k === 'thresh' ? ' active-bad' : ' active-good') : '');
    });
    render();
  };
  $('algo-raw').onclick = () => setAlgo('raw');
  $('algo-thresh').onclick = () => setAlgo('thresh');
  $('algo-fs').onclick = () => setAlgo('fs');
  $('algo-bayer').onclick = () => setAlgo('bayer');

  document.querySelectorAll('[data-v50-pal]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-v50-pal]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      palKey = b.dataset.v50Pal;
      render();
    };
  });
  $('px').oninput = (e) => { pxScale = +e.target.value; $('val-px').textContent = pxScale + '×'; render(); };
  $('str').oninput = (e) => { strength = +e.target.value; $('val-str').textContent = strength.toFixed(1) + '×'; render(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(() => {}, { threshold: 0.05 }).observe(canvas);
  }
  render();
})();
