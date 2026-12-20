(() => {
  const canvas = document.getElementById('v85-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPlay1 = document.getElementById('v85-play-1');
  const btnPlay10 = document.getElementById('v85-play-10');
  const btnSmurf = document.getElementById('v85-smurf');
  const btnReset = document.getElementById('v85-reset');
  const sliderTrue = document.getElementById('v85-true');
  const valTrue = document.getElementById('v85-val-true');
  const sliderK = document.getElementById('v85-k');
  const valK = document.getElementById('v85-val-k');

  const mElo = document.getElementById('v85-metric-elo');
  const mEloErr = document.getElementById('v85-metric-elo-err');
  const mGlk = document.getElementById('v85-metric-glk');
  const mGlkErr = document.getElementById('v85-metric-glk-err');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let trueSkill = 1650;
  let eloK = 32;

  let elo = 1200;
  let glk = 1200;
  let rd = 350;
  let history = []; // { match, trueSkill, elo, glk, rd, win, opp }
  let matchQueue = 0;
  let queueTimer = 0;
  let smurfMarkers = []; // match indices where trueSkill jumped
  let pulse = 0;

  function expectedWin(ra, rb) {
    return 1 / (1 + Math.pow(10, (rb - ra) / 400));
  }

  function resetAccount() {
    elo = 1200;
    glk = 1200;
    rd = 350;
    history = [{ match: 0, trueSkill, elo, glk, rd, win: null, opp: null }];
    smurfMarkers = [];
    matchQueue = 0;
    updateMetrics();
  }

  function playMatch() {
    const matchNo = history.length;
    // Matchmaker pairs near current Glicko estimate with realistic spread
    const opp = Math.max(700, Math.min(2400, glk + (Math.random() - 0.5) * 280));
    const actualWinProb = expectedWin(trueSkill, opp);
    const win = Math.random() < actualWinProb ? 1 : 0;

    // 1. Standard Elo update
    const expElo = expectedWin(elo, opp);
    elo += eloK * (win - expElo);

    // 2. Simplified Glicko-2 update (with RD volatility / step scaling)
    const g = 1 / Math.sqrt(1 + (3 * Math.pow(Math.log(10) / 400, 2) * rd * rd) / (Math.PI * Math.PI));
    const expGlk = 1 / (1 + Math.pow(10, (-g * (glk - opp)) / 400));
    const step = (rd * rd) / (rd * rd + 36000) * 340;
    glk += step * (win - expGlk);
    // Shrink RD each game, with slight bump if big upset occurs
    const surprise = Math.abs(win - expGlk);
    rd = Math.max(42, rd * 0.87 + (surprise > 0.72 ? 12 : 0));

    history.push({ match: matchNo, trueSkill, elo, glk, rd, win, opp });
    if (history.length > 85) {
      history.shift();
    }
    pulse = 1.0;
    updateMetrics();
  }

  function updateMetrics() {
    const eErr = Math.round(Math.abs(elo - trueSkill));
    const gErr = Math.round(Math.abs(glk - trueSkill));
    mElo.textContent = `${Math.round(elo)}`;
    mEloErr.textContent = `误差：${eErr} 分`;
    mGlk.textContent = `${Math.round(glk)} ± ${Math.round(rd)}`;
    mGlkErr.textContent = `误差：${gErr} 分`;
  }

  function rankName(r) {
    if (r < 1000) return '青铜';
    if (r < 1250) return '白银';
    if (r < 1500) return '黄金';
    if (r < 1750) return '铂金';
    if (r < 2000) return '钻石';
    return '王者';
  }

  function render() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    const padL = 62, padR = 26, padT = 46, padB = 46;
    const cw = W - padL - padR;
    const ch = H - padT - padB;

    const minR = 600, maxR = 2400;
    const yOf = (val) => padT + ch - ((Math.max(minR, Math.min(maxR, val)) - minR) / (maxR - minR)) * ch;
    const nPts = Math.max(20, history.length - 1);
    const startMatch = history[0].match;
    const xOf = (idx) => padL + (idx / nPts) * cw;

    // Header legend
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('天梯定级收敛曲线（横轴 = 对局数 · 纵轴 = 隐藏分 MMR）', 20, 24);

    // Legend pills
    const legs = [
      { label: '真实实力', col: '#f8fafc', dash: true, x: 404 },
      { label: '传统 Elo', col: '#ff6b6b', dash: false, x: 492 },
      { label: 'Glicko-2 ± RD', col: '#34d399', dash: false, x: 580 }
    ];
    legs.forEach(l => {
      ctx.strokeStyle = l.col;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(l.dash ? [4, 3] : []);
      ctx.beginPath(); ctx.moveTo(l.x, 20); ctx.lineTo(l.x + 18, 20); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(l.label, l.x + 23, 24);
    });

    // Chart background
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(padL, padT, cw, ch);
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padL, padT, cw, ch);

    // Horizontal rating grid lines + rank labels
    const ticks = [800, 1200, 1600, 2000, 2400];
    ticks.forEach(t => {
      const y = yOf(t);
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + cw, y); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${t}`, padL - 8, y + 4);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(148,163,184,0.45)';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(rankName(t), padL + 6, y - 4);
    });

    // Vertical smurf jump markers
    for (const sm of smurfMarkers) {
      const rel = sm - startMatch;
      if (rel >= 0 && rel <= nPts) {
        const sx = xOf(rel);
        ctx.strokeStyle = 'rgba(250,204,21,0.5)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(sx, padT); ctx.lineTo(sx, padT + ch); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText('🚀 实力暴涨', sx + 4, padT + 14);
      }
    }

    if (history.length > 0) {
      // 1. Glicko-2 RD Confidence Ribbon
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = xOf(i);
        const y = yOf(history[i].glk + history[i].rd);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = history.length - 1; i >= 0; i--) {
        const x = xOf(i);
        const y = yOf(history[i].glk - history[i].rd);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(52,211,153,0.18)';
      ctx.fill();

      // 2. True Skill dashed white line
      ctx.strokeStyle = 'rgba(248,250,252,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = xOf(i);
        const y = yOf(history[i].trueSkill);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      // Extend horizontally to right edge
      ctx.lineTo(padL + cw, yOf(trueSkill));
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Elo curve (red)
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = xOf(i);
        const y = yOf(history[i].elo);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 4. Glicko-2 curve (emerald)
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = xOf(i);
        const y = yOf(history[i].glk);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Win/Loss dots along bottom of chart
      for (let i = 1; i < history.length; i++) {
        const x = xOf(i);
        ctx.fillStyle = history[i].win ? '#34d399' : '#f87171';
        ctx.beginPath();
        ctx.arc(x, padT + ch - 8, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live head dots + labels
      const last = history[history.length - 1];
      const lx = xOf(history.length - 1);
      const lyElo = yOf(last.elo);
      const lyGlk = yOf(last.glk);

      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.arc(lx, lyElo, 4.5 + pulse * 2.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#34d399';
      ctx.beginPath(); ctx.arc(lx, lyGlk, 5 + pulse * 2.5, 0, Math.PI * 2); ctx.fill();

      // Floating callout tags next to endpoints
      ctx.font = 'bold 11px ui-monospace, monospace';
      const labelX = Math.min(padL + cw - 86, lx + 10);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`Elo ${Math.round(last.elo)}`, labelX, lyElo + 4);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(`Glk ${Math.round(last.glk)}`, labelX, lyGlk - 8);
    }

    // X-axis labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px ui-monospace, monospace';
    const lastMatchNo = history[history.length - 1].match;
    ctx.fillText(`第 ${startMatch} 局`, padL, H - 18);
    ctx.textAlign = 'center';
    ctx.fillText(`已打 ${lastMatchNo} 局（底部绿点=胜 / 红点=负）`, padL + cw / 2, H - 18);
    ctx.textAlign = 'right';
    ctx.fillText(`第 ${startMatch + nPts} 局`, padL + cw, H - 18);
    ctx.textAlign = 'left';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (matchQueue > 0) {
      queueTimer += dt;
      if (queueTimer >= 0.09) {
        queueTimer = 0;
        playMatch();
        matchQueue--;
      }
    }
    pulse = Math.max(0, pulse - dt * 3);
    render();
    requestAnimationFrame(tick);
  }

  btnPlay1.addEventListener('click', () => playMatch());
  btnPlay10.addEventListener('click', () => { matchQueue += 10; });
  btnSmurf.addEventListener('click', () => {
    trueSkill = Math.min(2200, trueSkill + 400);
    sliderTrue.value = String(trueSkill);
    valTrue.textContent = `${trueSkill} 分`;
    // Simulate Glicko-2 volatility awakening when player's skill suddenly shifts
    rd = Math.min(260, rd + 110);
    smurfMarkers.push(history[history.length - 1].match);
    updateMetrics();
  });
  btnReset.addEventListener('click', () => resetAccount());
  sliderTrue.addEventListener('input', () => {
    trueSkill = Number(sliderTrue.value);
    valTrue.textContent = `${trueSkill} 分`;
    updateMetrics();
  });
  sliderK.addEventListener('input', () => {
    eloK = Number(sliderK.value);
    valK.textContent = `${eloK}`;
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

  resetAccount();
  // Auto-seed 6 opening placement matches so the ribbon narrowing is immediately clear
  for (let i = 0; i < 6; i++) playMatch();
  requestAnimationFrame(tick);
})();
