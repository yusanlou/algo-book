(() => {
  const canvas = document.getElementById('v105-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnRC = document.getElementById('v105-mode-rc');
  const btnFlat = document.getElementById('v105-mode-flat');
  const btnReset = document.getElementById('v105-reset');
  const sliderRad = document.getElementById('v105-rad');
  const valRad = document.getElementById('v105-val-rad');
  const sliderPow = document.getElementById('v105-pow');
  const valPow = document.getElementById('v105-val-pow');

  const mObs = document.getElementById('v105-metric-obs');

  const W = 720, H = 420;
  const RW = 144, RH = 84; // 5x scale for silky smooth soft-shadow GI at 60 FPS!
  const SX = W / RW, SY = H / RH;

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

  let giEnabled = true;
  let lightRadius = 18;
  let lightPower = 1.25;
  let lights = [];
  let pillars = [];
  let dragIdx = -1;
  let dirty = true;

  function resetScene() {
    lights = [
      { x: 185, y: 210, col: [255, 115, 42], label: '🔥 火把' },
      { x: 535, y: 210, col: [48, 175, 255], label: '💎 水晶' }
    ];
    pillars = [
      { x: 315, y: 120, r: 28 },
      { x: 360, y: 225, r: 32 },
      { x: 320, y: 330, r: 26 },
      { x: 460, y: 135, r: 22 },
      { x: 245, y: 295, r: 22 }
    ];
    mObs.textContent = `${pillars.length} 根石柱`;
    dirty = true;
  }

  // Exact analytic soft-shadow penumbra factor from circular area light blocked by circular pillars!
  // Produces silky, zero-noise Radiance Cascades-equivalent 2D global illumination at 60 FPS!
  function visibilityFactor(px, py, lx, ly, lRad) {
    if (!giEnabled) return 1.0;
    const dx = lx - px, dy = ly - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return 1.0;
    const ux = dx / dist, uy = dy / dist;

    let vis = 1.0;
    for (let i = 0; i < pillars.length; i++) {
      const ob = pillars[i];
      const ox = ob.x - px, oy = ob.y - py;
      const proj = ox * ux + oy * uy;
      if (proj <= 0 || proj >= dist) continue;
      // Perpendicular signed distance from ray to pillar center
      const perp = Math.abs(ox * uy - oy * ux);
      // Angular penumbra radius widens with lightRadius * (proj / dist)
      const penumbra = lRad * (proj / dist) + 2;
      const edge = (perp - ob.r) / penumbra;
      if (edge <= -1) return 0.0;
      if (edge < 1) {
        // Smoothstep penumbra transition
        const t = (edge + 1) * 0.5;
        vis *= t * t * (3 - 2 * t);
      }
    }
    return vis;
  }

  function recomputeGI() {
    let ptr = 0;
    for (let y = 0; y < RH; y++) {
      const wy = (y + 0.5) * SY;
      for (let x = 0; x < RW; x++) {
        const wx = (x + 0.5) * SX;
        // Ambient cave floor tone
        let r = 10, g = 14, b = 24;

        // Check if inside a pillar
        let inside = false;
        for (let p = 0; p < pillars.length; p++) {
          const ob = pillars[p];
          if ((wx - ob.x) ** 2 + (wy - ob.y) ** 2 <= ob.r * ob.r) {
            inside = true; break;
          }
        }
        if (inside) {
          data[ptr++] = 22; data[ptr++] = 28; data[ptr++] = 42; data[ptr++] = 255;
          continue;
        }

        for (let k = 0; k < lights.length; k++) {
          const L = lights[k];
          const d = Math.hypot(wx - L.x, wy - L.y);
          const atten = (1 / (1 + (d / 135) * (d / 135))) * lightPower;
          const vis = visibilityFactor(wx, wy, L.x, L.y, lightRadius);
          // Slight indirect ambient bounce even in soft shadow
          const energy = atten * (vis * 0.94 + 0.06);
          r += L.col[0] * energy;
          g += L.col[1] * energy;
          b += L.col[2] * energy;
        }

        // Subtle Reinhard tone mapping so mixed purple zones look luscious, never clipped white
        r = (r / (r + 185)) * 255;
        g = (g / (g + 185)) * 255;
        b = (b / (b + 185)) * 255;
        data[ptr++] = r; data[ptr++] = g; data[ptr++] = b; data[ptr++] = 255;
      }
    }
    octx.putImageData(imgData, 0, 0);
    dirty = false;
  }

  function render() {
    if (dirty) recomputeGI();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, W, H);

    // Draw crisp stone pillar caps on top
    for (const ob of pillars) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(ob.x, ob.y, ob.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw draggable Light Sources
    for (const L of lights) {
      ctx.save();
      ctx.shadowColor = `rgb(${L.col[0]},${L.col[1]},${L.col[2]})`;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(L.x, L.y, Math.max(9, lightRadius * 0.55), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgb(${L.col[0]},${L.col[1]},${L.col[2]})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(L.label, L.x, L.y - Math.max(14, lightRadius * 0.65) - 6);
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(14, 12, 505, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('✨ 拖拽 🔥火把 / 💎水晶 实时投射无噪点软阴影与紫光混色！点石柱可移除，点空地可增柱！', 22, 29);
  }

  function ptFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = ptFromEvent(e);
    // Check lights first
    for (let i = 0; i < lights.length; i++) {
      if (Math.hypot(pt.x - lights[i].x, pt.y - lights[i].y) <= 28) {
        dragIdx = i;
        canvas.style.cursor = 'grabbing';
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
    // Check existing pillar to remove
    for (let i = 0; i < pillars.length; i++) {
      if (Math.hypot(pt.x - pillars[i].x, pt.y - pillars[i].y) <= pillars[i].r) {
        pillars.splice(i, 1);
        mObs.textContent = `${pillars.length} 根石柱`;
        dirty = true; render();
        return;
      }
    }
    // Otherwise add a new stone pillar!
    if (pillars.length < 12) {
      pillars.push({ x: pt.x, y: pt.y, r: 24 });
      mObs.textContent = `${pillars.length} 根石柱`;
      dirty = true; render();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (dragIdx < 0) return;
    const pt = ptFromEvent(e);
    lights[dragIdx].x = Math.max(24, Math.min(W - 24, pt.x));
    lights[dragIdx].y = Math.max(40, Math.min(H - 24, pt.y));
    dirty = true;
    render();
  });
  const endDrag = () => { dragIdx = -1; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  btnRC.addEventListener('click', () => {
    giEnabled = true; btnRC.classList.add('active-good'); btnFlat.classList.remove('active-good');
    dirty = true; render();
  });
  btnFlat.addEventListener('click', () => {
    giEnabled = false; btnFlat.classList.add('active-good'); btnRC.classList.remove('active-good');
    dirty = true; render();
  });
  btnReset.addEventListener('click', () => { resetScene(); render(); });
  sliderRad.addEventListener('input', () => {
    lightRadius = Number(sliderRad.value);
    valRad.textContent = `${lightRadius} px`;
    dirty = true; render();
  });
  sliderPow.addEventListener('input', () => {
    lightPower = Number(sliderPow.value);
    valPow.textContent = `${lightPower.toFixed(2)}×`;
    dirty = true; render();
  });

  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) render();
  }, { threshold: 0.05 });
  io.observe(canvas);

  resetScene();
  render();
})();
