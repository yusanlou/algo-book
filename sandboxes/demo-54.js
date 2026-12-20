(() => {
  const canvas = document.getElementById('v54-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnClue = document.getElementById('v54-clue');
  const btnSolve = document.getElementById('v54-solve');
  const btnRegen = document.getElementById('v54-regen');
  const boxSol = document.getElementById('v54-box-sol');
  const mSols = document.getElementById('v54-metric-sols');
  const mState = document.getElementById('v54-metric-state');
  const mClues = document.getElementById('v54-metric-clues');
  const mCulprit = document.getElementById('v54-metric-culprit');
  const clueList = document.getElementById('v54-clue-list');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const SUSPECTS = ['🎩 管家', '🩺 医生', '🎨 画家', '👑 公爵'];
  const ROOMS = ['📚 书房', '🌿 温室', '🍷 酒窖', '🕰️ 钟楼'];
  const WEAPONS = ['🕯️ 银烛台', '🧪 毒药瓶', '🗡️ 拆信刀', '🪢 窗帘绳'];

  // 64 possible worlds: (s, r, w) in 0..3 x 0..3 x 0..3
  const ALL_WORLDS = [];
  for (let s = 0; s < 4; s++)
    for (let r = 0; r < 4; r++)
      for (let w = 0; w < 4; w++)
        ALL_WORLDS.push({ s, r, w });

  let truth = { s: 0, r: 0, w: 0 };
  let caseClues = []; // array of { text, test(world) }
  let revealed = 0;
  let flashTimer = 0;

  function buildCandidatePool(tr) {
    const pool = [];
    // 1. Direct alibi: suspect != x
    for (let s = 0; s < 4; s++) {
      if (s !== tr.s) {
        pool.push({
          text: `门卫证实：案发时「${SUSPECTS[s]}」正在大厅喝茶（排除此人）`,
          test: (x) => x.s !== s
        });
      }
    }
    // 2. Room inspection: room != x
    for (let r = 0; r < 4; r++) {
      if (r !== tr.r) {
        pool.push({
          text: `法医勘查：「${ROOMS[r]}」地面一尘不染，绝非第一现场`,
          test: (x) => x.r !== r
        });
      }
    }
    // 3. Weapon check: weapon != x
    for (let w = 0; w < 4; w++) {
      if (w !== tr.w) {
        pool.push({
          text: `物证报告：「${WEAPONS[w]}」上没有任何指纹与血迹`,
          test: (x) => x.w !== w
        });
      }
    }
    // 4. Cross-constraint: (s == tr.s) => (r == tr.r) or similar implication
    const otherS = (tr.s + 1) % 4;
    const otherR = (tr.r + 2) % 4;
    pool.push({
      text: `交叉口供：案发地点只可能是「${ROOMS[tr.r]}」或「${ROOMS[otherR]}」`,
      test: (x) => x.r === tr.r || x.r === otherR
    });
    const otherW = (tr.w + 1) % 4;
    pool.push({
      text: `伤口形状：致死凶器必定是「${WEAPONS[tr.w]}」或「${WEAPONS[otherW]}」`,
      test: (x) => x.w === tr.w || x.w === otherW
    });
    pool.push({
      text: `关键目击：凶手要么是「${SUSPECTS[tr.s]}」，要么是「${SUSPECTS[otherS]}」`,
      test: (x) => x.s === tr.s || x.s === otherS
    });
    // Cross-dimension link
    const fakeW = (tr.w + 2) % 4;
    pool.push({
      text: `逻辑联动：若凶手是「${SUSPECTS[otherS]}」，他只能拿到「${WEAPONS[fakeW]}」`,
      test: (x) => x.s !== otherS || x.w === fakeW
    });
    return pool;
  }

  function filterWorlds(clues) {
    return ALL_WORLDS.filter(w => clues.every(c => c.test(w)));
  }

  function generateCase() {
    truth = {
      s: Math.floor(Math.random() * 4),
      r: Math.floor(Math.random() * 4),
      w: Math.floor(Math.random() * 4)
    };
    const pool = buildCandidatePool(truth);
    // Shuffle pool
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // Greedily pick clues that prune the most worlds until exactly 1 solution remains
    const chosen = [];
    let remaining = ALL_WORLDS.slice();
    while (remaining.length > 1) {
      let bestClue = null;
      let bestCount = remaining.length;
      for (const c of pool) {
        if (chosen.includes(c)) continue;
        const nextCount = remaining.filter(c.test).length;
        // Prefer pruning ~45-70% per clue so player sees crisp progressive deduction
        if (nextCount < bestCount && nextCount >= 1) {
          bestCount = nextCount;
          bestClue = c;
          if (nextCount <= Math.ceil(remaining.length * 0.52) && nextCount > 1) break;
        }
      }
      if (!bestClue) break;
      chosen.push(bestClue);
      remaining = remaining.filter(bestClue.test);
    }

    // Minimalize: remove any redundant clue whose deletion still leaves 1 solution
    for (let i = chosen.length - 1; i >= 0; i--) {
      const without = chosen.filter((_, idx) => idx !== i);
      if (filterWorlds(without).length === 1) {
        chosen.splice(i, 1);
      }
    }

    caseClues = chosen;
    revealed = 0;
    flashTimer = 0.6;
    updateUI();
  }

  function updateUI() {
    const active = caseClues.slice(0, revealed);
    const valid = filterWorlds(active);
    mSols.textContent = `${valid.length} 种`;
    mClues.textContent = `${revealed} / ${caseClues.length} 条`;

    if (valid.length === 1) {
      const sol = valid[0];
      boxSol.className = 'metric-box good';
      mState.textContent = '✅ CSP 锁死唯一真凶！';
      mCulprit.textContent = `${SUSPECTS[sol.s]} · ${ROOMS[sol.r]} · ${WEAPONS[sol.w]}`;
    } else {
      boxSol.className = 'metric-box';
      mState.textContent = `还需继续剪枝排除`;
      mCulprit.textContent = `真凶：剩余 ${valid.length} 种可能`;
    }

    if (revealed === 0) {
      clueList.innerHTML = '点击上方 <strong>“🔍 投入下一条线索”</strong>，看 CSP 如何步步剪枝锁定唯一真凶！';
    } else {
      clueList.innerHTML = active.map((c, idx) =>
        `<div style="margin-bottom:4px;"><strong>#${idx + 1}</strong> ${c.text}</div>`
      ).join('');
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

    const active = caseClues.slice(0, revealed);
    const valid = filterWorlds(active);
    const isSolved = valid.length === 1;

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('CSP 约束传播推理矩阵（左：嫌疑人 × 案发现场 · 右：嫌疑人 × 致死凶器）', 18, 24);

    // Helper to draw a 4x4 logic matrix
    function drawMatrix(ox, oy, title, colLabels, checkCell) {
      ctx.fillStyle = 'rgba(30,41,59,0.65)';
      drawRoundedRect(ox, oy, 332, 264, 10);
      ctx.fill();
      ctx.strokeStyle = isSolved ? 'rgba(52,211,153,0.5)' : 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11.5px system-ui, sans-serif';
      ctx.fillText(title, ox + 12, oy + 22);

      const gx = ox + 78, gy = oy + 58;
      const cw = 60, ch = 48;

      // Column headers
      colLabels.forEach((lbl, c) => {
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, gx + c * cw + cw / 2, gy - 10);
      });

      // Rows (Suspects)
      SUSPECTS.forEach((sLbl, r) => {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(sLbl, gx - 8, gy + r * ch + ch / 2 + 4);

        for (let c = 0; c < 4; c++) {
          const count = checkCell(r, c);
          const x = gx + c * cw + 3;
          const y = gy + r * ch + 3;
          const w = cw - 6, h = ch - 6;

          if (count === 0) {
            ctx.fillStyle = 'rgba(239,68,68,0.14)';
            drawRoundedRect(x, y, w, h, 6);
            ctx.fill();
            ctx.strokeStyle = 'rgba(248,113,113,0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = '#f87171';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('✗', x + w / 2, y + h / 2 + 6);
          } else if (isSolved) {
            ctx.save();
            ctx.shadowColor = '#34d399';
            ctx.shadowBlur = 14;
            ctx.fillStyle = 'rgba(16,185,129,0.32)';
            drawRoundedRect(x, y, w, h, 6);
            ctx.fill();
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
            ctx.fillStyle = '#6ee7b7';
            ctx.font = 'bold 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🎯', x + w / 2, y + h / 2 + 6);
          } else {
            ctx.fillStyle = 'rgba(56,189,248,0.14)';
            drawRoundedRect(x, y, w, h, 6);
            ctx.fill();
            ctx.strokeStyle = 'rgba(56,189,248,0.32)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = '#7dd3fc';
            ctx.font = 'bold 11px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${count}解`, x + w / 2, y + h / 2 + 4);
          }
        }
      });
      ctx.textAlign = 'left';
    }

    drawMatrix(18, 40, '📍 嫌疑人 × 案发现场', ROOMS, (s, r) => valid.filter(w => w.s === s && w.r === r).length);
    drawMatrix(370, 40, '🔪 嫌疑人 × 致死凶器', WEAPONS, (s, wIdx) => valid.filter(w => w.s === s && w.w === wIdx).length);

    // Bottom status bar: 64-world pruning progress bar
    const bx = 18, by = 320, bw = W - 36, bh = 82;
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    drawRoundedRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = isSolved ? '#34d399' : 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = isSolved ? '#6ee7b7' : '#e2e8f0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    if (isSolved) {
      const sol = valid[0];
      ctx.fillText(`🎯 唯一真相锁定：真凶是【${SUSPECTS[sol.s]}】，在【${ROOMS[sol.r]}】使用【${WEAPONS[sol.w]}】作案！`, bx + 16, by + 28);
    } else {
      ctx.fillText(`🔎 候选宇宙剪枝进度：已排除 ${64 - valid.length} / 64 种假想组合（还剩 ${valid.length} 种可能）`, bx + 16, by + 28);
    }

    // 64 tiny world tiles showing alive vs pruned
    const tileW = (bw - 32) / 64;
    for (let i = 0; i < 64; i++) {
      const w = ALL_WORLDS[i];
      const alive = active.every(c => c.test(w));
      ctx.fillStyle = alive ? (isSolved ? '#34d399' : '#38bdf8') : 'rgba(239,68,68,0.25)';
      ctx.fillRect(bx + 16 + i * tileW, by + 44, Math.max(4, tileW - 2), 24);
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    flashTimer = Math.max(0, flashTimer - dt);
    render();
    requestAnimationFrame(tick);
  }

  btnClue.addEventListener('click', () => {
    if (revealed < caseClues.length) {
      revealed++;
      flashTimer = 0.5;
      updateUI();
    }
  });
  btnSolve.addEventListener('click', () => {
    revealed = caseClues.length;
    flashTimer = 0.8;
    updateUI();
  });
  btnRegen.addEventListener('click', generateCase);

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

  generateCase();
  requestAnimationFrame(tick);
})();
