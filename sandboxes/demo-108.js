(() => {
  const canvas = document.getElementById('v108-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnSobel = document.getElementById('v108-mode-sobel');
  const btnPixel = document.getElementById('v108-mode-pixel');
  const btnRaw = document.getElementById('v108-mode-raw');
  const optLock = document.getElementById('v108-lock');
  const sliderPx = document.getElementById('v108-px');
  const valPx = document.getElementById('v108-val-px');
  const sliderTh = document.getElementById('v108-th');
  const valTh = document.getElementById('v108-val-th');

  const mPipe = document.getElementById('v108-metric-pipe');
  const mRes = document.getElementById('v108-metric-res');
  const mTh = document.getElementById('v108-metric-th');
  const mLock = document.getElementById('v108-metric-lock');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // 3D Cube vertices & faces
  const VERTS = [
    [-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1],
    [-1,-1, 1], [1,-1, 1], [1,1, 1], [-1,1, 1]
  ];
  const FACES = [
    { idx: [0,1,2,3], col: [94, 234, 212] },
    { idx: [4,5,6,7], col: [56, 189, 248] },
    { idx: [0,1,5,4], col: [129, 140, 248] },
    { idx: [2,3,7,6], col: [244, 114, 182] },
    { idx: [1,2,6,5], col: [250, 204, 21] },
    { idx: [0,3,7,4], col: [251, 146, 60] }
  ];

  // Retro 6-color palette for 3D-to-Pixel mode
  const RETRO_PAL = [
    [15, 23, 42], [30, 58, 138], [14, 165, 233],
    [52, 211, 153], [250, 204, 21], [248, 250, 252]
  ];

  const off = document.createElement('canvas');
  const octx = off.getContext('2d');

  let mode = 'sobel'; // 'sobel' | 'pixel' | 'raw'
  let pixelScale = 4;
  let sobelTh = 0.22;
  let subpixelLock = true;
  let angle = 0;

  function quantizeRetro(r, g, b) {
    let best = RETRO_PAL[0], bestD = 1e9;
    for (let i = 0; i < RETRO_PAL.length; i++) {
      const c = RETRO_PAL[i];
      const d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  function render3DScene(rw, rh) {
    off.width = rw; off.height = rh;
    octx.fillStyle = '#0f172a';
    octx.fillRect(0, 0, rw, rh);

    // Subtle camera bob — snapped to pixel grid when subpixelLock is ON!
    let bobX = Math.sin(angle * 1.3) * 14 / pixelScale;
    let bobY = Math.cos(angle * 1.1) * 8 / pixelScale;
    if (subpixelLock) {
      bobX = Math.round(bobX);
      bobY = Math.round(bobY);
    }

    const cx = rw / 2 + bobX;
    const cy = rh / 2 + bobY;
    const scale = Math.min(rw, rh) * 0.29;
    const cosY = Math.cos(angle), sinY = Math.sin(angle);
    const cosX = Math.cos(angle * 0.65), sinX = Math.sin(angle * 0.65);

    const proj = VERTS.map(([x, y, z]) => {
      // Rotate Y then X
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const p = 3.6 / (4.4 - z2);
      return { x: cx + x1 * scale * p, y: cy + y2 * scale * p, z: z2 };
    });

    // Painter's algorithm sort faces by average Z
    const sorted = FACES.map(f => {
      const pts = f.idx.map(i => proj[i]);
      const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4;
      // Compute screen-space face normal brightness
      const ax = pts[1].x - pts[0].x, ay = pts[1].y - pts[0].y;
      const bx = pts[2].x - pts[0].x, by = pts[2].y - pts[0].y;
      const cross = ax * by - ay * bx;
      return { f, pts, avgZ, cross };
    }).sort((a, b) => a.avgZ - b.avgZ);

    for (const item of sorted) {
      const { f, pts } = item;
      const shade = 0.52 + 0.48 * ((item.avgZ + 1.5) / 3);
      octx.fillStyle = `rgb(${Math.round(f.col[0] * shade)}, ${Math.round(f.col[1] * shade)}, ${Math.round(f.col[2] * shade)})`;
      octx.beginPath();
      octx.moveTo(pts[0].x, pts[0].y);
      octx.lineTo(pts[1].x, pts[1].y);
      octx.lineTo(pts[2].x, pts[2].y);
      octx.lineTo(pts[3].x, pts[3].y);
      octx.closePath();
      octx.fill();
    }

    // Apply Sobel 3x3 Convolution Outline or Retro Palette Quantization!
    if (mode !== 'raw') {
      const img = octx.getImageData(0, 0, rw, rh);
      const src = new Uint8ClampedArray(img.data);
      const dst = img.data;
      const luma = new Float32Array(rw * rh);
      for (let i = 0; i < rw * rh; i++) {
        const p = i * 4;
        luma[i] = (0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]) / 255;
      }

      for (let y = 1; y < rh - 1; y++) {
        for (let x = 1; x < rw - 1; x++) {
          const i = y * rw + x;
          const p = i * 4;
          const tl = luma[i - rw - 1], tm = luma[i - rw], tr = luma[i - rw + 1];
          const ml = luma[i - 1],                         mr = luma[i + 1];
          const bl = luma[i + rw - 1], bm = luma[i + rw], br = luma[i + rw + 1];

          const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
          const gy = -tl - 2 * tm - tr + bl + 2 * bm + br;
          const mag = Math.hypot(gx, gy);

          if (mode === 'sobel') {
            if (mag > sobelTh) {
              // Crisp comic ink black outline!
              dst[p] = 8; dst[p + 1] = 10; dst[p + 2] = 18;
            } else {
              // Comic Cel-Posterize fill
              dst[p] = Math.round(src[p] / 48) * 48;
              dst[p + 1] = Math.round(src[p + 1] / 48) * 48;
              dst[p + 2] = Math.round(src[p + 2] / 48) * 48;
            }
          } else if (mode === 'pixel') {
            if (mag > sobelTh * 1.15) {
              dst[p] = 10; dst[p + 1] = 14; dst[p + 2] = 28;
            } else {
              const q = quantizeRetro(src[p], src[p + 1], src[p + 2]);
              dst[p] = q[0]; dst[p + 1] = q[1]; dst[p + 2] = q[2];
            }
          }
        }
      }
      octx.putImageData(img, 0, 0);
    }
  }

  function render() {
    const rw = Math.round(W / pixelScale);
    const rh = Math.round(H / pixelScale);
    render3DScene(rw, rh);

    // Crucial: nearest-neighbor crisp upscaling!
    ctx.imageSmoothingEnabled = (mode === 'raw');
    ctx.drawImage(off, 0, 0, W, H);

    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 12, 480, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      mode === 'sobel'
        ? `🖋️ Sobel 3×3 卷积漫画描边（虚拟分辨率 ${rw}×${rh} · 阈值 ${sobelTh.toFixed(2)}）`
        : (mode === 'pixel'
          ? `👾 3D 转像素 + 6 色复古调色板（${subpixelLock ? '🔒 网格稳像已锁' : '⚠️ 未稳像易闪烁'}）`
          : '🧊 原始平滑 3D 渲染（未加 Sobel 墨线与像素化）'),
      22, 29
    );

    mPipe.textContent = mode === 'sobel' ? 'Sobel 漫画描边' : (mode === 'pixel' ? '3D 转像素风' : '原始 3D 渲染');
    mRes.textContent = `虚拟分辨率：${rw}×${rh}`;
    mTh.textContent = `阈值 ${sobelTh.toFixed(2)}`;
    mLock.textContent = subpixelLock ? '网格稳像：已锁定 🔒' : '网格稳像：已关闭';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    angle += dt * 0.95;
    render();
    requestAnimationFrame(tick);
  }

  function setMode(m, btn) {
    mode = m;
    [btnSobel, btnPixel, btnRaw].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
  }
  btnSobel.addEventListener('click', () => setMode('sobel', btnSobel));
  btnPixel.addEventListener('click', () => setMode('pixel', btnPixel));
  btnRaw.addEventListener('click', () => setMode('raw', btnRaw));
  optLock.addEventListener('change', () => { subpixelLock = optLock.checked; });
  sliderPx.addEventListener('input', () => {
    pixelScale = Number(sliderPx.value);
    valPx.textContent = `${pixelScale}×`;
  });
  sliderTh.addEventListener('input', () => {
    sobelTh = Number(sliderTh.value);
    valTh.textContent = sobelTh.toFixed(2);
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
