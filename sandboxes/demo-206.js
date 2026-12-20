(() => {
  const canvas = document.getElementById('v206-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnAuto = document.getElementById('v206-auto');
  const btnReset = document.getElementById('v206-reset');
  const sliderLift = document.getElementById('v206-lift');
  const valLift = document.getElementById('v206-val-lift');

  const boxStall = document.getElementById('v206-box-stall');
  const mSpd = document.getElementById('v206-metric-spd');
  const mState = document.getElementById('v206-metric-state');
  const mAlt = document.getElementById('v206-metric-alt');
  const mDist = document.getElementById('v206-metric-dist');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let autoGlide = true;
  let liftMul = 1.0;
  let plane = null;
  let camX = 0;
  let simT = 0;
  let targetPitch = 0;
  let keys = { up: false, down: false };
  let lastLiftMag = 0;
  let inThermal = false;

  // Repeating thermal updraft columns every 440 px along the city skyline!
  function thermalCenterNear(wx) {
    return Math.round((wx - 220) / 440) * 440 + 220;
  }

  function resetPlane() {
    plane = { x: 80, y: 120, vx: 210, vy: 10, pitch: 0.05, trail: [] };
    camX = 0;
    targetPitch = 0.05;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function render() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0c1e3a');
    sky.addColorStop(0.65, '#1e3a5f');
    sky.addColorStop(1, '#334155');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant scrolling city silhouette
    ctx.fillStyle = '#0f172a';
    const bStep = 90;
    const startB = Math.floor((camX * 0.4) / bStep) - 1;
    for (let i = startB; i < startB + 12; i++) {
      const bx = i * bStep - camX * 0.4;
      const bh = 55 + (Math.abs(Math.sin(i * 17.3)) * 85);
      ctx.fillRect(bx, H - bh, bStep - 8, bh);
    }

    // Draw glowing rising Thermal Updraft Columns!
    const firstTh = Math.floor((camX - 100) / 440) * 440 + 220;
    for (let tx = firstTh; tx < camX + W + 200; tx += 440) {
      const sx = tx - camX;
      const grad = ctx.createLinearGradient(sx - 44, 0, sx + 44, 0);
      grad.addColorStop(0, 'rgba(251,146,60,0)');
      grad.addColorStop(0.5, 'rgba(251,146,60,0.22)');
      grad.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 44, 34, 88, H - 34);

      // Rising warm air chevrons
      ctx.strokeStyle = 'rgba(253,224,71,0.55)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const cy = H - (((simT * 95 + k * 78) % (H - 40)) + 20);
        ctx.beginPath();
        ctx.moveTo(sx - 16, cy + 8);
        ctx.lineTo(sx, cy - 4);
        ctx.lineTo(sx + 16, cy + 8);
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☀️ 热气流柱', sx, H - 12);
    }
    ctx.textAlign = 'left';

    // Flight contrail
    if (plane.trail.length > 1) {
      ctx.strokeStyle = 'rgba(224,242,254,0.48)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      plane.trail.forEach((p, idx) => {
        const sx = p.x - camX;
        if (idx === 0) ctx.moveTo(sx, p.y);
        else ctx.lineTo(sx, p.y);
      });
      ctx.stroke();
    }

    // Paper Airplane!
    const px = plane.x - camX, py = plane.y;
    // Lift vector arrow (cyan upward perpendicular to velocity)
    const velAng = Math.atan2(plane.vy, plane.vx);
    const liftPx = Math.min(55, Math.abs(lastLiftMag) * 0.14);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.sin(velAng) * liftPx, py - Math.cos(velAng) * liftPx);
    ctx.stroke();

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(plane.pitch);
    ctx.shadowColor = inThermal ? '#fde047' : '#38bdf8';
    ctx.shadowBlur = inThermal ? 20 : 12;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(-10, 0); ctx.lineTo(-16, 9); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 10, 520, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('✈️ 上下移动鼠标（或按 ↑/↓）压仰机头：俯冲攒速度 → 拉起换高度 → 钻热气流柱爬升！', 22, 27);

    const speed = Math.hypot(plane.vx, plane.vy);
    const stalled = speed < 105;
    mSpd.textContent = `${Math.round(speed * 0.85)} km/h`;
    mState.textContent = inThermal ? '☀️ 热气流托举爬升！' : (stalled ? '⚠️ 低速失速（快低头加速!）' : '状态：丝滑气动滑翔');
    boxStall.className = stalled ? 'metric-box bad' : 'metric-box good';
    mAlt.textContent = `${Math.max(0, Math.round(H - 25 - plane.y))} m`;
    mDist.textContent = `已飞越：${Math.round(plane.x / 10)} m`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    if (autoGlide) {
      // Smart soaring pilot: dive when slow/high, pull up smoothly in thermals or near bottom!
      const sp = Math.hypot(plane.vx, plane.vy);
      if (plane.y > 280) targetPitch = -0.35;
      else if (plane.y < 105) targetPitch = 0.25;
      else if (sp < 155) targetPitch = 0.28;
      else targetPitch = -0.18;
    } else {
      if (keys.up) targetPitch = Math.max(-0.85, targetPitch - dt * 1.8);
      if (keys.down) targetPitch = Math.min(0.85, targetPitch + dt * 1.8);
    }

    plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 6);

    // Simplified Aerodynamic Lift & Drag!
    const speed = Math.hypot(plane.vx, plane.vy) || 1;
    const velAng = Math.atan2(plane.vy, plane.vx);
    // Angle of Attack (positive = nose pitched above flight path -> upward lift!)
    const aoa = wrapAngle(velAng - plane.pitch);
    const liftAcc = speed * speed * Math.sin(2 * aoa) * 0.0095 * liftMul;
    const dragAcc = speed * speed * (0.00055 + Math.sin(aoa) ** 2 * 0.004);
    lastLiftMag = liftAcc;

    // Apply Lift (perpendicular to velocity), Drag (opposite velocity), and Gravity
    const liftDirX = Math.sin(velAng);
    const liftDirY = -Math.cos(velAng);
    plane.vx += (liftDirX * liftAcc - (plane.vx / speed) * dragAcc) * dt;
    plane.vy += (liftDirY * liftAcc - (plane.vy / speed) * dragAcc + 190) * dt;

    // Gentle thrust floor + Thermal Updraft Column boost!
    const nearTh = thermalCenterNear(plane.x);
    inThermal = Math.abs(plane.x - nearTh) < 46;
    if (inThermal) {
      plane.vy -= 265 * dt;
      plane.vx += 32 * dt;
    }
    if (plane.vx < 85) plane.vx += 65 * dt;

    plane.x += plane.vx * dt;
    plane.y += plane.vy * dt;

    // Ceiling & soft ground bounce
    if (plane.y < 42) { plane.y = 42; plane.vy = Math.max(0, plane.vy); }
    if (plane.y > H - 24) { plane.y = H - 24; plane.vy = -Math.abs(plane.vy) * 0.45 - 60; plane.vx = Math.max(150, plane.vx); }

    camX = plane.x - 175;
    plane.trail.push({ x: plane.x, y: plane.y });
    if (plane.trail.length > 65) plane.trail.shift();

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const my = ((e.clientY - rect.top) / rect.height) * H;
    targetPitch = ((my / H) - 0.5) * 1.4;
    autoGlide = false;
    btnAuto.classList.remove('active-good');
  });
  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = true; autoGlide = false; btnAuto.classList.remove('active-good'); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = true; autoGlide = false; btnAuto.classList.remove('active-good'); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
  });

  btnAuto.addEventListener('click', () => {
    autoGlide = !autoGlide; btnAuto.classList.toggle('active-good', autoGlide);
  });
  btnReset.addEventListener('click', resetPlane);
  sliderLift.addEventListener('input', () => {
    liftMul = Number(sliderLift.value);
    valLift.textContent = `${liftMul.toFixed(1)}×`;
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

  resetPlane();
  requestAnimationFrame(tick);
})();
