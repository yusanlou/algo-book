(() => {
  const canvas = document.getElementById('v207-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnSpin = document.getElementById('v207-spin');
  const btnReset = document.getElementById('v207-reset');
  const sliderR = document.getElementById('v207-r');
  const valR = document.getElementById('v207-val-r');

  const mSpd = document.getElementById('v207-metric-spd');
  const mRpm = document.getElementById('v207-metric-rpm');
  const mPins = document.getElementById('v207-metric-pins');
  const mState = document.getElementById('v207-metric-state');

  const W = 720, H = 420;
  const PIVOT = { x: 165, y: 215 };
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let chainR = 74;
  let holding = false;
  let released = false;
  let theta = 0;
  let omega = 2.6;
  let ball = { x: 0, y: 0, vx: 0, vy: 0, r: 15, trail: [] };
  let pins = [];
  let knocked = 0;

  function setupPins() {
    pins = [];
    knocked = 0;
    // 10-pin bowling triangle formation on the right!
    const startX = 525, cy = 215;
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row <= col; row++) {
        pins.push({
          x: startX + col * 36,
          y: cy + (row - col / 2) * 38,
          vx: 0, vy: 0, r: 12, hit: false
        });
      }
    }
    resetBall();
  }

  function resetBall() {
    released = false;
    holding = false;
    omega = 2.6;
    ball.trail = [];
  }

  function releaseWhip() {
    if (released) return;
    released = true;
    holding = false;
    // Strict tangential momentum release: v = (-sin θ, cos θ) * (ω * r)!
    const vLin = omega * chainR * 1.15;
    ball.vx = -Math.sin(theta) * vLin;
    ball.vy =  Math.cos(theta) * vLin;
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Subtle bowling lane guides
    ctx.fillStyle = 'rgba(30,41,59,0.45)';
    ctx.fillRect(165, 110, 530, 210);
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.strokeRect(165, 110, 530, 210);

    // Spin orbit circle
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(PIVOT.x, PIVOT.y, chainR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Player Pivot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(PIVOT.x, PIVOT.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

    // Chain & Tangent Aim Arrow (while attached!)
    if (!released) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(PIVOT.x, PIVOT.y); ctx.lineTo(ball.x, ball.y); ctx.stroke();

      // Golden Tangent Velocity Vector Preview!
      const tx = -Math.sin(theta), ty = Math.cos(theta);
      const arrowLen = Math.min(180, 45 + omega * 12);
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(ball.x + tx * arrowLen, ball.y + ty * arrowLen);
      ctx.stroke();
      ctx.restore();
    }

    // Ball trail
    if (ball.trail.length > 1) {
      ctx.strokeStyle = 'rgba(250,204,21,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ball.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }

    // Heavy Iron Wrecking Ball
    ctx.save();
    ctx.shadowColor = released ? '#fb923c' : '#fde047';
    ctx.shadowBlur = 18;
    ctx.fillStyle = released ? '#fb923c' : '#e2e8f0';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    // Enemy Bowling Pins
    for (const p of pins) {
      ctx.save();
      ctx.fillStyle = p.hit ? '#fb7185' : '#34d399';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.hit ? '💥' : '👾', p.x, p.y + 4);
      ctx.restore();
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 520, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🌀 按住画布加速蓄力转圈 → 看准金色切线虚线瞄准右侧敌阵松手甩飞！', 22, 27);

    const curV = released ? Math.hypot(ball.vx, ball.vy) : omega * chainR * 1.15;
    mSpd.textContent = `${Math.round(curV)} px/s`;
    mRpm.textContent = `转速：${Math.round((omega / (Math.PI * 2)) * 60)} RPM`;
    mPins.textContent = `${knocked} / 10 只`;
    mState.textContent = released ? '🚀 沿切线自由轰飞中！' : (holding ? '🔥 加速蓄力中…松手发射！' : '按住画布蓄力甩锤');
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!released) {
      if (holding) omega = Math.min(13.5, omega + 6.5 * dt);
      else omega = Math.max(2.6, omega - 4.0 * dt);
      theta += omega * dt;
      ball.x = PIVOT.x + Math.cos(theta) * chainR;
      ball.y = PIVOT.y + Math.sin(theta) * chainR;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(0.7, dt);
      ball.vy *= Math.pow(0.7, dt);
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 24) ball.trail.shift();

      // Collide iron ball with pins!
      for (const p of pins) {
        const dx = p.x - ball.x, dy = p.y - ball.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < ball.r + p.r) {
          if (!p.hit) { p.hit = true; knocked++; }
          const nx = dx / d, ny = dy / d;
          p.vx += nx * 420 + ball.vx * 0.45;
          p.vy += ny * 420 + ball.vy * 0.45;
        }
      }

      if (ball.x < -50 || ball.x > W + 50 || ball.y < -50 || ball.y > H + 50 || Math.hypot(ball.vx, ball.vy) < 35) {
        resetBall();
      }
    }

    // Pin-to-pin bowling chain collisions!
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i];
      a.x += a.vx * dt; a.y += a.vy * dt;
      a.vx *= Math.pow(0.18, dt); a.vy *= Math.pow(0.18, dt);
      for (let j = i + 1; j < pins.length; j++) {
        const b = pins[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < a.r + b.r) {
          const nx = dx / d, ny = dy / d;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 0) {
            a.vx -= rel * nx * 0.85; a.vy -= rel * ny * 0.85;
            b.vx += rel * nx * 0.85; b.vy += rel * ny * 0.85;
            if (a.hit && !b.hit) { b.hit = true; knocked++; }
            if (b.hit && !a.hit) { a.hit = true; knocked++; }
          }
        }
      }
    }

    render();
    requestAnimationFrame(tick);
  }

  const startHold = () => { if (released) resetBall(); holding = true; };
  const stopHold = () => { if (holding) releaseWhip(); };

  canvas.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', stopHold);
  btnSpin.addEventListener('pointerdown', startHold);
  btnReset.addEventListener('click', setupPins);
  sliderR.addEventListener('input', () => {
    chainR = Number(sliderR.value);
    valR.textContent = `${chainR} px`;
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

  setupPins();
  requestAnimationFrame(tick);
})();
