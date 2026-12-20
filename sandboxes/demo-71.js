(() => {
  const canvas = document.getElementById('v71-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPlay = document.getElementById('v71-play');
  const btnLatin = document.getElementById('v71-pre-latin');
  const btnSamba = document.getElementById('v71-pre-samba');
  const btnAfro = document.getElementById('v71-pre-afro');

  const sK1 = document.getElementById('v71-k1');
  const sK2 = document.getElementById('v71-k2');
  const sN = document.getElementById('v71-n');
  const sBpm = document.getElementById('v71-bpm');
  const vK1 = document.getElementById('v71-val-k1');
  const vK2 = document.getElementById('v71-val-k2');
  const vN = document.getElementById('v71-val-n');
  const vBpm = document.getElementById('v71-val-bpm');

  const mPat = document.getElementById('v71-metric-pat');
  const mName = document.getElementById('v71-metric-name');
  const mBpm = document.getElementById('v71-metric-bpm');
  const mStep = document.getElementById('v71-metric-step');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  function euclidean(k, n, shift = 0) {
    const kk = Math.max(0, Math.min(n, k));
    const arr = [];
    for (let i = 0; i < n; i++) {
      arr.push(Math.floor((i * kk) / n) !== Math.floor(((i - 1) * kk) / n) ? 1 : 0);
    }
    if (shift % n !== 0) {
      const sh = ((shift % n) + n) % n;
      return arr.slice(n - sh).concat(arr.slice(0, n - sh));
    }
    return arr;
  }

  const FAMOUS = {
    '3,8': '古巴伦巴 Tresillo',
    '5,8': '古巴辛奎略 Cinquillo',
    '5,16': '巴西桑巴 Bossa-Nova',
    '7,12': '西非经典部落鼓点',
    '7,16': '桑巴切分律动',
    '4,12': '电子四四拍基底',
    '5,12': '南非 Venda 节奏'
  };

  let k1 = 3, k2 = 5, nSteps = 8, bpm = 118;
  let playing = false;
  let curStep = 0;
  let stepAccum = 0;
  let audioCtx = null;
  let ringFlash = [0, 0, 0];
  let sparks = [];

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function playKick(t) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.19);
  }

  function playSnare(t) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.12);
  }

  function playHat(t) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(780, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.05);
  }

  function getTracks() {
    const k3 = Math.max(2, Math.min(nSteps, Math.round(nSteps * 0.65)));
    return [
      { name: '🔴 底鼓 Kick', pat: euclidean(k1, nSteps, 0), col: '#fb7185', r: 70, sound: playKick },
      { name: '🟡 军鼓 Snare', pat: euclidean(k2, nSteps, 1), col: '#facc15', r: 112, sound: playSnare },
      { name: '🔵 镲片 Hi-hat', pat: euclidean(k3, nSteps, 0), col: '#38bdf8', r: 152, sound: playHat }
    ];
  }

  function syncUI() {
    sK1.max = String(nSteps);
    sK2.max = String(nSteps);
    if (k1 > nSteps) { k1 = nSteps; sK1.value = String(k1); }
    if (k2 > nSteps) { k2 = nSteps; sK2.value = String(k2); }
    vK1.textContent = String(k1);
    vK2.textContent = String(k2);
    vN.textContent = `${nSteps} 拍`;
    vBpm.textContent = String(bpm);
    mBpm.textContent = `${bpm} BPM`;

    const pat1 = euclidean(k1, nSteps, 0);
    mPat.textContent = pat1.map(v => v ? 'x' : '.').join('');
    mName.textContent = FAMOUS[`${k1},${nSteps}`] || `自定义 E(${k1}, ${nSteps})`;
  }

  function triggerStep(idx) {
    const tracks = getTracks();
    const cx = 205, cy = 220;
    const now = audioCtx ? audioCtx.currentTime : 0;
    tracks.forEach((tr, ti) => {
      if (tr.pat[idx]) {
        ringFlash[ti] = 1.0;
        if (playing && audioCtx) tr.sound(now);
        const a = (idx / nSteps) * Math.PI * 2 - Math.PI / 2;
        const sx = cx + Math.cos(a) * tr.r;
        const sy = cy + Math.sin(a) * tr.r;
        for (let p = 0; p < 6; p++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = 30 + Math.random() * 65;
          sparks.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.4, maxLife: 0.4, col: tr.col });
        }
      }
    });
    mStep.textContent = `当前拍：第 ${idx + 1} / ${nSteps} 拍`;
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
    ctx.fillText('欧几里得节拍几何多边形（圆环上的亮顶点连成完美对称几何，每转过一格触发鼓点！）', 18, 24);

    const tracks = getTracks();
    const cx = 205, cy = 224;

    // Rotating sweep arm
    const sweepAngle = ((curStep + (playing ? stepAccum : 0)) / nSteps) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = 'rgba(248,250,252,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAngle) * 166, cy + Math.sin(sweepAngle) * 166);
    ctx.stroke();

    // Draw 3 concentric Euclidean rings + inscribed polygons
    tracks.forEach((tr, ti) => {
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, tr.r, 0, Math.PI * 2); ctx.stroke();

      // Inscribed polygon connecting active pulse vertices
      const activePts = [];
      for (let i = 0; i < nSteps; i++) {
        if (tr.pat[i]) {
          const a = (i / nSteps) * Math.PI * 2 - Math.PI / 2;
          activePts.push({ x: cx + Math.cos(a) * tr.r, y: cy + Math.sin(a) * tr.r });
        }
      }
      if (activePts.length >= 2) {
        ctx.save();
        ctx.strokeStyle = tr.col;
        ctx.globalAlpha = 0.45 + 0.45 * ringFlash[ti];
        ctx.lineWidth = 2 + ringFlash[ti] * 1.5;
        ctx.beginPath();
        activePts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Nodes on ring
      for (let i = 0; i < nSteps; i++) {
        const a = (i / nSteps) * Math.PI * 2 - Math.PI / 2;
        const nx = cx + Math.cos(a) * tr.r;
        const ny = cy + Math.sin(a) * tr.r;
        const isHit = tr.pat[i] === 1;
        const isCur = i === curStep;

        ctx.save();
        if (isHit && isCur) {
          ctx.shadowColor = tr.col;
          ctx.shadowBlur = 16;
        }
        ctx.fillStyle = isHit ? (isCur ? '#ffffff' : tr.col) : 'rgba(71,85,105,0.6)';
        ctx.beginPath();
        ctx.arc(nx, ny, isHit ? (isCur ? 7.5 : 5.5) : 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // Center badge
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = playing ? '#34d399' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`E(${k1},${nSteps})`, cx, cy + 4);
    ctx.textAlign = 'left';

    // Right side: Linear Step Sequencer Matrix
    const sx = 398, sy = 76, sw = 304;
    ctx.fillStyle = 'rgba(30,41,59,0.65)';
    drawRoundedRect(sx - 10, sy - 26, sw + 20, 290, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('实时线性音序器（16 步对齐视图）', sx, sy - 6);

    const cellW = sw / nSteps;
    tracks.forEach((tr, ti) => {
      const ry = sy + 20 + ti * 80;
      ctx.fillStyle = tr.col;
      ctx.font = 'bold 11.5px system-ui, sans-serif';
      ctx.fillText(`${tr.name}  E(${tr.pat.reduce((a, b) => a + b, 0)}, ${nSteps})`, sx, ry);

      for (let i = 0; i < nSteps; i++) {
        const bx = sx + i * cellW + 1.5;
        const by = ry + 10;
        const isHit = tr.pat[i] === 1;
        const isCur = i === curStep;
        ctx.fillStyle = isHit
          ? (isCur ? '#ffffff' : tr.col)
          : (isCur ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.85)');
        drawRoundedRect(bx, by, Math.max(6, cellW - 3), 38, 4);
        ctx.fill();
      }
    });

    // Sparks
    for (const p of sparks) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    // 16th/8th note step duration from BPM
    const stepDur = (60 / bpm) / 2;
    if (playing) {
      stepAccum += dt / stepDur;
      if (stepAccum >= 1) {
        stepAccum -= 1;
        curStep = (curStep + 1) % nSteps;
        triggerStep(curStep);
      }
    }

    for (let i = 0; i < 3; i++) ringFlash[i] = Math.max(0, ringFlash[i] - dt * 3.5);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btnPlay.addEventListener('click', () => {
    playing = !playing;
    if (playing) {
      ensureAudio();
      btnPlay.textContent = '⏸️ 暂停鼓机播放';
      curStep = 0; stepAccum = 0;
      triggerStep(0);
    } else {
      btnPlay.textContent = '🔊 开启三轨电音鼓机';
    }
  });

  function applyPreset(pk1, pk2, pn, pbpm) {
    k1 = pk1; k2 = pk2; nSteps = pn; bpm = pbpm;
    sK1.value = String(k1); sK2.value = String(k2); sN.value = String(nSteps); sBpm.value = String(bpm);
    curStep = 0;
    syncUI();
  }
  btnLatin.addEventListener('click', () => applyPreset(3, 5, 8, 116));
  btnSamba.addEventListener('click', () => applyPreset(5, 7, 16, 132));
  btnAfro.addEventListener('click', () => applyPreset(3, 7, 12, 124));

  sK1.addEventListener('input', () => { k1 = Number(sK1.value); syncUI(); });
  sK2.addEventListener('input', () => { k2 = Number(sK2.value); syncUI(); });
  sN.addEventListener('input', () => { nSteps = Number(sN.value); curStep %= nSteps; syncUI(); });
  sBpm.addEventListener('input', () => { bpm = Number(sBpm.value); syncUI(); });

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
      playing = false;
      btnPlay.textContent = '🔊 开启三轨电音鼓机';
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  syncUI();
  requestAnimationFrame(tick);
})();
