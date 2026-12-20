(() => {
  const canvas = document.getElementById('v95-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnDirty = document.getElementById('v95-mode-dirty');
  const btnBrute = document.getElementById('v95-mode-brute');
  const btnPulse = document.getElementById('v95-pulse');

  const boxSave = document.getElementById('v95-box-save');
  const mEvals = document.getElementById('v95-metric-evals');
  const mSave = document.getElementById('v95-metric-save');
  const mTotal = document.getElementById('v95-metric-total');
  const mSleep = document.getElementById('v95-metric-sleep');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // 12-node Factorio-style reactive dependency DAG (3 independent/overlapping branches)
  const nodes = [
    // Layer 0: Clickable Input Switches
    { id: 0, name: '开关 A', x: 86,  y: 96,  input: true, val: 1, deps: [], fn: null, flash: 0 },
    { id: 1, name: '开关 B', x: 86,  y: 215, input: true, val: 0, deps: [], fn: null, flash: 0 },
    { id: 2, name: '开关 C', x: 86,  y: 334, input: true, val: 1, deps: [], fn: null, flash: 0 },
    // Layer 1: Processors
    { id: 3, name: '放大器', x: 256, y: 76,  deps: [0],    fn: v => v[0] * 10, flash: 0 },
    { id: 4, name: '逻辑与', x: 256, y: 174, deps: [0, 1], fn: v => v[0] & v[1], flash: 0 },
    { id: 5, name: '反相器', x: 256, y: 274, deps: [1],    fn: v => v[0] ? 0 : 1, flash: 0 },
    { id: 6, name: '蓄电池', x: 256, y: 356, deps: [2],    fn: v => v[0] * 50, flash: 0 },
    // Layer 2: Sub-systems
    { id: 7, name: '激光塔', x: 448, y: 100, deps: [3, 4], fn: v => v[0] + v[1] * 25, flash: 0 },
    { id: 8, name: '传送带', x: 448, y: 215, deps: [4, 5], fn: v => v[0] + v[1], flash: 0 },
    { id: 9, name: '护盾站', x: 448, y: 336, deps: [6],    fn: v => v[0] * 2, flash: 0 },
    // Layer 3: Outputs
    { id: 10, name: '总火力', x: 626, y: 150, deps: [7, 8], fn: v => v[0] + v[1] * 10, flash: 0 },
    { id: 11, name: '总护盾', x: 626, y: 310, deps: [9],    fn: v => v[0], flash: 0 }
  ];

  // Build reverse adjacency (dependents)
  nodes.forEach(n => { n.dependents = []; n.dirty = true; });
  nodes.forEach(n => {
    for (const d of n.deps) nodes[d].dependents.push(n.id);
  });

  let mode = 'dirty'; // 'dirty' | 'brute'
  let lastEvalCount = 0;
  let totalEvals = 0;

  function markDirty(id) {
    const n = nodes[id];
    if (n.dirty) return;
    n.dirty = true;
    for (const depId of n.dependents) markDirty(depId);
  }

  function evaluateGraph(triggerInputId) {
    let evals = 0;
    if (mode === 'dirty') {
      if (triggerInputId !== undefined) markDirty(triggerInputId);
      for (const n of nodes) {
        if (n.dirty) {
          if (!n.input) n.val = n.fn(n.deps.map(d => nodes[d].val));
          n.dirty = false;
          n.flash = 1.0;
          evals++;
        }
      }
    } else {
      // Brute force recomputes every single node!
      for (const n of nodes) {
        if (!n.input) n.val = n.fn(n.deps.map(d => nodes[d].val));
        n.dirty = false;
        n.flash = 1.0;
        evals++;
      }
    }
    lastEvalCount = evals;
    totalEvals += evals;
    updateUI();
  }

  function toggleInput(id) {
    nodes[id].val = nodes[id].val ? 0 : 1;
    evaluateGraph(id);
  }

  function updateUI() {
    const saved = Math.round(((nodes.length - lastEvalCount) / nodes.length) * 100);
    mEvals.textContent = `${lastEvalCount} / ${nodes.length} 节点`;
    mSave.textContent = mode === 'dirty' ? `省下 ${saved}% CPU 算力！` : '⚠️ 0% 节省（全图空转）';
    boxSave.className = mode === 'dirty' ? 'metric-box good' : 'metric-box bad';
    mTotal.textContent = `${totalEvals} 次`;
    mSleep.textContent = `休眠跳过：${nodes.length - lastEvalCount} 个 💤`;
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
    ctx.fillText('⚡ 点击左侧 3 个开关（A / B / C）：琥珀发光 = 本次被唤醒重算 · 暗灰 💤 = 休眠跳过零开销！', 18, 24);

    // Draw edges
    for (const n of nodes) {
      for (const d of n.deps) {
        const src = nodes[d];
        const active = n.flash > 0.05 && src.flash > 0.05;
        ctx.strokeStyle = active
          ? (mode === 'dirty' ? '#facc15' : '#f87171')
          : 'rgba(148,163,184,0.22)';
        ctx.lineWidth = active ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(src.x + 36, src.y);
        ctx.bezierCurveTo((src.x + n.x) / 2, src.y, (src.x + n.x) / 2, n.y, n.x - 42, n.y);
        ctx.stroke();
      }
    }

    // Draw nodes
    for (const n of nodes) {
      const lit = n.flash > 0.05;
      const litCol = mode === 'dirty' ? '#facc15' : '#f87171';
      ctx.save();
      if (lit) {
        ctx.shadowColor = litCol;
        ctx.shadowBlur = 16 * n.flash;
      }

      if (n.input) {
        ctx.fillStyle = n.val ? '#065f46' : '#1e293b';
        ctx.beginPath(); ctx.arc(n.x, n.y, 32, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = n.val ? '#34d399' : '#64748b';
        ctx.stroke();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        ctx.fillText(n.name, n.x, n.y - 4);
        ctx.fillStyle = n.val ? '#6ee7b7' : '#94a3b8';
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillText(n.val ? 'ON (1)' : 'OFF (0)', n.x, n.y + 14);
      } else {
        ctx.fillStyle = lit ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.82)';
        drawRoundedRect(n.x - 42, n.y - 24, 84, 48, 9);
        ctx.fill();
        ctx.lineWidth = lit ? 2.4 : 1.2;
        ctx.strokeStyle = lit ? litCol : 'rgba(100,116,139,0.32)';
        ctx.stroke();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = lit ? '#f8fafc' : '#94a3b8';
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        ctx.fillText(n.name, n.x, n.y - 4);
        ctx.fillStyle = lit ? litCol : '#64748b';
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillText(lit ? `=${n.val} ⚡` : `=${n.val} 💤`, n.x, n.y + 15);
      }
      ctx.textAlign = 'left';
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    for (const n of nodes) n.flash = Math.max(0, n.flash - dt * 0.9);
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    for (let i = 0; i < 3; i++) {
      if (Math.hypot(mx - nodes[i].x, my - nodes[i].y) <= 36) {
        toggleInput(i);
        break;
      }
    }
  });

  btnDirty.addEventListener('click', () => {
    mode = 'dirty'; btnDirty.classList.add('active-good'); btnBrute.classList.remove('active-good');
    toggleInput(2);
  });
  btnBrute.addEventListener('click', () => {
    mode = 'brute'; btnBrute.classList.add('active-good'); btnDirty.classList.remove('active-good');
    toggleInput(2);
  });
  btnPulse.addEventListener('click', () => toggleInput(Math.floor(Math.random() * 3)));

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

  // Initial full eval then trigger branch C so user immediately sees 3/12 vs 12/12!
  evaluateGraph();
  totalEvals = 0;
  toggleInput(2);
  requestAnimationFrame(tick);
})();
