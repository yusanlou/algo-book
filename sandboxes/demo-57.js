(() => {
  const canvas = document.getElementById('v57-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnStep = document.getElementById('v57-step');
  const btnAuto = document.getElementById('v57-auto');
  const btnCycle = document.getElementById('v57-cycle');
  const btnReset = document.getElementById('v57-reset');

  const boxState = document.getElementById('v57-box-state');
  const mState = document.getElementById('v57-metric-state');
  const mProg = document.getElementById('v57-metric-prog');
  const mQueue = document.getElementById('v57-metric-queue');
  const mLayer = document.getElementById('v57-metric-layer');
  const orderEl = document.getElementById('v57-order');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const NODES = [
    { id: 0, name: '🪵 伐木', x: 96, y: 112 },
    { id: 1, name: '⛏️ 采矿', x: 96, y: 268 },
    { id: 2, name: '🔥 熔炉', x: 248, y: 190 },
    { id: 3, name: '⚙️ 齿轮', x: 400, y: 100 },
    { id: 4, name: '⚡ 铜线', x: 400, y: 278 },
    { id: 5, name: '🧪 化学', x: 248, y: 318 },
    { id: 6, name: '🖥️ 电路', x: 544, y: 190 },
    { id: 7, name: '🔋 电池', x: 544, y: 318 },
    { id: 8, name: '🚀 火箭', x: 652, y: 245 }
  ];

  const BASE_EDGES = [
    [0, 2], [1, 2], [1, 5],
    [2, 3], [2, 4], [5, 4],
    [3, 6], [4, 6], [5, 7],
    [6, 8], [7, 8]
  ];
  // Optional cycle edge: Rocket (8) -> Furnace (2), creating deadlock cycle 2->3->6->8->2!
  const CYCLE_EDGE = [8, 2];

  let hasCycle = false;
  let inDeg = [];
  let done = [];
  let order = [];
  let layer = 0;
  let deadlock = false;
  let autoPlay = false;
  let autoTimer = 0;
  let pulse = 0;

  function currentEdges() {
    return hasCycle ? BASE_EDGES.concat([CYCLE_EDGE]) : BASE_EDGES;
  }

  function resetGraph() {
    inDeg = new Array(NODES.length).fill(0);
    for (const [, v] of currentEdges()) inDeg[v]++;
    done = new Array(NODES.length).fill(false);
    order = [];
    layer = 0;
    deadlock = false;
    autoPlay = false;
    updateUI();
  }

  function stepLayer() {
    if (order.length >= NODES.length || deadlock) {
      autoPlay = false;
      return;
    }
    const ready = [];
    for (let i = 0; i < NODES.length; i++) {
      if (!done[i] && inDeg[i] === 0) ready.push(i);
    }
    if (ready.length === 0) {
      deadlock = true;
      autoPlay = false;
      pulse = 1.0;
      updateUI();
      return;
    }
    layer++;
    for (const u of ready) {
      done[u] = true;
      order.push(u);
      for (const [a, b] of currentEdges()) {
        if (a === u) inDeg[b]--;
      }
    }
    // Check immediately if remaining nodes are now deadlocked
    const nextReady = NODES.filter((_, i) => !done[i] && inDeg[i] === 0);
    if (order.length < NODES.length && nextReady.length === 0) {
      deadlock = true;
      autoPlay = false;
    }
    pulse = 1.0;
    updateUI();
  }

  function updateUI() {
    const readyCount = NODES.filter((_, i) => !done[i] && inDeg[i] === 0).length;
    mProg.textContent = `已排序：${order.length} / ${NODES.length} 节点`;
    mQueue.textContent = `${readyCount} 个`;
    mLayer.textContent = `当前剥离层级：第 ${layer} 层`;

    if (deadlock) {
      boxState.className = 'metric-box bad';
      mState.textContent = '❌ 死锁循环拦截！';
      orderEl.innerHTML = `<span style="color:#c93b3b;font-weight:700;">⚠️ 检测到循环依赖死锁！剩余 ${NODES.length - order.length} 个科技入度永远 > 0，无法解锁！</span>`;
    } else if (order.length === NODES.length) {
      boxState.className = 'metric-box good';
      mState.textContent = '✅ 排序完美完成';
      orderEl.textContent = order.map(id => NODES[id].name).join(' → ');
    } else {
      boxState.className = 'metric-box good';
      mState.textContent = hasCycle ? '⚠️ 已埋入死锁环' : '无环合法 DAG';
      orderEl.textContent = order.length
        ? order.map(id => NODES[id].name).join(' → ')
        : '点击“▶ 剥掉下一层”开始拓扑排序…';
    }
  }

  function drawArrow(x1, y1, x2, y2, color, width, curved) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    let ex = x2, ey = y2, angle = 0;

    if (curved) {
      const cx = (x1 + x2) / 2;
      const cy = 28;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 18);
      ctx.quadraticCurveTo(cx, cy, x2, y2 - 22);
      ctx.stroke();
      angle = Math.atan2((y2 - 22) - cy, x2 - cx);
      ex = x2; ey = y2 - 22;
    } else {
      const dx = x2 - x1, dy = y2 - y1;
      const d = Math.hypot(dx, dy) || 1;
      const sx = x1 + (dx / d) * 34;
      const sy = y1 + (dy / d) * 20;
      ex = x2 - (dx / d) * 36;
      ey = y2 - (dy / d) * 22;
      angle = Math.atan2(ey - sy, ex - sx);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    // Arrowhead
    const head = 8;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - head * Math.cos(angle - 0.42), ey - head * Math.sin(angle - 0.42));
    ctx.lineTo(ex - head * Math.cos(angle + 0.42), ey - head * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fill();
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
    ctx.fillText('科技树依赖 DAG（绿框 = 入度 0 可立即解锁 · 灰框 = 已排完 · 红框 = 死锁循环！）', 18, 24);

    // Draw edges
    const edges = currentEdges();
    edges.forEach(([u, v], idx) => {
      const isCycleEdge = hasCycle && idx === edges.length - 1;
      const a = NODES[u], b = NODES[v];
      let col = 'rgba(148,163,184,0.35)';
      let width = 1.8;
      if (isCycleEdge) {
        col = '#f87171';
        width = 2.8;
      } else if (done[u]) {
        col = 'rgba(52,211,153,0.3)';
        width = 1.4;
      } else if (deadlock && !done[u] && !done[v]) {
        col = 'rgba(248,113,113,0.75)';
        width = 2.2;
      }
      drawArrow(a.x, a.y, b.x, b.y, col, width, isCycleEdge);
    });

    if (hasCycle) {
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💣 非法回边：火箭 → 熔炉（死锁环！）', 450, 52);
      ctx.textAlign = 'left';
    }

    // Draw nodes
    NODES.forEach((n, i) => {
      const isDone = done[i];
      const isReady = !isDone && inDeg[i] === 0;
      const isStuck = deadlock && !isDone;

      ctx.save();
      if (isReady) {
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 14;
      } else if (isStuck) {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = isDone ? 'rgba(30,41,59,0.55)' : (isReady ? '#064e3b' : (isStuck ? '#450a0a' : '#1e293b'));
      drawRoundedRect(n.x - 38, n.y - 20, 76, 40, 10);
      ctx.fill();
      ctx.lineWidth = isReady || isStuck ? 2.4 : 1.4;
      ctx.strokeStyle = isDone ? 'rgba(52,211,153,0.4)' : (isReady ? '#34d399' : (isStuck ? '#f87171' : 'rgba(148,163,184,0.35)'));
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isDone ? '#64748b' : '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.name, n.x, n.y + 4);

      // In-degree badge at top-right corner
      const bx = n.x + 34, by = n.y - 18;
      ctx.fillStyle = isDone ? '#10b981' : (isReady ? '#22c55e' : (isStuck ? '#ef4444' : '#334155'));
      ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(isDone ? '✓' : String(inDeg[i]), bx, by + 3.5);
    });
    ctx.textAlign = 'left';

    // Bottom sorted sequence bar
    ctx.fillStyle = 'rgba(30,41,59,0.85)';
    drawRoundedRect(18, 358, W - 36, 46, 8);
    ctx.fill();
    ctx.strokeStyle = deadlock ? '#f87171' : 'rgba(52,211,153,0.4)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = deadlock ? '#fca5a5' : '#6ee7b7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    if (deadlock) {
      ctx.fillText('❌ Kahn 算法中止：剩余节点入度全部 ≥ 1，100% 存在死锁环！', 32, 386);
    } else if (order.length === 0) {
      ctx.fillText('📥 队列就绪：🪵 伐木、⛏️ 采矿 入度为 0，点击“▶ 剥掉下一层”开始排序！', 32, 386);
    } else {
      ctx.fillText(`✅ 拓扑序列：${order.map(id => NODES[id].name).join(' → ')}`, 32, 386);
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    pulse = Math.max(0, pulse - dt * 3);

    if (autoPlay) {
      autoTimer += dt;
      if (autoTimer >= 0.55) {
        autoTimer = 0;
        stepLayer();
      }
    }
    render();
    requestAnimationFrame(tick);
  }

  btnStep.addEventListener('click', () => { autoPlay = false; stepLayer(); });
  btnAuto.addEventListener('click', () => {
    if (order.length >= NODES.length || deadlock) resetGraph();
    autoPlay = true;
    autoTimer = 0.5;
  });
  btnCycle.addEventListener('click', () => {
    hasCycle = !hasCycle;
    btnCycle.classList.toggle('btn-action', hasCycle);
    btnCycle.textContent = hasCycle ? '✅ 移除死锁循环边' : '💣 注入死锁循环边！';
    resetGraph();
  });
  btnReset.addEventListener('click', () => {
    hasCycle = false;
    btnCycle.classList.remove('btn-action');
    btnCycle.textContent = '💣 注入死锁循环边！';
    resetGraph();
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

  resetGraph();
  requestAnimationFrame(tick);
})();
