(() => {
  const canvas = document.getElementById('v59-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnF3 = document.getElementById('v59-fold-3');
  const btnF6 = document.getElementById('v59-fold-6');
  const btnF8 = document.getElementById('v59-fold-8');
  const btnF12 = document.getElementById('v59-fold-12');
  const optMirror = document.getElementById('v59-mirror');
  const btnAuto = document.getElementById('v59-auto');
  const btnClear = document.getElementById('v59-clear');
  const sliderW = document.getElementById('v59-width');
  const valW = document.getElementById('v59-val-width');

  const mGroup = document.getElementById('v59-metric-group');
  const mElem = document.getElementById('v59-metric-elem');
  const mStrokes = document.getElementById('v59-metric-strokes');
  const mPower = document.getElementById('v59-metric-power');

  const W = 720, H = 420;
  const CX = W / 2, CY = H / 2;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const PALETTES = {
    3:  { elem: '烈焰火环阵', c1: '#fb7185', c2: '#fb923c', c3: '#fde047' },
    6:  { elem: '寒冰霜花阵', c1: '#38bdf8', c2: '#818cf8', c3: '#e0f2fe' },
    8:  { elem: '雷霆天罚阵', c1: '#c084fc', c2: '#f472b6', c3: '#fde047' },
    12: { elem: '星穹圣殿阵', c1: '#34d399', c2: '#38bdf8', c3: '#fef08a' }
  };

  let folds = 6;
  let mirror = true;
  let brushW = 2.5;
  let segments = []; // { x1, y1, x2, y2, hueT, w }
  let drawing = false;
  let lastPt = null;
  let autoAnim = null; // { t, pts, idx }
  let rotAngle = 0;

  function updateMetrics() {
    const mult = folds * (mirror ? 2 : 1);
    const pal = PALETTES[folds];
    mGroup.textContent = `${mirror ? 'D' : 'C'}${folds}（${mult} 倍复制）`;
    mElem.textContent = `派系：${pal.elem}`;
    mStrokes.textContent = `${segments.length} → ${segments.length * mult} 段`;
    const power = Math.min(999, Math.round(segments.length * mult * 0.45));
    mPower.textContent = segments.length === 0
      ? '法阵威力：等待绘制'
      : `法阵威力：${power}（${power > 500 ? '神话级 ✨' : power > 200 ? '史诗级 🔥' : '入门法印'}）`;
  }

  function startAutoRune() {
    segments = [];
    const pts = [];
    // Generate an elegant parametric rose/rune curve for auto-casting
    const steps = 95;
    const seedA = 1.5 + Math.random() * 2.5;
    const seedB = 2.5 + Math.random() * 3.0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = 34 + 132 * Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.cos(t * Math.PI * seedA));
      const a = t * (Math.PI * 1.35) + 0.25 * Math.sin(t * Math.PI * seedB);
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, hueT: t });
    }
    autoAnim = { pts, idx: 0 };
  }

  function render() {
    // Deep cosmic background
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, W, H);

    // Subtle radial guide rings & symmetry axes
    ctx.save();
    ctx.translate(CX, CY);

    // Concentric arcane circles
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    [55, 115, 175].forEach(rad => {
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
    });

    // Symmetry axis spokes
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    ctx.setLineDash([4, 5]);
    for (let k = 0; k < folds; k++) {
      const a = (k * Math.PI * 2) / folds;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 185, Math.sin(a) * 185);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Slowly rotate the completed magic circle for extra alive feel
    ctx.rotate(rotAngle);

    // Draw symmetric glowing segments
    const pal = PALETTES[folds];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';

    for (let k = 0; k < folds; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / folds);

      for (const s of segments) {
        const col = s.hueT < 0.5 ? pal.c1 : (s.hueT < 0.85 ? pal.c2 : pal.c3);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = s.w;

        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();

        if (mirror) {
          ctx.beginPath();
          ctx.moveTo(s.x1, -s.y1);
          ctx.lineTo(s.x2, -s.y2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.restore();

    // HUD hint
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`🪄 按住鼠标在画布上随手划动绘制（当前：${mirror ? '二面体群 D' : '循环群 C'}${folds} · ${PALETTES[folds].elem}）`, 16, 24);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!drawing) rotAngle += dt * 0.14;

    if (autoAnim) {
      for (let step = 0; step < 3 && autoAnim.idx < autoAnim.pts.length - 1; step++) {
        const p1 = autoAnim.pts[autoAnim.idx];
        const p2 = autoAnim.pts[autoAnim.idx + 1];
        segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, hueT: p1.hueT, w: brushW });
        autoAnim.idx++;
      }
      updateMetrics();
      if (autoAnim.idx >= autoAnim.pts.length - 1) autoAnim = null;
    }

    render();
    requestAnimationFrame(tick);
  }

  function getLocalPt(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W - CX;
    const my = ((e.clientY - rect.top) / rect.height) * H - CY;
    // Un-rotate into current rune space so strokes match cursor exactly!
    const cos = Math.cos(-rotAngle), sin = Math.sin(-rotAngle);
    return { x: mx * cos - my * sin, y: mx * sin + my * cos };
  }

  canvas.addEventListener('pointerdown', (e) => {
    autoAnim = null;
    drawing = true;
    lastPt = getLocalPt(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !lastPt) return;
    const pt = getLocalPt(e);
    if (Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) >= 2.5) {
      segments.push({
        x1: lastPt.x, y1: lastPt.y, x2: pt.x, y2: pt.y,
        hueT: (segments.length % 60) / 60, w: brushW
      });
      if (segments.length > 420) segments.shift();
      lastPt = pt;
      updateMetrics();
    }
  });
  const endDraw = () => { drawing = false; lastPt = null; };
  canvas.addEventListener('pointerup', endDraw);
  canvas.addEventListener('pointercancel', endDraw);

  function setFolds(n, activeBtn) {
    folds = n;
    [btnF3, btnF6, btnF8, btnF12].forEach(b => b.classList.remove('active-good'));
    activeBtn.classList.add('active-good');
    updateMetrics();
  }
  btnF3.addEventListener('click', () => setFolds(3, btnF3));
  btnF6.addEventListener('click', () => setFolds(6, btnF6));
  btnF8.addEventListener('click', () => setFolds(8, btnF8));
  btnF12.addEventListener('click', () => setFolds(12, btnF12));
  optMirror.addEventListener('change', () => { mirror = optMirror.checked; updateMetrics(); });
  btnAuto.addEventListener('click', startAutoRune);
  btnClear.addEventListener('click', () => { autoAnim = null; segments = []; updateMetrics(); });
  sliderW.addEventListener('input', () => {
    brushW = Number(sliderW.value);
    valW.textContent = `${brushW.toFixed(1)} px`;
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

  startAutoRune();
  updateMetrics();
  requestAnimationFrame(tick);
})();
