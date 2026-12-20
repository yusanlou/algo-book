(() => {
  const canvas = document.getElementById('v56-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnDM = document.getElementById('v56-step-dm');
  const btnRand = document.getElementById('v56-step-rand');
  const btnAuto = document.getElementById('v56-auto');
  const btnReset = document.getElementById('v56-reset');
  const sliderArc = document.getElementById('v56-arc');
  const valArc = document.getElementById('v56-val-arc');

  const boxFit = document.getElementById('v56-box-fit');
  const mFit = document.getElementById('v56-metric-fit');
  const mAct = document.getElementById('v56-metric-act');
  const mTen = document.getElementById('v56-metric-ten');
  const mMode = document.getElementById('v56-metric-mode');
  const logEl = document.getElementById('v56-log');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const ARCS = [
    { name: '好莱坞五幕剧', pts: [15, 22, 34, 48, 60, 44, 38, 56, 74, 92, 62, 24] },
    { name: '克苏鲁绝望攀升', pts: [18, 28, 36, 46, 55, 64, 72, 80, 88, 94, 98, 86] },
    { name: '黑色喜剧过山车', pts: [20, 65, 25, 78, 30, 82, 28, 88, 35, 95, 40, 22] }
  ];

  const POOL = [
    { name: '篝火谈心', icon: '🔥', delta: -24, col: '#34d399' },
    { name: '发现旧日记', icon: '📜', delta: +12, col: '#38bdf8' },
    { name: '酒馆听八卦', icon: '🍻', delta: -12, col: '#2dd4bf' },
    { name: '伏兵突袭', icon: '⚔️', delta: +24, col: '#fb923c' },
    { name: '队友反水', icon: '🗡️', delta: +34, col: '#f87171' },
    { name: '绝境喘息', icon: '⛺', delta: -32, col: '#60a5fa' },
    { name: '古神降临', icon: '👁️', delta: +42, col: '#c084fc' },
    { name: '真相大白', icon: '🌅', delta: -38, col: '#facc15' }
  ];

  let arcIdx = 0;
  let step = 0;
  let tension = 15;
  let history = [15]; // actual tensions
  let chosenLog = []; // { step, card, mode }
  let lastPickedIdx = -1;
  let autoPlay = false;
  let autoTimer = 0;
  let totalAbsErr = 0;
  let pulse = 0;

  function clamp(v) { return Math.max(5, Math.min(98, v)); }

  function actLabel(s) {
    if (s <= 2) return '序章铺垫';
    if (s <= 5) return '冲突升级';
    if (s <= 7) return '黎明前低谷';
    if (s <= 10) return '终极高潮';
    return '温柔余韵';
  }

  function resetScript() {
    const arc = ARCS[arcIdx];
    step = 0;
    tension = arc.pts[0];
    history = [tension];
    chosenLog = [];
    lastPickedIdx = -1;
    autoPlay = false;
    totalAbsErr = 0;
    mMode.textContent = '策略：等待开拍';
    logEl.textContent = '🎬 点击“🎭 导演智能选下一幕”或“🎬 自动演完 12 幕”，看导演如何精准控场！';
    updateMetrics();
  }

  function advance(useDirector) {
    const arc = ARCS[arcIdx];
    if (step >= arc.pts.length - 1) {
      autoPlay = false;
      return;
    }
    step++;
    const target = arc.pts[step];
    let pickedIdx = 0;

    if (useDirector) {
      // Rank cards by closeness to target tension, pick among top 2 for natural variety
      const ranked = POOL.map((c, idx) => ({
        idx,
        err: Math.abs(clamp(tension + c.delta) - target)
      })).sort((a, b) => a.err - b.err);
      pickedIdx = (ranked[1].err - ranked[0].err <= 4 && Math.random() < 0.35) ? ranked[1].idx : ranked[0].idx;
      mMode.textContent = '策略：🎭 戏剧管理器';
    } else {
      pickedIdx = Math.floor(Math.random() * POOL.length);
      mMode.textContent = '策略：🎲 纯随机瞎抽';
    }

    const card = POOL[pickedIdx];
    tension = clamp(tension + card.delta);
    history.push(tension);
    lastPickedIdx = pickedIdx;
    totalAbsErr += Math.abs(tension - target);
    pulse = 1.0;

    chosenLog.unshift(`第${step}幕 ${card.icon} <strong>${card.name}</strong> (${card.delta > 0 ? '+' : ''}${card.delta}) → 张力 ${tension}`);
    if (chosenLog.length > 3) chosenLog.pop();
    logEl.innerHTML = chosenLog.join('<br>');
    updateMetrics();
  }

  function updateMetrics() {
    const arc = ARCS[arcIdx];
    const target = arc.pts[step];
    const avgErr = step > 0 ? totalAbsErr / step : 0;
    const fitScore = Math.max(0, Math.round(100 - avgErr * 2.1));
    mFit.textContent = `${fitScore} 分`;
    boxFit.className = fitScore >= 72 ? 'metric-box good' : 'metric-box bad';
    mAct.textContent = `第 ${step} / ${arc.pts.length - 1} 幕 · ${actLabel(step)}`;
    mTen.textContent = `${tension} / ${target}`;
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

    const arc = ARCS[arcIdx];
    const nPts = arc.pts.length;

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(`🎭 戏剧张力曲线追踪（模板：${arc.name} · 蓝虚线 = 理想弧线 · 金实线 = 实际剧情）`, 18, 24);

    // Chart region
    const gx = 52, gy = 40, gw = W - 74, gh = 226;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(gx, gy, gw, gh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const xOf = (i) => gx + 18 + (i / (nPts - 1)) * (gw - 36);
    const yOf = (v) => gy + gh - 16 - (v / 100) * (gh - 32);

    // Horizontal grid & labels
    [20, 50, 80].forEach(lv => {
      const y = yOf(lv);
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${lv}`, gx - 8, y + 3);
    });
    ctx.textAlign = 'left';

    // 1. Target ideal curve (dashed sky blue + soft ribbon)
    ctx.beginPath();
    for (let i = 0; i < nPts; i++) {
      const x = xOf(i), y = yOf(arc.pts[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(56,189,248,0.85)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Actual tension curve (glowing gold)
    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i < history.length; i++) {
      const x = xOf(i), y = yOf(history[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Error bars between actual & target
    for (let i = 1; i < history.length; i++) {
      const x = xOf(i);
      const yAct = yOf(history[i]);
      const yTgt = yOf(arc.pts[i]);
      ctx.strokeStyle = Math.abs(history[i] - arc.pts[i]) > 18 ? 'rgba(248,113,113,0.7)' : 'rgba(52,211,153,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, yAct); ctx.lineTo(x, yTgt); ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(x, yAct, i === history.length - 1 ? 5.5 + pulse * 3 : 3.8, 0, Math.PI * 2); ctx.fill();
    }

    // X-axis act markers
    for (let i = 0; i < nPts; i++) {
      ctx.fillStyle = i === step ? '#fde047' : '#64748b';
      ctx.font = '10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`M${i}`, xOf(i), gy + gh + 14);
    }
    ctx.textAlign = 'left';

    // Bottom: 8 Candidate Event Cards Pool
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('候选事件卡池（每张卡自带张力增量 ΔT，亮框 = 本幕被导演选中！）：', 18, 304);

    const cardW = 81, cardH = 86, gap = 7;
    POOL.forEach((c, i) => {
      const cx = 18 + i * (cardW + gap);
      const cy = 316;
      const isPicked = (i === lastPickedIdx);

      ctx.save();
      if (isPicked) {
        ctx.shadowColor = c.col;
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = isPicked ? 'rgba(30,41,59,0.98)' : 'rgba(30,41,59,0.55)';
      drawRoundedRect(cx, cy - (isPicked ? 6 : 0), cardW, cardH, 8);
      ctx.fill();
      ctx.lineWidth = isPicked ? 2.4 : 1;
      ctx.strokeStyle = isPicked ? c.col : 'rgba(148,163,184,0.22)';
      ctx.stroke();
      ctx.restore();

      const oy = cy - (isPicked ? 6 : 0);
      ctx.textAlign = 'center';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(c.icon, cx + cardW / 2, oy + 28);
      ctx.fillStyle = isPicked ? '#f8fafc' : '#cbd5e1';
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillText(c.name, cx + cardW / 2, oy + 50);
      ctx.fillStyle = c.delta > 0 ? '#fca5a5' : '#6ee7b7';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(`${c.delta > 0 ? '+' : ''}${c.delta}`, cx + cardW / 2, oy + 72);
    });
    ctx.textAlign = 'left';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    pulse = Math.max(0, pulse - dt * 3);

    if (autoPlay) {
      autoTimer += dt;
      if (autoTimer >= 0.42) {
        autoTimer = 0;
        advance(true);
      }
    }
    render();
    requestAnimationFrame(tick);
  }

  btnDM.addEventListener('click', () => { autoPlay = false; advance(true); });
  btnRand.addEventListener('click', () => { autoPlay = false; advance(false); });
  btnAuto.addEventListener('click', () => {
    if (step >= ARCS[arcIdx].pts.length - 1) resetScript();
    autoPlay = true;
    autoTimer = 0.4;
  });
  btnReset.addEventListener('click', resetScript);
  sliderArc.addEventListener('input', () => {
    arcIdx = Number(sliderArc.value);
    valArc.textContent = ARCS[arcIdx].name;
    resetScript();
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

  resetScript();
  requestAnimationFrame(tick);
})();
