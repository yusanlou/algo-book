(function () {
  const canvas = document.getElementById('v133-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const $ = id => document.getElementById('v133-' + id);
  const btnHint = $('hint');
  const btnSolve = $('solve');
  const btnRegen = $('regen');
  const boxProg = $('box-prog');
  const mProg = $('metric-prog');
  const mPct = $('metric-pct');
  const mTop = $('metric-top');
  const mGuess = $('metric-guess');
  const dictEl = $('dict');

  const MESSAGES = [
    ['THE GATE OPENS AT THE RED STAR', 'SEND PEACE NOT FIRE TO EARTH'],
    ['SEEK THE ANCIENT STONE TEMPLE', 'ENTER BEFORE THE STARS FADE'],
    ['THREE MOONS RISE OVER THE SEA', 'LISTEN TO THE SIGNAL OF HOME']
  ];
  const RUNES = ['◈', '❖', '⟁', '☉', '✦', '⌬', '⟐', '⬡', '☍', '⧗', '✧', '⌘', '⟠', '⟡', '⍟', '⚶', '⏣', '⟑', '◬', '◭', '⬢', '⟕', '⟖', '⟗', '⧖', '⧓'];
  const ENG_STD = [
    ['E', 12.7], ['T', 9.1], ['A', 8.2], ['O', 7.5], ['I', 7.0], ['N', 6.7],
    ['S', 6.3], ['H', 6.1], ['R', 6.0], ['D', 4.3], ['L', 4.0], ['C', 2.8],
    ['U', 2.8], ['M', 2.4], ['F', 2.2], ['G', 2.0], ['P', 1.9], ['B', 1.5], ['V', 1.0], ['K', 0.8]
  ];

  let msgIdx = 0;
  let lines = MESSAGES[0];
  let runeMap = {};      // plain letter -> rune glyph
  let uniqueLetters = []; // sorted by frequency desc
  let freqData = [];      // [{ ch, rune, count, pct }]
  let solved = new Set();
  let selectedCh = null;
  let flipAnim = {};      // ch -> progress 0..1
  let sparks = [];
  let glyphBoxes = [];    // hit regions on tablet
  let barBoxes = [];      // hit regions on histogram
  let time = 0;
  let visible = false;
  let rafId = null;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function initPuzzle(nextMsg) {
    if (nextMsg) msgIdx = (msgIdx + 1) % MESSAGES.length;
    lines = MESSAGES[msgIdx];
    const counts = {};
    let total = 0;
    for (const line of lines) {
      for (const ch of line) {
        if (ch >= 'A' && ch <= 'Z') {
          counts[ch] = (counts[ch] || 0) + 1;
          total++;
        }
      }
    }
    const pool = shuffle(RUNES);
    runeMap = {};
    const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    keys.forEach((ch, idx) => { runeMap[ch] = pool[idx]; });
    uniqueLetters = keys;
    freqData = keys.map(ch => ({
      ch,
      rune: runeMap[ch],
      count: counts[ch],
      pct: (counts[ch] / total) * 100
    }));
    solved = new Set();
    selectedCh = keys[0] || null;
    flipAnim = {};
    sparks = [];
    updateUI();
  }

  function spawnSparks(ch) {
    for (const box of glyphBoxes) {
      if (box.ch !== ch) continue;
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 62;
        sparks.push({
          x: box.x + box.w / 2,
          y: box.y + box.h / 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          color: Math.random() < 0.5 ? '#34d399' : '#fbbf24'
        });
      }
    }
  }

  function revealLetter(ch) {
    if (!ch || solved.has(ch)) return;
    solved.add(ch);
    selectedCh = ch;
    flipAnim[ch] = 0.01;
    spawnSparks(ch);
    updateUI();
  }

  function revealNext() {
    const next = uniqueLetters.find(ch => !solved.has(ch));
    if (next) revealLetter(next);
  }

  function revealAll() {
    let delay = 0;
    uniqueLetters.forEach(ch => {
      if (!solved.has(ch)) {
        solved.add(ch);
        flipAnim[ch] = Math.max(0.01, 0.01 - delay * 0.06);
        spawnSparks(ch);
        delay++;
      }
    });
    updateUI();
  }

  function updateUI() {
    const totalUnique = uniqueLetters.length;
    const solvedCount = solved.size;
    let totalChars = 0, solvedChars = 0;
    for (const line of lines) {
      for (const ch of line) {
        if (ch >= 'A' && ch <= 'Z') {
          totalChars++;
          if (solved.has(ch)) solvedChars++;
        }
      }
    }
    const pct = totalChars ? Math.round((solvedChars / totalChars) * 100) : 0;
    if (mProg) mProg.textContent = `${solvedCount} / ${totalUnique} 符文`;
    if (mPct) mPct.textContent = `电报可读度：${pct}%`;
    if (boxProg) {
      boxProg.classList.toggle('good', solvedCount === totalUnique);
    }

    const topUnsolved = freqData.find(d => !solved.has(d.ch)) || freqData[0];
    if (topUnsolved && mTop) {
      mTop.textContent = `${topUnsolved.rune} (${topUnsolved.pct.toFixed(1)}%)`;
    }
    if (mGuess) {
      if (solvedCount === totalUnique) {
        mGuess.textContent = '✅ 全部符文已破译完成！';
      } else {
        const rank = freqData.indexOf(topUnsolved);
        const hintChars = ENG_STD.slice(Math.max(0, rank - 1), rank + 2).map(x => x[0]).join(' / ');
        mGuess.textContent = `频率直指字母：${hintChars || 'E / T'}`;
      }
    }

    if (dictEl) {
      if (solvedCount === 0) {
        dictEl.textContent = '点击“🔍 自动破译下 1 个符文”或直接点击画布中的符文 / 柱状图查看同源分布并破译！';
      } else {
        const pairs = uniqueLetters
          .filter(ch => solved.has(ch))
          .map(ch => `${runeMap[ch]} → ${ch}`);
        dictEl.textContent = '已破译对照：' + pairs.join('  |  ');
      }
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw(dt) {
    time += dt;
    for (const ch in flipAnim) {
      if (flipAnim[ch] < 1) flipAnim[ch] = Math.min(1, flipAnim[ch] + dt * 3.4);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.life -= dt * 1.6;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e1b2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.06)';
    ctx.lineWidth = 1;
    for (let x = 24; x < W; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    // === Top Panel: Alien Radio Tablet ===
    roundRect(18, 16, W - 36, 152, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = solved.size === uniqueLetters.length ? 'rgba(52,211,153,0.65)' : 'rgba(167,139,250,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('📡 截获的深空外星石碑电报（点击任意符文高亮同源出现位置，再次点击直接破译）', 32, 38);

    glyphBoxes = [];
    const cellW = 21, cellH = 34, gapX = 2;
    lines.forEach((line, row) => {
      const totalW = line.length * (cellW + gapX) - gapX;
      const startX = Math.round((W - totalW) / 2);
      const y = 56 + row * 50;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const x = startX + i * (cellW + gapX);
        if (ch === ' ') continue;
        const isSolved = solved.has(ch);
        const isSel = selectedCh === ch;
        const prog = isSolved ? Math.max(0, flipAnim[ch] || 1) : 0;
        const scaleX = isSolved && prog < 1 ? Math.abs(Math.cos(prog * Math.PI)) : 1;

        glyphBoxes.push({ x, y, w: cellW, h: cellH, ch });

        ctx.save();
        ctx.translate(x + cellW / 2, y + cellH / 2);
        ctx.scale(Math.max(0.12, scaleX), 1);
        roundRect(-cellW / 2, -cellH / 2, cellW, cellH, 5);
        if (isSel) {
          ctx.fillStyle = isSolved ? 'rgba(16,185,129,0.28)' : 'rgba(251,191,36,0.24)';
          ctx.strokeStyle = isSolved ? '#34d399' : '#fbbf24';
          ctx.lineWidth = 1.6;
        } else {
          ctx.fillStyle = isSolved ? 'rgba(16,185,129,0.14)' : 'rgba(139,92,246,0.14)';
          ctx.strokeStyle = isSolved ? 'rgba(52,211,153,0.45)' : 'rgba(167,139,250,0.32)';
          ctx.lineWidth = 1;
        }
        ctx.fill();
        ctx.stroke();

        const showPlain = isSolved && prog >= 0.5;
        ctx.fillStyle = showPlain ? '#6ee7b7' : (isSel ? '#fde68a' : '#ddd6fe');
        ctx.font = showPlain ? '700 17px ui-monospace, monospace' : '700 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(showPlain ? ch : runeMap[ch], 0, 1);
        ctx.restore();
      }
    });

    // === Bottom Panel: Frequency Analysis Histogram ===
    const panelY = 182, panelH = 222;
    roundRect(18, panelY, W - 36, panelH, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('📊 频率分析直方图：紫柱 = 密文符文实测频次   ·   金线 = 标准英语字母频率 (E-T-A-O-I-N...)', 32, panelY + 24);

    const chartX = 48, chartY = panelY + 42, chartW = W - 80, chartH = 136;
    const maxPct = Math.max(16, ...(freqData.map(d => d.pct)));

    // Y gridlines
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    for (let p = 0; p <= 16; p += 4) {
      const gy = chartY + chartH - (p / maxPct) * chartH;
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.beginPath(); ctx.moveTo(chartX, gy); ctx.lineTo(chartX + chartW, gy); ctx.stroke();
      ctx.fillText(p + '%', chartX - 6, gy + 3);
    }

    const n = freqData.length;
    const slotW = chartW / Math.max(1, n);
    const barW = Math.min(28, slotW * 0.64);
    barBoxes = [];

    // Draw cipher bars
    freqData.forEach((d, idx) => {
      const cx = chartX + idx * slotW + slotW / 2;
      const bh = (d.pct / maxPct) * chartH;
      const bx = cx - barW / 2;
      const by = chartY + chartH - bh;
      const isSolved = solved.has(d.ch);
      const isSel = selectedCh === d.ch;

      barBoxes.push({ x: bx - 4, y: chartY, w: barW + 8, h: chartH + 34, ch: d.ch });

      const grad = ctx.createLinearGradient(0, by, 0, chartY + chartH);
      if (isSolved) {
        grad.addColorStop(0, '#34d399');
        grad.addColorStop(1, 'rgba(16,185,129,0.22)');
      } else if (isSel) {
        grad.addColorStop(0, '#fbbf24');
        grad.addColorStop(1, 'rgba(245,158,11,0.25)');
      } else {
        grad.addColorStop(0, '#a78bfa');
        grad.addColorStop(1, 'rgba(124,58,237,0.22)');
      }

      roundRect(bx, by, barW, bh, 4);
      ctx.fillStyle = grad;
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Percentage above bar
      ctx.fillStyle = isSel ? '#fde68a' : '#cbd5e1';
      ctx.font = '600 9.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(d.pct.toFixed(0) + '%', cx, by - 5);

      // Rune label below
      ctx.fillStyle = isSolved ? '#6ee7b7' : '#e2e8f0';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(d.rune, cx, chartY + chartH + 16);

      // Plain letter or std guess below rune
      const stdCh = ENG_STD[idx] ? ENG_STD[idx][0] : '';
      ctx.fillStyle = isSolved ? '#34d399' : '#f59e0b';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText(isSolved ? d.ch : `(${stdCh})`, cx, chartY + chartH + 31);
    });

    // Draw golden standard English frequency curve
    ctx.beginPath();
    for (let idx = 0; idx < n && idx < ENG_STD.length; idx++) {
      const cx = chartX + idx * slotW + slotW / 2;
      const sy = chartY + chartH - (ENG_STD[idx][1] / maxPct) * chartH;
      if (idx === 0) ctx.moveTo(cx, sy);
      else ctx.lineTo(cx, sy);
    }
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(251,191,36,0.55)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    for (let idx = 0; idx < n && idx < ENG_STD.length; idx++) {
      const cx = chartX + idx * slotW + slotW / 2;
      const sy = chartY + chartH - (ENG_STD[idx][1] / maxPct) * chartH;
      ctx.beginPath();
      ctx.arc(cx, sy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let lastT = 0;
  function loop(ts) {
    if (!visible) { rafId = null; return; }
    const dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    draw(dt);
    rafId = requestAnimationFrame(loop);
  }

  canvas.addEventListener('click', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (W / rect.width);
    const my = (e.clientY - rect.top) * (H / rect.height);
    for (const b of glyphBoxes) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (selectedCh === b.ch && !solved.has(b.ch)) revealLetter(b.ch);
        else { selectedCh = b.ch; }
        return;
      }
    }
    for (const b of barBoxes) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (!solved.has(b.ch)) revealLetter(b.ch);
        else selectedCh = b.ch;
        return;
      }
    }
  });

  if (btnHint) btnHint.addEventListener('click', revealNext);
  if (btnSolve) btnSolve.addEventListener('click', revealAll);
  if (btnRegen) btnRegen.addEventListener('click', () => initPuzzle(true));

  initPuzzle(false);
  draw(0.016);

  const io = new IntersectionObserver(entries => {
    visible = entries.some(en => en.isIntersecting);
    if (visible && !rafId) {
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    }
  }, { threshold: 0.05 });
  io.observe(canvas);
})();
