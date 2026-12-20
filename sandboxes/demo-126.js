(() => {
  const canvas = document.getElementById('v126-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnD = document.getElementById('v126-key-d');
  const btnR = document.getElementById('v126-key-r');
  const btnL = document.getElementById('v126-key-l');
  const btnP = document.getElementById('v126-key-p');
  const btnK = document.getElementById('v126-key-k');
  const btnHadou = document.getElementById('v126-demo-hadou');
  const btnShoryu = document.getElementById('v126-demo-shoryu');

  const boxMove = document.getElementById('v126-box-move');
  const mMove = document.getElementById('v126-metric-move');
  const mMs = document.getElementById('v126-metric-ms');
  const mBuf = document.getElementById('v126-metric-buf');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const WINDOW_MS = 450;
  const ICONS = { D: '⬇️', R: '➡️', L: '⬅️', P: '👊', K: '🦵' };

  // Longest / highest-priority combos FIRST so Shoryuken isn't shadowed by Hadouken!
  const COMBOS = [
    { name: '⚡ 升龙霸 SHORYUKEN!', seq: ['R', 'D', 'R', 'P'], col: '#facc15', fx: 'upper' },
    { name: '🔥 波动拳 HADOUKEN!',  seq: ['D', 'R', 'P'],      col: '#38bdf8', fx: 'beam' },
    { name: '🌪️ 旋风脚 TATSUMAKI!', seq: ['D', 'L', 'K'],      col: '#c084fc', fx: 'spin' },
    { name: '💥 狂怒三连 COMBO!',    seq: ['P', 'P', 'K'],      col: '#fb923c', fx: 'rush' }
  ];

  let inputLog = []; // { k, t, matched }
  let activeFx = null; // { name, col, fx, life, maxLife }
  let projectiles = [];
  let demoQueue = [];
  let demoTimer = 0;

  function matchSubseq(buf, seq, now) {
    let si = seq.length - 1;
    let firstT = now;
    const matchedIndices = [];
    for (let i = buf.length - 1; i >= 0 && si >= 0; i--) {
      if (now - buf[i].t > WINDOW_MS) break;
      if (buf[i].k === seq[si]) {
        matchedIndices.push(i);
        firstT = buf[i].t;
        si--;
      }
    }
    return si < 0 ? { span: Math.round(now - firstT), matchedIndices } : null;
  }

  function pushInput(k) {
    const now = performance.now();
    inputLog.push({ k, t: now, matched: false });
    if (inputLog.length > 18) inputLog.shift();

    for (const c of COMBOS) {
      const res = matchSubseq(inputLog, c.seq, now);
      if (res) {
        for (const idx of res.matchedIndices) inputLog[idx].matched = true;
        activeFx = { name: c.name, col: c.col, fx: c.fx, life: 1.15, maxLife: 1.15 };
        if (c.fx === 'beam') {
          projectiles.push({ x: 220, y: 175, vx: 520, col: c.col, r: 22 });
        }
        mMove.textContent = c.name;
        mMs.textContent = `搓招用时：${res.span} ms`;
        boxMove.className = 'metric-box good';
        // Clear buffer after firing so same sequence doesn't double-trigger
        inputLog = inputLog.slice(-res.matchedIndices.length);
        // Mark all expired for next combo check by offsetting timestamp slightly
        for (const item of inputLog) item.t -= WINDOW_MS;
        return;
      }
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
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    const now = performance.now();
    const aliveCount = inputLog.filter(it => now - it.t <= WINDOW_MS).length;
    mBuf.textContent = `${aliveCount} 个有效键`;

    // Stage floor
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(16, 232, W - 32, 22);

    // Fighter character
    let fy = 164;
    if (activeFx && activeFx.fx === 'upper') {
      fy -= Math.sin((activeFx.life / activeFx.maxLife) * Math.PI) * 95;
    }
    ctx.save();
    ctx.shadowColor = activeFx ? activeFx.col : '#38bdf8';
    ctx.shadowBlur = activeFx ? 22 : 10;
    ctx.fillStyle = '#38bdf8';
    drawRoundedRect(156, fy, 46, 68, 10);
    ctx.fill();
    // Red martial headband
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(154, fy + 10, 50, 8);
    ctx.restore();

    // Special Move Energy Visuals
    if (activeFx) {
      const p = activeFx.life / activeFx.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 1.6);
      ctx.fillStyle = activeFx.col;
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = activeFx.col;
      ctx.shadowBlur = 18;
      ctx.fillText(activeFx.name, W / 2 + 40, 104 - (1 - p) * 20);
      if (activeFx.fx === 'spin' || activeFx.fx === 'rush') {
        ctx.strokeStyle = activeFx.col;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(180, 194, 52 + (1 - p) * 45, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.textAlign = 'left';
    }

    // Hadouken energy fireballs
    for (const pr of projectiles) {
      ctx.save();
      ctx.shadowColor = pr.col;
      ctx.shadowBlur = 24;
      ctx.fillStyle = pr.col;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Bottom: Live 450ms Timestamped Input Buffer Tape!
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('📼 实时 450ms 时间戳按键缓冲磁带（亮框 = 窗口内有效 · 暗框 = 已过期失效）', 20, 282);

    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(20, 294, W - 40, 104, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const showItems = inputLog.slice(-11);
    showItems.forEach((it, idx) => {
      const age = now - it.t;
      const alive = age <= WINDOW_MS;
      const bx = 34 + idx * 60;
      const by = 312;

      ctx.fillStyle = it.matched ? 'rgba(250,204,21,0.25)' : (alive ? 'rgba(56,189,248,0.2)' : 'rgba(51,65,85,0.35)');
      drawRoundedRect(bx, by, 52, 56, 8);
      ctx.fill();
      ctx.strokeStyle = it.matched ? '#facc15' : (alive ? '#38bdf8' : 'rgba(100,116,139,0.3)');
      ctx.lineWidth = alive || it.matched ? 2 : 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '22px system-ui, sans-serif';
      ctx.globalAlpha = alive || it.matched ? 1 : 0.4;
      ctx.fillText(ICONS[it.k] || it.k, bx + 26, by + 30);
      ctx.fillStyle = alive ? '#7dd3fc' : '#64748b';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(alive ? `${Math.round(WINDOW_MS - age)}ms` : '过期', bx + 26, by + 49);
      ctx.globalAlpha = 1;
    });
    ctx.textAlign = 'left';

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🕹️ 街机搓招缓冲实验（点上方按钮或按键盘 S D J 搓波动拳 · D S D J 搓升龙霸！）', 18, 24);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (demoQueue.length > 0) {
      demoTimer -= dt;
      if (demoTimer <= 0) {
        pushInput(demoQueue.shift());
        demoTimer = 0.11;
      }
    }
    if (activeFx) {
      activeFx.life -= dt;
      if (activeFx.life <= 0) activeFx = null;
    }
    for (let i = projectiles.length - 1; i >= 0; i--) {
      projectiles[i].x += projectiles[i].vx * dt;
      if (projectiles[i].x > W + 40) projectiles.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    const k = e.key.toLowerCase();
    if (k === 's' || e.key === 'ArrowDown') { pushInput('D'); e.preventDefault(); }
    else if (k === 'd' || e.key === 'ArrowRight') { pushInput('R'); e.preventDefault(); }
    else if (k === 'a' || e.key === 'ArrowLeft') { pushInput('L'); e.preventDefault(); }
    else if (k === 'j') pushInput('P');
    else if (k === 'k') pushInput('K');
  });

  btnD.addEventListener('click', () => pushInput('D'));
  btnR.addEventListener('click', () => pushInput('R'));
  btnL.addEventListener('click', () => pushInput('L'));
  btnP.addEventListener('click', () => pushInput('P'));
  btnK.addEventListener('click', () => pushInput('K'));
  btnHadou.addEventListener('click', () => { demoQueue = ['D', 'R', 'P']; demoTimer = 0; });
  btnShoryu.addEventListener('click', () => { demoQueue = ['R', 'D', 'R', 'P']; demoTimer = 0; });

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
