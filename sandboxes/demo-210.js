(() => {
  const canvas = document.getElementById('v210-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnAuto = document.getElementById('v210-auto');
  const btnHop = document.getElementById('v210-hop');
  const btnReset = document.getElementById('v210-reset');
  const sliderK = document.getElementById('v210-k');
  const valK = document.getElementById('v210-val-k');
  const sliderC = document.getElementById('v210-c');
  const valC = document.getElementById('v210-val-c');

  const mSpd = document.getElementById('v210-metric-spd');
  const mAir = document.getElementById('v210-metric-air');
  const mComp = document.getElementById('v210-metric-comp');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const REST_LEN = 54;
  const WHEEL_OFF = 48;
  let springK = 26;
  let damperC = 4.5;
  let autoDrive = true;
  let keys = { left: false, right: false };

  let car = null;
  let camX = 0;

  // Endless bumpy Hill-Climb terrain height function!
  function terrainY(wx) {
    return 320
      - Math.sin(wx * 0.0085) * 42
      - Math.sin(wx * 0.021) * 18
      - Math.cos(wx * 0.004) * 26;
  }

  function resetCar() {
    car = {
      x: 160, y: 210, vx: 0, vy: 0,
      angle: 0, omega: 0,
      wheels: [
        { localX: -WHEEL_OFF, prevComp: 0, comp: 0, hitY: 320, grounded: false },
        { localX:  WHEEL_OFF, prevComp: 0, comp: 0, hitY: 320, grounded: false }
      ]
    };
    camX = 0;
  }

  function drawCoilSpring(x1, y1, x2, y2, compRatio) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    const coils = 6;

    ctx.strokeStyle = compRatio > 0.65 ? '#f87171' : (compRatio > 0.25 ? '#fde047' : '#38bdf8');
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i <= coils; i++) {
      const u = i / (coils + 1);
      const side = (i % 2 === 0 ? 1 : -1) * 8;
      ctx.lineTo(x1 + dx * u + px * side, y1 + dy * u + py * side);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function render() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Draw bumpy terrain hill
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 8) {
      ctx.lineTo(sx, terrainY(sx + camX));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let sx = 0; sx <= W; sx += 8) {
      const ty = terrainY(sx + camX);
      if (sx === 0) ctx.moveTo(sx, ty);
      else ctx.lineTo(sx, ty);
    }
    ctx.stroke();

    // Draw Raycast Suspension Coils & Fake Visual Wheels!
    const cosA = Math.cos(car.angle), sinA = Math.sin(car.angle);
    for (const w of car.wheels) {
      const mountX = car.x + w.localX * cosA - camX;
      const mountY = car.y + w.localX * sinA;
      const rayEndX = mountX;
      const rayEndY = w.grounded ? (w.hitY - 14) : (mountY + REST_LEN - 14);

      // Raycast laser beam preview
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(mountX, mountY); ctx.lineTo(mountX, mountY + REST_LEN); ctx.stroke();
      ctx.setLineDash([]);

      // Glowing Hooke Coil Spring!
      drawCoilSpring(mountX, mountY, rayEndX, rayEndY, w.comp / REST_LEN);

      // Fake visual tire (no rigidbody hinge needed!)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(rayEndX, rayEndY, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = w.grounded ? '#34d399' : '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(rayEndX, rayEndY, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Single clean Chassis Rigidbody Box!
    ctx.save();
    ctx.translate(car.x - camX, car.y);
    ctx.rotate(car.angle);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-58, -18, 116, 26);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-20, -34, 48, 18); // cabin windshield
    ctx.strokeStyle = '#ffedd5';
    ctx.lineWidth = 2;
    ctx.strokeRect(-58, -18, 116, 26);
    ctx.restore();

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 535, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🚙 假轮子真射线：按 A/D 或 ←/→ 控车！看车底两根胡克弹簧阻尼如何 DuangDuang 吸震！', 22, 27);

    const gCount = car.wheels.filter(w => w.grounded).length;
    mSpd.textContent = `${Math.round(Math.abs(car.vx) * 0.35)} km/h`;
    mAir.textContent = gCount === 2 ? '轮胎接地：双轮抓地' : (gCount === 1 ? '单轮翘头中！' : '🚀 凌空飞跃中！');
    const c0 = Math.round((car.wheels[0].comp / REST_LEN) * 100);
    const c1 = Math.round((car.wheels[1].comp / REST_LEN) * 100);
    mComp.textContent = `后 ${c0}% · 前 ${c1}%`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.025, (ts - lastTs) / 1000);
    lastTs = ts;

    // 1. Gravity
    let fx = 0, fy = 520, torque = 0;
    const cosA = Math.cos(car.angle), sinA = Math.sin(car.angle);
    let groundedAny = false;

    // 2. Raycast Wheel Suspension Force: F = max(0, k * comp + c * compVel)
    for (const w of car.wheels) {
      const mountX = car.x + w.localX * cosA;
      const mountY = car.y + w.localX * sinA;
      const groundY = terrainY(mountX);
      const hitDist = groundY - mountY;

      if (hitDist < REST_LEN) {
        w.grounded = true;
        w.hitY = groundY;
        groundedAny = true;
        w.comp = Math.min(REST_LEN, REST_LEN - hitDist);
        const compVel = (w.comp - w.prevComp) / Math.max(0.004, dt);
        w.prevComp = w.comp;

        const springF = Math.max(0, springK * 14 * w.comp + damperC * 12 * compVel);
        fy -= springF;
        // Apply pitch torque from wheel lever arm!
        torque -= (w.localX * cosA) * springF * 0.015;
      } else {
        w.grounded = false;
        w.comp = 0;
        w.prevComp = 0;
      }
    }

    // 3. Throttle / Brake input
    const throttle = autoDrive ? 1 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0));
    if (groundedAny) {
      fx += throttle * 340;
      car.vx *= Math.pow(0.42, dt);
    } else {
      // Mid-air pitch control!
      torque += throttle * 140;
    }

    car.vx = Math.max(-220, Math.min(285, car.vx + fx * dt));
    car.vy += fy * dt;
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Soft chassis floor safety so buggy never clips under hill
    const floorCenter = terrainY(car.x) - 18;
    if (car.y > floorCenter) { car.y = floorCenter; car.vy = Math.min(0, car.vy); }

    car.omega += torque * dt * 0.14;
    car.omega *= Math.pow(0.06, dt);
    car.angle = Math.max(-0.75, Math.min(0.75, car.angle + car.omega * dt));
    // Gentle self-righting torque in air
    if (!groundedAny) car.angle *= Math.pow(0.55, dt);

    camX = car.x - 220;
    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; autoDrive = false; btnAuto.classList.remove('active-good'); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; autoDrive = false; btnAuto.classList.remove('active-good'); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
  });

  btnAuto.addEventListener('click', () => {
    autoDrive = !autoDrive; btnAuto.classList.toggle('active-good', autoDrive);
  });
  btnHop.addEventListener('click', () => {
    car.vy = -340;
    car.omega = -1.6;
  });
  btnReset.addEventListener('click', resetCar);
  sliderK.addEventListener('input', () => { springK = Number(sliderK.value); valK.textContent = String(springK); });
  sliderC.addEventListener('input', () => { damperC = Number(sliderC.value); valC.textContent = damperC.toFixed(1); });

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

  resetCar();
  requestAnimationFrame(tick);
})();
