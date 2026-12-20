(() => {
  const canvas = document.getElementById('v124-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnAtk = document.getElementById('v124-atk');
  const btnDodge = document.getElementById('v124-dodge');
  const optCancel = document.getElementById('v124-cancel');
  const sliderSpd = document.getElementById('v124-spd');
  const valSpd = document.getElementById('v124-val-spd');

  const boxPhase = document.getElementById('v124-box-phase');
  const mPhase = document.getElementById('v124-metric-phase');
  const mFrame = document.getElementById('v124-metric-frame');
  const mCancels = document.getElementById('v124-metric-cancels');
  const mSaved = document.getElementById('v124-metric-saved');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const STARTUP = 8, ACTIVE = 6, RECOVERY = 18;
  const TOTAL_F = STARTUP + ACTIVE + RECOVERY; // 32 frames

  let state = 'IDLE'; // 'IDLE' | 'ATTACK' | 'DODGE'
  let f = 0; // float frame index
  let hitConfirmed = false;
  let cancelEnabled = true;
  let playSpeed = 0.6;
  let dodgeTimer = 0;
  let cancelCount = 0;
  let savedFrames = 0;
  let callout = { text: '', col: '#34d399', life: 0 };
  let dummyFlash = 0;
  let heroX = 280;

  function triggerAttack() {
    if (state === 'IDLE' || (state === 'DODGE' && dodgeTimer < 0.08)) {
      state = 'ATTACK';
      f = 0;
      hitConfirmed = false;
    }
  }

  function triggerDodge() {
    const inRecovery = state === 'ATTACK' && f >= STARTUP + ACTIVE;
    const canCancel = inRecovery && hitConfirmed && cancelEnabled;
    if (state === 'IDLE' || canCancel) {
      if (canCancel) {
        const saved = Math.max(1, Math.round(TOTAL_F - f));
        cancelCount++;
        savedFrames += saved;
        callout = { text: `⚡ HIT-CANCEL! 省下 ${saved} 帧后摇！`, col: '#34d399', life: 1.2 };
      } else {
        callout = { text: '💨 闪避后撤！', col: '#38bdf8', life: 0.7 };
      }
      state = 'DODGE';
      dodgeTimer = 0.32;
      f = 0;
    } else if (state === 'ATTACK') {
      callout = { text: cancelEnabled ? '❌ 尚未命中，无法取消！' : '🔒 未开取消窗：硬直锁死中！', col: '#f87171', life: 0.9 };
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

    // Arena floor
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(16, 224, W - 32, 24);

    // Current subphase
    let phaseName = '待机 Idle';
    let phaseCol = '#94a3b8';
    const fi = Math.floor(f);
    if (state === 'DODGE') {
      phaseName = '💨 闪避位移 Dodge';
      phaseCol = '#38bdf8';
    } else if (state === 'ATTACK') {
      if (fi < STARTUP) { phaseName = '⬜ 前摇蓄力 Startup'; phaseCol = '#e2e8f0'; }
      else if (fi < STARTUP + ACTIVE) { phaseName = '🟡 判定生效 Active!'; phaseCol = '#facc15'; }
      else {
        phaseName = (hitConfirmed && cancelEnabled) ? '🟢 命中取消窗 Cancel OK!' : '🔴 收招硬直 Recovery';
        phaseCol = (hitConfirmed && cancelEnabled) ? '#34d399' : '#f87171';
      }
    }

    // Hero character
    const hx = state === 'DODGE' ? heroX - Math.sin((dodgeTimer / 0.32) * Math.PI) * 110 : heroX;
    ctx.save();
    ctx.fillStyle = state === 'DODGE' ? 'rgba(56,189,248,0.55)' : '#38bdf8';
    drawRoundedRect(hx - 22, 162, 44, 62, 8);
    ctx.fill();
    ctx.restore();

    // Sword slash arc depending on Startup / Active / Recovery
    if (state === 'ATTACK') {
      ctx.save();
      ctx.translate(hx + 22, 186);
      if (fi < STARTUP) {
        // Windup back
        ctx.rotate(-2.2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, -4, 52, 8);
      } else if (fi < STARTUP + ACTIVE) {
        // Giant glowing golden Active Hitbox arc!
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 22;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(10, 0, 78, -0.9, 0.7); ctx.stroke();
        ctx.fillStyle = 'rgba(250,204,21,0.22)';
        ctx.fillRect(10, -42, 118, 76);
      } else {
        // Recovery follow-through (vulnerable red sword tip unless cancel OK!)
        ctx.rotate(0.75);
        ctx.fillStyle = (hitConfirmed && cancelEnabled) ? '#34d399' : '#f87171';
        ctx.fillRect(0, -3, 52, 6);
      }
      ctx.restore();
    }

    // Enemy training dummy
    ctx.save();
    ctx.fillStyle = dummyFlash > 0.2 ? '#ffffff' : '#ef4444';
    drawRoundedRect(410 + dummyFlash * 10, 152, 52, 72, 10);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('木桩', 424, 192);

    // Callout badge
    if (callout.life > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, callout.life * 2);
      ctx.fillStyle = callout.col;
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(callout.text, W / 2, 96);
      ctx.restore();
      ctx.textAlign = 'left';
    }

    // Bottom: 32-Frame Timeline Strip!
    const tx = 24, ty = 286, tw = W - 48, th = 54;
    const cellW = tw / TOTAL_F;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🎞️ 32 帧动作状态条（⬜ 1–8 前摇 · 🟡 9–14 判定帧 · 🔴 15–32 后摇硬直 / 🟢 命中可取消！）', 24, 274);

    for (let i = 0; i < TOTAL_F; i++) {
      let col = '#64748b';
      if (i < STARTUP) col = '#cbd5e1';
      else if (i < STARTUP + ACTIVE) col = '#facc15';
      else col = (hitConfirmed && cancelEnabled) ? '#10b981' : '#ef4444';

      const isCur = state === 'ATTACK' && i === fi;
      ctx.fillStyle = col;
      ctx.globalAlpha = isCur ? 1.0 : (state === 'ATTACK' && i < fi ? 0.8 : 0.32);
      drawRoundedRect(tx + i * cellW + 1, ty, cellW - 2, th, 4);
      ctx.fill();
      if (isCur) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('提示：点“⚔️ 挥刀斩击”后，等光标进入黄/绿区立刻点“💨 闪避取消”体验丝滑打断后摇！', 24, 370);

    // Top banner
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('⚔️ 动作帧状态机与取消窗（按 J 挥刀 · 按 K 闪避取消）', 18, 24);

    // Metrics
    mPhase.textContent = phaseName;
    mFrame.textContent = `当前帧：${state === 'ATTACK' ? fi + 1 : 0} / ${TOTAL_F} F`;
    boxPhase.className = (state === 'ATTACK' && fi >= STARTUP + ACTIVE && !(hitConfirmed && cancelEnabled)) ? 'metric-box bad' : 'metric-box good';
    mCancels.textContent = `${cancelCount} 次`;
    mSaved.textContent = `省下硬直：${savedFrames} 帧`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (state === 'ATTACK') {
      f += dt * 36 * playSpeed;
      if (f >= STARTUP && !hitConfirmed) {
        hitConfirmed = true;
        dummyFlash = 1.0;
      }
      if (f >= TOTAL_F) {
        state = 'IDLE';
        f = 0;
      }
    } else if (state === 'DODGE') {
      dodgeTimer -= dt;
      if (dodgeTimer <= 0) state = 'IDLE';
    }

    dummyFlash = Math.max(0, dummyFlash - dt * 4);
    callout.life = Math.max(0, callout.life - dt);
    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'j' || e.key === 'J') triggerAttack();
    if (e.key === 'k' || e.key === 'K' || e.key === ' ') { triggerDodge(); e.preventDefault(); }
  });
  btnAtk.addEventListener('click', triggerAttack);
  btnDodge.addEventListener('click', triggerDodge);
  optCancel.addEventListener('change', () => { cancelEnabled = optCancel.checked; });
  sliderSpd.addEventListener('input', () => {
    playSpeed = Number(sliderSpd.value);
    valSpd.textContent = `${playSpeed.toFixed(1)}×`;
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
