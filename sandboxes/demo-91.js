(() => {
  const canvas = document.getElementById('v91-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPool = document.getElementById('v91-mode-pool');
  const btnGC = document.getElementById('v91-mode-gc');
  const btnBurst = document.getElementById('v91-burst');
  const sliderRate = document.getElementById('v91-rate');
  const valRate = document.getElementById('v91-val-rate');

  const boxGC = document.getElementById('v91-box-gc');
  const mAlloc = document.getElementById('v91-metric-alloc');
  const mGC = document.getElementById('v91-metric-gc');
  const mActive = document.getElementById('v91-metric-active');
  const mHit = document.getElementById('v91-metric-hit');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const MAX = 1200;
  // Pre-allocated Structure-of-Arrays (SoA) typed buffers — zero heap allocation!
  const px = new Float32Array(MAX);
  const py = new Float32Array(MAX);
  const vx = new Float32Array(MAX);
  const vy = new Float32Array(MAX);
  const hue = new Float32Array(MAX);
  let activeCount = 0;

  let mode = 'pool'; // 'pool' | 'gc'
  let fireRate = 180; // bullets/sec
  let spawnAcc = 0;
  let emitterAngle = 0;

  // Simulated GC pressure metrics for educational comparison
  let heapAllocs = 0;
  let garbagePile = 0;
  let gcSpikes = 0;
  let gcFreezeTimer = 0;
  let frameTimeHist = new Array(80).fill(16);

  // Visual memory slots (80 cells showing contiguous vs fragmented heap)
  const SLOTS = 80;
  let fragSlots = new Array(SLOTS).fill(0); // 0=free, 1=live, 2=garbage

  function spawnBullet(angleOffset) {
    if (activeCount >= MAX) return;
    const i = activeCount++;
    const a = emitterAngle + angleOffset;
    const sp = 145 + (i % 5) * 18;
    px[i] = 360;
    py[i] = 136;
    vx[i] = Math.cos(a) * sp;
    vy[i] = Math.sin(a) * sp;
    hue[i] = ((a * 57.3) % 360 + 360) % 360;

    if (mode === 'gc') {
      heapAllocs++;
      // Place into random fragmented slot
      for (let t = 0; t < 4; t++) {
        const s = Math.floor(Math.random() * SLOTS);
        if (fragSlots[s] === 0) { fragSlots[s] = 1; break; }
      }
    }
  }

  function killBullet(i) {
    const last = --activeCount;
    if (i !== last) {
      px[i] = px[last];
      py[i] = py[last];
      vx[i] = vx[last];
      vy[i] = vy[last];
      hue[i] = hue[last];
    }
    if (mode === 'gc') {
      garbagePile++;
      const s = Math.floor(Math.random() * SLOTS);
      if (fragSlots[s] === 1) fragSlots[s] = 2; // turned into dead garbage
    }
  }

  function burst(n) {
    for (let k = 0; k < n; k++) {
      spawnBullet((k / n) * Math.PI * 2);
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

    // Top Arena (y: 34..242)
    ctx.fillStyle = '#111827';
    drawRoundedRect(16, 34, W - 32, 206, 10);
    ctx.fill();
    ctx.strokeStyle = gcFreezeTimer > 0 ? '#ef4444' : 'rgba(148,163,184,0.22)';
    ctx.lineWidth = gcFreezeTimer > 0 ? 2.5 : 1.2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(
      mode === 'pool'
        ? '🟢 对象池 + 连续 TypedArray (SoA)：Swap-Remove 零堆分配，丝滑 60 FPS！'
        : '🔴 传统 new Bullet() / 销毁：内存碎片堆积，每隔片刻触发红色 GC 卡顿停顿！',
      18, 22
    );

    // Clip bullets to arena
    ctx.save();
    drawRoundedRect(16, 34, W - 32, 206, 10);
    ctx.clip();

    // Central emitter core
    ctx.fillStyle = mode === 'pool' ? '#34d399' : '#fb7185';
    ctx.beginPath(); ctx.arc(360, 136, 11, 0, Math.PI * 2); ctx.fill();

    // Draw all active bullets directly from contiguous Float32Arrays
    for (let i = 0; i < activeCount; i++) {
      ctx.fillStyle = mode === 'pool'
        ? `hsl(${(hue[i] + 140) % 360}, 85%, 65%)`
        : `hsl(${hue[i] % 60}, 85%, 65%)`;
      ctx.fillRect(px[i] - 2.5, py[i] - 2.5, 5, 5);
    }

    if (gcFreezeTimer > 0) {
      ctx.fillStyle = 'rgba(239,68,68,0.22)';
      ctx.fillRect(16, 34, W - 32, 206);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️ STOP-THE-WORLD GC 卡顿扫垃圾中！', 360, 142);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    // Bottom Left: Memory Layout Visualization (80 slots)
    const mx = 16, my = 254, mw = 446, mh = 150;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(mx, my, mw, mh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(
      mode === 'pool'
        ? '🧱 连续内存槽位 (Float32Array 紧挨排布 · 绿=活跃 · 灰=预留池)'
        : '🧱 碎片堆内存 (橙=活跃对象 · 红=待回收垃圾 · 灰=空洞)',
      mx + 10, my + 20
    );

    const cols = 20, rows = 4;
    const cw = (mw - 24) / cols, ch = 22;
    const filledSlots = Math.round((activeCount / MAX) * SLOTS);
    for (let s = 0; s < SLOTS; s++) {
      const c = s % cols;
      const r = Math.floor(s / cols);
      const sx = mx + 12 + c * cw + 1.5;
      const sy = my + 32 + r * (ch + 5);
      if (mode === 'pool') {
        ctx.fillStyle = s < filledSlots ? '#10b981' : 'rgba(51,65,85,0.45)';
      } else {
        const st = fragSlots[s];
        ctx.fillStyle = st === 1 ? '#f59e0b' : (st === 2 ? '#ef4444' : 'rgba(51,65,85,0.35)');
      }
      drawRoundedRect(sx, sy, cw - 3, ch, 3);
      ctx.fill();
    }

    // Bottom Right: Frame Time Telemetry Graph (16ms target vs GC spikes)
    const gx = 476, gy = 254, gw = 228, gh = 150;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    drawRoundedRect(gx, gy, gw, gh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText('📈 帧耗时 (ms) · 绿线=16ms', gx + 10, gy + 20);

    // 16ms budget line
    const y16 = gy + gh - 14 - (16 / 65) * (gh - 42);
    ctx.strokeStyle = 'rgba(52,211,153,0.45)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(gx + 8, y16); ctx.lineTo(gx + gw - 8, y16); ctx.stroke();
    ctx.setLineDash([]);

    const bw = (gw - 20) / frameTimeHist.length;
    frameTimeHist.forEach((ft, idx) => {
      const bh = Math.min(gh - 42, (ft / 65) * (gh - 42));
      ctx.fillStyle = ft > 26 ? '#ef4444' : '#34d399';
      ctx.fillRect(gx + 10 + idx * bw, gy + gh - 12 - bh, Math.max(1.5, bw - 0.5), bh);
    });

    // Update DOM metrics
    mAlloc.textContent = mode === 'pool' ? '0 次堆分配' : `${heapAllocs} 次 new`;
    mGC.textContent = `GC 卡顿尖刺：${gcSpikes} 次`;
    boxGC.className = mode === 'pool' ? 'metric-box good' : 'metric-box bad';
    mActive.textContent = `${activeCount} / ${MAX}`;
    mHit.textContent = mode === 'pool' ? 'CPU 缓存命中：98%' : 'CPU 缓存命中：34%';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (gcFreezeTimer > 0) {
      gcFreezeTimer = Math.max(0, gcFreezeTimer - dt);
      frameTimeHist.push(52 + Math.random() * 12);
      if (frameTimeHist.length > 80) frameTimeHist.shift();
    } else {
      emitterAngle += dt * 2.4;
      spawnAcc += dt * fireRate;
      while (spawnAcc >= 1) {
        spawnAcc -= 1;
        spawnBullet(0);
        spawnBullet(Math.PI);
      }

      for (let i = activeCount - 1; i >= 0; i--) {
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        if (px[i] < 14 || px[i] > W - 14 || py[i] < 32 || py[i] > 242) {
          killBullet(i);
        }
      }

      // Trigger realistic GC sweep pause when garbage pile hits threshold in GC mode
      if (mode === 'gc' && garbagePile >= 420) {
        garbagePile = 0;
        gcSpikes++;
        gcFreezeTimer = 0.22; // 220ms visible stutter spike!
        for (let s = 0; s < SLOTS; s++) if (fragSlots[s] === 2) fragSlots[s] = 0;
      }

      const simMs = mode === 'pool' ? 4.2 + (activeCount / MAX) * 2.5 : 10.5 + (activeCount / MAX) * 9.5;
      frameTimeHist.push(simMs);
      if (frameTimeHist.length > 80) frameTimeHist.shift();
    }

    render();
    requestAnimationFrame(tick);
  }

  btnPool.addEventListener('click', () => {
    mode = 'pool';
    btnPool.classList.add('active-good');
    btnGC.classList.remove('active-good');
    gcFreezeTimer = 0;
  });
  btnGC.addEventListener('click', () => {
    mode = 'gc';
    btnGC.classList.add('active-good');
    btnPool.classList.remove('active-good');
    fragSlots.fill(0);
  });
  btnBurst.addEventListener('click', () => burst(300));
  sliderRate.addEventListener('input', () => {
    fireRate = Number(sliderRate.value);
    valRate.textContent = `${fireRate} /秒`;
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
