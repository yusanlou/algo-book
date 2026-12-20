(() => {
  const canvas = document.getElementById('v129-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnOn = document.getElementById('v129-mode-on');
  const btnOff = document.getElementById('v129-mode-off');
  const optDebug = document.getElementById('v129-debug');
  const sliderCone = document.getElementById('v129-cone');
  const valCone = document.getElementById('v129-val-cone');

  const boxAcc = document.getElementById('v129-box-acc');
  const mAcc = document.getElementById('v129-metric-acc');
  const mShots = document.getElementById('v129-metric-shots');
  const mSaves = document.getElementById('v129-metric-saves');
  const mCone = document.getElementById('v129-metric-cone');

  const W = 720, H = 420;
  const PLAYER = { x: 105, y: 210 };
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

  let assistOn = true;
  let showDebug = true;
  let coneDeg = 8;
  let aim = { x: 500, y: 210 };

  let drones = [
    { x: 460, y: 110, vy: 85, r: 15, flash: 0 },
    { x: 560, y: 240, vy: -105, r: 15, flash: 0 },
    { x: 640, y: 320, vy: 75, r: 15, flash: 0 }
  ];
  let bullets = []; // { x, y, vx, vy, assisted }
  let floats = [];
  let shots = 0, hits = 0, magnetSaves = 0;

  function findLockedTarget(rawAngle) {
    if (!assistOn) return null;
    const maxRad = (coneDeg * Math.PI) / 180;
    let best = null, bestErr = maxRad;
    for (const d of drones) {
      const ang = Math.atan2(d.y - PLAYER.y, d.x - PLAYER.x);
      const err = Math.abs(wrapAngle(ang - rawAngle));
      if (err < bestErr) { bestErr = err; best = d; }
    }
    return best;
  }

  function fireShot() {
    const rawAng = Math.atan2(aim.y - PLAYER.y, aim.x - PLAYER.x);
    const locked = findLockedTarget(rawAng);
    let fireAng = rawAng;
    let assisted = false;
    if (locked) {
      const exactAng = Math.atan2(locked.y - PLAYER.y, locked.x - PLAYER.x);
      // Only count as a "magnet save" if raw aim would have missed by > 2 degrees!
      if (Math.abs(wrapAngle(exactAng - rawAng)) > 0.03) assisted = true;
      fireAng = exactAng;
    }
    bullets.push({
      x: PLAYER.x + Math.cos(fireAng) * 20,
      y: PLAYER.y + Math.sin(fireAng) * 20,
      vx: Math.cos(fireAng) * 560,
      vy: Math.sin(fireAng) * 560,
      assisted
    });
    shots++;
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    const rawAng = Math.atan2(aim.y - PLAYER.y, aim.x - PLAYER.x);
    const locked = findLockedTarget(rawAng);
    const halfRad = (coneDeg * Math.PI) / 180;

    // Debug Magnet Cone overlay
    if (showDebug && assistOn) {
      ctx.save();
      ctx.fillStyle = locked ? 'rgba(52,211,153,0.14)' : 'rgba(56,189,248,0.08)';
      ctx.beginPath();
      ctx.moveTo(PLAYER.x, PLAYER.y);
      ctx.arc(PLAYER.x, PLAYER.y, 580, rawAng - halfRad, rawAng + halfRad);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(52,211,153,0.55)' : 'rgba(56,189,248,0.35)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Raw aim laser line
    ctx.strokeStyle = 'rgba(248,250,252,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(PLAYER.x, PLAYER.y);
    ctx.lineTo(PLAYER.x + Math.cos(rawAng) * 560, PLAYER.y + Math.sin(rawAng) * 560);
    ctx.stroke();

    // Soft-lock highlight tether
    if (locked && showDebug) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(PLAYER.x, PLAYER.y); ctx.lineTo(locked.x, locked.y); ctx.stroke();
    }

    // Drones
    for (const d of drones) {
      const isLock = (d === locked);
      ctx.save();
      if (isLock) {
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 8, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = d.flash > 0.2 ? '#ffffff' : '#f43f5e';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Player gun
    ctx.save();
    ctx.translate(PLAYER.x, PLAYER.y);
    ctx.rotate(rawAng);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, -5, 26, 10);
    ctx.restore();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(PLAYER.x, PLAYER.y, 16, 0, Math.PI * 2); ctx.fill();

    // Bullets
    for (const b of bullets) {
      ctx.save();
      ctx.shadowColor = b.assisted ? '#34d399' : '#fde047';
      ctx.shadowBlur = 10;
      ctx.fillStyle = b.assisted ? '#6ee7b7' : '#fde047';
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Floating labels
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.col;
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 12, 540, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      assistOn
        ? `🧲 故意瞄偏一点点点击开火！±${coneDeg}° 扇形磁吸会悄悄把擦边子弹吸向红球靶机！`
        : '🔴 辅助已关闭：纯手工像素硬瞄，感受一下打移动靶有多容易擦肩打空！',
      22, 29
    );

    const acc = shots ? Math.round((hits / shots) * 100) : 0;
    mAcc.textContent = `${acc}%`;
    mShots.textContent = `命中 ${hits} / 射击 ${shots}`;
    boxAcc.className = acc >= 60 ? 'metric-box good' : 'metric-box bad';
    mSaves.textContent = `${magnetSaves} 发`;
    mCone.textContent = `磁吸半角：±${coneDeg}°`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    for (const d of drones) {
      d.y += d.vy * dt;
      if (d.y < 60 || d.y > H - 50) d.vy *= -1;
      d.flash = Math.max(0, d.flash - dt * 4);
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      let hit = false;
      for (const d of drones) {
        if (Math.hypot(b.x - d.x, b.y - d.y) <= d.r + 5) {
          d.flash = 1.0;
          hits++;
          if (b.assisted) magnetSaves++;
          floats.push({
            x: d.x, y: d.y - 18,
            text: b.assisted ? '🧲 MAGNET HIT!' : '🎯 DIRECT!',
            col: b.assisted ? '#6ee7b7' : '#fde047',
            life: 0.75, maxLife: 0.75
          });
          hit = true; break;
        }
      }
      if (hit || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) bullets.splice(i, 1);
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
  canvas.addEventListener('pointerdown', fireShot);

  function resetStats() { shots = 0; hits = 0; magnetSaves = 0; }
  btnOn.addEventListener('click', () => {
    assistOn = true; btnOn.classList.add('active-good'); btnOff.classList.remove('active-good'); resetStats();
  });
  btnOff.addEventListener('click', () => {
    assistOn = false; btnOff.classList.add('active-good'); btnOn.classList.remove('active-good'); resetStats();
  });
  optDebug.addEventListener('change', () => { showDebug = optDebug.checked; });
  sliderCone.addEventListener('input', () => {
    coneDeg = Number(sliderCone.value); valCone.textContent = `${coneDeg}°`;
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
