(() => {
  const canvas = document.getElementById('v96-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const inputEl = document.getElementById('v96-input');
  const btnCast = document.getElementById('v96-cast');
  const btnT1 = document.getElementById('v96-typo-1');
  const btnT2 = document.getElementById('v96-typo-2');
  const btnT3 = document.getElementById('v96-typo-3');

  const boxRes = document.getElementById('v96-box-res');
  const mSpell = document.getElementById('v96-metric-spell');
  const mSub = document.getElementById('v96-metric-sub');
  const mTrie = document.getElementById('v96-metric-trie');
  const mCand = document.getElementById('v96-metric-cand');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const SPELLS = [
    { word: 'FIREBALL', name: '🔥 完美火球术',  col: '#fb923c', mutant: '🔥 歪嘴连环火星子' },
    { word: 'FIREWALL', name: '🧱 烈焰防御墙',  col: '#ef4444', mutant: '🧱 冒烟防火墙' },
    { word: 'FROST',    name: '❄️ 极寒冰霜刺',  col: '#38bdf8', mutant: '❄️ 碎冰刨冰机' },
    { word: 'FLASH',    name: '⚡ 瞬步闪现术',  col: '#facc15', mutant: '⚡ 原地闪瞎眼' },
    { word: 'HEAL',     name: '💚 圣光治愈术',  col: '#34d399', mutant: '🦶 治疗脚后跟(HEEL)!' },
    { word: 'HASTE',    name: '💨 疾风加速术',  col: '#c084fc', mutant: '💨 踩香蕉皮狂奔' }
  ];

  // Build real Trie structure
  const root = { ch: 'ROOT', children: {}, word: null };
  for (const sp of SPELLS) {
    let cur = root;
    for (const ch of sp.word) {
      if (!cur.children[ch]) cur.children[ch] = { ch, children: {}, word: null };
      cur = cur.children[ch];
    }
    cur.word = sp.word;
  }

  // Assign clean tree layout coordinates for Trie visualization
  let leafY = 66;
  function layoutTrie(node, depth) {
    const keys = Object.keys(node.children);
    node.x = 34 + depth * 40;
    if (keys.length === 0) {
      node.y = leafY;
      leafY += 58;
    } else {
      let sumY = 0;
      for (const k of keys) {
        layoutTrie(node.children[k], depth + 1);
        sumY += node.children[k].y;
      }
      node.y = sumY / keys.length;
    }
  }
  layoutTrie(root, 0);

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  let curText = 'FIREBALL';
  let ranked = [];
  let triePath = new Set();
  let trieDepth = 0;
  let sparks = [];

  function evaluate(castBurst) {
    curText = (inputEl.value || '').toUpperCase().replace(/[^A-Z]/g, '');
    // Walk Trie prefix
    triePath = new Set([root]);
    let cur = root;
    trieDepth = 0;
    for (const ch of curText) {
      if (cur.children[ch]) {
        cur = cur.children[ch];
        triePath.add(cur);
        trieDepth++;
      } else break;
    }

    // Compute Levenshtein distance to every spell
    ranked = SPELLS.map(sp => ({
      ...sp,
      dist: levenshtein(curText, sp.word)
    })).sort((a, b) => a.dist - b.dist);

    const best = ranked[0];
    mTrie.textContent = `前缀匹配 ${trieDepth} 层`;
    mCand.textContent = `最近标准咒语：${best.word}`;

    if (curText.length === 0) {
      boxRes.className = 'metric-box';
      mSpell.textContent = '等待吟唱…';
      mSub.textContent = '在上方输入框敲咒语';
    } else if (best.dist === 0) {
      boxRes.className = 'metric-box good';
      mSpell.textContent = best.name;
      mSub.textContent = '编辑距离 = 0（完美吟唱！）';
    } else if (best.dist <= 2) {
      boxRes.className = 'metric-box';
      mSpell.textContent = best.mutant;
      mSub.textContent = `编辑距离 = ${best.dist}（容错变异触发！）`;
    } else {
      boxRes.className = 'metric-box bad';
      mSpell.textContent = '💨 念经失败冒黑烟';
      mSub.textContent = `编辑距离 = ${best.dist}（差太远啦！）`;
    }

    if (castBurst && curText.length > 0) {
      const col = best.dist <= 2 ? best.col : '#94a3b8';
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 140;
        sparks.push({ x: 560, y: 110, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.65, maxLife: 0.65, col });
      }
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

  function drawTrieNode(node) {
    const lit = triePath.has(node);
    for (const k of Object.keys(node.children)) {
      const child = node.children[k];
      const childLit = lit && triePath.has(child);
      ctx.strokeStyle = childLit ? '#34d399' : 'rgba(148,163,184,0.22)';
      ctx.lineWidth = childLit ? 2.6 : 1.2;
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(child.x, child.y);
      ctx.stroke();
      drawTrieNode(child);
    }

    ctx.save();
    if (lit) {
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 12;
    }
    const r = node === root ? 14 : 11;
    ctx.fillStyle = node.word && lit ? '#facc15' : (lit ? '#10b981' : '#1e293b');
    ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = lit ? '#ffffff' : 'rgba(148,163,184,0.38)';
    ctx.lineWidth = lit ? 1.8 : 1;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = lit ? '#0f172a' : '#cbd5e1';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(node === root ? '●' : node.ch, node.x, node.y + 3.5);
    ctx.textAlign = 'left';
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🌳 Trie 前缀字典树实时检索路径（左）  +  📏 Levenshtein 编辑距离容错排名（右）', 18, 24);

    // Left Trie panel
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    drawRoundedRect(14, 38, 396, 366, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawTrieNode(root);

    // Right Levenshtein ranking panel
    const rx = 424, ry = 38, rw = 282, rh = 366;
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    drawRoundedRect(rx, ry, rw, rh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText(`输入: "${curText || '…'}"`, rx + 14, ry + 26);

    ranked.forEach((item, idx) => {
      const by = ry + 46 + idx * 51;
      const isWin = idx === 0 && curText.length > 0;
      ctx.fillStyle = isWin ? 'rgba(52,211,153,0.16)' : 'rgba(30,41,59,0.65)';
      drawRoundedRect(rx + 12, by, rw - 24, 43, 8);
      ctx.fill();
      ctx.strokeStyle = isWin ? item.col : 'rgba(148,163,184,0.2)';
      ctx.lineWidth = isWin ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(item.word, rx + 22, by + 18);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText(item.dist === 0 ? item.name : (item.dist <= 2 ? item.mutant : '差距过大'), rx + 22, by + 35);

      // Edit distance badge
      const badgeCol = item.dist === 0 ? '#10b981' : (item.dist <= 2 ? '#f59e0b' : '#475569');
      ctx.fillStyle = badgeCol;
      drawRoundedRect(rx + rw - 78, by + 10, 56, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`d = ${item.dist}`, rx + rw - 50, by + 25);
      ctx.textAlign = 'left';
    });

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    render();
    requestAnimationFrame(tick);
  }

  inputEl.addEventListener('input', () => evaluate(false));
  inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') evaluate(true); });
  btnCast.addEventListener('click', () => evaluate(true));
  btnT1.addEventListener('click', () => { inputEl.value = 'FIREWALL'; evaluate(true); });
  btnT2.addEventListener('click', () => { inputEl.value = 'FROSST'; evaluate(true); });
  btnT3.addEventListener('click', () => { inputEl.value = 'HEEL'; evaluate(true); });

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

  evaluate(false);
  requestAnimationFrame(tick);
})();
