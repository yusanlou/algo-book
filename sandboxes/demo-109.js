(() => {
  const canvas = document.getElementById('v109-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnGust = document.getElementById('v109-gust');
  const btnWolf = document.getElementById('v109-wolf');
  const btnPal = document.getElementById('v109-palette');
  const sliderWind = document.getElementById('v109-wind');
  const valWind = document.getElementById('v109-val-wind');

  const mWind = document.getElementById('v109-metric-wind');
  const mWolf = document.getElementById('v109-metric-wolf');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const SEASONS = [
    { name: '盛夏青草', skyTop: '#0c2340', skyBot: '#1b4332', root: '#143624', tip: '#a3e635', hi: '#d9f99d' },
    { name: '金秋麦浪', skyTop: '#1f162a', skyBot: '#4a2c16', root: '#451a03', tip: '#f59e0b', hi: '#fef08a' },
    { name: '月夜芦苇', skyTop: '#070b18', skyBot: '#172554', root: '#0f172a', tip: '#38bdf8', hi: '#e0f2fe' }
  ];

  // Generate 1,120 instanced grass blades arranged in depth rows (back-to-front painter order!)
  const ROWS = 16, COLS = 70;
  const blades = [];
  for (let r = 0; r < ROWS; r++) {
    const depth = r / (ROWS - 1); // 0 = far horizon, 1 = close foreground
    const yBase = 135 + depth * 278;
    for (let c = 0; c < COLS; c++) {
      const jitterX = (Math.sin(r * 73.1 + c * 19.7) * 0.5) * 14;
      const jitterY = (Math.cos(r * 31.3 + c * 41.9) * 0.5) * 10;
      blades.push({
        x: (c / (COLS - 1)) * (W + 30) - 15 + jitterX,
        y: yBase + jitterY,
        h: (22 + depth * 44) * (0.8 + ((c * 17 + r * 31) % 10) * 0.04),
        w: 2.2 + depth * 2.6,
        phase: (c * 0.14 + r * 0.25),
        depth
      });
    }
  }

  let seasonIdx = 0;
  let windStrength = 1.2;
  let gustBoost = 0;
  let simT = 0;
  let pointer = { x: -999, y: -999, active: false };
  let wolfOn = false;
  let wolf = { x: 120, y: 270, vx: 155, vy: 45 };

  function render() {
    const s = SEASONS[seasonIdx];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, s.skyTop);
    grad.addColorStop(0.32, s.skyBot);
    grad.addColorStop(1, s.root);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Horizon sun/moon glow
    ctx.save();
    ctx.fillStyle = s.hi;
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(575, 82, 46, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(575, 82, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const totalWind = windStrength + gustBoost;

    // Render all 1,120 instanced blades with vertex wind + foot parting!
    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      // Traveling 2D wind-gust wave
      const wave = Math.sin(b.x * 0.015 + b.y * 0.008 - simT * (2.6 + totalWind * 0.8))
                 + 0.45 * Math.sin(b.x * 0.035 - simT * 4.2 + b.phase);
      let bendX = (totalWind * 8 + wave * totalWind * 9.5) * (0.55 + b.depth * 0.65);
      let squashY = 0;

      // Interactive parting from Mouse Pointer
      if (pointer.active) {
        const dx = b.x - pointer.x, dy = b.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < 78) {
          const push = (1 - d / 78);
          const p2 = push * push;
          bendX += (dx >= 0 ? 1 : -1) * p2 * 44;
          squashY += p2 * b.h * 0.45;
        }
      }

      // Interactive parting from Invisible Prowling Wolf!
      if (wolfOn) {
        const dx = b.x - wolf.x, dy = b.y - wolf.y;
        const d = Math.hypot(dx, dy);
        if (d < 64) {
          const push = (1 - d / 64);
          const p2 = push * push;
          bendX += (dx >= 0 ? 1 : -1) * p2 * 52;
          squashY += p2 * b.h * 0.55;
        }
      }

      const tipX = b.x + bendX;
      const tipY = b.y - Math.max(6, b.h - squashY);
      const midX = b.x + bendX * 0.32;
      const midY = b.y - Math.max(4, (b.h - squashY) * 0.55);

      // Highlight grass tips catching the wind gust crest!
      ctx.strokeStyle = wave > 0.75 ? s.hi : (b.depth > 0.45 ? s.tip : s.skyBot);
      ctx.lineWidth = b.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
    }

    // Subtle HUD
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(14, 12, 500, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      wolfOn
        ? '🐺 隐形猛兽正在草海里潜行！盯紧被逆风拨开的草浪波纹轨迹！'
        : '🌿 鼠标直接划过草原拨开草浪！看顶点着色器风场波浪如何驱动 1,120 根草叶！',
      22, 29
    );

    mWind.textContent = `${totalWind.toFixed(1)}× ${totalWind > 2.2 ? '狂风' : '微风'}`;
    mWolf.textContent = wolfOn ? '隐形猎手：潜行中 🐺' : '隐形猎手：未激活';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    simT += dt;
    gustBoost = Math.max(0, gustBoost - dt * 1.4);

    if (wolfOn) {
      wolf.x += wolf.vx * dt;
      wolf.y += wolf.vy * dt;
      if (wolf.x < 60 || wolf.x > W - 60) wolf.vx *= -1;
      if (wolf.y < 165 || wolf.y > H - 45) wolf.vy *= -1;
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * W;
    pointer.y = ((e.clientY - rect.top) / rect.height) * H;
    pointer.active = true;
  });
  canvas.addEventListener('pointerleave', () => { pointer.active = false; });

  btnGust.addEventListener('click', () => { gustBoost = 2.4; });
  btnWolf.addEventListener('click', () => {
    wolfOn = !wolfOn;
    btnWolf.textContent = wolfOn ? '🛑 收回隐形猛兽' : '🐺 放出草海隐形猛兽！';
  });
  btnPal.addEventListener('click', () => {
    seasonIdx = (seasonIdx + 1) % SEASONS.length;
    btnPal.textContent = `🌾 切换季节：${SEASONS[seasonIdx].name}`;
  });
  sliderWind.addEventListener('input', () => {
    windStrength = Number(sliderWind.value);
    valWind.textContent = `${windStrength.toFixed(1)}×`;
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
