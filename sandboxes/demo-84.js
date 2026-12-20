(() => {
  const canvas = document.getElementById('v84-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnStep1 = document.getElementById('v84-step-1');
  const btnRun50 = document.getElementById('v84-run-50');
  const btnReset = document.getElementById('v84-reset');
  const optPeek = document.getElementById('v84-opt-peek');
  const sliderC = document.getElementById('v84-c');
  const valC = document.getElementById('v84-val-c');

  const mScore = document.getElementById('v84-metric-score');
  const mRate = document.getElementById('v84-metric-rate');
  const mBest = document.getElementById('v84-metric-best');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const NUM_ARMS = 5;
  const MACHINE_THEMES = [
    { name: '一号机', body: '#1e3a5f', accent: '#38bdf8', icon: '💎' },
    { name: '二号机', body: '#3b1f47', accent: '#c084fc', icon: '🍒' },
    { name: '三号机', body: '#422006', accent: '#fbbf24', icon: '👑' },
    { name: '四号机', body: '#14332a', accent: '#34d399', icon: '🍀' },
    { name: '五号机', body: '#451a1a', accent: '#fb7185', icon: '🔥' }
  ];

  let arms = [];
  let bestArmIdx = 0;
  let totalPulls = 0;
  let totalWins = 0;
  let bestPulls = 0;
  let cParam = 1.4;
  let peekTrue = false;
  let autoQueue = 0;
  let autoTimer = 0;
  let lastPicked = -1;
  let coins = [];
  let floats = [];

  function initArms() {
    const rates = [0.16, 0.28, 0.42, 0.56, 0.78];
    // Shuffle hidden rates
    for (let i = rates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rates[i], rates[j]] = [rates[j], rates[i]];
    }
    arms = rates.map((p, idx) => ({
      idx,
      trueP: p,
      pulls: 0,
      wins: 0,
      leverAnim: 0,
      winFlash: 0,
      lossFlash: 0,
      reelOffset: Math.random() * 100
    }));
    bestArmIdx = rates.indexOf(Math.max(...rates));
    totalPulls = 0;
    totalWins = 0;
    bestPulls = 0;
    autoQueue = 0;
    lastPicked = -1;
    coins = [];
    floats = [];
    updateMetrics();
  }

  function ucbParts(arm) {
    if (arm.pulls === 0) return { mean: 0, bonus: 1.5, score: Infinity };
    const mean = arm.wins / arm.pulls;
    const bonus = cParam * Math.sqrt(Math.log(Math.max(1, totalPulls)) / arm.pulls);
    return { mean, bonus, score: mean + bonus };
  }

  function chooseUCB1() {
    let bestI = 0;
    let bestScore = -1;
    for (let i = 0; i < NUM_ARMS; i++) {
      const u = ucbParts(arms[i]);
      if (u.score > bestScore) {
        bestScore = u.score;
        bestI = i;
      }
    }
    return bestI;
  }

  function armRect(i) {
    const marginX = 24;
    const gap = 14;
    const cardW = (W - marginX * 2 - gap * (NUM_ARMS - 1)) / NUM_ARMS;
    return { x: marginX + i * (cardW + gap), y: 178, w: cardW, h: 196 };
  }

  function pullArm(idx) {
    const arm = arms[idx];
    const win = Math.random() < arm.trueP;
    arm.pulls++;
    totalPulls++;
    if (idx === bestArmIdx) bestPulls++;
    if (win) {
      arm.wins++;
      totalWins++;
      arm.winFlash = 1.0;
    } else {
      arm.lossFlash = 1.0;
    }
    arm.leverAnim = 1.0;
    lastPicked = idx;

    const r = armRect(idx);
    const cx = r.x + r.w / 2;
    const cy = r.y + 52;
    floats.push({
      x: cx, y: cy,
      text: win ? '+1 🪙 中奖!' : '未中',
      color: win ? '#fde047' : '#94a3b8',
      life: 0.9, maxLife: 0.9
    });
    if (win) {
      for (let k = 0; k < 8; k++) {
        const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const sp = 60 + Math.random() * 110;
        coins.push({
          x: cx, y: r.y + 135,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.8 + Math.random() * 0.3, maxLife: 1.1
        });
      }
    }
    updateMetrics();
  }

  function updateMetrics() {
    mScore.textContent = `${totalPulls} / ${totalWins}`;
    const rate = totalPulls ? ((totalWins / totalPulls) * 100).toFixed(1) : '0.0';
    mRate.textContent = `综合回报率：${rate}%`;
    const bestPct = totalPulls ? ((bestPulls / totalPulls) * 100).toFixed(0) : '0';
    mBest.textContent = `${bestPct}%`;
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
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, W, H);

    // Top bar chart area: UCB1 stacked score = Mean (green) + Exploration Bonus (gold)
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('UCB1 决策打分柱 = 🟩 历史平均中奖率（利用） + 🟨 好奇心探索加分（探索）', 24, 24);

    const nextChoice = chooseUCB1();
    const barAreaTop = 44;
    const barAreaH = 114;
    const maxScale = 2.0;

    // Baseline
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.beginPath();
    ctx.moveTo(20, barAreaTop + barAreaH);
    ctx.lineTo(W - 20, barAreaTop + barAreaH);
    ctx.stroke();

    for (let i = 0; i < NUM_ARMS; i++) {
      const arm = arms[i];
      const r = armRect(i);
      const u = ucbParts(arm);
      const isNext = (i === nextChoice);
      const bx = r.x + 22;
      const bw = r.w - 44;
      const baseY = barAreaTop + barAreaH;

      // Dashed guide box
      ctx.fillStyle = isNext ? 'rgba(250,204,21,0.08)' : 'rgba(30,41,59,0.45)';
      drawRoundedRect(r.x + 4, barAreaTop - 4, r.w - 8, barAreaH + 8, 8);
      ctx.fill();
      if (isNext) {
        ctx.strokeStyle = 'rgba(250,204,21,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (arm.pulls === 0) {
        ctx.fillStyle = 'rgba(250,204,21,0.35)';
        drawRoundedRect(bx, barAreaTop + 16, bw, barAreaH - 18, 5);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('∞ 未试探', r.x + r.w / 2, barAreaTop + 56);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText('优先探索!', r.x + r.w / 2, barAreaTop + 74);
        ctx.textAlign = 'left';
      } else {
        const meanH = Math.min(barAreaH - 16, (u.mean / maxScale) * (barAreaH - 16));
        const bonusH = Math.min(barAreaH - 16 - meanH, (u.bonus / maxScale) * (barAreaH - 16));

        // Mean bar (emerald)
        ctx.fillStyle = '#10b981';
        ctx.fillRect(bx, baseY - meanH, bw, meanH);

        // Exploration bonus bar (amber)
        if (bonusH > 0.5) {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(bx, baseY - meanH - bonusH, bw, bonusH);
        }

        // Total UCB score label
        ctx.fillStyle = isNext ? '#fde047' : '#e2e8f0';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(u.score.toFixed(2), r.x + r.w / 2, Math.max(barAreaTop + 10, baseY - meanH - bonusH - 5));
        ctx.textAlign = 'left';
      }

      if (isNext) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▼ 下一把选它', r.x + r.w / 2, r.y - 6);
        ctx.textAlign = 'left';
      }

      // Draw Slot Machine Cabinet
      const theme = MACHINE_THEMES[i];
      ctx.save();
      if (arm.winFlash > 0.05) {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 18 * arm.winFlash;
      }
      ctx.fillStyle = theme.body;
      drawRoundedRect(r.x, r.y, r.w, r.h, 12);
      ctx.fill();
      ctx.lineWidth = i === lastPicked ? 2.5 : 1.5;
      ctx.strokeStyle = arm.winFlash > 0.1 ? '#fde047' : (i === lastPicked ? theme.accent : 'rgba(148,163,184,0.3)');
      ctx.stroke();
      ctx.restore();

      // Header marquee
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      drawRoundedRect(r.x + 8, r.y + 8, r.w - 16, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${theme.icon} ${theme.name}`, r.x + r.w / 2, r.y + 25);

      // Reel window
      const reelY = r.y + 42;
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(r.x + 12, reelY, r.w - 24, 52, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Center symbol
      ctx.font = '24px system-ui, sans-serif';
      const bounceY = Math.sin(arm.leverAnim * Math.PI) * 7;
      ctx.fillText(arm.winFlash > 0.2 ? '💰' : theme.icon, r.x + r.w / 2, reelY + 34 + bounceY);

      // Lever on right edge
      const lx = r.x + r.w + 2;
      const lyBase = r.y + 72;
      const leverDrop = Math.sin(arm.leverAnim * Math.PI) * 32;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx - 2, lyBase);
      ctx.lineTo(lx + 4, lyBase - 18 + leverDrop);
      ctx.stroke();
      ctx.fillStyle = arm.leverAnim > 0.1 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.arc(lx + 4, lyBase - 18 + leverDrop, 5, 0, Math.PI * 2);
      ctx.fill();

      // Stats inside machine
      const obsPct = arm.pulls ? ((arm.wins / arm.pulls) * 100).toFixed(0) : '—';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`拉 ${arm.pulls} 次 · 中 ${arm.wins}`, r.x + r.w / 2, r.y + 114);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(`实测 ${obsPct}%`, r.x + r.w / 2, r.y + 132);

      // Hidden true probability pill (if peeking)
      if (peekTrue) {
        const isBest = i === bestArmIdx;
        ctx.fillStyle = isBest ? 'rgba(250,204,21,0.22)' : 'rgba(15,23,42,0.7)';
        drawRoundedRect(r.x + 10, r.y + 144, r.w - 20, 22, 6);
        ctx.fill();
        ctx.fillStyle = isBest ? '#fde047' : '#94a3b8';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText(`${isBest ? '🏆 ' : ''}真爆率 ${(arm.trueP * 100).toFixed(0)}%`, r.x + r.w / 2, r.y + 159);
      } else {
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.font = '10.5px system-ui, sans-serif';
        ctx.fillText('点击手动拉杆', r.x + r.w / 2, r.y + 160);
      }

      // Share of pulls bar at bottom of cabinet
      const share = totalPulls ? arm.pulls / totalPulls : 0;
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      drawRoundedRect(r.x + 10, r.y + 174, r.w - 20, 10, 4);
      ctx.fill();
      if (share > 0) {
        ctx.fillStyle = theme.accent;
        drawRoundedRect(r.x + 10, r.y + 174, Math.max(4, (r.w - 20) * share), 10, 4);
        ctx.fill();
      }
      ctx.textAlign = 'left';
    }

    // Bottom hint
    ctx.fillStyle = '#64748b';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('底部彩色进度条 = 各台机器被选中的占比（看 UCB1 如何迅速把绝大部分筹码集中到隐藏头奖机！）', 24, 404);

    // Coins
    for (const c of coins) {
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Floating labels
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (autoQueue > 0) {
      autoTimer += dt;
      if (autoTimer >= 0.055) {
        autoTimer = 0;
        pullArm(chooseUCB1());
        autoQueue--;
      }
    }

    for (const arm of arms) {
      arm.leverAnim = Math.max(0, arm.leverAnim - dt * 3.5);
      arm.winFlash = Math.max(0, arm.winFlash - dt * 2.4);
      arm.lossFlash = Math.max(0, arm.lossFlash - dt * 2.4);
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 260 * dt;
      c.life -= dt;
      if (c.life <= 0) coins.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) floats.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    for (let i = 0; i < NUM_ARMS; i++) {
      const r = armRect(i);
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        pullArm(i);
        break;
      }
    }
  });

  btnStep1.addEventListener('click', () => pullArm(chooseUCB1()));
  btnRun50.addEventListener('click', () => { autoQueue += 50; });
  btnReset.addEventListener('click', () => initArms());
  optPeek.addEventListener('change', () => { peekTrue = optPeek.checked; });
  sliderC.addEventListener('input', () => {
    cParam = Number(sliderC.value);
    valC.textContent = cParam.toFixed(1);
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

  initArms();
  requestAnimationFrame(tick);
})();
