(() => {
  const canvas = document.getElementById('v127-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnSuper = document.getElementById('v127-mode-superhot');
  const btnWitch = document.getElementById('v127-mode-witch');
  const btnNorm = document.getElementById('v127-mode-normal');
  const sliderMin = document.getElementById('v127-min');
  const valMin = document.getElementById('v127-val-min');

  const boxTS = document.getElementById('v127-box-ts');
  const mTS = document.getElementById('v127-metric-ts');
  const mState = document.getElementById('v127-metric-state');
  const mWitch = document.getElementById('v127-metric-witch');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let mode = 'superhot'; // 'superhot' | 'witch' | 'normal'
  let minScale = 0.06;
  let worldScale = 0.06;
  let witchTimer = 0;
  let witchCount = 0;

  let hero = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, speed: 0 };
  let bullets = []; // { x, y, vx, vy, trail:[], triggeredWitch }
  let spawnAcc = 0;

  function spawnBullet() {
    const side = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    if (side === 0) { x = Math.random() * W; y = -10; }
    else if (side === 1) { x = W + 10; y = Math.random() * H; }
    else if (side === 2) { x = Math.random() * W; y = H + 10; }
    else { x = -10; y = Math.random() * H; }
    const ang = Math.atan2(hero.y - y, hero.x - x) + (Math.random() - 0.5) * 0.45;
    const sp = 210 + Math.random() * 80;
    bullets.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, trail: [], triggeredWitch: false });
  }

  function render() {
    // Visual mood tint shifts smoothly into cool violet-cyan when in bullet time!
    const slowFactor = Math.max(0, Math.min(1, 1 - (worldScale - minScale) / (1 - minScale + 0.001)));
    ctx.fillStyle = slowFactor > 0.45 ? '#0c0b22' : '#0f172a';
    ctx.fillRect(0, 0, W, H);

    // Subtle speed-reactive vignette ring
    if (slowFactor > 0.25) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 410);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, mode === 'witch'
        ? `rgba(168,85,247,${slowFactor * 0.38})`
        : `rgba(56,189,248,${slowFactor * 0.28})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Bullets + crimson contrails (SUPERHOT iconic white/red look!)
    for (const b of bullets) {
      if (b.trail.length > 1) {
        ctx.strokeStyle = 'rgba(244,63,94,0.48)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        b.trail.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.stroke();
      }
      ctx.save();
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Hero orb + Witch Time aura
    ctx.save();
    if (witchTimer > 0) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(hero.x, hero.y, 34, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(hero.x, hero.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Big stylized timeScale gauge bar at bottom
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(18, H - 50, W - 36, 34);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.strokeRect(18, H - 50, W - 36, 34);
    const barW = (W - 220) * worldScale;
    ctx.fillStyle = worldScale < 0.35 ? '#c084fc' : '#34d399';
    ctx.fillRect(195, H - 40, Math.max(4, barW), 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(`timeScale = ${worldScale.toFixed(2)}×`, 30, H - 28);

    // Top HUD
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 12, 530, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      mode === 'superhot'
        ? '⏳ SUPERHOT 模式：停住鼠标 → 子弹瞬间凝固！移动鼠标 → 时间立刻奔腾！'
        : (mode === 'witch'
          ? '🌙 魔女时间模式：故意让红弹擦肩而过，瞬间触发 1.2 秒 0.08× 华丽慢放！'
          : '⏩ 普通 1.0× 实时流速对比'),
      22, 29
    );

    mTS.textContent = `${worldScale.toFixed(2)}×`;
    mState.textContent = worldScale < 0.3 ? '状态：子弹时间凝滞！' : '状态：正常高速流逝';
    boxTS.className = worldScale < 0.3 ? 'metric-box good' : 'metric-box';
    mWitch.textContent = `${witchCount} 次`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    // Move hero smoothly toward mouse using unscaled rawDt (player stays crisp!)
    const prevX = hero.x, prevY = hero.y;
    hero.x += (hero.tx - hero.x) * Math.min(1, rawDt * 14);
    hero.y += (hero.ty - hero.y) * Math.min(1, rawDt * 14);
    hero.speed = Math.hypot(hero.x - prevX, hero.y - prevY) / Math.max(0.004, rawDt);

    let targetScale = 1.0;
    if (mode === 'superhot') {
      targetScale = Math.min(1.0, minScale + hero.speed / 300);
    } else if (mode === 'witch') {
      if (witchTimer > 0) {
        witchTimer = Math.max(0, witchTimer - rawDt);
        targetScale = minScale;
      } else {
        targetScale = 1.0;
      }
    }
    worldScale += (targetScale - worldScale) * (1 - Math.exp(-11 * rawDt));

    const worldDt = rawDt * worldScale;
    spawnAcc += worldDt;
    if (spawnAcc >= 0.22) {
      spawnAcc = 0;
      if (bullets.length < 38) spawnBullet();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * worldDt;
      b.y += b.vy * worldDt;
      if (worldDt > 0.001) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 14) b.trail.shift();
      }

      if (mode === 'witch' && !b.triggeredWitch) {
        const d = Math.hypot(b.x - hero.x, b.y - hero.y);
        if (d < 46 && d > 15) {
          b.triggeredWitch = true;
          witchTimer = 1.15;
          witchCount++;
        }
      }
      if (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) bullets.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    hero.tx = ((e.clientX - rect.left) / rect.width) * W;
    hero.ty = ((e.clientY - rect.top) / rect.height) * H;
  });

  function setMode(m, btn) {
    mode = m;
    [btnSuper, btnWitch, btnNorm].forEach(b => b.classList.remove('active-good'));
    btn.classList.add('active-good');
  }
  btnSuper.addEventListener('click', () => setMode('superhot', btnSuper));
  btnWitch.addEventListener('click', () => setMode('witch', btnWitch));
  btnNorm.addEventListener('click', () => setMode('normal', btnNorm));
  sliderMin.addEventListener('input', () => {
    minScale = Number(sliderMin.value);
    valMin.textContent = `${minScale.toFixed(2)}×`;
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

  for (let i = 0; i < 12; i++) spawnBullet();
  requestAnimationFrame(tick);
})();
