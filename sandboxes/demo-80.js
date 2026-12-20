(() => {
  const canvas = document.getElementById('v80-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnLight = document.getElementById('v80-light');
  const btnHeavy = document.getElementById('v80-heavy');
  const btnNuke = document.getElementById('v80-nuke');
  const btnPro = document.getElementById('v80-mode-pro');
  const btnBad = document.getElementById('v80-mode-bad');

  const sliderHit = document.getElementById('v80-hitstop');
  const valHit = document.getElementById('v80-val-hitstop');
  const sliderDec = document.getElementById('v80-decay');
  const valDec = document.getElementById('v80-val-decay');

  const mTrauma = document.getElementById('v80-metric-trauma');
  const mRot = document.getElementById('v80-metric-rot');
  const mHitstop = document.getElementById('v80-metric-hitstop');
  const mDps = document.getElementById('v80-metric-dps');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Smooth 1D value noise for organic camera shake
  function hash1(n) {
    const x = Math.sin(n * 127.1) * 43758.5453123;
    return (x - Math.floor(x)) * 2 - 1;
  }
  function noise1D(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return hash1(i) * (1 - u) + hash1(i + 1) * u;
  }

  let proMode = true;
  let trauma = 0;
  let hitstopMs = 55;
  let hitstopTimer = 0;
  let decayRate = 1.8;
  let totalHits = 0;
  let simT = 0;

  let heroX = 210;
  let heroLunge = 0;
  let dummyX = 485;
  let dummyRecoil = 0;
  let dummyFlash = 0;
  let shockwaves = [];
  let sparks = [];
  let dmgFloats = [];
  let graphHist = new Array(120).fill({ t: 0, s: 0 });
  let audioCtx = null;

  function playHitSound(power) {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = power > 0.7 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(power > 0.7 ? 150 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      g.gain.setValueAtTime(0.18 + power * 0.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g); g.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + 0.17);
    } catch (_) {}
  }

  function strike(amount, dmg, label) {
    trauma = Math.min(1.0, trauma + amount);
    totalHits++;
    heroLunge = 1.0;
    dummyRecoil = 14 + amount * 34;
    dummyFlash = 1.0;

    if (proMode && hitstopMs > 0 && amount >= 0.45) {
      hitstopTimer = (hitstopMs / 1000) * (amount > 0.85 ? 1.35 : 1.0);
    }

    shockwaves.push({
      x: dummyX, y: 158,
      r: 12, maxR: 55 + amount * 115,
      life: 0.42, maxLife: 0.42,
      col: amount > 0.8 ? '#facc15' : (amount > 0.45 ? '#fb923c' : '#38bdf8')
    });

    const count = Math.round(10 + amount * 28);
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.75 + Math.random() * Math.PI * 1.5;
      const sp = 90 + Math.random() * (180 + amount * 220);
      sparks.push({
        x: dummyX - 18, y: 156 + (Math.random() - 0.5) * 34,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
        size: 2.5 + Math.random() * (2 + amount * 3),
        life: 0.35 + Math.random() * 0.35, maxLife: 0.7,
        col: amount > 0.8 ? '#fef08a' : '#fb923c'
      });
    }

    dmgFloats.push({
      x: dummyX + (Math.random() - 0.5) * 28,
      y: 112,
      text: `${label} -${dmg}`,
      big: amount > 0.5,
      col: amount > 0.8 ? '#fde047' : (amount > 0.45 ? '#fb923c' : '#e2e8f0'),
      life: 0.85, maxLife: 0.85
    });

    playHitSound(amount);
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    // Compute camera shake
    const shake = proMode ? trauma * trauma : trauma;
    let camX = 0, camY = 0, camRot = 0;
    if (proMode) {
      camX = 24 * shake * noise1D(simT * 32);
      camY = 24 * shake * noise1D(simT * 32 + 97.3);
      camRot = (4.5 * Math.PI / 180) * shake * noise1D(simT * 28 + 211.7);
    } else {
      camX = (Math.random() * 2 - 1) * 18 * shake;
      camY = (Math.random() * 2 - 1) * 18 * shake;
      camRot = 0;
    }

    // Top Arena (with Camera Shake Transform!)
    ctx.save();
    drawRoundedRect(16, 36, W - 32, 232, 10);
    ctx.clip();

    ctx.translate(W / 2 + camX, 152 + camY);
    ctx.rotate(camRot);
    ctx.translate(-W / 2, -152);

    // Arena floor & subtle grid
    ctx.fillStyle = '#111827';
    ctx.fillRect(-40, 0, W + 80, 310);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-40, 212, W + 80, 100);
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-40, 212); ctx.lineTo(W + 40, 212); ctx.stroke();

    // Shockwaves
    for (const sw of shockwaves) {
      const p = 1 - sw.life / sw.maxLife;
      ctx.strokeStyle = sw.col;
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
      ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * p, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Hero Striker Cube
    const hx = heroX + Math.sin(heroLunge * Math.PI) * 185;
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#38bdf8';
    drawRoundedRect(hx - 24, 158, 48, 54, 9);
    ctx.fill();
    ctx.restore();
    // Hero headband/eye
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hx + 4, 172, 14, 7);

    // Boss Punching Dummy
    const dx = dummyX + dummyRecoil;
    ctx.save();
    if (dummyFlash > 0.25) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 24;
    }
    ctx.fillStyle = dummyFlash > 0.35 ? '#ffffff' : '#ef4444';
    const squashX = dummyRecoil > 4 ? 0.82 : 1.0;
    const squashY = dummyRecoil > 4 ? 1.18 : 1.0;
    ctx.translate(dx, 212);
    ctx.scale(squashX, squashY);
    drawRoundedRect(-32, -88, 64, 88, 12);
    ctx.fill();
    // Boss angry eyes
    ctx.fillStyle = dummyFlash > 0.35 ? '#0f172a' : '#fef08a';
    ctx.fillRect(-18, -64, 12, 8);
    ctx.fillRect(6, -64, 12, 8);
    ctx.restore();

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.col;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Floating Damage Numbers
    ctx.textAlign = 'center';
    for (const d of dmgFloats) {
      ctx.globalAlpha = Math.max(0, d.life / d.maxLife);
      ctx.fillStyle = d.col;
      ctx.font = d.big ? 'bold 20px ui-monospace, monospace' : 'bold 14px ui-monospace, monospace';
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Hitstop Freeze Badge overlay!
    if (hitstopTimer > 0) {
      ctx.fillStyle = 'rgba(250,204,21,0.18)';
      ctx.fillRect(0, 0, W, 300);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⏸️ HITSTOP 顿帧定格中！', W / 2, 76);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    // Arena frame & title
    ctx.strokeStyle = hitstopTimer > 0 ? '#facc15' : 'rgba(148,163,184,0.28)';
    ctx.lineWidth = hitstopTimer > 0 ? 2.5 : 1.2;
    drawRoundedRect(16, 36, W - 32, 232, 10);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(
      proMode
        ? '🟢 大师模式：Shake = Trauma² + 1D 平滑噪声 + 旋转微抖 + 命中顿帧（猛点红色木桩！）'
        : '🔴 廉价模式：纯随机线性乱晃（无旋转、无顿帧、尾震拖泥带水）',
      18, 24
    );

    // Bottom: Real-Time Trauma (blue) vs Shake = Trauma² (orange) Curve
    const gx = 16, gy = 282, gw = W - 32, gh = 122;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(gx, gy, gw, gh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('📈 实时衰减曲线：🔵 创伤值 Trauma（线性衰减） vs 🟠 实际震幅 Shake = Trauma²（高爆发 + 极速收干！）', gx + 12, gy + 20);

    // Plot curves
    const plotTop = gy + 32, plotH = gh - 42;
    // Trauma line (sky blue)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    graphHist.forEach((pt, idx) => {
      const px = gx + 12 + (idx / (graphHist.length - 1)) * (gw - 24);
      const py = plotTop + plotH - pt.t * plotH;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Shake line (amber-orange)
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    graphHist.forEach((pt, idx) => {
      const px = gx + 12 + (idx / (graphHist.length - 1)) * (gw - 24);
      const py = plotTop + plotH - pt.s * plotH;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Update DOM metrics
    mTrauma.textContent = `${trauma.toFixed(2)} / ${shake.toFixed(2)}`;
    mRot.textContent = `镜头旋转抖动：${((camRot * 180) / Math.PI).toFixed(1)}°`;
    mHitstop.textContent = hitstopTimer > 0 ? '⏸️ 顿帧定格！' : '运行中';
    mDps.textContent = `累计连击：${totalHits} 次`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - rawDt);
    } else {
      simT += rawDt;
      trauma = Math.max(0, trauma - decayRate * rawDt);
      heroLunge = Math.max(0, heroLunge - rawDt * 4.5);
      dummyRecoil *= Math.pow(0.001, rawDt);
      dummyFlash = Math.max(0, dummyFlash - rawDt * 5.5);

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        shockwaves[i].life -= rawDt;
        if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * rawDt; s.y += s.vy * rawDt; s.vy += 420 * rawDt; s.life -= rawDt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = dmgFloats.length - 1; i >= 0; i--) {
        dmgFloats[i].y -= 36 * rawDt;
        dmgFloats[i].life -= rawDt;
        if (dmgFloats[i].life <= 0) dmgFloats.splice(i, 1);
      }
    }

    const shake = proMode ? trauma * trauma : trauma;
    graphHist.push({ t: trauma, s: shake });
    if (graphHist.length > 120) graphHist.shift();

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', () => strike(0.55, 180 + Math.floor(Math.random() * 60), '暴击!'));
  btnLight.addEventListener('click', () => strike(0.28, 45, '轻击'));
  btnHeavy.addEventListener('click', () => strike(0.62, 240, '重锤!'));
  btnNuke.addEventListener('click', () => strike(1.0, 999, '💥核爆!'));

  btnPro.addEventListener('click', () => {
    proMode = true;
    btnPro.classList.add('active-good');
    btnBad.classList.remove('active-good');
  });
  btnBad.addEventListener('click', () => {
    proMode = false;
    btnBad.classList.add('active-good');
    btnPro.classList.remove('active-good');
  });

  sliderHit.addEventListener('input', () => {
    hitstopMs = Number(sliderHit.value);
    valHit.textContent = `${hitstopMs} ms`;
  });
  sliderDec.addEventListener('input', () => {
    decayRate = Number(sliderDec.value);
    valDec.textContent = `${decayRate.toFixed(1)} /s`;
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
