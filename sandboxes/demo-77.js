(() => {
  const canvas = document.getElementById('v77-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnFly = document.getElementById('v77-fly');
  const btnAudio = document.getElementById('v77-audio');
  const btnMach = document.getElementById('v77-mach');
  const sliderVel = document.getElementById('v77-vel');
  const valVel = document.getElementById('v77-val-vel');
  const sliderDist = document.getElementById('v77-dist');
  const valDist = document.getElementById('v77-val-dist');

  const mPitch = document.getElementById('v77-metric-pitch');
  const mHz = document.getElementById('v77-metric-hz');
  const mPan = document.getElementById('v77-metric-pan');
  const mMach = document.getElementById('v77-metric-mach');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const SOUND_SPEED = 230; // px/sec visual sound speed
  const BASE_FREQ = 440;
  const LISTENER_X = W / 2;

  let mach = 0.45;
  let passDist = 48;
  let jetX = -40;
  let audioOn = false;
  let audioCtx = null;
  let osc = null;
  let gainNode = null;
  let panner = null;

  let waves = []; // { x, y, r, age }
  let waveTimer = 0;

  function setupAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = BASE_FREQ;

      const lpf = audioCtx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 1400;

      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0.0001;

      if (audioCtx.createStereoPanner) {
        panner = audioCtx.createStereoPanner();
        osc.connect(lpf); lpf.connect(gainNode); gainNode.connect(panner); panner.connect(audioCtx.destination);
      } else {
        osc.connect(lpf); lpf.connect(gainNode); gainNode.connect(audioCtx.destination);
      }
      osc.start();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function launchFlyby() {
    jetX = -30;
    waves = [];
    waveTimer = 0;
  }

  function render() {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 40; y < H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const jetY = 205 - passDist;
    const listenerY = 205 + passDist;

    // Flight path dashed line
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(0, jetY); ctx.lineTo(W, jetY); ctx.stroke();
    ctx.setLineDash([]);

    // Draw expanding acoustic wavefront rings
    for (const w of waves) {
      const alpha = Math.max(0, 1 - w.r / 420);
      // Color-code wavefront: cyan if emitted before passing listener, warm amber after
      const ahead = w.x < jetX;
      ctx.strokeStyle = mach >= 1.0
        ? `rgba(250,204,21,${alpha * 0.65})`
        : (ahead ? `rgba(56,189,248,${alpha * 0.55})` : `rgba(251,146,60,${alpha * 0.55})`);
      ctx.lineWidth = mach >= 1.0 ? 2 : 1.6;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // If supersonic (Mach > 1), draw crisp glowing V-shaped Mach Cone!
    if (mach > 1.01) {
      const halfAngle = Math.asin(1 / mach);
      const coneLen = 340;
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(jetX + 12, jetY);
      ctx.lineTo(jetX + 12 - Math.cos(halfAngle) * coneLen, jetY - Math.sin(halfAngle) * coneLen);
      ctx.moveTo(jetX + 12, jetY);
      ctx.lineTo(jetX + 12 - Math.cos(halfAngle) * coneLen, jetY + Math.sin(halfAngle) * coneLen);
      ctx.stroke();
      ctx.restore();
    }

    // Line from Jet to Listener
    const dx = LISTENER_X - jetX;
    const dy = listenerY - jetY;
    const dist = Math.hypot(dx, dy) || 1;
    const vx = mach * SOUND_SPEED;
    const vToward = (vx * dx) / dist; // radial speed toward listener
    const pitchRatio = Math.max(0.45, Math.min(2.2, SOUND_SPEED / Math.max(30, SOUND_SPEED - vToward)));
    const pan = Math.max(-1, Math.min(1, (jetX - LISTENER_X) / 280));

    ctx.strokeStyle = vToward > 0 ? 'rgba(56,189,248,0.45)' : 'rgba(251,146,60,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(jetX, jetY); ctx.lineTo(LISTENER_X, listenerY); ctx.stroke();
    ctx.setLineDash([]);

    // Listener (🎧)
    ctx.save();
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#064e3b';
    ctx.beginPath(); ctx.arc(LISTENER_X, listenerY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎧', LISTENER_X, listenerY + 6);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('玩家听者', LISTENER_X, listenerY + 34);

    // Sound Source Jet (✈️)
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(jetX + 16, jetY);
    ctx.lineTo(jetX - 12, jetY - 10);
    ctx.lineTo(jetX - 6, jetY);
    ctx.lineTo(jetX - 12, jetY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // HUD top banner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(
      mach >= 1.0
        ? `⚡ 超音速音爆状态 (${mach.toFixed(2)} Mach) —— 声波叠加成金色 V 形马赫锥！`
        : `✈️ 声波前方压缩（高音变尖） · 后方拉伸（低音骤降） —— 当前 ${mach.toFixed(2)} Mach`,
      18, 24
    );

    // Bottom pitch & pan telemetry strip
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(18, H - 52, W - 36, 36);
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.strokeRect(18, H - 52, W - 36, 36);
    ctx.fillStyle = vToward > 0 ? '#7dd3fc' : '#fdba74';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(
      `音调倍率: ${pitchRatio.toFixed(2)}× (${Math.round(BASE_FREQ * pitchRatio)} Hz)   |   双耳声像 Pan: ${pan >= 0 ? '右耳 +' : '左耳 '}${pan.toFixed(2)}   |   ${vToward > 0 ? '▲ 迎面冲来' : '▼ 擦身远离'}`,
      32, H - 29
    );

    // Update DOM metrics
    mPitch.textContent = `${pitchRatio.toFixed(2)}×`;
    mHz.textContent = `实收频率：${Math.round(BASE_FREQ * pitchRatio)} Hz`;
    mPan.textContent = Math.abs(pan) < 0.08 ? '居中 (0.00)' : (pan < 0 ? `左耳 (${pan.toFixed(2)})` : `右耳 (+${pan.toFixed(2)})`);
    mMach.textContent = `马赫数：${mach.toFixed(2)} Mach`;

    // Drive Web Audio live Doppler pitch + stereo pan + distance attenuation
    if (audioOn && audioCtx && osc && gainNode) {
      const now = audioCtx.currentTime;
      osc.frequency.setTargetAtTime(BASE_FREQ * pitchRatio, now, 0.03);
      const vol = Math.max(0.001, Math.min(0.18, 18 / (dist + 45)));
      gainNode.gain.setTargetAtTime(vol, now, 0.04);
      if (panner) panner.pan.setTargetAtTime(pan, now, 0.03);
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    jetX += mach * SOUND_SPEED * dt;
    if (jetX > W + 110) {
      jetX = -50;
      waves = [];
    }

    waveTimer += dt;
    if (waveTimer >= 0.095) {
      waveTimer = 0;
      waves.push({ x: jetX, y: 205 - passDist, r: 2 });
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      waves[i].r += SOUND_SPEED * dt;
      if (waves[i].r > 460) waves.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btnFly.addEventListener('click', launchFlyby);
  btnAudio.addEventListener('click', () => {
    audioOn = !audioOn;
    if (audioOn) {
      setupAudio();
      btnAudio.textContent = '🔇 关闭双耳变调音效';
    } else {
      if (gainNode && audioCtx) gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
      btnAudio.textContent = '🎧 开启双耳变调音效';
    }
  });
  btnMach.addEventListener('click', () => {
    mach = mach >= 1.0 ? 0.45 : 1.15;
    sliderVel.value = String(mach);
    valVel.textContent = `${mach.toFixed(2)} Mach`;
    launchFlyby();
  });
  sliderVel.addEventListener('input', () => {
    mach = Number(sliderVel.value);
    valVel.textContent = `${mach.toFixed(2)} Mach`;
  });
  sliderDist.addEventListener('input', () => {
    passDist = Number(sliderDist.value);
    valDist.textContent = `${passDist} px`;
  });

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
      if (audioOn && gainNode && audioCtx) {
        gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.02);
        audioOn = false;
        btnAudio.textContent = '🎧 开启双耳变调音效';
      }
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  requestAnimationFrame(tick);
})();
