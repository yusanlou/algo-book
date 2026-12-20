(() => {
  const canvas = document.getElementById('v103-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnToon = document.getElementById('v103-mode-toon');
  const btnFresnel = document.getElementById('v103-mode-fresnel');
  const btnPhong = document.getElementById('v103-mode-phong');
  const sliderPow = document.getElementById('v103-pow');
  const valPow = document.getElementById('v103-val-pow');
  const sliderBands = document.getElementById('v103-bands');
  const valBands = document.getElementById('v103-val-bands');

  const mPow = document.getElementById('v103-metric-pow');
  const mMode = document.getElementById('v103-metric-mode');
  const mBands = document.getElementById('v103-metric-bands');
  const mLight = document.getElementById('v103-metric-light');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Offscreen ray-shaded 3D sphere buffer (240x240)
  const S = 220;
  const off = document.createElement('canvas');
  off.width = S; off.height = S;
  const octx = off.getContext('2d');
  const imgData = octx.createImageData(S, S);
  const data = imgData.data;

  let mode = 'toon'; // 'toon' | 'fresnel' | 'phong'
  let rimPow = 3.0;
  let bands = 3;
  let lx = 0.52, ly = -0.55; // light direction in screen XY
  let autoOrbit = true;
  let tPhase = 0;

  function renderSphere() {
    // Normalize 3D light vector
    const lz = Math.sqrt(Math.max(0.12, 1 - lx * lx - ly * ly));
    const llen = Math.hypot(lx, ly, lz);
    const Lx = lx / llen, Ly = ly / llen, Lz = lz / llen;
    // Half vector for specular (view V = (0, 0, 1))
    const hx = Lx, hy = Ly, hz = Lz + 1;
    const hlen = Math.hypot(hx, hy, hz);
    const Hx = hx / hlen, Hy = hy / hlen, Hz = hz / hlen;

    let ptr = 0;
    const R = S * 0.44;
    const cx = S / 2, cy = S / 2;

    for (let y = 0; y < S; y++) {
      const ny = (y - cy) / R;
      for (let x = 0; x < S; x++) {
        const nx = (x - cx) / R;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1.0) {
          data[ptr++] = 0; data[ptr++] = 0; data[ptr++] = 0; data[ptr++] = 0;
          continue;
        }
        const nz = Math.sqrt(1 - r2);
        const ndotl = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
        const ndotv = nz; // View is (0,0,1)
        const rim = Math.pow(1 - ndotv, rimPow);
        const spec = Math.pow(Math.max(0, nx * Hx + ny * Hy + nz * Hz), 36);

        let r = 0, g = 0, b = 0, a = 255;
        if (mode === 'toon') {
          // Cel quantized bands + warm highlight + cool shadow tint + bright Fresnel rim!
          const q = Math.floor(ndotl * bands) / (bands - 0.35);
          const lit = Math.min(1, q);
          // Cool indigo shadow -> vivid Zelda sky-teal base -> crisp white specular dot
          r = 32 + lit * 65 + (spec > 0.5 ? 160 : 0) + rim * 120;
          g = 48 + lit * 168 + (spec > 0.5 ? 160 : 0) + rim * 225;
          b = 98 + lit * 145 + (spec > 0.5 ? 160 : 0) + rim * 255;
          // Crisp dark ink outline at silhouette edge
          if (ndotv < 0.22) { r *= 0.25; g *= 0.25; b *= 0.3; }
        } else if (mode === 'fresnel') {
          // Translucent Sci-Fi Hologram / Ghost Forcefield
          r = 20 + rim * 135;
          g = 55 + rim * 225;
          b = 115 + rim * 255;
          a = Math.min(255, Math.round((0.18 + rim * 0.95) * 255));
        } else {
          // Classic smooth Phong plastic
          r = 25 + ndotl * 125 + spec * 180;
          g = 35 + ndotl * 145 + spec * 180;
          b = 55 + ndotl * 165 + spec * 180;
        }

        data[ptr++] = r > 255 ? 255 : r;
        data[ptr++] = g > 255 ? 255 : g;
        data[ptr++] = b > 255 ? 255 : b;
        data[ptr++] = a;
      }
    }
    octx.putImageData(imgData, 0, 0);
  }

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
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('✨ 在画布上移动鼠标控制 3D 太阳光源方向 — 实时对比卡通阶梯 / 菲涅尔轮廓光 / 普通 Phong！', 18, 24);

    // Left stage: 3D Ray-Shaded Sphere
    const stageX = 18, stageY = 42, stageW = 390, stageH = 358;
    const bgGrad = ctx.createRadialGradient(210, 220, 20, 210, 220, 210);
    bgGrad.addColorStop(0, '#1e293b');
    bgGrad.addColorStop(1, '#090e1c');
    ctx.fillStyle = bgGrad;
    drawRoundedRect(stageX, stageY, stageW, stageH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle checkered backdrop behind ghost sphere so translucency pops!
    if (mode === 'fresnel') {
      ctx.fillStyle = 'rgba(148,163,184,0.08)';
      for (let gx = stageX + 18; gx < stageX + stageW - 18; gx += 26) {
        for (let gy = stageY + 18; gy < stageY + stageH - 18; gy += 26) {
          if (((gx + gy) / 26) % 2 < 1) ctx.fillRect(gx, gy, 13, 13);
        }
      }
    }

    renderSphere();
    ctx.drawImage(off, 78, 88, 268, 268);

    // Sun light indicator orb
    const sunX = 212 + lx * 155;
    const sunY = 222 + ly * 155;
    ctx.save();
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(sunX, sunY, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText('☀️ 光源 L', sunX + 12, sunY + 4);

    // Right panel: Live Shading Response Curve Graph!
    const gx = 426, gy = 42, gw = 276, gh = 358;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(gx, gy, gw, gh, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('📈 光照映射曲线（横轴 N·L 或 N·V）', gx + 14, gy + 26);

    const px = gx + 28, py = gy + 56, pw = gw - 46, ph = 180;
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.strokeRect(px, py, pw, ph);

    // Curve 1: Smooth Phong (dashed grey)
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.lineTo(px + pw, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // Curve 2: Toon Step Quantization (emerald steps)
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const q = Math.min(1, Math.floor(u * bands) / (bands - 0.35));
      const cx = px + u * pw;
      const cy = py + ph - q * ph;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    // Curve 3: Fresnel Rim (1 - N·V)^p (glowing cyan, peaks at edge N·V = 0!)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const rim = Math.pow(1 - u, rimPow);
      const cx = px + u * pw;
      const cy = py + ph - rim * ph;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();

    // Legend inside right box
    ctx.fillStyle = '#34d399'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`━ 卡通阶梯 (${bands} 档硬切明暗)`, gx + 20, gy + 270);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`━ 菲涅尔轮廓光 (1 - N·V)^${rimPow.toFixed(1)}`, gx + 20, gy + 294);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('┄ 普通平滑漫反射 (无特点)', gx + 20, gy + 318);
    ctx.fillStyle = '#cbd5e1'; ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillText('注意蓝线只在最左侧 (轮廓边) 飙高！', gx + 20, gy + 342);

    // Update metrics
    mPow.textContent = `p = ${rimPow.toFixed(1)}`;
    mBands.textContent = `${bands} 级阶梯`;
    mLight.textContent = `光源：(${lx.toFixed(2)}, ${ly.toFixed(2)})`;
    mMode.textContent = mode === 'toon' ? '模式：卡通 + 菲涅尔' : (mode === 'fresnel' ? '模式：纯菲涅尔力场' : '模式：普通塑料 Phong');
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (autoOrbit) {
      tPhase += dt;
      lx = Math.cos(tPhase * 0.9) * 0.68;
      ly = Math.sin(tPhase * 0.9) * 0.55 - 0.15;
    }
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    if (mx < 410) {
      autoOrbit = false;
      lx = Math.max(-0.88, Math.min(0.88, (mx - 212) / 160));
      ly = Math.max(-0.88, Math.min(0.88, (my - 222) / 160));
    }
  });
  canvas.addEventListener('mouseleave', () => { autoOrbit = true; });

  function setMode(m, btn) {
    mode = m;
    [btnToon, btnFresnel, btnPhong].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
  }
  btnToon.addEventListener('click', () => setMode('toon', btnToon));
  btnFresnel.addEventListener('click', () => setMode('fresnel', btnFresnel));
  btnPhong.addEventListener('click', () => setMode('phong', btnPhong));
  sliderPow.addEventListener('input', () => { rimPow = Number(sliderPow.value); valPow.textContent = rimPow.toFixed(1); });
  sliderBands.addEventListener('input', () => { bands = Number(sliderBands.value); valBands.textContent = `${bands} 档`; });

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
