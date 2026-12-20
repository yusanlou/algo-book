(() => {
  const $ = (id) => document.getElementById('v48-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420, COLS = 36, ROWS = 21, CELL = 20;

  // 0 = Water, 1 = Land, 2 = Bridge
  const grid = new Uint8Array(COLS * ROWS);
  const compId = new Int32Array(COLS * ROWS);
  const parent = new Int32Array(COLS * ROWS);

  const PLANT = { x: 5, y: 10 };
  const CITIES = [
    { x: 18, y: 5,  name: '北港城' },
    { x: 30, y: 10, name: '东海城' },
    { x: 20, y: 16, name: '南湾城' }
  ];

  const PAL = ['#10b981', '#3b82f6', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];

  let tool = 'cut'; // 'cut' | 'build' | 'flood'
  let colorByComp = true;
  let pointerDown = false;
  let isVisible = true, rafId = 0, animT = 0;

  // Animated BFS Flood Fill wave state!
  let floodQueue = [];
  let floodVisited = new Uint8Array(COLS * ROWS);
  let floodWave = new Float32Array(COLS * ROWS);
  let sparks = [];

  function idx(x, y) { return y * COLS + x; }

  function initMap() {
    grid.fill(0);
    floodQueue = []; floodVisited.fill(0); floodWave.fill(0); sparks = [];
    const fillDisk = (cx, cy, rx, ry) => {
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
          if (d <= 1) grid[idx(x, y)] = 1;
        }
      }
    };
    fillDisk(5, 10, 4.2, 5.2);   // Power plant island
    fillDisk(18, 5, 4.5, 3.2);   // North island
    fillDisk(20, 16, 4.5, 3.2);  // South island
    fillDisk(30, 10, 4.4, 4.6);  // East island

    // Strategic bridges connecting the archipelago
    for (let x = 9; x <= 14; x++) grid[idx(x, 7)] = 2;
    for (let x = 9; x <= 15; x++) grid[idx(x, 14)] = 2;
    for (let y = 8; y <= 13; y++) grid[idx(18, y)] = 2;
    for (let x = 22; x <= 26; x++) grid[idx(x, 7)] = 2;
    for (let x = 24; x <= 27; x++) grid[idx(x, 14)] = 2;

    recomputeUnionFind();
  }

  function ufFind(x) {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  }
  function ufUnion(a, b) {
    const ra = ufFind(a), rb = ufFind(b);
    if (ra !== rb) parent[ra] = rb;
  }

  function recomputeUnionFind() {
    const t0 = performance.now();
    for (let i = 0; i < parent.length; i++) parent[i] = i;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        if (!grid[i]) continue;
        if (x + 1 < COLS && grid[i + 1]) ufUnion(i, i + 1);
        if (y + 1 < ROWS && grid[i + COLS]) ufUnion(i, i + COLS);
      }
    }
    const rootToIdx = new Map();
    let count = 0;
    compId.fill(-1);
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) continue;
      const r = ufFind(i);
      if (!rootToIdx.has(r)) rootToIdx.set(r, count++);
      compId[i] = rootToIdx.get(r);
    }

    const plantRoot = ufFind(idx(PLANT.x, PLANT.y));
    let powered = 0;
    for (const c of CITIES) {
      c.powered = grid[idx(c.x, c.y)] > 0 && ufFind(idx(c.x, c.y)) === plantRoot;
      if (c.powered) powered++;
    }
    const ms = (performance.now() - t0).toFixed(2);
    $('metric-power').textContent = `${powered} / ${CITIES.length}`;
    $('metric-status').textContent = powered === CITIES.length ? '全岛电网畅通！' : `⚠️ ${CITIES.length - powered} 座城市已断电！`;
    $('box-power').className = 'metric-box ' + (powered === CITIES.length ? 'good' : 'bad');
    $('metric-comp').textContent = `${count} 块`;
    $('metric-ms').textContent = `并查集耗时：${ms} ms`;
  }

  function startFlood(gx, gy) {
    if (!grid[idx(gx, gy)]) return;
    floodVisited.fill(0); floodWave.fill(0);
    floodQueue = [gx, gy];
    floodVisited[idx(gx, gy)] = 1;
    floodWave[idx(gx, gy)] = 1;
  }

  function step() {
    animT += 0.06;
    // Advance animated BFS flood wave 1 layer per 2 frames
    if (floodQueue.length) {
      const nextQ = [];
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      for (let k = 0; k < floodQueue.length; k += 2) {
        const cx = floodQueue[k], cy = floodQueue[k + 1];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
          const ni = idx(nx, ny);
          if (grid[ni] && !floodVisited[ni]) {
            floodVisited[ni] = 1;
            floodWave[ni] = 1;
            nextQ.push(nx, ny);
          }
        }
      }
      floodQueue = nextQ;
    }
    for (let i = 0; i < floodWave.length; i++) {
      if (floodWave[i] > 0) floodWave[i] = Math.max(0, floodWave[i] - 0.025);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx; s.y += s.vy; s.life -= 0.04;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  function draw() {
    // Deep ocean backdrop with subtle wave shimmer
    ctx.fillStyle = '#0c1f33'; ctx.fillRect(0, 0, W, H);
    const plantComp = compId[idx(PLANT.x, PLANT.y)];

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        const px = x * CELL, py = y * CELL;
        if (!grid[i]) {
          ctx.strokeStyle = 'rgba(56,189,248,0.06)';
          ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
          continue;
        }
        const cid = compId[i];
        const isPowered = cid === plantComp;
        if (grid[i] === 2) {
          // Bridge tile
          ctx.fillStyle = colorByComp ? PAL[cid % PAL.length] : (isPowered ? '#d97706' : '#64748b');
          ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
          ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.2;
          ctx.strokeRect(px + 3, py + 3, CELL - 6, CELL - 6);
        } else {
          // Land tile
          ctx.fillStyle = colorByComp ? PAL[cid % PAL.length] : (isPowered ? '#16a34a' : '#475569');
          ctx.globalAlpha = isPowered ? 0.88 : 0.52;
          ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
          ctx.globalAlpha = 1;
        }
        // BFS Flood fill bright pulse highlight!
        if (floodWave[i] > 0.02) {
          ctx.fillStyle = `rgba(255, 255, 255, ${floodWave[i] * 0.72})`;
          ctx.fillRect(px, py, CELL, CELL);
        }
      }
    }

    // Power Plant icon
    const plx = PLANT.x * CELL + CELL / 2, ply = PLANT.y * CELL + CELL / 2;
    const pg = ctx.createRadialGradient(plx, ply, 4, plx, ply, 36 + Math.sin(animT) * 4);
    pg.addColorStop(0, 'rgba(250,204,21,0.7)'); pg.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(plx, ply, 40, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(plx, ply, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#eab308'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡', plx, ply);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('发电站', plx, ply + 26);

    // Cities (glow green when powered, flash red blackout alarm when disconnected!)
    for (const c of CITIES) {
      const cx = c.x * CELL + CELL / 2, cy = c.y * CELL + CELL / 2;
      ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fillStyle = c.powered ? '#14532d' : (Math.sin(animT * 2.5) > 0 ? '#7f1d1d' : '#334155');
      ctx.fill();
      ctx.strokeStyle = c.powered ? '#4ade80' : '#ef4444'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.font = '17px sans-serif'; ctx.fillText(c.powered ? '🏙️' : '🌑', cx, cy);
      ctx.fillStyle = c.powered ? '#bbf7d0' : '#fca5a5';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(c.name + (c.powered ? ' ✓' : ' 断电!'), cx, cy + 26);
    }

    // Bomb sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    step(); draw();
    if (isVisible) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !rafId) rafId = requestAnimationFrame(loop); }

  function applyPointer(e) {
    const r = canvas.getBoundingClientRect();
    const gx = Math.max(0, Math.min(COLS - 1, Math.floor(((e.clientX - r.left) / r.width) * COLS)));
    const gy = Math.max(0, Math.min(ROWS - 1, Math.floor(((e.clientY - r.top) / r.height) * ROWS)));
    const isProtected = (gx === PLANT.x && gy === PLANT.y) || CITIES.some((c) => c.x === gx && c.y === gy);
    if (tool === 'flood') {
      startFlood(gx, gy);
    } else if (tool === 'cut') {
      if (!isProtected && grid[idx(gx, gy)]) {
        grid[idx(gx, gy)] = 0;
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2;
          sparks.push({ x: gx * CELL + 10, y: gy * CELL + 10, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, life: 1, col: '#fb923c' });
        }
        recomputeUnionFind();
      }
    } else if (tool === 'build') {
      if (!grid[idx(gx, gy)]) {
        grid[idx(gx, gy)] = 2;
        recomputeUnionFind();
      }
    }
  }

  canvas.addEventListener('pointerdown', (e) => { pointerDown = true; canvas.setPointerCapture(e.pointerId); applyPointer(e); });
  canvas.addEventListener('pointermove', (e) => { if (pointerDown && tool !== 'flood') applyPointer(e); });
  canvas.addEventListener('pointerup', () => { pointerDown = false; });

  const setTool = (t) => {
    tool = t;
    $('tool-cut').className = 'btn' + (t === 'cut' ? ' active-bad' : '');
    $('tool-build').className = 'btn' + (t === 'build' ? ' active-good' : '');
    $('tool-flood').className = 'btn' + (t === 'flood' ? ' active' : '');
  };
  $('tool-cut').onclick = () => setTool('cut');
  $('tool-build').onclick = () => setTool('build');
  $('tool-flood').onclick = () => setTool('flood');
  $('opt-color').onchange = (e) => { colorByComp = e.target.checked; };
  $('reset').onclick = initMap;

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  initMap(); ensureLoop();
})();
