(() => {
  const canvas = document.getElementById('v125-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFair = document.getElementById('v125-mode-fair');
  const btnStrict = document.getElementById('v125-mode-strict');
  const optXray = document.getElementById('v125-xray');
  const sliderR = document.getElementById('v125-r');
  const valR = document.getElementById('v125-val-r');

  const mGraze = document.getElementById('v125-metric-graze');
  const mEnergy = document.getElementById('v125-metric-energy');
  const mHits = document.getElementById('v125-metric-hits');
  const mRatio = document.getElementById('v125-metric-ratio');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let fairMode = true;
  let xray = true;
  let coreR = 4; // Touhou 4px core hurtbox!
  const VIS_R = 22;
  const GRAZE_R = 30;

  let ship = { x: W / 2, y: 290, hurtFlash: 0 };
  let bullets = []; // { x, y, vx, vy, grazed, hit }
  let sparks = [];
  let grazeCount = 0;
  let hitCount = 0;
  let energy = 0;
  let spawnAcc = 0;
  let simT = 0;

  function spawnWave() {
    const count = 9;
    const cx = 140 + Math.random() * (W - 280);
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 0.15 + (i / (count - 1)) * Math.PI * 0.7;
      const sp = 125 + Math.random() * 45;
      bullets.push({ x: cx, y: 30, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, grazed: false, hit: false });
    }
  }

  function render() {
    ctx.fillStyle = '#080c18';
    ctx.fillRect(0, 0, W, H);

    // Bullets
    for (const b of bullets) {
      // Visual glowing aura (11px) vs real bullet core (4px in fairMode, 11px in strictMode)
      ctx.fillStyle = 'rgba(244,63,94,0.35)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();

      if (xray) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(b.x, b.y, fairMode ? 4 : 11, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Player Ship Visual (22px wingspan!)
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.fillStyle = ship.hurtFlash > 0.1 ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(-22, 16);
    ctx.lineTo(0, 8);
    ctx.lineTo(22, 16);
    ctx.closePath();
    ctx.fill();

    // X-Ray Hitbox / Hurtbox / Graze Ring overlay!
    if (xray) {
      // Outer Golden Graze Ring
      if (fairMode) {
        ctx.strokeStyle = 'rgba(250,204,21,0.65)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, GRAZE_R, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Actual Lethal Hurtbox
      const hr = fairMode ? coreR : VIS_R;
      ctx.fillStyle = fairMode ? 'rgba(52,211,153,0.45)' : 'rgba(239,68,68,0.3)';
      ctx.strokeStyle = fairMode ? '#34d399' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // Graze sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Top HUD
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(14, 12, 540, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      fairMode
        ? `🟢 偏袒模式：受击核心仅 ${coreR}px（亮绿点），外圈金环擦弹疯狂充能！`
        : '🔴 严苛等大模式：22px 机翼边缘一蹭就掉血，感受一下有多容易冤死！',
      22, 29
    );

    mGraze.textContent = `${grazeCount} 次`;
    mEnergy.textContent = `擦弹大招充能：${Math.min(100, Math.round(energy))}%`;
    mHits.textContent = `${hitCount} 次`;
    const activeR = fairMode ? coreR : VIS_R;
    mRatio.textContent = `受击面积仅为外观的 ${Math.round(((activeR * activeR) / (VIS_R * VIS_R)) * 100)}%！`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    spawnAcc += dt;
    if (spawnAcc >= 0.65) {
      spawnAcc = 0;
      spawnWave();
    }

    const lethalR = (fairMode ? coreR : VIS_R) + (fairMode ? 4 : 11);
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const d = Math.hypot(b.x - ship.x, b.y - ship.y);

      if (!b.hit && d < lethalR) {
        b.hit = true;
        hitCount++;
        ship.hurtFlash = 1.0;
        for (let k = 0; k < 10; k++) {
          const a = Math.random() * Math.PI * 2;
          sparks.push({ x: ship.x, y: ship.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.4, maxLife: 0.4, col: '#ef4444' });
        }
        bullets.splice(i, 1);
        continue;
      } else if (fairMode && !b.grazed && d < GRAZE_R + 10) {
        b.grazed = true;
        grazeCount++;
        energy = (energy + 6) % 101;
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * Math.PI * 2;
          sparks.push({ x: (ship.x + b.x) / 2, y: (ship.y + b.y) / 2, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.35, maxLife: 0.35, col: '#fde047' });
        }
      }

      if (b.x < -20 || b.x > W + 20 || b.y > H + 20) bullets.splice(i, 1);
    }

    ship.hurtFlash = Math.max(0, ship.hurtFlash - dt * 3.5);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    ship.x = ((e.clientX - rect.left) / rect.width) * W;
    ship.y = ((e.clientY - rect.top) / rect.height) * H;
  });

  btnFair.addEventListener('click', () => {
    fairMode = true; btnFair.classList.add('active-good'); btnStrict.classList.remove('active-good');
    hitCount = 0; grazeCount = 0;
  });
  btnStrict.addEventListener('click', () => {
    fairMode = false; btnStrict.classList.add('active-good'); btnFair.classList.remove('active-good');
    hitCount = 0; grazeCount = 0;
  });
  optXray.addEventListener('change', () => { xray = optXray.checked; });
  sliderR.addEventListener('input', () => {
    coreR = Number(sliderR.value);
    valR.textContent = `${coreR} px`;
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

  spawnWave();
  requestAnimationFrame(tick);
})();
