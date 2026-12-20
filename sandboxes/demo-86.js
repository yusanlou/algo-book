(() => {
  const canvas = document.getElementById('v86-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnHomo = document.getElementById('v86-mode-homo');
  const btnPeak = document.getElementById('v86-mode-peak');
  const btnSpd1 = document.getElementById('v86-speed-1');
  const btnSpd3 = document.getElementById('v86-speed-3');
  const btnReset = document.getElementById('v86-reset');
  const sliderLam = document.getElementById('v86-lambda');
  const valLam = document.getElementById('v86-val-lambda');
  const burstBox = document.getElementById('v86-burst-box');

  const mFixed = document.getElementById('v86-metric-fixed');
  const mFixedGap = document.getElementById('v86-metric-fixed-gap');
  const mPois = document.getElementById('v86-metric-pois');
  const mPoisGap = document.getElementById('v86-metric-pois-gap');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let baseLambda = 1.2; // events per second
  let mode = 'homo'; // 'homo' | 'peak'
  let speedMul = 1;
  let simTime = 0;

  // Rolling 14-second visible window
  const WIN_SEC = 14;
  let fixedEvents = []; // timestamps
  let poisEvents = [];  // { t, burst }
  let nextFixedT = 0;
  let nextPoisT = 0;
  let lastPoisT = 0;
  let fixedCount = 0;
  let poisCount = 0;
  let lastGap = 0;

  // Histogram of inter-arrival times: 16 bins covering 0..3.2s (0.2s per bin)
  const BINS = 16;
  const BIN_W = 0.2;
  let hist = new Array(BINS).fill(0);
  let histTotal = 0;
  let sparks = [];

  function lambdaAt(t) {
    if (mode === 'homo') return baseLambda;
    // Non-homogeneous rush-hour wave: oscillates between 0.25x and 2.1x baseLambda
    const wave = 0.5 + 0.5 * Math.sin(t * 0.55 - 0.8);
    return baseLambda * (0.25 + 1.85 * wave * wave);
  }

  function sampleNextPoisson(fromT) {
    if (mode === 'homo') {
      const u = Math.max(1e-7, Math.random());
      return fromT + (-Math.log(u) / baseLambda);
    }
    // Lewis-Shedler thinning for non-homogeneous Poisson process
    const lamMax = baseLambda * 2.15;
    let t = fromT;
    for (let guard = 0; guard < 100; guard++) {
      const u1 = Math.max(1e-7, Math.random());
      t += -Math.log(u1) / lamMax;
      if (Math.random() <= lambdaAt(t) / lamMax) return t;
    }
    return t;
  }

  function spawnSpark(x, y, color) {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 25 + Math.random() * 55;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, maxLife: 0.45, color });
    }
  }

  function updateBurstCopy() {
    const pShort = (1 - Math.exp(-baseLambda * 0.2)) * 100;
    const pLong = Math.exp(-baseLambda * 2.5) * 100;
    if (mode === 'homo') {
      burstBox.innerHTML =
        `<strong>观察“聚类错觉”：</strong>平均每秒 ${baseLambda.toFixed(1)} 个事件，仍有 <strong>${pShort.toFixed(0)}%</strong> 概率在 0.2 秒内连刷（小高潮），也有 <strong>${pLong.toFixed(1)}%</strong> 概率安静超过 2.5 秒！`;
    } else {
      burstBox.innerHTML =
        `<strong>非齐次高峰波浪 λ(t)：</strong>速率随时间波浪起伏（低谷仅 0.25×、晚高峰飙升至 2.1×），用 <strong>稀疏法（Thinning）</strong> 精准采样出餐厅午晚高峰潮汐！`;
    }
  }

  function resetSim() {
    simTime = 0;
    fixedEvents = [];
    poisEvents = [];
    hist = new Array(BINS).fill(0);
    histTotal = 0;
    fixedCount = 0;
    poisCount = 0;
    lastGap = 0;
    sparks = [];
    nextFixedT = 1 / baseLambda;
    lastPoisT = 0;
    nextPoisT = sampleNextPoisson(0);
    // Warm up 10 seconds so timeline & histogram are immediately rich
    stepSim(10, true);
    updateBurstCopy();
    updateMetrics();
  }

  function stepSim(dt, silent) {
    const targetT = simTime + dt;
    const fixedStep = 1 / baseLambda;

    while (nextFixedT <= targetT) {
      fixedEvents.push(nextFixedT);
      fixedCount++;
      if (!silent) spawnSpark(684, 72, '#ff6b6b');
      nextFixedT += fixedStep;
    }

    while (nextPoisT <= targetT) {
      const gap = nextPoisT - lastPoisT;
      lastGap = gap;
      lastPoisT = nextPoisT;
      const isBurst = gap < 0.28 / Math.max(0.6, baseLambda * 0.7);
      poisEvents.push({ t: nextPoisT, burst: isBurst });
      poisCount++;
      if (poisCount > 1) {
        const b = Math.min(BINS - 1, Math.floor(gap / BIN_W));
        hist[b]++;
        histTotal++;
      }
      if (!silent) spawnSpark(684, 150, isBurst ? '#fde047' : '#34d399');
      nextPoisT = sampleNextPoisson(nextPoisT);
    }

    simTime = targetT;
    const cutoff = simTime - WIN_SEC - 1;
    while (fixedEvents.length && fixedEvents[0] < cutoff) fixedEvents.shift();
    while (poisEvents.length && poisEvents[0].t < cutoff) poisEvents.shift();
  }

  function updateMetrics() {
    mFixed.textContent = `${fixedCount}`;
    mFixedGap.textContent = `恒定间隔：${(1 / baseLambda).toFixed(2)} s`;
    mPois.textContent = `${poisCount}`;
    mPoisGap.textContent = lastGap > 0 ? `上次间隔：${lastGap.toFixed(2)} s` : '上次间隔：—';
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

    const trackX = 112, trackW = 576;
    const xOfT = (t) => trackX + trackW - ((simTime - t) / WIN_SEC) * trackW;

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('实时事件到达时间轴（右端 = 当前时刻 NOW · 事件向左滚动）', 18, 22);

    // Track 1: Fixed Interval
    const y1 = 42, h1 = 54;
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    drawRoundedRect(14, y1, 90, h1, 8); ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🤖 固定定时', 22, y1 + 23);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.fillText(`Δt=${(1 / baseLambda).toFixed(2)}s`, 22, y1 + 41);

    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    drawRoundedRect(trackX, y1, trackW, h1, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(248,113,113,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Center line
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.beginPath(); ctx.moveTo(trackX + 8, y1 + h1 / 2); ctx.lineTo(trackX + trackW - 8, y1 + h1 / 2); ctx.stroke();

    for (const t of fixedEvents) {
      const x = xOfT(t);
      if (x < trackX + 4 || x > trackX + trackW - 2) continue;
      ctx.fillStyle = '#ff6b6b';
      drawRoundedRect(x - 3, y1 + 12, 6, h1 - 24, 3);
      ctx.fill();
    }

    // Track 2: Poisson Process (+ λ(t) wave background if peak mode)
    const y2 = 112, h2 = 72;
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    drawRoundedRect(14, y2, 90, h2, 8); ctx.fill();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🌠 泊松过程', 22, y2 + 28);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.fillText(mode === 'homo' ? 'λ = 恒定' : 'λ(t) 潮汐', 22, y2 + 48);

    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    drawRoundedRect(trackX, y2, trackW, h2, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(52,211,153,0.35)';
    ctx.stroke();

    // Draw λ(t) intensity curve inside track 2
    ctx.beginPath();
    const lamMaxVis = baseLambda * 2.3;
    for (let px = 0; px <= trackW; px += 4) {
      const tSample = simTime - ((trackW - px) / trackW) * WIN_SEC;
      const lv = lambdaAt(tSample);
      const vy = y2 + h2 - 4 - (lv / lamMaxVis) * (h2 - 14);
      if (px === 0) ctx.moveTo(trackX + px, vy);
      else ctx.lineTo(trackX + px, vy);
    }
    ctx.lineTo(trackX + trackW, y2 + h2 - 2);
    ctx.lineTo(trackX, y2 + h2 - 2);
    ctx.closePath();
    ctx.fillStyle = mode === 'peak' ? 'rgba(56,189,248,0.18)' : 'rgba(52,211,153,0.08)';
    ctx.fill();

    // Poisson events
    for (const ev of poisEvents) {
      const x = xOfT(ev.t);
      if (x < trackX + 4 || x > trackX + trackW - 2) continue;
      ctx.save();
      if (ev.burst) {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = ev.burst ? '#fde047' : '#34d399';
      ctx.beginPath();
      ctx.arc(x, y2 + h2 / 2, ev.burst ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Playhead NOW line
    ctx.strokeStyle = 'rgba(248,250,252,0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(trackX + trackW - 2, y1); ctx.lineTo(trackX + trackW - 2, y2 + h2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillText('NOW', trackX + trackW - 24, y1 - 5);

    // Bottom section: Inter-arrival time histogram + theoretical exponential curve
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('相邻事件间隔 Δt 直方图 vs 理论指数分布曲线 λ·e^(-λt)（越短的间隔反而是最常见的！）', 18, 212);

    const cx = 48, cy = 226, cw = W - 72, ch = 154;
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    drawRoundedRect(cx, cy, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.stroke();

    // Calculate max density for Y-axis scaling
    const theoPeak = baseLambda;
    let maxDensity = Math.max(theoPeak * 1.15, 0.8);
    if (histTotal > 0) {
      for (let b = 0; b < BINS; b++) {
        const dens = (hist[b] / histTotal) / BIN_W;
        if (dens > maxDensity) maxDensity = dens;
      }
    }

    const bw = cw / BINS;
    for (let b = 0; b < BINS; b++) {
      const dens = histTotal > 0 ? (hist[b] / histTotal) / BIN_W : 0;
      const bh = (dens / maxDensity) * (ch - 20);
      if (bh > 0.5) {
        ctx.fillStyle = b <= 1 ? 'rgba(250,204,21,0.78)' : 'rgba(52,211,153,0.68)';
        ctx.fillRect(cx + b * bw + 3, cy + ch - bh - 1, bw - 6, bh);
      }
      if (b % 2 === 0) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px ui-monospace, monospace';
        ctx.fillText(`${(b * BIN_W).toFixed(1)}s`, cx + b * bw + 2, cy + ch + 15);
      }
    }

    // Theoretical Exponential PDF curve (orange)
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let px = 0; px <= cw; px += 4) {
      const tVal = (px / cw) * (BINS * BIN_W);
      const pdf = baseLambda * Math.exp(-baseLambda * tVal);
      const py = cy + ch - 1 - (pdf / maxDensity) * (ch - 20);
      if (px === 0) ctx.moveTo(cx + px, py);
      else ctx.lineTo(cx + px, py);
    }
    ctx.stroke();

    // Fixed interval vertical dashed spike marker
    const fixedX = cx + ((1 / baseLambda) / (BINS * BIN_W)) * cw;
    if (fixedX >= cx && fixedX <= cx + cw) {
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(fixedX, cy + 8); ctx.lineTo(fixedX, cy + ch); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillText(`固定间隔 ${(1 / baseLambda).toFixed(2)}s`, Math.min(cx + cw - 96, fixedX + 6), cy + 20);
    }

    // Legend inside histogram
    ctx.fillStyle = '#fdba74';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('━ 理论指数曲线 λ·e^(-λt)', cx + cw - 165, cy + 20);
    ctx.fillStyle = '#fde047';
    ctx.fillText('■ 扎堆连刷区 (<0.4s)', cx + cw - 165, cy + 38);

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    stepSim(dt * speedMul, false);
    updateMetrics();

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btnHomo.addEventListener('click', () => {
    mode = 'homo';
    btnHomo.classList.add('active-good');
    btnPeak.classList.remove('active-good');
    resetSim();
  });
  btnPeak.addEventListener('click', () => {
    mode = 'peak';
    btnPeak.classList.add('active-good');
    btnHomo.classList.remove('active-good');
    resetSim();
  });
  btnSpd1.addEventListener('click', () => {
    speedMul = 1;
    btnSpd1.classList.add('active');
    btnSpd3.classList.remove('active');
  });
  btnSpd3.addEventListener('click', () => {
    speedMul = 3;
    btnSpd3.classList.add('active');
    btnSpd1.classList.remove('active');
  });
  btnReset.addEventListener('click', () => resetSim());
  sliderLam.addEventListener('input', () => {
    baseLambda = Number(sliderLam.value);
    valLam.textContent = `${baseLambda.toFixed(1)} 次/秒`;
    resetSim();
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

  resetSim();
  requestAnimationFrame(tick);
})();
