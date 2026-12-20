(() => {
  const canvas = document.getElementById('v75-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnPlay = document.getElementById('v75-play');
  const btnCalm = document.getElementById('v75-mood-calm');
  const btnAdv = document.getElementById('v75-mood-adv');
  const btnBoss = document.getElementById('v75-mood-boss');
  const sliderTen = document.getElementById('v75-tension');
  const valTen = document.getElementById('v75-val-tension');

  const mChord = document.getElementById('v75-metric-chord');
  const mScale = document.getElementById('v75-metric-scale');
  const mTempo = document.getElementById('v75-metric-tempo');
  const mDensity = document.getElementById('v75-metric-density');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // 6 diatonic chords arranged in a harmonic circle
  const CHORDS = [
    { id: 'C',  label: 'C 大调',  notes: [261.63, 329.63, 392.00, 523.25], bass: 130.81, col: '#34d399', nextCalm: ['G', 'F', 'Am'],  nextDark: ['Am', 'Dm', 'Em'] },
    { id: 'G',  label: 'G 大调',  notes: [392.00, 493.88, 587.33, 783.99], bass: 196.00, col: '#38bdf8', nextCalm: ['C', 'Am', 'Em'], nextDark: ['Em', 'Am', 'F'] },
    { id: 'Am', label: 'Am 小调', notes: [220.00, 261.63, 329.63, 440.00], bass: 110.00, col: '#c084fc', nextCalm: ['F', 'C', 'G'],   nextDark: ['Dm', 'Em', 'F'] },
    { id: 'F',  label: 'F 大调',  notes: [349.23, 440.00, 523.25, 698.46], bass: 174.61, col: '#facc15', nextCalm: ['G', 'C', 'Dm'],  nextDark: ['Dm', 'Em', 'Am'] },
    { id: 'Dm', label: 'Dm 小调', notes: [293.66, 349.23, 440.00, 587.33], bass: 146.83, col: '#fb923c', nextCalm: ['G', 'Am', 'F'],  nextDark: ['Em', 'Am', 'F'] },
    { id: 'Em', label: 'Em 小调', notes: [329.63, 392.00, 493.88, 659.25], bass: 164.81, col: '#fb7185', nextCalm: ['Am', 'C', 'F'],  nextDark: ['Am', 'Dm', 'F'] }
  ];

  let tension = 20; // 0..100
  let playing = false;
  let audioCtx = null;
  let curChordIdx = 0;
  let prevChordIdx = 0;
  let stepInBar = 0;
  let stepAccum = 0;
  let rollNotes = []; // { x, pitchNorm, col, isBass, alpha }
  let transitionFlash = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function playTone(freq, dur, vol, type) {
    if (!audioCtx || !playing) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  function currentBpm() { return Math.round(84 + tension * 0.68); }

  function updateUI() {
    const ch = CHORDS[curChordIdx];
    const bpm = currentBpm();
    mChord.textContent = ch.label;
    mScale.textContent = tension > 65 ? '情绪：暗黑小调决战' : (tension > 35 ? '情绪：探索悬疑进行' : '情绪：明亮治愈大调');
    mTempo.textContent = `${bpm} BPM`;
    mDensity.textContent = tension > 65 ? '密度：高能连奏 + 贝斯' : (tension > 35 ? '密度：中速分解琶音' : '密度：柔和稀疏八音盒');
    valTen.textContent = `${tension}%`;
  }

  function stepMusic() {
    if (stepInBar === 0) {
      // Markov transition to next harmonic chord!
      const ch = CHORDS[curChordIdx];
      const pool = tension > 60 ? ch.nextDark : ch.nextCalm;
      const nextId = pool[Math.floor(Math.random() * pool.length)];
      prevChordIdx = curChordIdx;
      curChordIdx = CHORDS.findIndex(c => c.id === nextId);
      transitionFlash = 1.0;
    }

    const ch = CHORDS[curChordIdx];
    const noteProb = 0.35 + (tension / 100) * 0.6;
    const waveType = tension > 65 ? 'sawtooth' : 'triangle';

    // Bass root on beat 0 & (if tense) beat 4
    if (stepInBar === 0 || (tension > 50 && stepInBar === 4)) {
      playTone(ch.bass, 0.45, tension > 65 ? 0.14 : 0.11, 'sine');
      rollNotes.push({ x: 695, pitchNorm: 0.15, col: ch.col, isBass: true });
    }

    // Melody / Arpeggio note locked inside chord tones (never dissonant!)
    if (Math.random() < noteProb || stepInBar === 0) {
      const ni = Math.floor(Math.random() * ch.notes.length);
      const freq = ch.notes[ni] * (tension > 75 && Math.random() < 0.3 ? 1.5 : 1);
      playTone(freq, 0.28, tension > 65 ? 0.10 : 0.14, waveType);
      const pNorm = Math.min(0.92, Math.max(0.25, (Math.log2(freq / 180)) / 2.5));
      rollNotes.push({ x: 695, pitchNorm: pNorm, col: ch.col, isBass: false });
    }

    stepInBar = (stepInBar + 1) % 8;
    updateUI();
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
    ctx.fillStyle = tension > 65 ? '#160d1f' : '#0f172a';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🎹 马尔可夫和弦星盘（左） + 实时自适应钢琴卷帘音符流（右）', 18, 24);

    // Left: Chord Markov Wheel
    const cx = 185, cy = 222, R = 118;
    const coords = CHORDS.map((_, i) => {
      const a = (i / CHORDS.length) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
    });

    // Draw valid Markov transitions
    CHORDS.forEach((ch, i) => {
      const pool = tension > 60 ? ch.nextDark : ch.nextCalm;
      pool.forEach(tid => {
        const j = CHORDS.findIndex(c => c.id === tid);
        const isLastJump = (i === prevChordIdx && j === curChordIdx && transitionFlash > 0.05);
        ctx.strokeStyle = isLastJump ? ch.col : 'rgba(148,163,184,0.16)';
        ctx.lineWidth = isLastJump ? 3 : 1.2;
        ctx.beginPath();
        ctx.moveTo(coords[i].x, coords[i].y);
        ctx.lineTo(coords[j].x, coords[j].y);
        ctx.stroke();
      });
    });

    // Draw chord nodes
    CHORDS.forEach((ch, i) => {
      const p = coords[i];
      const isCur = i === curChordIdx;
      ctx.save();
      if (isCur) {
        ctx.shadowColor = ch.col;
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = isCur ? ch.col : '#1e293b';
      ctx.beginPath(); ctx.arc(p.x, p.y, isCur ? 29 : 23, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isCur ? '#ffffff' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = isCur ? 2.4 : 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isCur ? '#0f172a' : '#e2e8f0';
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ch.id, p.x, p.y + 5);
    });

    // Center tension orb
    ctx.fillStyle = 'rgba(30,41,59,0.9)';
    ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tension > 65 ? '#fb7185' : '#34d399';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('紧张度', cx, cy - 4);
    ctx.fillStyle = tension > 65 ? '#fda4af' : '#6ee7b7';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillText(`${tension}%`, cx, cy + 15);
    ctx.textAlign = 'left';

    // Right: Scrolling Piano Roll Waterfall
    const rx = 368, ry = 52, rw = 334, rh = 338;
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    drawRoundedRect(rx, ry, rw, rh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Horizontal staff lines
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    for (let k = 1; k < 6; k++) {
      const ly = ry + (rh * k) / 6;
      ctx.beginPath(); ctx.moveTo(rx + 8, ly); ctx.lineTo(rx + rw - 8, ly); ctx.stroke();
    }

    // Playhead on right edge
    ctx.strokeStyle = 'rgba(248,250,252,0.35)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(rx + rw - 14, ry + 8); ctx.lineTo(rx + rw - 14, ry + rh - 8); ctx.stroke();
    ctx.setLineDash([]);

    // Draw notes
    for (const n of rollNotes) {
      const ny = ry + rh - 18 - n.pitchNorm * (rh - 36);
      const nw = n.isBass ? 24 : 16;
      const nh = n.isBass ? 14 : 10;
      ctx.save();
      ctx.fillStyle = n.col;
      ctx.globalAlpha = Math.max(0.15, (n.x - rx) / rw);
      drawRoundedRect(n.x - nw, ny - nh / 2, nw, nh, 4);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(playing ? '🎵 正在按当前紧张度实时即兴编曲…' : '👆 点击上方“🎹 开启自适应即兴配乐”实时试听！', rx + 12, ry + rh - 12);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const stepDur = (60 / currentBpm()) / 2;
    if (playing) {
      stepAccum += dt / stepDur;
      if (stepAccum >= 1) {
        stepAccum -= 1;
        stepMusic();
      }
    }
    transitionFlash = Math.max(0, transitionFlash - dt * 2.2);

    const scrollSpeed = 65 + tension * 0.9;
    for (let i = rollNotes.length - 1; i >= 0; i--) {
      rollNotes[i].x -= scrollSpeed * dt;
      if (rollNotes[i].x < 372) rollNotes.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  btnPlay.addEventListener('click', () => {
    playing = !playing;
    if (playing) {
      ensureAudio();
      btnPlay.textContent = '⏸️ 暂停即兴配乐';
      stepMusic();
    } else {
      btnPlay.textContent = '🎹 开启自适应即兴配乐';
    }
  });

  function setTension(val) {
    tension = val;
    sliderTen.value = String(val);
    updateUI();
  }
  btnCalm.addEventListener('click', () => setTension(15));
  btnAdv.addEventListener('click', () => setTension(55));
  btnBoss.addEventListener('click', () => setTension(92));
  sliderTen.addEventListener('input', () => setTension(Number(sliderTen.value)));

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
      playing = false;
      btnPlay.textContent = '🎹 开启自适应即兴配乐';
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  updateUI();
  requestAnimationFrame(tick);
})();
