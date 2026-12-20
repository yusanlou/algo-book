(() => {
  const canvas = document.getElementById('v81-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btn1 = document.getElementById('v81-hit-1');
  const btn20 = document.getElementById('v81-hit-20');
  const btn100 = document.getElementById('v81-hit-100');
  const btnReset = document.getElementById('v81-reset');
  const sliderP = document.getElementById('v81-p');
  const valP = document.getElementById('v81-val-p');
  const prdLive = document.getElementById('v81-prd-live');

  const mDroughtTrue = document.getElementById('v81-metric-drought-true');
  const mRateTrue = document.getElementById('v81-metric-rate-true');
  const mDroughtPrd = document.getElementById('v81-metric-drought-prd');
  const mRatePrd = document.getElementById('v81-metric-rate-prd');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Compute exact Dota-2 PRD constant C for target probability P via binary search
  function calcPrdC(targetP) {
    let lo = 0, hi = targetP;
    for (let iter = 0; iter < 40; iter++) {
      const mid = (lo + hi) * 0.5;
      let expectedN = 0;
      let probFailSoFar = 1;
      for (let n = 1; n <= 100; n++) {
        const pN = Math.min(1, n * mid);
        expectedN += n * probFailSoFar * pN;
        probFailSoFar *= (1 - pN);
        if (probFailSoFar < 1e-12) break;
      }
      const actualP = 1 / expectedN;
      if (actualP < targetP) lo = mid;
      else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  let targetP = 0.20;
  let prdC = calcPrdC(targetP);
  const BAG_SIZE = 20;

  function makeTracker() {
    return {
      history: [], // booleans (keep last 50 for strip)
      total: 0,
      crits: 0,
      curDrought: 0,
      maxDrought: 0,
      droughtHist: new Array(22).fill(0), // 0..20, 21 = 21+
      flash: 0
    };
  }

  let tTrue = makeTracker();
  let tPrd = makeTracker();
  let tBag = makeTracker();
  let prdStreak = 1;
  let bag = [];
  let particles = [];
  let queueHits = 0;
  let queueTimer = 0;

  function refillBag() {
    const critCount = Math.max(1, Math.round(BAG_SIZE * targetP));
    bag = [];
    for (let i = 0; i < BAG_SIZE; i++) bag.push(i < critCount ? 1 : 0);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
    }
  }

  function recordHit(tracker, isCrit, rowIdx) {
    tracker.total++;
    if (isCrit) {
      tracker.crits++;
      const bin = Math.min(21, tracker.curDrought);
      tracker.droughtHist[bin]++;
      tracker.curDrought = 0;
      tracker.flash = 1.0;
      // Spawn gold crit sparks at rightmost tile
      const sx = 684;
      const sy = 56 + rowIdx * 54;
      for (let k = 0; k < 5; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 25 + Math.random() * 65;
        particles.push({
          x: sx, y: sy,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 15,
          life: 0.45 + Math.random() * 0.25, maxLife: 0.7,
          color: rowIdx === 0 ? '#ff8787' : rowIdx === 1 ? '#ffd43b' : '#63e6be'
        });
      }
    } else {
      tracker.curDrought++;
      if (tracker.curDrought > tracker.maxDrought) tracker.maxDrought = tracker.curDrought;
    }
    tracker.history.push(isCrit);
    if (tracker.history.length > 50) tracker.history.shift();
  }

  function stepOnce() {
    // 1. True Random
    const cTrue = Math.random() < targetP;
    recordHit(tTrue, cTrue, 0);

    // 2. PRD
    const pNow = Math.min(1, prdStreak * prdC);
    const cPrd = Math.random() < pNow;
    prdStreak = cPrd ? 1 : prdStreak + 1;
    recordHit(tPrd, cPrd, 1);

    // 3. Shuffle Bag
    if (bag.length === 0) refillBag();
    const cBag = bag.pop() === 1;
    recordHit(tBag, cBag, 2);

    updateMetrics();
  }

  function updateMetrics() {
    const rTrue = tTrue.total ? ((tTrue.crits / tTrue.total) * 100).toFixed(1) : '0.0';
    const rPrd = tPrd.total ? ((tPrd.crits / tPrd.total) * 100).toFixed(1) : '0.0';
    const rBag = tBag.total ? ((tBag.crits / tBag.total) * 100).toFixed(1) : '0.0';
    mDroughtTrue.textContent = `${tTrue.maxDrought} 刀`;
    mRateTrue.textContent = `实测暴击：${rTrue}%（共 ${tTrue.total} 刀）`;
    mDroughtPrd.textContent = `${tPrd.maxDrought} / ${tBag.maxDrought} 刀`;
    mRatePrd.textContent = `PRD ${rPrd}% · 洗牌袋 ${rBag}%`;

    const nextPrdP = Math.min(100, prdStreak * prdC * 100).toFixed(1);
    const bagCritsLeft = bag.reduce((s, v) => s + v, 0);
    prdLive.innerHTML =
      `当前 PRD 下刀实际概率：<strong style="color:#d97706;">${nextPrdP}%</strong>（C=${(prdC * 100).toFixed(2)}% × 第 ${prdStreak} 刀）<br>` +
      `当前洗牌袋剩余：<strong style="color:#0f766e;">${bag.length} 张</strong>（含 ${bagCritsLeft} 张暴击）`;
  }

  function resetAll() {
    tTrue = makeTracker();
    tPrd = makeTracker();
    tBag = makeTracker();
    prdStreak = 1;
    refillBag();
    particles = [];
    queueHits = 0;
    // Seed 25 hits immediately so chart is alive on first open
    for (let i = 0; i < 25; i++) stepOnce();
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
    // Deep slate background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.lineWidth = 1;
    for (let x = 20; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('最近 50 刀出暴击序列（亮块 = 暴击 💥 · 暗块 = 普攻 · 红框 = 连黑警报）', 18, 22);

    const rows = [
      { label: '🔴 真随机', sub: 'Math.random()', tracker: tTrue, critCol: '#ff6b6b', glow: 'rgba(255,107,107,0.45)' },
      { label: '🟡 PRD 累进', sub: `C=${(prdC * 100).toFixed(1)}%`, tracker: tPrd, critCol: '#ffd43b', glow: 'rgba(255,212,59,0.45)' },
      { label: '🟢 洗牌袋', sub: `${BAG_SIZE}-Bag`, tracker: tBag, critCol: '#20c997', glow: 'rgba(32,201,151,0.45)' }
    ];

    const stripX = 114;
    const cellW = 11.4;
    const cellH = 26;

    rows.forEach((row, idx) => {
      const y = 36 + idx * 54;
      // Label pill
      ctx.fillStyle = 'rgba(30,41,59,0.9)';
      drawRoundedRect(14, y, 92, 42, 8);
      ctx.fill();
      ctx.strokeStyle = row.tracker.flash > 0.05 ? row.critCol : 'rgba(148,163,184,0.2)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(row.label, 22, y + 18);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.fillText(row.sub, 22, y + 34);

      // Strip container
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      drawRoundedRect(stripX - 4, y + 4, 50 * cellW + 8, cellH + 8, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.stroke();

      const hist = row.tracker.history;
      let runDry = 0;
      for (let i = 0; i < 50; i++) {
        const cx = stripX + i * cellW;
        const cy = y + 8;
        if (i >= hist.length) {
          ctx.fillStyle = 'rgba(51,65,85,0.25)';
          drawRoundedRect(cx + 1, cy, cellW - 2, cellH, 2.5);
          ctx.fill();
          continue;
        }
        const isCrit = hist[i];
        if (isCrit) {
          runDry = 0;
          ctx.save();
          ctx.shadowColor = row.glow;
          ctx.shadowBlur = 8;
          ctx.fillStyle = row.critCol;
          drawRoundedRect(cx + 1, cy, cellW - 2, cellH, 3);
          ctx.fill();
          ctx.restore();
          // Tiny highlight
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(cx + 2.5, cy + 2, cellW - 5, 3);
        } else {
          runDry++;
          const danger = runDry >= Math.round(1.6 / targetP);
          ctx.fillStyle = danger ? 'rgba(239,68,68,0.28)' : 'rgba(71,85,105,0.45)';
          drawRoundedRect(cx + 1, cy + 4, cellW - 2, cellH - 8, 2);
          ctx.fill();
        }
      }

      // Live current drought badge at far right
      const curD = row.tracker.curDrought;
      if (curD >= 6) {
        ctx.fillStyle = 'rgba(239,68,68,0.9)';
        drawRoundedRect(646, y + 10, 56, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.fillText(`连黑 ${curD}`, 654, y + 24);
      }
    });

    // Divider
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.beginPath(); ctx.moveTo(16, 204); ctx.lineTo(W - 16, 204); ctx.stroke();

    // Bottom: Drought Interval Histogram
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('连续未暴击间隔（连黑刀数）分布对比 —— 越靠右代表越惨的“非酋连黑”！', 18, 226);

    // Legend
    const legItems = [
      { name: '真随机（右尾极长）', col: '#ff6b6b', x: 375 },
      { name: 'PRD 累进', col: '#ffd43b', x: 515 },
      { name: '洗牌袋', col: '#20c997', x: 605 }
    ];
    legItems.forEach(it => {
      ctx.fillStyle = it.col;
      ctx.fillRect(it.x, 217, 10, 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(it.name, it.x + 14, 226);
    });

    const chartX = 42, chartY = 244, chartW = W - 64, chartH = 142;
    ctx.fillStyle = 'rgba(15,23,42,0.6)';
    drawRoundedRect(chartX, chartY, chartW, chartH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.stroke();

    // Red danger zone on right side (drought >= 10)
    const numBins = 22;
    const binW = chartW / numBins;
    const dangerStartBin = Math.min(18, Math.max(6, Math.round(2.0 / targetP)));
    ctx.fillStyle = 'rgba(239,68,68,0.09)';
    ctx.fillRect(chartX + dangerStartBin * binW, chartY + 1, (numBins - dangerStartBin) * binW - 1, chartH - 2);
    ctx.fillStyle = 'rgba(248,113,113,0.75)';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText('⚠️ 非酋砸键盘区', chartX + dangerStartBin * binW + 6, chartY + 16);

    // Normalize max bar height across all 3 distributions
    let maxVal = 1;
    for (let b = 0; b < numBins; b++) {
      maxVal = Math.max(maxVal, tTrue.droughtHist[b], tPrd.droughtHist[b], tBag.droughtHist[b]);
    }

    for (let b = 0; b < numBins; b++) {
      const bx = chartX + b * binW;
      const subW = (binW - 4) / 3;
      const vals = [tTrue.droughtHist[b], tPrd.droughtHist[b], tBag.droughtHist[b]];
      const cols = ['#ff6b6b', '#ffd43b', '#20c997'];
      for (let k = 0; k < 3; k++) {
        const v = vals[k];
        if (v <= 0) continue;
        const bh = Math.max(3, (v / maxVal) * (chartH - 26));
        ctx.fillStyle = cols[k];
        ctx.fillRect(bx + 2 + k * subW, chartY + chartH - bh - 1, Math.max(2, subW - 1), bh);
      }
      // X-axis tick labels
      if (b % 2 === 0 || b === 21) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px ui-monospace, monospace';
        const lbl = b === 21 ? '21+' : `${b}`;
        ctx.fillText(lbl, bx + 4, chartY + chartH + 15);
      }
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '10.5px system-ui, sans-serif';
    ctx.fillText('连黑刀数 →', chartX + chartW - 58, chartY + chartH + 28);

    // Particles
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (queueHits > 0) {
      queueTimer += dt;
      const batch = queueHits > 40 ? 4 : 2;
      if (queueTimer >= 0.016) {
        queueTimer = 0;
        for (let i = 0; i < batch && queueHits > 0; i++) {
          stepOnce();
          queueHits--;
        }
      }
    }

    tTrue.flash = Math.max(0, tTrue.flash - dt * 3);
    tPrd.flash = Math.max(0, tPrd.flash - dt * 3);
    tBag.flash = Math.max(0, tBag.flash - dt * 3);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btn1.addEventListener('click', () => stepOnce());
  btn20.addEventListener('click', () => { queueHits += 20; });
  btn100.addEventListener('click', () => { queueHits += 100; });
  btnReset.addEventListener('click', () => resetAll());
  sliderP.addEventListener('input', () => {
    targetP = Number(sliderP.value) / 100;
    valP.textContent = `${sliderP.value}%`;
    prdC = calcPrdC(targetP);
    resetAll();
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

  resetAll();
  requestAnimationFrame(tick);
})();
