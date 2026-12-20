(() => {
  const canvas = document.getElementById('v53-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnTracery = document.getElementById('v53-mode-tracery');
  const btnMarkov = document.getElementById('v53-mode-markov');
  const btnGen = document.getElementById('v53-gen');
  const btnTheme = document.getElementById('v53-theme');
  const outEl = document.getElementById('v53-output');

  const mCombos = document.getElementById('v53-metric-combos');
  const mRules = document.getElementById('v53-metric-rules');
  const mMs = document.getElementById('v53-metric-ms');
  const mDepth = document.getElementById('v53-metric-depth');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const THEMES = [
    {
      name: '奇幻文物',
      grammar: {
        adj: ['微微发烫的', '布满苔藓的', '永不生锈的', '略带鱼腥味的', '半透明的', '刻满涂鸦的'],
        item: ['黄铜怀表', '断刃匕首', '琉璃酒杯', '白银钥匙', '机械罗盘', '青铜面具'],
        owner: ['失眠的炼金师', '逃税的公爵', '迷路的勇者', '退休的恶龙', '话痨吟游诗人'],
        place: ['沉没酒馆', '钟楼阁楼', '火山当铺', '迷雾港口', '矮人仓库'],
        twist: ['靠近谎言时会剧烈震动', '背面刻着七天无理由退货', '每到午夜会轻声唱摇篮曲', '拿久了让人特别想吃烤肉', '实际上是前任魔王的饭票']
      },
      markovNodes: [
        { id: 0, text: '古老的', x: 90, y: 120, next: [[1, 0.5], [2, 0.5]] },
        { id: 1, text: '深海', x: 225, y: 80, next: [[3, 0.6], [4, 0.4]] },
        { id: 2, text: '星界', x: 225, y: 185, next: [[3, 0.3], [4, 0.7]] },
        { id: 3, text: '低语者', x: 385, y: 85, next: [[5, 0.55], [6, 0.45]] },
        { id: 4, text: '守望灯塔', x: 385, y: 195, next: [[5, 0.4], [6, 0.6]] },
        { id: 5, text: '在潮汐中', x: 535, y: 100, next: [[7, 0.5], [8, 0.5]] },
        { id: 6, text: '于梦境边缘', x: 535, y: 205, next: [[7, 0.35], [8, 0.65]] },
        { id: 7, text: '悄然苏醒。', x: 645, y: 105, next: [] },
        { id: 8, text: '吞噬了时间。', x: 645, y: 205, next: [] }
      ]
    },
    {
      name: '克苏鲁怪谈',
      grammar: {
        adj: ['潮湿冰冷的', '不断渗墨的', '非欧几何的', '长满藤壶的', '低声呜咽的', '泛着磷光的'],
        item: ['羊皮日记', '黑曜石雕像', '旧船长日志', '畸形怀表', '银质哨子', '无名油画'],
        owner: ['发疯的天文学家', '失踪的灯塔守夜人', '港口古董商', '阿卡姆图书管理员', '深海捕鲸船长'],
        place: ['雾中疗养院', '废弃天文台', '暴雨礁石滩', '地下档案馆', '百年老钟楼'],
        twist: ['翻到最后一页会多出你的名字', '在镜子里能看见它在缓缓眨眼', '每逢满月重量会莫名翻倍', '闻起来有浓烈的深海臭氧味', '页脚写着“千万别抬头看月亮”']
      },
      markovNodes: [
        { id: 0, text: '暴雨夜', x: 90, y: 120, next: [[1, 0.55], [2, 0.45]] },
        { id: 1, text: '灯塔下方', x: 225, y: 80, next: [[3, 0.65], [4, 0.35]] },
        { id: 2, text: '地下档案室', x: 225, y: 185, next: [[3, 0.35], [4, 0.65]] },
        { id: 3, text: '不可名状之影', x: 385, y: 85, next: [[5, 0.5], [6, 0.5]] },
        { id: 4, text: '潮湿的脚步声', x: 385, y: 195, next: [[5, 0.45], [6, 0.55]] },
        { id: 5, text: '敲响了', x: 535, y: 100, next: [[7, 0.55], [8, 0.45]] },
        { id: 6, text: '凝视着', x: 535, y: 205, next: [[7, 0.3], [8, 0.7]] },
        { id: 7, text: '紧锁的铁门。', x: 645, y: 105, next: [] },
        { id: 8, text: '你的理智防线。', x: 645, y: 205, next: [] }
      ]
    }
  ];

  let mode = 'tracery'; // 'tracery' | 'markov'
  let themeIdx = 0;
  let animProg = 0;
  let traceryResult = null;
  let markovPath = [];
  let sparks = [];

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function generate() {
    const t0 = performance.now();
    const th = THEMES[themeIdx];
    animProg = 0;
    sparks = [];

    if (mode === 'tracery') {
      const g = th.grammar;
      const adj = pick(g.adj);
      const item = pick(g.item);
      const owner = pick(g.owner);
      const place = pick(g.place);
      const twist = pick(g.twist);
      traceryResult = { adj, item, owner, place, twist };
      const full = `这是一件<strong>${adj}${item}</strong>，曾属于<strong>${owner}</strong>，遗落在<strong>${place}</strong>——据传它<em>${twist}</em>。`;
      outEl.innerHTML = full;

      const combos = g.adj.length * g.item.length * g.owner.length * g.place.length * g.twist.length;
      mCombos.textContent = `${combos.toLocaleString()} 种`;
      mRules.textContent = `仅用 5 组小词库即组合爆炸！`;
      mDepth.textContent = `文法树展开深度：3 层`;
    } else {
      const nodes = th.markovNodes;
      let cur = 0;
      markovPath = [0];
      while (nodes[cur].next.length > 0) {
        const r = Math.random();
        let acc = 0;
        let chosen = nodes[cur].next[0][0];
        for (const [nid, p] of nodes[cur].next) {
          acc += p;
          if (r <= acc) { chosen = nid; break; }
        }
        cur = chosen;
        markovPath.push(cur);
      }
      const sentence = markovPath.map(id => nodes[id].text).join('');
      outEl.innerHTML = `🔗 马尔可夫随机游走结果：<br><strong>“${sentence}”</strong>`;
      mCombos.textContent = `16 条路径`;
      mRules.textContent = `每个词只依赖前一个词的概率！`;
      mDepth.textContent = `状态跳转步数：${markovPath.length - 1} 步`;
    }
    const dtMs = Math.max(0.02, performance.now() - t0);
    mMs.textContent = `${dtMs.toFixed(2)} ms`;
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

  function drawTracery() {
    if (!traceryResult) return;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🌳 Tracery 上下文无关文法展开树（自上而下逐层把 #符号# 替换为具体短语）', 18, 24);

    // Layer 0: Root
    const root = { x: 360, y: 66, w: 320, h: 36, text: '#origin# → #文物# + #身世# + #怪谈#' };
    // Layer 1: Non-terminals
    const slots = [
      { key: '#修饰#', val: traceryResult.adj, x: 84, col: '#38bdf8' },
      { key: '#器物#', val: traceryResult.item, x: 214, col: '#34d399' },
      { key: '#旧主#', val: traceryResult.owner, x: 360, col: '#c084fc' },
      { key: '#遗落地#', val: traceryResult.place, x: 498, col: '#fb923c' },
      { key: '#反转诅咒#', val: traceryResult.twist, x: 630, col: '#facc15' }
    ];

    // Draw edges Root -> Layer 1 -> Layer 2
    slots.forEach((s, idx) => {
      const reveal1 = Math.max(0, Math.min(1, (animProg - idx * 0.08) * 3));
      const reveal2 = Math.max(0, Math.min(1, (animProg - 0.35 - idx * 0.1) * 3));

      // Root to non-terminal
      ctx.strokeStyle = reveal1 > 0 ? s.col : 'rgba(148,163,184,0.2)';
      ctx.lineWidth = reveal1 > 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(root.x, root.y + root.h / 2);
      ctx.bezierCurveTo(root.x, 120, s.x, 115, s.x, 148);
      ctx.stroke();

      // Non-terminal box
      ctx.fillStyle = reveal1 > 0.5 ? 'rgba(30,41,59,0.95)' : 'rgba(15,23,42,0.8)';
      drawRoundedRect(s.x - 46, 148, 92, 34, 8);
      ctx.fill();
      ctx.strokeStyle = reveal1 > 0.5 ? s.col : 'rgba(148,163,184,0.25)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = reveal1 > 0.5 ? s.col : '#94a3b8';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(s.key, s.x, 169);

      // Edge down to terminal phrase
      if (reveal2 > 0) {
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(s.x, 182);
        ctx.lineTo(s.x, 182 + 54 * reveal2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Terminal leaf pill
        ctx.save();
        ctx.globalAlpha = reveal2;
        ctx.shadowColor = s.col;
        ctx.shadowBlur = 12 * reveal2;
        const bw = idx === 4 ? 156 : 112;
        const bx = Math.min(W - bw - 10, Math.max(10, s.x - bw / 2));
        ctx.fillStyle = 'rgba(15,23,42,0.95)';
        drawRoundedRect(bx, 236, bw, 46, 9);
        ctx.fill();
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = reveal2;
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11.5px system-ui, sans-serif';
        if (s.val.length > 8) {
          ctx.fillText(s.val.slice(0, 8), bx + bw / 2, 255);
          ctx.fillText(s.val.slice(8), bx + bw / 2, 272);
        } else {
          ctx.fillText(s.val, bx + bw / 2, 263);
        }
        ctx.restore();
      }
    });

    // Root box on top
    ctx.fillStyle = '#1e293b';
    drawRoundedRect(root.x - root.w / 2, root.y - root.h / 2, root.w, root.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(root.text, root.x, root.y + 4);

    // Bottom assembled sentence banner
    const bannerAlpha = Math.max(0, Math.min(1, (animProg - 0.78) * 4));
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * bannerAlpha;
    ctx.fillStyle = 'rgba(30,41,59,0.92)';
    drawRoundedRect(20, 314, W - 40, 82, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('✨ 叶子节点拼接成最终完整文物传说：', 36, 338);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13.5px system-ui, sans-serif';
    const line1 = `「${traceryResult.adj}${traceryResult.item}」曾属于${traceryResult.owner}，遗落在${traceryResult.place}——`;
    const line2 = `据传它${traceryResult.twist}。`;
    ctx.fillText(line1, 36, 362);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(line2, 36, 384);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawMarkov() {
    const th = THEMES[themeIdx];
    const nodes = th.markovNodes;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText('🔗 马尔可夫链转移图（边上数字 = 状态转移概率，光球按概率一步步跳转续写！）', 18, 24);

    const activeSteps = Math.floor(animProg * (markovPath.length - 1));
    const subT = (animProg * (markovPath.length - 1)) - activeSteps;

    // Draw all edges with probability labels
    for (const n of nodes) {
      for (const [tid, prob] of n.next) {
        const target = nodes[tid];
        let onPath = false;
        for (let k = 0; k < Math.min(activeSteps + 1, markovPath.length - 1); k++) {
          if (markovPath[k] === n.id && markovPath[k + 1] === tid) { onPath = true; break; }
        }
        ctx.strokeStyle = onPath ? '#facc15' : 'rgba(148,163,184,0.28)';
        ctx.lineWidth = onPath ? 3 : 1.4;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();

        // Probability label at midpoint
        const mx = (n.x + target.x) / 2;
        const my = (n.y + target.y) / 2 - 5;
        ctx.fillStyle = onPath ? '#fde047' : '#64748b';
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(prob * 100)}%`, mx, my);
      }
    }

    // Draw nodes
    const visitedSet = new Set(markovPath.slice(0, activeSteps + 1));
    if (animProg >= 0.99) visitedSet.add(markovPath[markovPath.length - 1]);

    for (const n of nodes) {
      const vis = visitedSet.has(n.id);
      ctx.save();
      if (vis) {
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 14;
      }
      const bw = Math.max(76, n.text.length * 14 + 18);
      ctx.fillStyle = vis ? '#064e3b' : '#1e293b';
      drawRoundedRect(n.x - bw / 2, n.y - 18, bw, 36, 18);
      ctx.fill();
      ctx.strokeStyle = vis ? '#34d399' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = vis ? 2.2 : 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = vis ? '#ecfdf5' : '#cbd5e1';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.text, n.x, n.y + 4);
    }

    // Moving walker orb
    if (markovPath.length > 1 && animProg < 1) {
      const a = nodes[markovPath[activeSteps]];
      const b = nodes[markovPath[Math.min(markovPath.length - 1, activeSteps + 1)]];
      const ox = a.x + (b.x - a.x) * subT;
      const oy = a.y + (b.y - a.y) * subT;
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(ox, oy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bottom assembled Markov sentence
    ctx.fillStyle = 'rgba(30,41,59,0.92)';
    drawRoundedRect(20, 286, W - 40, 102, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52,211,153,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🔗 沿概率链跳转拼接出的实时语段：', 36, 314);

    const shown = markovPath.slice(0, animProg >= 0.99 ? markovPath.length : activeSteps + 1).map(id => nodes[id].text).join(' → ');
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(shown, 36, 348);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.fillText('提示：马尔可夫链没有全局语法树，只记“当前词 → 下一个词的转移概率”，极适合随机起名与怪谈续写！', 36, 374);
  }

  function render() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    if (mode === 'tracery') drawTracery();
    else drawMarkov();
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (animProg < 1) animProg = Math.min(1, animProg + dt * 0.85);
    render();
    requestAnimationFrame(tick);
  }

  btnTracery.addEventListener('click', () => {
    mode = 'tracery';
    btnTracery.classList.add('active-good');
    btnMarkov.classList.remove('active-good');
    generate();
  });
  btnMarkov.addEventListener('click', () => {
    mode = 'markov';
    btnMarkov.classList.add('active-good');
    btnTracery.classList.remove('active-good');
    generate();
  });
  btnGen.addEventListener('click', generate);
  btnTheme.addEventListener('click', () => {
    themeIdx = (themeIdx + 1) % THEMES.length;
    btnTheme.textContent = `🎭 切换风格：${THEMES[themeIdx].name}`;
    generate();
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

  generate();
  requestAnimationFrame(tick);
})();
