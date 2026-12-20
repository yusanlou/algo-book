(() => {
  const canvas = document.getElementById('v122-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnLaunch = document.getElementById('v122-launch');
  const btnAuto = document.getElementById('v122-auto');
  const btnClear = document.getElementById('v122-clear');
  const sliderN = document.getElementById('v122-n');
  const valN = document.getElementById('v122-val-n');

  const mPure = document.getElementById('v122-metric-pure');
  const mPN = document.getElementById('v122-metric-pn');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  let navN = 3.8;
  let autoJet = true;
  let jet = { x: 240, y: 120, tx: 520, ty: 120, heading: 0 };
  let simT = 0;
  let missiles = []; // { type:'pure'|'pn', x, y, heading, prevLos, speed, trail:[], alive, age }
  let explosions = [];
  let hitsPure = 0, hitsPN = 0;

  function launchPair() {
    const sx = 72, sy = 355;
    const initLos = Math.atan2(jet.y - sy, jet.x - sx);
    missiles.push({
      type: 'pure', x: sx, y: sy, heading: -Math.PI / 2,
      prevLos: initLos, speed: 275, trail: [], alive: true, age: 0
    });
    missiles.push({
      type: 'pn', x: sx, y: sy, heading: -Math.PI / 2,
      prevLos: initLos, speed: 275, trail: [], alive: true, age: 0
    });
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Launcher base
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(72, 355, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText('🚀 发射台', 48, 386);

    // Draw missile trails & bodies
    for (const m of missiles) {
      const col = m.type === 'pn' ? '#34d399' : '#f87171';
      if (m.trail.length > 1) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = m.alive ? 0.78 : 0.25;
        ctx.lineWidth = m.type === 'pn' ? 2.6 : 2.0;
        ctx.beginPath();
        m.trail.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (m.alive) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.heading);
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.lineTo(-7, -5); ctx.lineTo(-4, 0); ctx.lineTo(-7, 5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    // Explosions
    for (const ex of explosions) {
      const p = 1 - ex.life / ex.maxLife;
      ctx.strokeStyle = ex.col;
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ex.x, ex.y, 8 + p * 36, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Target Jet
    ctx.save();
    ctx.translate(jet.x, jet.y);
    ctx.rotate(jet.heading);
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // Header legend
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 12, 540, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🔴 红弹 = 犬追(傻追屁股)   |   🟢 绿弹 = 比例导引 PN(提前切内线直线截击！)', 22, 29);

    mPure.textContent = `${hitsPure} 次`;
    mPN.textContent = `${hitsPN} 次`;
  }

  let running = true;
  let lastTs = performance.now();
  let autoFireAcc = 0;

  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    // Update Target Jet
    const prevX = jet.x, prevY = jet.y;
    if (autoJet) {
      jet.x = 390 + Math.sin(simT * 1.15) * 245;
      jet.y = 145 + Math.sin(simT * 2.3) * 78;
    } else {
      jet.x += (jet.tx - jet.x) * Math.min(1, dt * 6);
      jet.y += (jet.ty - jet.y) * Math.min(1, dt * 6);
    }
    if (Math.hypot(jet.x - prevX, jet.y - prevY) > 0.4) {
      jet.heading = Math.atan2(jet.y - prevY, jet.x - prevX);
    }

    // Auto-launch pair every 3.4s if no active missiles
    const activeCount = missiles.filter(m => m.alive).length;
    if (activeCount === 0) {
      autoFireAcc += dt;
      if (autoFireAcc >= 1.2) {
        autoFireAcc = 0;
        if (missiles.length > 8) missiles = missiles.slice(-4);
        launchPair();
      }
    }

    const maxTurn = 3.2; // rad/s G-limit so sharp turns can dodge!
    for (const m of missiles) {
      if (!m.alive) continue;
      m.age += dt;
      const los = Math.atan2(jet.y - m.y, jet.x - m.x);
      const losRate = wrapAngle(los - m.prevLos) / Math.max(0.004, dt);
      m.prevLos = los;

      let turnCmd = 0;
      if (m.type === 'pure' || m.age < 0.14) {
        // Pure Pursuit: steer directly toward current target position
        const err = wrapAngle(los - m.heading);
        turnCmd = Math.max(-maxTurn, Math.min(maxTurn, err * 4.5));
      } else {
        // Real Proportional Navigation: turnRate = N * losRate (+ tiny lead bias)
        const err = wrapAngle(los - m.heading);
        const cmd = navN * losRate + err * 0.45;
        turnCmd = Math.max(-maxTurn, Math.min(maxTurn, cmd));
      }

      m.heading = wrapAngle(m.heading + turnCmd * dt);
      m.x += Math.cos(m.heading) * m.speed * dt;
      m.y += Math.sin(m.heading) * m.speed * dt;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 130) m.trail.shift();

      if (Math.hypot(m.x - jet.x, m.y - jet.y) < 18) {
        m.alive = false;
        if (m.type === 'pn') hitsPN++; else hitsPure++;
        explosions.push({ x: m.x, y: m.y, life: 0.45, maxLife: 0.45, col: m.type === 'pn' ? '#34d399' : '#f87171' });
      } else if (m.age > 5.2 || m.x < -40 || m.x > W + 40 || m.y < -40 || m.y > H + 40) {
        m.alive = false;
      }
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
      explosions[i].life -= dt;
      if (explosions[i].life <= 0) explosions.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    jet.tx = ((e.clientX - rect.left) / rect.width) * W;
    jet.ty = ((e.clientY - rect.top) / rect.height) * H;
    autoJet = false;
    btnAuto.classList.remove('active');
  });

  btnLaunch.addEventListener('click', launchPair);
  btnAuto.addEventListener('click', () => {
    autoJet = !autoJet;
    btnAuto.classList.toggle('active', autoJet);
  });
  btnClear.addEventListener('click', () => { missiles = []; hitsPure = 0; hitsPN = 0; });
  sliderN.addEventListener('input', () => {
    navN = Number(sliderN.value);
    valN.textContent = navN.toFixed(1);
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

  launchPair();
  requestAnimationFrame(tick);
})();
