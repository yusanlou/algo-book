(() => {
  const canvas = document.getElementById('v97-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnJumpFar = document.getElementById('v97-jump-far');
  const btnJumpHome = document.getElementById('v97-jump-home');
  const btnSeed = document.getElementById('v97-seed');

  const mPos = document.getElementById('v97-metric-pos');
  const mSeed = document.getElementById('v97-metric-seed');
  const mStar = document.getElementById('v97-metric-star');
  const inspectEl = document.getElementById('v97-inspect');

  const W = 720, H = 420;
  const CELL = 72; // Each sector is 72x72 px
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Stateless Squirrel3 spatial hash — O(1), 0 bytes stored!
  function hashU32(x, y, seed) {
    let h = Math.imul(x | 0, 0xB5297A4D) ^ Math.imul(y | 0, 0x68E31DA4) ^ Math.imul(seed | 0, 0x1B56C4E9);
    h = Math.imul(h ^ (h >>> 13), 0x85EBCA6B);
    h = Math.imul(h ^ (h >>> 16), 0xC2B2AE35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  const BIOMES = ['熔岩炽星', '翡翠森林星', '冰晶海洋星', '紫晶气态巨星', '荒漠遗迹星', '黄金戴森星'];
  const COLORS = ['#fb7185', '#34d399', '#38bdf8', '#c084fc', '#fbbf24', '#fde047'];

  function planetAt(gx, gy, seed) {
    const h0 = hashU32(gx, gy, seed);
    if ((h0 % 100) > 42) return null; // ~43% of sectors contain a star system
    const h1 = hashU32(gx, gy, seed + 1337);
    const ox = 16 + (h1 & 0xFF) / 255 * (CELL - 32);
    const oy = 16 + ((h1 >>> 8) & 0xFF) / 255 * (CELL - 32);
    const r = 6 + ((h0 >>> 8) % 14);
    const biomeIdx = (h0 >>> 16) % BIOMES.length;
    const hasRing = ((h0 >>> 22) & 3) === 0;
    const moons = (h1 >>> 20) % 4;
    return {
      gx, gy, ox, oy, r,
      biome: BIOMES[biomeIdx],
      color: COLORS[biomeIdx],
      hasRing,
      moons,
      hex: '0x' + h0.toString(16).toUpperCase().padStart(8, '0')
    };
  }

  let seed = 42;
  let camX = 0, camY = 0; // world pixels (can jump to billions!)
  let dragging = false;
  let dragStart = null;
  let hoverPlanet = null;
  let tPhase = 0;

  function render() {
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, W, H);

    const startGX = Math.floor((camX - W / 2) / CELL) - 1;
    const endGX = Math.floor((camX + W / 2) / CELL) + 1;
    const startGY = Math.floor((camY - H / 2) / CELL) - 1;
    const endGY = Math.floor((camY + H / 2) / CELL) + 1;

    // Subtle sector grid lines
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let gx = startGX; gx <= endGX; gx++) {
      const sx = gx * CELL - camX + W / 2;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
    }
    for (let gy = startGY; gy <= endGY; gy++) {
      const sy = gy * CELL - camY + H / 2;
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
    }

    // Generate & draw visible sectors on-the-fly (0 bytes persisted!)
    for (let gy = startGY; gy <= endGY; gy++) {
      for (let gx = startGX; gx <= endGX; gx++) {
        const p = planetAt(gx, gy, seed);
        if (!p) continue;
        const sx = gx * CELL + p.ox - camX + W / 2;
        const sy = gy * CELL + p.oy - camY + H / 2;
        const isHov = hoverPlanet && hoverPlanet.gx === gx && hoverPlanet.gy === gy;

        // Ring
        if (p.hasRing) {
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(sx, sy, p.r * 1.9, p.r * 0.55, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Planet body
        ctx.save();
        ctx.shadowColor = p.color;
        ctx.shadowBlur = isHov ? 20 : 10;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Orbiting moons
        for (let m = 0; m < p.moons; m++) {
          const ang = tPhase * (1.2 + m * 0.5) + m * 2.1;
          const mr = p.r + 7 + m * 5;
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(sx + Math.cos(ang) * mr, sy + Math.sin(ang) * mr * 0.65, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isHov) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(sx, sy, p.r + 6, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    // Center crosshair
    ctx.strokeStyle = 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 10, H / 2); ctx.lineTo(W / 2 + 10, H / 2);
    ctx.moveTo(W / 2, H / 2 - 10); ctx.lineTo(W / 2, H / 2 + 10);
    ctx.stroke();

    // Top HUD
    const cgx = Math.round(camX / CELL);
    const cgy = Math.round(camY / CELL);
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(12, 10, 495, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11.5px ui-monospace, monospace';
    ctx.fillText(`🌌 按住拖拽无限星海 | 当前星区 (${cgx}, ${cgy}) | 存档占用: 0 Bytes`, 20, 27);

    mPos.textContent = `(${cgx}, ${cgy})`;
    mSeed.textContent = `宇宙种子：Seed #${seed}`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    tPhase += dt;
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.style.cursor = 'grabbing';
    dragStart = { x: e.clientX, y: e.clientY, cx: camX, cy: camY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;

    if (dragging && dragStart) {
      camX = dragStart.cx - (e.clientX - dragStart.x) * (W / rect.width);
      camY = dragStart.cy - (e.clientY - dragStart.y) * (H / rect.height);
      return;
    }

    // Hit test planet under cursor
    const wx = mx - W / 2 + camX;
    const wy = my - H / 2 + camY;
    const gx = Math.floor(wx / CELL);
    const gy = Math.floor(wy / CELL);
    const p = planetAt(gx, gy, seed);
    if (p && Math.hypot(wx - (gx * CELL + p.ox), wy - (gy * CELL + p.oy)) <= p.r + 10) {
      hoverPlanet = p;
      mStar.textContent = `哈希：${p.hex}`;
      inspectEl.innerHTML =
        `<strong>🌟 坐标 (${p.gx}, ${p.gy}) · ${p.biome}</strong><br>` +
        `32位哈希指纹：<code>${p.hex}</code><br>` +
        `切分属性：半径 <strong>${p.r}</strong> · 卫星 <strong>${p.moons} 颗</strong> · 光环 <strong>${p.hasRing ? '有 ✨' : '无'}</strong>`;
    } else {
      hoverPlanet = null;
    }
  });
  const endDrag = () => { dragging = false; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  btnJumpFar.addEventListener('click', () => {
    camX = 888888 * CELL;
    camY = -420000 * CELL;
  });
  btnJumpHome.addEventListener('click', () => {
    camX = 0; camY = 0;
  });
  btnSeed.addEventListener('click', () => {
    seed = (seed * 73 + 19) % 997 + 1;
    btnSeed.textContent = `🎲 切换宇宙种子 #${seed}`;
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
