(() => {
  const canvas = document.getElementById('v92-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFeint = document.getElementById('v92-feint');
  const btnSpike = document.getElementById('v92-spike');
  const btnPause = document.getElementById('v92-pause');
  const sliderLag = document.getElementById('v92-lag');
  const valLag = document.getElementById('v92-val-lag');

  const mFreeze = document.getElementById('v92-metric-freeze');
  const mLat = document.getElementById('v92-metric-lat');
  const mRb = document.getElementById('v92-metric-rb');
  const mLocal = document.getElementById('v92-metric-local');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let lagFrames = 4; // 1..8 frames one-way latency
  let paused = false;
  let frame = 0;
  let tickAcc = 0;

  // Lockstep state
  let lockX = 180;
  let lockFreezeCount = 0;
  let lockStallLeft = 0;
  let lockLog = []; // 'ok' | 'freeze'

  // GGPO Rollback state
  let ggpoX = 180;
  let ggpoPredDir = 1;
  let ggpoRealDir = 1;
  let pendingPackets = []; // { arriveFrame, sentFrame, newDir }
  let rbCount = 0;
  let rbFlash = 0;
  let ggpoLog = []; // 'ok' | 'pred' | 'rollback'

  function triggerFeint() {
    ggpoRealDir *= -1;
    pendingPackets.push({
      sentFrame: frame,
      arriveFrame: frame + lagFrames,
      newDir: ggpoRealDir
    });
    // Lockstep stalls waiting for the delayed change packet
    lockStallLeft += lagFrames;
  }

  function triggerSpike() {
    lockStallLeft += Math.max(6, lagFrames + 4);
    pendingPackets.push({
      sentFrame: frame,
      arriveFrame: frame + lagFrames + 4,
      newDir: -ggpoRealDir
    });
    ggpoRealDir *= -1;
  }

  function stepFrame() {
    frame++;

    // 1. Lockstep Simulation (stalls whenever waiting for remote packet)
    if (lockStallLeft > 0) {
      lockStallLeft--;
      lockFreezeCount++;
      lockLog.push('freeze');
    } else {
      lockX += ggpoRealDir * 9;
      if (lockX < 60) lockX = 60;
      if (lockX > 650) lockX = 650;
      lockLog.push('ok');
    }
    if (lockLog.length > 48) lockLog.shift();

    // 2. GGPO Rollback Simulation (never stalls locally!)
    let rolledBack = false;
    for (let i = pendingPackets.length - 1; i >= 0; i--) {
      if (pendingPackets[i].arriveFrame <= frame) {
        const pkt = pendingPackets[i];
        pendingPackets.splice(i, 1);
        if (pkt.newDir !== ggpoPredDir) {
          // Misprediction detected! Instantly rollback & resimulate!
          const deltaFrames = frame - pkt.sentFrame;
          ggpoX += (pkt.newDir - ggpoPredDir) * 9 * deltaFrames;
          ggpoX = Math.max(60, Math.min(650, ggpoX));
          ggpoPredDir = pkt.newDir;
          rbCount++;
          rbFlash = 1.0;
          rolledBack = true;
        }
      }
    }

    ggpoX += ggpoPredDir * 9;
    if (ggpoX <= 60) { ggpoX = 60; ggpoPredDir = 1; ggpoRealDir = 1; }
    if (ggpoX >= 650) { ggpoX = 650; ggpoPredDir = -1; ggpoRealDir = -1; }

    ggpoLog.push(rolledBack ? 'rollback' : (pendingPackets.length > 0 ? 'pred' : 'ok'));
    if (ggpoLog.length > 48) ggpoLog.shift();

    // Update metrics
    mFreeze.textContent = `${lockFreezeCount} 帧卡顿`;
    mLat.textContent = `体感输入延迟：${Math.round(lagFrames * 16.7 * 2)} ms`;
    mRb.textContent = `${rbCount} 次回滚`;
    mLocal.textContent = `本地操控延迟：0 ms！`;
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

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(`联机同步实时对比（单程延迟 ${lagFrames} 帧 · 点上方“🥊 P2 突发变招”看 GGPO 瞬间回滚重算！）`, 18, 24);

    // Top Lane: Traditional Lockstep
    const y1 = 42, h1 = 162;
    ctx.fillStyle = 'rgba(30,41,59,0.72)';
    drawRoundedRect(18, y1, W - 36, h1, 10);
    ctx.fill();
    ctx.strokeStyle = lockStallLeft > 0 ? '#ef4444' : 'rgba(248,113,113,0.35)';
    ctx.lineWidth = lockStallLeft > 0 ? 2.4 : 1.2;
    ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🔴 传统帧同步（Lockstep）— 没等到对面按键包，全屏原地卡死等待！', 32, y1 + 24);

    // Track & fighter
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.beginPath(); ctx.moveTo(46, y1 + 80); ctx.lineTo(W - 46, y1 + 80); ctx.stroke();

    ctx.fillStyle = lockStallLeft > 0 ? '#ef4444' : '#fb923c';
    drawRoundedRect(lockX - 18, y1 + 54, 36, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lockStallLeft > 0 ? '❄️' : '🥊', lockX, y1 + 78);
    if (lockStallLeft > 0) {
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText('WAITING PACKET…', lockX, y1 + 46);
    }
    ctx.textAlign = 'left';

    // Lockstep timeline strip
    const tw = (W - 76) / 48;
    lockLog.forEach((st, idx) => {
      ctx.fillStyle = st === 'freeze' ? '#ef4444' : '#34d399';
      ctx.fillRect(38 + idx * tw, y1 + 114, Math.max(4, tw - 2), 28);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('时间轴：🟩 正常推进  🟥 画面冻结卡顿', 38, y1 + 154);

    // Bottom Lane: GGPO Rollback
    const y2 = 222, h2 = 178;
    ctx.fillStyle = 'rgba(30,41,59,0.72)';
    drawRoundedRect(18, y2, W - 36, h2, 10);
    ctx.fill();
    ctx.strokeStyle = rbFlash > 0.1 ? '#facc15' : 'rgba(52,211,153,0.45)';
    ctx.lineWidth = rbFlash > 0.1 ? 2.5 : 1.2;
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🟢 GGPO 回滚同步（Rollback）— 0ms 立即响应 + 猜错瞬间后台倒带重算！', 32, y2 + 24);

    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.beginPath(); ctx.moveTo(46, y2 + 86); ctx.lineTo(W - 46, y2 + 86); ctx.stroke();

    // Fighter
    ctx.save();
    if (rbFlash > 0.1) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 18;
    }
    ctx.fillStyle = rbFlash > 0.1 ? '#facc15' : '#34d399';
    drawRoundedRect(ggpoX - 18, y2 + 60, 36, 36, 8);
    ctx.fill();
    ctx.restore();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', ggpoX, y2 + 84);
    if (rbFlash > 0.1) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(`⏪ ROLLBACK ${lagFrames} FRAMES → RESIM 0.8ms!`, ggpoX, y2 + 48);
    }
    ctx.textAlign = 'left';

    // GGPO timeline strip
    ggpoLog.forEach((st, idx) => {
      ctx.fillStyle = st === 'rollback' ? '#facc15' : (st === 'pred' ? '#38bdf8' : '#34d399');
      ctx.fillRect(38 + idx * tw, y2 + 122, Math.max(4, tw - 2), 28);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('时间轴：🟩 已确认帧  🟦 本地预测推进 (0ms延迟)  🟨 后台瞬间回滚修正！', 38, y2 + 164);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!paused) {
      tickAcc += dt;
      if (tickAcc >= 0.08) {
        tickAcc -= 0.08;
        stepFrame();
      }
    }
    rbFlash = Math.max(0, rbFlash - dt * 1.8);
    render();
    requestAnimationFrame(tick);
  }

  btnFeint.addEventListener('click', triggerFeint);
  btnSpike.addEventListener('click', triggerSpike);
  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.textContent = paused ? '▶️ 继续播放时间轴' : '⏸️ 暂停看时间轴';
  });
  sliderLag.addEventListener('input', () => {
    lagFrames = Number(sliderLag.value);
    valLag.textContent = `${lagFrames} 帧 (${Math.round(lagFrames * 16.7)}ms)`;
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
