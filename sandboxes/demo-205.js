(() => {
  const canvas = document.getElementById('v205-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFire = document.getElementById('v205-fire');
  const btnMulti = document.getElementById('v205-multi');
  const btnReset = document.getElementById('v205-reset');
  const sliderE = document.getElementById('v205-e');
  const valE = document.getElementById('v205-val-e');

  const mScore = document.getElementById('v205-metric-score');
  const mMult = document.getElementById('v205-metric-mult');
  const mBalls = document.getElementById('v205-metric-balls');
  const mHits = document.getElementById('v205-metric-hits');

  const W = 720, H = 420;
  const LAUNCHER = { x: W / 2, y: 42 };
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let baseE = 1.08;
  let pegs = [];
  let balls = [];
  let floats = [];
  let aim = { x: W / 2 + 60, y: 200 };
  let score = 0, mult = 1.0, totalHits = 0;

  function buildBoard() {
    pegs = [];
    balls = [];
    floats = [];
    score = 0; mult = 1.0; totalHits = 0;

    // Staggered hexagonal Peglin peg grid
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const cols = r % 2 === 0 ? 9 : 8;
      const startX = r % 2 === 0 ? 110 : 142;
      for (let c = 0; c < cols; c++) {
        const px = startX + c * 62;
        const py = 120 + r * 54;
        const roll = Math.random();
        let type = 'normal', col = '#38bdf8';
        if (roll < 0.14) { type = 'split'; col = '#c084fc'; }
        else if (roll < 0.30) { type = 'crit'; col = '#34d399'; }
        else if (roll < 0.46) { type = 'boost'; col = '#fb923c'; }
        pegs.push({ x: px, y: py, r: 10, type, col, flash: 0, cd: 0 });
      }
    }
  }

  function fireBall(angleOffset = 0) {
    if (balls.length > 35) return;
    const ang = Math.atan2(aim.y - LAUNCHER.y, aim.x - LAUNCHER.x) + angleOffset;
    balls.push({
      x: LAUNCHER.x, y: LAUNCHER.y + 8,
      vx: Math.cos(ang) * 340, vy: Math.max(80, Math.sin(ang) * 340),
      r: 7, stall: 0
    });
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Launcher aim dotted line
    const ang = Math.atan2(Math.max(40, aim.y - LAUNCHER.y), aim.x - LAUNCHER.x);
    ctx.strokeStyle = 'rgba(250,204,21,0.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(LAUNCHER.x, LAUNCHER.y);
    ctx.lineTo(LAUNCHER.x + Math.cos(ang) * 140, LAUNCHER.y + Math.sin(ang) * 140);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(LAUNCHER.x, LAUNCHER.y, 11, 0, Math.PI * 2); ctx.fill();

    // Draw Pegs
    for (const p of pegs) {
      ctx.save();
      if (p.flash > 0.05) {
        ctx.shadowColor = p.col;
        ctx.shadowBlur = 18 * p.flash;
      }
      ctx.fillStyle = p.flash > 0.3 ? '#ffffff' : p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.flash * 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();

      if (p.type !== 'normal') {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.type === 'split' ? '×3' : (p.type === 'crit' ? '★' : '⚡'), p.x, p.y + 3.5);
      }
    }

    // Draw Pinballs
    for (const b of balls) {
      ctx.save();
      ctx.shadowColor = '#f8fafc';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Floating score numbers
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.col;
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 290, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('🎯 移动鼠标瞄准并点击发射弹珠！', 22, 26);

    mScore.textContent = Math.round(score).toLocaleString();
    mMult.textContent = `当前倍率：×${mult.toFixed(1)}`;
    mBalls.textContent = `${balls.length} 颗`;
    mHits.textContent = `累计连撞：${totalHits} 次`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;

    for (const p of pegs) {
      p.flash = Math.max(0, p.flash - dt * 3.5);
      p.cd = Math.max(0, p.cd - dt);
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += 520 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < b.r + 12) { b.x = b.r + 12; b.vx = Math.abs(b.vx) * 0.9; }
      if (b.x > W - b.r - 12) { b.x = W - b.r - 12; b.vx = -Math.abs(b.vx) * 0.9; }
      if (b.y < b.r + 10) { b.y = b.r + 10; b.vy = Math.abs(b.vy) * 0.85; }

      // Anti-stuck nudge
      if (Math.abs(b.vy) < 25) { b.stall += dt; if (b.stall > 1.2) { b.vy += 120; b.stall = 0; } }
      else b.stall = 0;

      // Peg collisions
      for (const p of pegs) {
        const dx = b.x - p.x, dy = b.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const minDist = b.r + p.r;
        if (d < minDist) {
          const nx = dx / d, ny = dy / d;
          b.x = p.x + nx * minDist;
          b.y = p.y + ny * minDist;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            const e = p.type === 'boost' ? Math.max(1.28, baseE + 0.18) : baseE;
            b.vx -= (1 + e) * vn * nx;
            b.vy -= (1 + e) * vn * ny;
            // Speed cap so super-elasticity never tunnels!
            const sp = Math.hypot(b.vx, b.vy);
            if (sp > 620) { b.vx = (b.vx / sp) * 620; b.vy = (b.vy / sp) * 620; }

            if (p.cd <= 0) {
              p.cd = 0.08;
              p.flash = 1.0;
              totalHits++;
              if (p.type === 'crit') {
                mult += 0.5;
                floats.push({ x: p.x, y: p.y - 12, text: `×${mult.toFixed(1)}!`, col: '#6ee7b7', life: 0.7, maxLife: 0.7 });
              } else if (p.type === 'split' && balls.length < 28) {
                balls.push({ x: b.x, y: b.y, vx: b.vx * 0.85 - 95, vy: b.vy * 0.85 - 60, r: 7, stall: 0 });
                balls.push({ x: b.x, y: b.y, vx: b.vx * 0.85 + 95, vy: b.vy * 0.85 - 60, r: 7, stall: 0 });
                floats.push({ x: p.x, y: p.y - 12, text: '分裂 ×3!', col: '#e879f9', life: 0.8, maxLife: 0.8 });
              }
              const pts = Math.round(15 * mult);
              score += pts;
              floats.push({ x: p.x, y: p.y - 4, text: `+${pts}`, col: '#fde047', life: 0.55, maxLife: 0.55 });
            }
          }
        }
      }

      if (b.y > H + 20) balls.splice(i, 1);
    }

    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].y -= 28 * dt; floats[i].life -= dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    aim.x = ((e.clientX - rect.left) / rect.width) * W;
    aim.y = ((e.clientY - rect.top) / rect.height) * H;
  });
  canvas.addEventListener('pointerdown', () => fireBall(0));
  btnFire.addEventListener('click', () => fireBall((Math.random() - 0.5) * 0.2));
  btnMulti.addEventListener('click', () => {
    for (let k = -2; k <= 2; k++) fireBall(k * 0.14);
  });
  btnReset.addEventListener('click', buildBoard);
  sliderE.addEventListener('input', () => {
    baseE = Number(sliderE.value);
    valE.textContent = baseE.toFixed(2);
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

  buildBoard();
  fireBall(0.12);
  requestAnimationFrame(tick);
})();
