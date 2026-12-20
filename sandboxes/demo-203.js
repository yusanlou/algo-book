(() => {
  const canvas = document.getElementById('v203-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnReset = document.getElementById('v203-reset');
  const btnPogo = document.getElementById('v203-pogo');
  const sliderLen = document.getElementById('v203-len');
  const valLen = document.getElementById('v203-val-len');

  const boxContact = document.getElementById('v203-box-contact');
  const mContact = document.getElementById('v203-metric-contact');
  const mForce = document.getElementById('v203-metric-force');
  const mAlt = document.getElementById('v203-metric-alt');
  const mBest = document.getElementById('v203-metric-best');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Mountain stepped cliff platforms!
  const PLATFORMS = [
    { x: 0,   y: 372, w: 720, h: 60 },   // Valley floor
    { x: 245, y: 312, w: 145, h: 60 },   // Step 1
    { x: 405, y: 248, w: 140, h: 124 },  // Step 2
    { x: 555, y: 176, w: 165, h: 196 }   // Summit Peak!
  ];

  let armLen = 92;
  let body = { x: 145, y: 344, vx: 0, vy: 0, r: 22 };
  let mouse = { x: 210, y: 390 };
  let tip = { x: 210, y: 360, anchored: false };
  let lastReaction = 0;
  let bestAlt = 0;
  let pogoDemo = 0;

  function resetClimber() {
    body = { x: 145, y: 344, vx: 0, vy: 0, r: 22 };
    tip = { x: 200, y: 370, anchored: false };
    pogoDemo = 0;
  }

  function pointInsidePlatform(px, py) {
    for (const p of PLATFORMS) {
      if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) return p;
    }
    return null;
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    // Draw rocky stepped mountain
    for (const p of PLATFORMS) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#475569';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }

    // Summit Goal Flag
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('🚩', 625, 168);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('山顶目标！', 612, 134);

    // Sledgehammer Arm + Head
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(body.x, body.y - 6);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    // Hammer Head
    const ang = Math.atan2(tip.y - (body.y - 6), tip.x - body.x);
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(ang);
    ctx.shadowColor = tip.anchored ? '#facc15' : 'transparent';
    ctx.shadowBlur = tip.anchored ? 16 : 0;
    ctx.fillStyle = tip.anchored ? '#facc15' : '#94a3b8';
    ctx.fillRect(-6, -15, 14, 30);
    ctx.restore();

    // Cauldron + Climber Head
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.stroke();
    // Cute climber popping out of pot
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(body.x, body.y - 16, 10, 0, Math.PI * 2); ctx.fill();

    // Reaction force indicator arrow when pushing off rock!
    if (tip.anchored && lastReaction > 40) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(body.x, body.y);
      ctx.lineTo(body.x + body.vx * 0.14, body.y + body.vy * 0.14);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 540, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🔨 鼠标只控制铁锤方向！把锤头压住地面或石阶猛压鼠标，借反作用力把罐子撑飞！', 22, 27);

    const alt = Math.max(0, (350 - body.y) / 14);
    if (alt > bestAlt) bestAlt = alt;
    mAlt.textContent = `${alt.toFixed(1)} m`;
    mBest.textContent = `最高纪录：${bestAlt.toFixed(1)} m`;
    mContact.textContent = tip.anchored ? '🔨 咬住岩石支点！' : '凌空挥舞';
    boxContact.className = tip.anchored ? 'metric-box good' : 'metric-box';
    mForce.textContent = `反作用力：${Math.round(lastReaction)} N`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;

    // Scripted Pogo Jump demo if triggered!
    if (pogoDemo > 0) {
      pogoDemo -= dt;
      if (pogoDemo > 0.35) {
        mouse.x = body.x + 24;
        mouse.y = body.y + 85;
      } else {
        mouse.x = body.x - 16;
        mouse.y = body.y + 135; // push hard downward into floor to launch up-right!
      }
    }

    // 1. Gravity
    body.vy += 680 * dt;

    // 2. Compute desired hammer tip along mouse direction
    const mdx = mouse.x - body.x, mdy = mouse.y - (body.y - 6);
    const md = Math.hypot(mdx, mdy) || 1;
    const reach = Math.min(armLen, Math.max(38, md));
    const desiredX = body.x + (mdx / md) * reach;
    const desiredY = (body.y - 6) + (mdy / md) * reach;

    // 3. Single-Lever Inverse Reaction Constraint!
    const hitPlat = pointInsidePlatform(desiredX, desiredY);
    if (hitPlat) {
      // Clamp hammer head to surface & push body with equal and opposite reaction force!
      const prevTipX = tip.anchored ? tip.x : desiredX;
      const clampedY = Math.min(desiredY, hitPlat.y);
      const clampedX = Math.max(hitPlat.x, Math.min(hitPlat.x + hitPlat.w, prevTipX + (desiredX - prevTipX) * 0.12));
      tip.x = clampedX;
      tip.y = clampedY;
      tip.anchored = true;

      const rx = (tip.x - desiredX) * 26;
      const ry = (tip.y - desiredY) * 26;
      // Clamp maximum impulse so mouse flicks never explode to infinity
      const mag = Math.hypot(rx, ry);
      const maxF = 1850;
      const scale = mag > maxF ? maxF / mag : 1;
      body.vx += rx * scale * dt;
      body.vy += ry * scale * dt;
      lastReaction = mag * scale;
    } else {
      tip.x = desiredX;
      tip.y = desiredY;
      tip.anchored = false;
      lastReaction = 0;
    }

    // 4. Integrate body & collide cauldron with platforms
    body.vx *= Math.pow(0.28, dt);
    body.vy *= Math.pow(0.75, dt);
    body.x += body.vx * dt;
    body.y += body.vy * dt;

    if (body.x < body.r) { body.x = body.r; body.vx = Math.abs(body.vx) * 0.3; }
    if (body.x > W - body.r) { body.x = W - body.r; body.vx = -Math.abs(body.vx) * 0.3; }

    for (const p of PLATFORMS) {
      const cx = Math.max(p.x, Math.min(p.x + p.w, body.x));
      const cy = Math.max(p.y, Math.min(p.y + p.h, body.y));
      const dx = body.x - cx, dy = body.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < body.r && d > 0.001) {
        const nx = dx / d, ny = dy / d;
        body.x = cx + nx * body.r;
        body.y = cy + ny * body.r;
        const vn = body.vx * nx + body.vy * ny;
        if (vn < 0) {
          body.vx -= vn * nx * 1.15;
          body.vy -= vn * ny * 1.15;
          if (ny < -0.5) body.vx *= 0.85; // ground friction
        }
      }
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * W;
    mouse.y = ((e.clientY - rect.top) / rect.height) * H;
  });
  btnReset.addEventListener('click', resetClimber);
  btnPogo.addEventListener('click', () => {
    resetClimber();
    pogoDemo = 0.72;
  });
  sliderLen.addEventListener('input', () => {
    armLen = Number(sliderLen.value);
    valLen.textContent = `${armLen} px`;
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
