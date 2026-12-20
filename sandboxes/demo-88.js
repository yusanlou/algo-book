(() => {
  const canvas = document.getElementById('v88-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPlay = document.getElementById('v88-play');
  const btnBalatro = document.getElementById('v88-balatro');
  const optLoop = document.getElementById('v88-loop');
  const sliderDur = document.getElementById('v88-dur');
  const valDur = document.getElementById('v88-val-dur');
  const sliderOver = document.getElementById('v88-overshoot');
  const valOver = document.getElementById('v88-val-overshoot');

  const mCurve = document.getElementById('v88-metric-curve');
  const mFeel = document.getElementById('v88-metric-feel');
  const mVal = document.getElementById('v88-metric-val');
  const mT = document.getElementById('v88-metric-t');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let duration = 0.85;
  let c1 = 1.7;
  let loopOn = true;

  const CURVES = [
    {
      name: 'Linear',
      feel: '机械匀速，廉价塑料感',
      color: '#94a3b8',
      fn: (t) => t
    },
    {
      name: 'OutQuad',
      feel: '丝滑减速，柔和入场',
      color: '#38bdf8',
      fn: (t) => 1 - (1 - t) * (1 - t)
    },
    {
      name: 'OutBack',
      feel: '冲过头再弹回，爽脆！',
      color: '#34d399',
      fn: (t) => {
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      }
    },
    {
      name: 'OutElastic',
      feel: '弹簧狂震，超级暴击感！',
      color: '#facc15',
      fn: (t) => {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        const c4 = (2 * Math.PI) / 3;
        return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
      }
    },
    {
      name: 'OutBounce',
      feel: '重力弹跳，金币/宝箱落地',
      color: '#fb923c',
      fn: (t) => {
        const n1 = 7.5625, d1 = 2.75;
        if (t < 1 / d1) return n1 * t * t;
        if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
        if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
        return n1 * (t -= 2.625 / d1) * t + 0.984375;
      }
    },
    {
      name: 'InOutExpo',
      feel: '瞬间闪现急刹，运镜神器',
      color: '#c084fc',
      fn: (t) => {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
      }
    }
  ];

  let selectedIdx = 2; // OutBack default
  let elapsed = 0;
  let pauseHold = 0;
  let score = 1200;
  let mult = 4;
  let critTime = 1; // 0..1 for Balatro crit burst
  let sparks = [];

  function rowRect(i) {
    return { x: 16, y: 42 + i * 60, w: 394, h: 52 };
  }

  function triggerPlay() {
    elapsed = 0;
    pauseHold = 0;
  }

  function triggerBalatroCrit() {
    elapsed = 0;
    pauseHold = 0;
    critTime = 0;
    mult = mult >= 64 ? 4 : mult * 2;
    score += 450 * mult;
    // Spawn confetti sparks around right card
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 170;
      const palette = ['#facc15', '#fb7185', '#34d399', '#38bdf8', '#c084fc'];
      sparks.push({
        x: 568, y: 205,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        size: 3 + Math.random() * 3,
        life: 0.7 + Math.random() * 0.4, maxLife: 1.1,
        color: palette[i % palette.length]
      });
    }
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
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    const t = Math.min(1, elapsed / duration);
    const activeCurve = CURVES[selectedIdx];
    const activeVal = activeCurve.fn(t);

    mCurve.textContent = activeCurve.name;
    mFeel.textContent = `手感：${activeCurve.feel}`;
    mVal.textContent = activeVal.toFixed(2);
    mT.textContent = `进度 t = ${t.toFixed(2)}`;

    // Left title
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('6 条经典缓动曲线同步竞速（点击任意行切换右侧演出）', 18, 24);

    // Draw 6 curve lanes
    CURVES.forEach((c, i) => {
      const r = rowRect(i);
      const isSel = i === selectedIdx;
      ctx.fillStyle = isSel ? 'rgba(52,211,153,0.12)' : 'rgba(30,41,59,0.65)';
      drawRoundedRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = isSel ? c.color : 'rgba(148,163,184,0.18)';
      ctx.lineWidth = isSel ? 2 : 1;
      ctx.stroke();

      // Curve name
      ctx.fillStyle = isSel ? '#f8fafc' : '#cbd5e1';
      ctx.font = 'bold 11.5px ui-monospace, monospace';
      ctx.fillText(c.name, r.x + 10, r.y + 21);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(isSel ? '★ 当前演出' : '点击选用', r.x + 10, r.y + 39);

      // Mini f(t) sparkline graph (x: r.x+96..178)
      const gx = r.x + 96, gy = r.y + 9, gw = 80, gh = 34;
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(gx, gy, gw, gh);
      // 1.0 target reference line
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy + 8); ctx.lineTo(gx + gw, gy + 8); ctx.stroke();

      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let s = 0; s <= 32; s++) {
        const st = s / 32;
        const sv = c.fn(st);
        const px = gx + st * gw;
        const py = gy + gh - 6 - sv * (gh - 14);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Dot on mini graph
      const curV = c.fn(t);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(gx + t * gw, gy + gh - 6 - curV * (gh - 14), 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Racing track (x: r.x+196..r.x+356, overshoot extends past 356!)
      const tx0 = r.x + 196, tx1 = r.x + 354;
      const ty = r.y + r.h / 2;
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx0, ty); ctx.lineTo(tx1, ty); ctx.stroke();

      // Goal finish flag line at 1.0
      ctx.strokeStyle = 'rgba(248,250,252,0.35)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.moveTo(tx1, r.y + 8); ctx.lineTo(tx1, r.y + r.h - 8); ctx.stroke();
      ctx.setLineDash([]);

      // Ball position
      const bx = tx0 + (tx1 - tx0) * curV;
      ctx.save();
      ctx.shadowColor = c.color;
      ctx.shadowBlur = isSel ? 12 : 6;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(Math.min(r.x + r.w - 8, Math.max(tx0 - 6, bx)), ty, isSel ? 8.5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Right panel: Balatro-style Card & Multiplier Juice Previewer
    const px = 426, py = 42, pw = 278, ph = 352;
    ctx.fillStyle = 'rgba(17,24,39,0.92)';
    drawRoundedRect(px, py, pw, ph, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🃏 实机演出预览：${activeCurve.name}`, px + pw / 2, py + 24);

    // Animated Card using activeCurve(t)
    const cardScale = Math.max(0.05, 0.25 + 0.75 * activeVal);
    const cardRot = (1 - activeVal) * -0.35;
    const cardY = py + 178 + (1 - activeVal) * 48;
    const cardX = px + pw / 2;

    ctx.save();
    ctx.translate(cardX, cardY);
    ctx.rotate(cardRot);
    ctx.scale(cardScale, cardScale);

    // Card glow
    ctx.shadowColor = activeCurve.color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(-64, -92, 128, 184, 12);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = activeCurve.color;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Inner foil border
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    drawRoundedRect(-54, -82, 108, 164, 8);
    ctx.stroke();

    // Card artwork
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('A♠', -46, -60);
    ctx.textAlign = 'right';
    ctx.fillText('A♠', 46, 72);

    ctx.textAlign = 'center';
    ctx.font = '46px system-ui, sans-serif';
    ctx.fillText('🃏', 0, 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('小丑暴击牌', 0, 40);
    ctx.fillStyle = activeCurve.color;
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText(`×${mult} MULT`, 0, 64);
    ctx.restore();

    // Score banner at bottom of right panel
    const bannerY = py + ph - 54;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(px + 18, bannerY, pw - 36, 38, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const scoreBounce = critTime < 1 ? 1 + (activeCurve.fn(critTime) - 1) * 0.55 + Math.sin(critTime * Math.PI) * 0.16 : 1;
    ctx.save();
    ctx.translate(px + pw / 2, bannerY + 24);
    ctx.scale(Math.max(0.5, scoreBounce), Math.max(0.5, scoreBounce));
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 17px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SCORE ${score.toLocaleString()}`, 0, 0);
    ctx.restore();

    // Overshoot readout pill
    if (activeVal > 1.005) {
      ctx.fillStyle = 'rgba(250,204,21,0.22)';
      drawRoundedRect(px + 54, py + 36, pw - 108, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ 过冲 +${((activeVal - 1) * 100).toFixed(0)}%！`, px + pw / 2, py + 51);
    }
    ctx.textAlign = 'left';

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (elapsed < duration) {
      elapsed = Math.min(duration, elapsed + dt);
    } else if (loopOn) {
      pauseHold += dt;
      if (pauseHold >= 0.75) {
        elapsed = 0;
        pauseHold = 0;
      }
    }
    if (critTime < 1) {
      critTime = Math.min(1, critTime + dt / Math.max(0.35, duration));
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 280 * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    for (let i = 0; i < CURVES.length; i++) {
      const r = rowRect(i);
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        selectedIdx = i;
        triggerPlay();
        return;
      }
    }
    if (mx >= 426) triggerBalatroCrit();
  });

  btnPlay.addEventListener('click', triggerPlay);
  btnBalatro.addEventListener('click', triggerBalatroCrit);
  optLoop.addEventListener('change', () => { loopOn = optLoop.checked; });
  sliderDur.addEventListener('input', () => {
    duration = Number(sliderDur.value);
    valDur.textContent = `${duration.toFixed(2)} s`;
    triggerPlay();
  });
  sliderOver.addEventListener('input', () => {
    c1 = Number(sliderOver.value);
    valOver.textContent = c1.toFixed(2);
    selectedIdx = 2;
    triggerPlay();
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
