(() => {
  const canvas = document.getElementById('v121-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnRose = document.getElementById('v121-pat-rose');
  const btnFib = document.getElementById('v121-pat-fib');
  const btnSpiral = document.getElementById('v121-pat-spiral');
  const btnWave = document.getElementById('v121-pat-wave');
  const sliderK = document.getElementById('v121-k');
  const valK = document.getElementById('v121-val-k');
  const sliderSpin = document.getElementById('v121-spin');
  const valSpin = document.getElementById('v121-val-spin');

  const mEq = document.getElementById('v121-metric-eq');
  const mCnt = document.getElementById('v121-metric-cnt');
  const mK = document.getElementById('v121-metric-k');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const GOLDEN_ANGLE = 2.399963229728653; // 137.508°
  let pattern = 'rose'; // 'rose' | 'fib' | 'spiral' | 'wave'
  let kPetals = 5;
  let spinSpeed = 1.2;

  let bullets = []; // { x, y, vx, vy, hue, r, age, wave }
  let ship = { x: W / 2, y: H - 64 };
  let simT = 0;
  let fireTimer = 0;
  let fibAngle = 0;

  function spawn(x, y, vx, vy, hue, wave = 0) {
    if (bullets.length > 750) return;
    bullets.push({ x, y, vx, vy, hue, r: 4.5, age: 0, wave });
  }

  function updateUI() {
    valK.textContent = String(kPetals);
    valSpin.textContent = `${spinSpeed.toFixed(1)}×`;
    mK.textContent = pattern === 'fib' ? '137.508° 黄金角' : `k = ${kPetals} 瓣`;
    if (pattern === 'rose') mEq.textContent = 'v = v0·(1+cos(kθ))';
    else if (pattern === 'fib') mEq.textContent = 'θ += 137.508°';
    else if (pattern === 'spiral') mEq.textContent = '±ωt + 2πi/k';
    else mEq.textContent = 'v_perp = A·sin(ωt)';
  }

  function emitPattern() {
    const bx = W / 2, by = 135;
    if (pattern === 'rose') {
      const count = 28;
      for (let i = 0; i < count; i++) {
        const theta = (i / count) * Math.PI * 2 + simT * spinSpeed * 0.45;
        const speed = 105 + 62 * Math.cos(kPetals * (theta - simT * spinSpeed * 0.45));
        spawn(bx, by, Math.cos(theta) * speed, Math.sin(theta) * speed, (i * 12 + simT * 40) % 360);
      }
    } else if (pattern === 'fib') {
      for (let i = 0; i < 4; i++) {
        fibAngle += GOLDEN_ANGLE;
        const sp = 128;
        spawn(bx, by, Math.cos(fibAngle) * sp, Math.sin(fibAngle) * sp, (fibAngle * 40) % 360);
      }
    } else if (pattern === 'spiral') {
      const arms = kPetals;
      for (let i = 0; i < arms; i++) {
        const a1 = (i / arms) * Math.PI * 2 + simT * spinSpeed * 1.9;
        const a2 = (i / arms) * Math.PI * 2 - simT * spinSpeed * 1.9;
        spawn(bx, by, Math.cos(a1) * 145, Math.sin(a1) * 145, 320);
        spawn(bx, by, Math.cos(a2) * 120, Math.sin(a2) * 120, 195);
      }
    } else {
      const arms = kPetals * 2;
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2 + Math.sin(simT * spinSpeed) * 0.7;
        spawn(bx, by, Math.cos(a) * 135, Math.sin(a) * 135, 45 + i * 18, 1);
      }
    }
  }

  function render() {
    ctx.fillStyle = '#070b16';
    ctx.fillRect(0, 0, W, H);

    // Subtle polar guide rings around Boss
    const bx = W / 2, by = 135;
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    ctx.lineWidth = 1;
    [60, 120, 180].forEach(r => {
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.stroke();
    });

    // Boss core orb
    ctx.save();
    ctx.shadowColor = '#f472b6';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Bullets
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      ctx.fillStyle = `hsl(${b.hue}, 92%, 66%)`;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }

    // Player mouse ship
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y - 12);
    ctx.lineTo(ship.x - 10, ship.y + 9);
    ctx.lineTo(ship.x + 10, ship.y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(14, 12, 460, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🌸 极坐标参数方程弹幕 — 移动鼠标在规律安全缝隙间穿梭！', 22, 29);

    mCnt.textContent = `同屏弹幕：${bullets.length} 颗`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    fireTimer += dt;
    const interval = pattern === 'rose' ? 0.52 : (pattern === 'fib' ? 0.045 : 0.14);
    if (fireTimer >= interval) {
      fireTimer = 0;
      emitPattern();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.age += dt;
      if (b.wave) {
        const perpX = -b.vy, perpY = b.vx;
        const len = Math.hypot(perpX, perpY) || 1;
        const w = Math.sin(b.age * 7) * 55;
        b.x += (b.vx + (perpX / len) * w) * dt;
        b.y += (b.vy + (perpY / len) * w) * dt;
      } else {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) bullets.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    ship.x = ((e.clientX - rect.left) / rect.width) * W;
    ship.y = ((e.clientY - rect.top) / rect.height) * H;
  });

  function setPat(p, btn) {
    pattern = p;
    bullets = [];
    fireTimer = 1;
    [btnRose, btnFib, btnSpiral, btnWave].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
    updateUI();
  }
  btnRose.addEventListener('click', () => setPat('rose', btnRose));
  btnFib.addEventListener('click', () => setPat('fib', btnFib));
  btnSpiral.addEventListener('click', () => setPat('spiral', btnSpiral));
  btnWave.addEventListener('click', () => setPat('wave', btnWave));
  sliderK.addEventListener('input', () => { kPetals = Number(sliderK.value); updateUI(); });
  sliderSpin.addEventListener('input', () => { spinSpeed = Number(sliderSpin.value); updateUI(); });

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

  updateUI();
  requestAnimationFrame(tick);
})();
