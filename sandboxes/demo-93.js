(() => {
  const canvas = document.getElementById('v93-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnDraw = document.getElementById('v93-tool-draw');
  const btnErase = document.getElementById('v93-tool-erase');
  const optBits = document.getElementById('v93-show-bits');
  const btnRegen = document.getElementById('v93-regen');
  const btnClear = document.getElementById('v93-clear');
  const sliderTheme = document.getElementById('v93-theme');
  const valTheme = document.getElementById('v93-val-theme');

  const mMask = document.getElementById('v93-metric-mask');
  const mDesc = document.getElementById('v93-metric-desc');
  const mCount = document.getElementById('v93-metric-count');

  const W = 720, H = 420;
  const COLS = 18, ROWS = 10;
  const TILE = 38;
  const OX = (W - COLS * TILE) / 2;
  const OY = (H - ROWS * TILE) / 2 + 8;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const THEMES = [
    { name: '翠绿草地洞窟', bg: '#0c1624', dirt: '#6d4c3d', core: '#52382c', top: '#2ecc71', edge: '#8d6e63', bot: '#3e2723' },
    { name: '冰雪晶洞',     bg: '#091526', dirt: '#3b6998', core: '#284b70', top: '#a5f3fc', edge: '#60a5fa', bot: '#1e3a5f' },
    { name: '熔岩黑曜石',   bg: '#190b0c', dirt: '#3f3f46', core: '#27272a', top: '#fb923c', edge: '#71717a', bot: '#18181b' }
  ];

  let grid = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
  let tool = 'draw'; // 'draw' | 'erase'
  let showBits = true;
  let themeIdx = 0;
  let painting = false;
  let hoverC = -1, hoverR = -1;

  function isSolid(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    return grid[r][c] === 1;
  }

  function bitmask(c, r) {
    let m = 0;
    if (isSolid(c, r - 1)) m |= 1; // N
    if (isSolid(c + 1, r)) m |= 2; // E
    if (isSolid(c, r + 1)) m |= 4; // S
    if (isSolid(c - 1, r)) m |= 8; // W
    return m;
  }

  function maskDesc(m) {
    if (m === 15) return '四面全连：深层岩芯';
    if (m === 0) return '孤立浮岛块';
    const top = !(m & 1), bot = !(m & 4), left = !(m & 8), right = !(m & 2);
    if (top && left && right) return '草顶孤峰柱';
    if (top && left) return '左上草皮圆角';
    if (top && right) return '右上草皮圆角';
    if (top) return '平坦草皮顶面';
    if (bot) return '悬空洞窟石底';
    if (left || right) return '垂直悬崖岩壁';
    return '内部过渡砖';
  }

  function generateCave() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        // Nice platformer cave silhouette
        const ground = r >= 7 || (r >= 5 && (c < 5 || c > 12));
        const island = (r === 3 || r === 4) && c >= 6 && c <= 10;
        const arch = r <= 1 && (c < 4 || c > 13);
        const noise = Math.random() < 0.14;
        grid[r][c] = (ground || island || arch) ? 1 : (noise && r > 2 ? 1 : 0);
      }
    }
    render();
  }

  function drawAutoTile(c, r, m, th) {
    const x = OX + c * TILE;
    const y = OY + r * TILE;
    const n = (m & 1) !== 0;
    const e = (m & 2) !== 0;
    const s = (m & 4) !== 0;
    const w = (m & 8) !== 0;

    // Corner radii only where BOTH adjacent sides are open!
    const rTL = (!n && !w) ? 10 : 0;
    const rTR = (!n && !e) ? 10 : 0;
    const rBR = (!s && !e) ? 10 : 0;
    const rBL = (!s && !w) ? 10 : 0;

    ctx.beginPath();
    ctx.moveTo(x + rTL, y);
    ctx.lineTo(x + TILE - rTR, y);
    if (rTR) ctx.quadraticCurveTo(x + TILE, y, x + TILE, y + rTR);
    ctx.lineTo(x + TILE, y + TILE - rBR);
    if (rBR) ctx.quadraticCurveTo(x + TILE, y + TILE, x + TILE - rBR, y + TILE);
    ctx.lineTo(x + rBL, y + TILE);
    if (rBL) ctx.quadraticCurveTo(x, y + TILE, x, y + TILE - rBL);
    ctx.lineTo(x, y + rTL);
    if (rTL) ctx.quadraticCurveTo(x, y, x + rTL, y);
    ctx.closePath();

    ctx.fillStyle = m === 15 ? th.core : th.dirt;
    ctx.fill();

    // Subtle rocky speckle inside
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + 8, y + 14, 6, 5);
    ctx.fillRect(x + 22, y + 24, 5, 4);

    // Top grass/snow/lava crust if North is open!
    if (!n) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = th.top;
      ctx.fillRect(x, y, TILE, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, TILE, 3);
      ctx.restore();
    }
    // Bottom dark stone overhang shadow if South is open
    if (!s) {
      ctx.fillStyle = th.bot;
      ctx.fillRect(x + (w ? 0 : 4), y + TILE - 5, TILE - (w ? 0 : 4) - (e ? 0 : 4), 5);
    }
    // Side bevel highlights
    if (!w) {
      ctx.fillStyle = th.edge;
      ctx.fillRect(x, y + (n ? 0 : 8), 3, TILE - (n ? 0 : 8) - (s ? 0 : 5));
    }
    if (!e) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + TILE - 3, y + (n ? 0 : 8), 3, TILE - (n ? 0 : 8) - (s ? 0 : 5));
    }

    // Bitmask number overlay
    if (showBits) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(m), x + TILE / 2, y + TILE / 2 + 5);
      ctx.textAlign = 'left';
    }
  }

  function render() {
    const th = THEMES[themeIdx];
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🧱 左键铺砖 / 右键挖洞（每格自动算 上1·右2·下4·左8 位掩码，秒修草顶与圆角！）', 18, 22);

    // Subtle empty grid
    ctx.strokeStyle = 'rgba(148,163,184,0.09)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(OX, OY + r * TILE); ctx.lineTo(OX + COLS * TILE, OY + r * TILE); ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(OX + c * TILE, OY); ctx.lineTo(OX + c * TILE, OY + ROWS * TILE); ctx.stroke();
    }

    let solidCount = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === 1) {
          solidCount++;
          drawAutoTile(c, r, bitmask(c, r), th);
        }
      }
    }

    // Hover highlight
    if (hoverC >= 0 && hoverC < COLS && hoverR >= 0 && hoverR < ROWS) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.strokeRect(OX + hoverC * TILE + 1, OY + hoverR * TILE + 1, TILE - 2, TILE - 2);
      if (grid[hoverR][hoverC] === 1) {
        const m = bitmask(hoverC, hoverR);
        mMask.textContent = `0b${m.toString(2).padStart(4, '0')} (${m})`;
        mDesc.textContent = maskDesc(m);
      } else {
        mMask.textContent = '空空气格';
        mDesc.textContent = '点击铺设地形块';
      }
    }
    mCount.textContent = `${solidCount} 块`;
  }

  function cellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    const c = Math.floor((mx - OX) / TILE);
    const r = Math.floor((my - OY) / TILE);
    return { c, r };
  }

  function applyPaint(e) {
    const { c, r } = cellFromEvent(e);
    hoverC = c; hoverR = r;
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    const erase = (e.buttons === 2) || tool === 'erase';
    grid[r][c] = erase ? 0 : 1;
    render();
  }

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    painting = true;
    applyPaint(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    const { c, r } = cellFromEvent(e);
    hoverC = c; hoverR = r;
    if (painting) applyPaint(e);
    else render();
  });
  window.addEventListener('pointerup', () => { painting = false; });

  btnDraw.addEventListener('click', () => {
    tool = 'draw'; btnDraw.classList.add('active-good'); btnErase.classList.remove('active-good');
  });
  btnErase.addEventListener('click', () => {
    tool = 'erase'; btnErase.classList.add('active-good'); btnDraw.classList.remove('active-good');
  });
  optBits.addEventListener('change', () => { showBits = optBits.checked; render(); });
  btnRegen.addEventListener('click', generateCave);
  btnClear.addEventListener('click', () => {
    grid.forEach(row => row.fill(0));
    render();
  });
  sliderTheme.addEventListener('input', () => {
    themeIdx = Number(sliderTheme.value);
    valTheme.textContent = THEMES[themeIdx].name;
    render();
  });

  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) render();
  }, { threshold: 0.05 });
  io.observe(canvas);

  generateCave();
})();
