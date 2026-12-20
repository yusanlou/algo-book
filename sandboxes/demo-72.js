(() => {
  const canvas = document.getElementById('v72-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnArp = document.getElementById('v72-arp');
  const btnStrum = document.getElementById('v72-strum');
  const btnScale = document.getElementById('v72-mode-guzheng');
  const sliderDecay = document.getElementById('v72-decay');
  const valDecay = document.getElementById('v72-val-decay');

  const mNote = document.getElementById('v72-metric-note');
  const mFreq = document.getElementById('v72-metric-freq');
  const mLen = document.getElementById('v72-metric-len');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const SCALES = [
    {
      name: '古筝五声音阶',
      notes: [
        { name: 'D4 宫', freq: 293.66, col: '#fb7185' },
        { name: 'E4 商', freq: 329.63, col: '#fb923c' },
        { name: 'G4 角', freq: 392.00, col: '#facc15' },
        { name: 'A4 徵', freq: 440.00, col: '#34d399' },
        { name: 'B4 羽', freq: 493.88, col: '#38bdf8' },
        { name: 'D5 高宫', freq: 587.33, col: '#c084fc' }
      ]
    },
    {
      name: '原声吉他和弦',
      notes: [
        { name: 'E3 低音', freq: 164.81, col: '#fb7185' },
        { name: 'A3 弦', freq: 220.00, col: '#fb923c' },
        { name: 'D4 弦', freq: 293.66, col: '#facc15' },
        { name: 'G4 弦', freq: 392.00, col: '#34d399' },
        { name: 'B4 弦', freq: 493.88, col: '#38bdf8' },
        { name: 'E5 高音', freq: 659.25, col: '#c084fc' }
      ]
    }
  ];

  let scaleIdx = 0;
  let decay = 0.994;
  let audioCtx = null;
  let strings = Array.from({ length: 6 }, (_, i) => ({
    idx: i,
    amp: 0,
    phase: 0,
    flash: 0
  }));

  // Snapshot of the Karplus-Strong waveform stages (start noise -> mid -> smooth tail)
  let waveSnapshots = { early: [], mid: [], late: [] };
  let arpQueue = [];
  let arpTimer = 0;
  let lastMouseY = -1;
  let sparks = [];

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function synthesizeKS(freq) {
    const sr = audioCtx ? audioCtx.sampleRate : 44100;
    const duration = 1.6;
    const len = Math.floor(sr * duration);
    const N = Math.max(16, Math.round(sr / freq));
    const buf = new Float32Array(len);

    // Step 1: Fill delay ring with pure white noise
    for (let i = 0; i < N; i++) {
      buf[i] = Math.random() * 2 - 1;
    }
    // Step 2: Karplus-Strong low-pass averaging loop
    for (let i = N; i < len; i++) {
      buf[i] = 0.5 * (buf[i - N] + buf[i - N - 1]) * decay;
    }

    // Capture 3 visual slices (0ms noise, 40ms smoothing, 250ms pure sine-like resonance)
    const sliceLen = Math.min(180, N * 2);
    waveSnapshots.early = Array.from(buf.slice(0, sliceLen));
    waveSnapshots.mid = Array.from(buf.slice(Math.min(len - sliceLen, N * 8), Math.min(len, N * 8 + sliceLen)));
    waveSnapshots.late = Array.from(buf.slice(Math.min(len - sliceLen, N * 36), Math.min(len, N * 36 + sliceLen)));

    return { buf, sr, N };
  }

  function stringY(i) { return 54 + i * 33; }

  function pluckString(i, px = 360) {
    ensureAudio();
    const note = SCALES[scaleIdx].notes[i];
    const { buf, sr, N } = synthesizeKS(note.freq);

    if (audioCtx) {
      const abuf = audioCtx.createBuffer(1, buf.length, sr);
      abuf.getChannelData(0).set(buf);
      const src = audioCtx.createBufferSource();
      const gain = audioCtx.createGain();
      gain.gain.value = 0.32;
      src.buffer = abuf;
      src.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
    }

    strings[i].amp = 12;
    strings[i].phase = 0;
    strings[i].flash = 1.0;

    mNote.textContent = note.name;
    mFreq.textContent = `基频：${note.freq.toFixed(1)} Hz`;
    mLen.textContent = `N = ${N} 采样`;

    const sy = stringY(i);
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 75;
      sparks.push({ x: px, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, maxLife: 0.45, col: note.col });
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
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🎸 交互式物理琴弦（鼠标直接划过或点击琴弦拨响！零音频素材，100% 白噪声实时合成）', 18, 24);

    // Guitar soundboard box
    ctx.fillStyle = 'rgba(30,41,59,0.65)';
    drawRoundedRect(18, 36, W - 36, 206, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Soundhole circle
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.beginPath(); ctx.arc(375, 139, 68, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const notes = SCALES[scaleIdx].notes;
    strings.forEach((st, i) => {
      const y = stringY(i);
      const note = notes[i];
      const x0 = 96, x1 = W - 38;

      // Peg label on left
      ctx.fillStyle = st.flash > 0.1 ? note.col : '#94a3b8';
      ctx.font = 'bold 11.5px ui-monospace, monospace';
      ctx.fillText(note.name, 28, y + 4);

      // Vibrating string curve
      ctx.save();
      if (st.flash > 0.05) {
        ctx.shadowColor = note.col;
        ctx.shadowBlur = 14 * st.flash;
      }
      ctx.strokeStyle = st.flash > 0.05 ? note.col : 'rgba(203,213,225,0.55)';
      ctx.lineWidth = 1.5 + (5 - i) * 0.35 + st.flash * 1.2;
      ctx.beginPath();
      const segs = 40;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const sx = x0 + u * (x1 - x0);
        const env = Math.sin(u * Math.PI);
        const dy = Math.sin(st.phase + u * Math.PI * 2) * st.amp * env;
        if (s === 0) ctx.moveTo(sx, y + dy);
        else ctx.lineTo(sx, y + dy);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Bottom 3 waveform evolution oscilloscopes
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🌊 亲眼看 Karplus-Strong 魔术：粗糙白噪声 → 经相邻平均衰减 → 蜕变为纯净拨弦正弦波！', 18, 266);

    const panels = [
      { title: '① 0 ms：纯白噪声激励', data: waveSnapshots.early, col: '#fb7185', x: 18 },
      { title: '② 35 ms：高频被平均抚平', data: waveSnapshots.mid, col: '#facc15', x: 254 },
      { title: '③ 180 ms：纯净泛音尾声', data: waveSnapshots.late, col: '#34d399', x: 490 }
    ];
    const pw = 212, ph = 122, py = 280;

    panels.forEach(p => {
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      drawRoundedRect(p.x, py, pw, ph, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = p.col;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(p.title, p.x + 10, py + 18);

      // Centerline
      const midY = py + 72;
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.beginPath(); ctx.moveTo(p.x + 8, midY); ctx.lineTo(p.x + pw - 8, midY); ctx.stroke();

      if (p.data.length > 2) {
        // Normalize visual amplitude so late tail is clearly readable
        let maxAbs = 0.05;
        for (const v of p.data) maxAbs = Math.max(maxAbs, Math.abs(v));
        ctx.strokeStyle = p.col;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < p.data.length; k++) {
          const wx = p.x + 10 + (k / (p.data.length - 1)) * (pw - 20);
          const wy = midY - (p.data[k] / maxAbs) * 34;
          if (k === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
      }
    });

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (arpQueue.length > 0) {
      arpTimer -= dt;
      if (arpTimer <= 0) {
        const next = arpQueue.shift();
        pluckString(next.idx, 300 + next.idx * 45);
        arpTimer = next.gap;
      }
    }

    for (const st of strings) {
      st.phase += dt * 42;
      st.amp *= Math.pow(0.08, dt);
      if (st.amp < 0.08) st.amp = 0;
      st.flash = Math.max(0, st.flash - dt * 1.6);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    lastMouseY = my;
    for (let i = 0; i < 6; i++) {
      if (Math.abs(my - stringY(i)) <= 14) {
        pluckString(i, mx); break;
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons === 0) { lastMouseY = -1; return; }
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    if (lastMouseY >= 0) {
      for (let i = 0; i < 6; i++) {
        const sy = stringY(i);
        if ((lastMouseY < sy && my >= sy) || (lastMouseY > sy && my <= sy)) {
          pluckString(i, mx);
        }
      }
    }
    lastMouseY = my;
  });

  btnArp.addEventListener('click', () => {
    arpQueue = [0, 1, 2, 3, 4, 5, 4, 2, 3, 1, 0].map(idx => ({ idx, gap: 0.19 }));
    arpTimer = 0;
  });
  btnStrum.addEventListener('click', () => {
    arpQueue = [0, 1, 2, 3, 4, 5].map(idx => ({ idx, gap: 0.045 }));
    arpTimer = 0;
  });
  btnScale.addEventListener('click', () => {
    scaleIdx = (scaleIdx + 1) % SCALES.length;
    btnScale.textContent = `🪕 切换音色：${SCALES[scaleIdx].name}`;
    arpQueue = [0, 2, 4, 5].map(idx => ({ idx, gap: 0.12 }));
    arpTimer = 0;
  });
  sliderDecay.addEventListener('input', () => {
    decay = Number(sliderDecay.value);
    valDecay.textContent = decay.toFixed(3);
  });

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
      arpQueue = [];
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  // Pre-seed waveform snapshot silently without audio on load
  synthesizeKS(392.0);
  requestAnimationFrame(tick);
})();
