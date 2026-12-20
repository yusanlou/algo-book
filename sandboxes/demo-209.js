(() => {
  const canvas = document.getElementById('v209-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnDropL = document.getElementById('v209-drop-l');
  const btnDropR = document.getElementById('v209-drop-r');
  const btnStorm = document.getElementById('v209-storm');
  const btnReset = document.getElementById('v209-reset');
  const sliderWave = document.getElementById('v209-wave');
  const valWave = document.getElementById('v209-val-wave');

  const boxTilt = document.getElementById('v209-box-tilt');
  const mTilt = document.getElementById('v209-metric-tilt');
  const mState = document.getElementById('v209-metric-state');
  const mCargo = document.getElementById('v209-metric-cargo');
  const mCom = document.getElementById('v209-metric-com');

  const W = 720, H = 420;
  const WATER_Y = 262;
  const RAFT_HALF = 125;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let waveAmp = 16;
  let storm = false;
  let simT = 0;

  let raft = { x: W / 2, y: WATER_Y - 8, vy: 0, angle: 0, omega: 0 };
  let sailorOffset = 0; // local X on deck [-105..105]
  let sailorTarget = 0;
  let cargo = []; // { localX, mass }
  let buoyVectors = []; // visual debug arrows

  function waveHeight(wx) {
    const a = storm ? Math.max(32, waveAmp * 1.6) : waveAmp;
    return WATER_Y + Math.sin(wx * 0.014 + simT * 2.4) * a + Math.cos(wx * 0.029 - simT * 1.6) * (a * 0.35);
  }

  function dropCargo(localX) {
    if (cargo.length >= 10) cargo.shift();
    cargo.push({ localX: Math.max(-105, Math.min(105, localX)), mass: 1.0 });
  }

  function resetRaft() {
    raft = { x: W / 2, y: WATER_Y - 8, vy: 0, angle: 0, omega: 0 };
    cargo = [];
    sailorOffset = 0;
    sailorTarget = 0;
  }

  function render() {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, storm ? '#0f172a' : '#0c2340');
    sky.addColorStop(0.65, storm ? '#1e293b' : '#1e3a5f');
    sky.addColorStop(1, '#082f49');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Draw Raft Hull & Cargo & Counterweight Sailor
    ctx.save();
    ctx.translate(raft.x, raft.y);
    ctx.rotate(raft.angle);

    // Wooden raft planks
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-RAFT_HALF, -12, RAFT_HALF * 2, 24);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-RAFT_HALF, -12, RAFT_HALF * 2, 8);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-RAFT_HALF, -12, RAFT_HALF * 2, 24);

    // Heavy Gold Cargo Chests
    for (const c of cargo) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(c.localX - 13, -34, 26, 22);
      ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2;
      ctx.strokeRect(c.localX - 13, -34, 26, 22);
      ctx.fillStyle = '#fef9c3';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💰', c.localX, -18);
    }

    // Blue Sailor Counterweight Runner!
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sailorOffset - 9, -40, 18, 28);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(sailorOffset, -48, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('配重水手', sailorOffset, -62);
    ctx.restore();
    ctx.textAlign = 'left';

    // Translucent Ocean Water Wave Overlay!
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, waveHeight(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = 'rgba(14, 165, 233, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      if (x === 0) ctx.moveTo(x, waveHeight(x));
      else ctx.lineTo(x, waveHeight(x));
    }
    ctx.stroke();

    // Draw 7 real-time Archimedes Buoyancy Force Arrows!
    for (const bv of buoyVectors) {
      if (bv.len < 2) continue;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bv.x, bv.y);
      ctx.lineTo(bv.x, bv.y - bv.len);
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath(); ctx.arc(bv.x, bv.y - bv.len, 3, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 540, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('⚖️ 移动鼠标让水手在甲板上跑动压秤！点上方扔金宝箱，看底部 7 根青色浮力箭头力矩！', 22, 27);

    const deg = (raft.angle * 180) / Math.PI;
    const danger = Math.abs(deg) > 26;
    mTilt.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
    mState.textContent = Math.abs(deg) > 40 ? '⚠️ 严重倾覆警报！快反向跑！' : (danger ? '🌊 船身倾斜危险！' : '航行状态：平稳安全');
    boxTilt.className = danger ? 'metric-box bad' : 'metric-box good';
    mCargo.textContent = `${cargo.length} 箱`;
    const comX = (sailorOffset * 2.4 + cargo.reduce((s, c) => s + c.localX * 1.4, 0)) / (4 + cargo.length * 1.4 + 2.4);
    mCom.textContent = `质心偏移：${Math.round(comX)} px`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.033, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    sailorOffset += (sailorTarget - sailorOffset) * Math.min(1, dt * 8);

    // 1. Gravity of hull + cargo + human counterweight sailor
    const totalMass = 4.0 + cargo.length * 1.2 + 2.2;
    let fy = totalMass * 115; // downward weight
    let torque = 0;

    // Torque from cargo & sailor weight (r * mg * cos(angle))
    const cosA = Math.cos(raft.angle), sinA = Math.sin(raft.angle);
    torque += sailorOffset * (2.2 * 115) * cosA;
    for (const c of cargo) {
      torque += c.localX * (1.2 * 115) * cosA;
    }

    // 2. 7-point Archimedes Buoyancy sampling along raft hull!
    buoyVectors = [];
    const SAMPLES = 7;
    for (let i = 0; i < SAMPLES; i++) {
      const localX = -RAFT_HALF + (i / (SAMPLES - 1)) * (RAFT_HALF * 2);
      const wx = raft.x + localX * cosA;
      const wy = raft.y + localX * sinA + 8;
      const sub = Math.max(0, wy - waveHeight(wx));
      if (sub > 0) {
        const fUp = sub * 6.2;
        fy -= fUp;
        // Upward force at localX produces counter-clockwise torque = -localX * fUp
        torque -= (localX * cosA) * fUp;
        // Water damping on submerged sample
        const ptVy = raft.vy + raft.omega * localX * cosA;
        fy -= ptVy * 0.45;
        torque -= (localX * cosA) * ptVy * 0.45;
        buoyVectors.push({ x: wx, y: wy, len: Math.min(68, fUp * 0.35) });
      }
    }

    // 3. Integrate linear & angular motion with water damping
    raft.vy += (fy / totalMass) * dt * 2.2;
    raft.vy *= Math.pow(0.25, dt);
    raft.y += raft.vy * dt;

    const inertia = 36000 + cargo.length * 4000;
    raft.omega += (torque / inertia) * dt * 65;
    raft.omega *= Math.pow(0.18, dt);
    raft.angle = Math.max(-0.85, Math.min(0.85, raft.angle + raft.omega * dt));

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    sailorTarget = Math.max(-105, Math.min(105, mx - raft.x));
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    dropCargo(mx - raft.x);
  });

  btnDropL.addEventListener('click', () => dropCargo(-75 - Math.random() * 25));
  btnDropR.addEventListener('click', () => dropCargo(75 + Math.random() * 25));
  btnStorm.addEventListener('click', () => {
    storm = !storm;
    btnStorm.classList.toggle('btn-action', storm);
    btnStorm.textContent = storm ? '☀️ 恢复风平浪静' : '🌊 开启狂风巨浪！';
  });
  btnReset.addEventListener('click', resetRaft);
  sliderWave.addEventListener('input', () => {
    waveAmp = Number(sliderWave.value);
    valWave.textContent = `${waveAmp} px`;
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
