(() => {
  const byId = id => document.getElementById(id);
  const canvas = byId('v114-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const silo = byId('v114-pre-silo');
  const bridge = byId('v114-pre-bridge');
  const sim = byId('v114-sim');
  const box = byId('v114-box-syn');
  const combos = byId('v114-metric-combos');
  const loops = byId('v114-metric-loops');
  const bridges = byId('v114-metric-bridges');
  const card = byId('v114-metric-card');
  const detail = byId('v114-card-detail');
  const W = 720, H = 420;
  const tags = ['燃烧', '剧毒', '弃牌', '叠甲', '抽牌'];
  const colors = ['#ff936d', '#91e176', '#cd9aff', '#69caff', '#ffda68'];
  const triggers = ['敌人受到燃烧伤害', '敌人中毒', '你弃牌', '你获得护甲', '你抽牌'];
  const effects = ['施加 2 层燃烧', '叠加 3 层剧毒', '弃掉 1 张牌', '获得 4 点护甲', '抽 1 张牌'];
  const names = [
    '薪火', '余烬毒雾', '焚卷', '熔岩甲', '火花灵感',
    '毒焰', '蚀骨', '毒血换牌', '蛇鳞', '炼毒笔记',
    '弃焰焚城', '废液', '断舍离', '纸盾', '换手',
    '反击焰', '毒刺甲', '卸甲', '铁壁', '战术储备',
    '引燃', '毒墨', '洗牌', '书页甲', '博览'
  ];
  const cards = names.map((name, id) => {
    const a = Math.floor(id / 5), b = id % 5;
    return { id, name, a, b, x: 53 + b * 58, y: 81 + a * 56 };
  });
  const base = cards.filter(c => c.a === c.b);
  const cross = cards.filter(c => c.a !== c.b);
  const nodes = [[535, 89], [654, 177], [610, 315], [460, 315], [416, 177]];
  const golden = [1, 7, 10, 13, 19, 22, 15];
  let equipped, links, counts, multiplier, dps;
  let selected = null, hover = null;

  function describe() {
    const c = hover || selected;
    if (!c) {
      card.textContent = '悬停查看卡面，点击装卸';
      detail.textContent = '每行是触发条件，每列是效果。沿箭头接回起点就能形成闭环。对角线是基础卡，也可点击右侧节点装卸。';
      return;
    }
    const { a, b, name, id } = c;
    card.textContent = name + (equipped.has(id) ? ' · 已装备' : ' · 未装备');
    detail.textContent = a === b
      ? '【' + tags[a] + '】基础卡，每秒' + effects[b] + '，提供 20 基础 DPS。'
      : '【' + tags[a] + ' → ' + tags[b] + '】每当' + triggers[a] + '时，' + effects[b] + '。';
  }

  function update() {
    links = cross.filter(c => equipped.has(c.id));
    counts = tags.map((_, i) => Number(equipped.has(i * 6)));
    const next = tags.map(() => []);
    for (const { a, b } of links) {
      next[a].push(b);
      counts[a]++;
      counts[b]++;
    }
    // Count simple directed paths. Only the lowest numbered start counts each cycle.
    let paths = 0, cycles = 0;
    function walk(start, at, seen, min) {
      for (const to of next[at]) {
        if (to === start && min === start) cycles++;
        if (seen & (1 << to)) continue;
        paths++;
        walk(start, to, seen | (1 << to), Math.min(min, to));
      }
    }
    tags.forEach((_, i) => walk(i, i, 1 << i, i));
    const pairs = counts.reduce((sum, n) => sum + n * (n - 1) / 2, 0);
    // Illustrative damage model, with finite bonuses even for feedback loops.
    multiplier = 1 + pairs * 0.05 + paths * 0.1 + cycles * 0.5;
    dps = Math.round((equipped.size - links.length) * 20 * multiplier);
    combos.textContent = (paths + cycles) + ' 套';
    combos.title = paths + ' 条不重复经过同一标签的连招 + ' + cycles + ' 个闭环';
    loops.textContent = '检测到永动闭环：' + cycles + ' 个';
    bridges.textContent = links.length + ' / ' + cross.length + ' 张';
    box.classList.toggle('good', links.length > 0);
    silo.classList.toggle('active-good', equipped.size === 5 && !links.length);
    bridge.classList.toggle('active-good', equipped.size === 12 && golden.every(id => equipped.has(id)) && base.every(c => equipped.has(c.id)));
    describe();
  }

  function preset(ids) {
    equipped = new Set([...base.map(c => c.id), ...ids]);
    selected = hover = null;
    update();
  }
  silo.addEventListener('click', () => preset([]));
  bridge.addEventListener('click', () => preset(golden));
  sim.addEventListener('click', () => {
    const pool = cross.slice(), hand = [];
    while (hand.length < 7) hand.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    preset(hand);
  });

  function hit(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    const i = nodes.findIndex(([u, v]) => Math.abs(x - u) <= 43 && Math.abs(y - v) <= 24);
    return base[i] || cards.find(c => x >= c.x && x <= c.x + 54 && y >= c.y && y <= c.y + 52) || null;
  }
  canvas.addEventListener('pointermove', e => {
    const c = hit(e);
    canvas.style.cursor = c ? 'pointer' : 'default';
    if (hover !== c) {
      hover = c;
      describe();
    }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; describe(); });
  canvas.addEventListener('click', e => {
    const c = hit(e);
    if (!c) return;
    selected = c;
    if (!equipped.delete(c.id)) equipped.add(c.id);
    update();
  });

  const white = '#f1f5ff', muted = '#9aafc8';
  function label(value, x, y, color = white, size = 13, weight = 600) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }
  function panel(x, y, w, h, fill, stroke, radius = 7) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  function link(c, time) {
    const [x, y] = nodes[c.a], [u, v] = nodes[c.b];
    const dx = u - x, dy = v - y, len = Math.hypot(dx, dy);
    const bend = equipped.has(c.b * 5 + c.a) ? 39 : 19;
    const mx = (x + u) / 2 - dy / len * bend, my = (y + v) / 2 + dx / len * bend;
    const point = t => {
      const s = 1 - t;
      return [s*s*x + 2*s*t*mx + t*t*u, s*s*y + 2*s*t*my + t*t*v];
    };
    const grad = ctx.createLinearGradient(x, y, u, v);
    grad.addColorStop(0, colors[c.a]);
    grad.addColorStop(1, colors[c.b]);
    ctx.save();
    const focus = hover || selected;
    const match = !focus || focus === c || (focus.a === focus.b && [c.a, c.b].includes(focus.a));
    ctx.globalAlpha = match ? 1 : 0.29;
    ctx.strokeStyle = grad;
    ctx.shadowColor = colors[c.b];
    ctx.shadowBlur = 7;
    ctx.lineWidth = focus === c ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, u, v);
    ctx.stroke();
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.arc(...point((time * 0.52 + c.id * 0.31) % 1), 2.6 + Math.sin(time * 6 + c.id), 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(...point(0.56));
    ctx.rotate(Math.atan2(0.44 * (my-y) + 0.56 * (v-my), 0.44 * (mx-x) + 0.56 * (u-mx)));
    ctx.fillStyle = colors[c.b];
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-5, 5);
    ctx.fill();
    ctx.restore();
  }

  function draw(time) {
    ctx.fillStyle = '#0c1423';
    ctx.fillRect(0, 0, W, H);
    panel(354, 10, 356, 400, '#111e31', '#25354d', 14);
    label('标签协同矩阵', 81, 27, white, 17);
    label('行触发  →  列收益', 273, 28, muted);
    label('流派供电网络', 435, 32, white, 17);
    label('已装备 ' + equipped.size + ' 张', 647, 33, muted);
    tags.forEach((tag, i) => {
      label(tag, 80 + i * 58, 60, colors[i]);
      label(tag, 27, 107 + i * 56, colors[i]);
    });
    const focus = hover || selected;
    for (const c of cards) {
      const { x, y, a, b } = c, on = equipped.has(c.id);
      panel(x, y, 54, 52, on ? colors[b] + '29' : '#152135',
        focus === c ? white : on ? colors[b] : '#2a3950');
      label(c.name, x + 27, y + 17, on ? white : muted, 12);
      ctx.globalAlpha = on ? 1 : 0.48;
      label(tags[a][0], x + 12, y + 36, colors[a], 12);
      label(a === b ? '◆' : '→', x + 27, y + 36, muted, 11);
      label(tags[b][0], x + 42, y + 36, colors[b], 12);
      ctx.globalAlpha = 1;
    }
    for (const c of links) if (c !== focus) link(c, time);
    if (focus && links.includes(focus)) link(focus, time);
    nodes.forEach(([x, y], i) => {
      const color = colors[i], on = equipped.has(base[i].id);
      ctx.shadowColor = color;
      ctx.shadowBlur = counts[i] >= 2 ? 10 + 5 * Math.sin(time * 4 + i) : 0;
      panel(x - 43, y - 24, 86, 48, '#142237', focus === base[i] ? white : counts[i] ? color : '#384960', 10);
      ctx.shadowBlur = 0;
      label(tags[i] + ' ×' + counts[i], x, y - 8, counts[i] ? color : muted, 15);
      label(on ? base[i].name : '基础卡未装', x, y + 11, muted, 11);
    });
    panel(365, 355, 334, 44, '#091322', '#2b4159');
    label('预计 DPS  ' + dps, 452, 377, white, 17);
    label('协同  ×' + multiplier.toFixed(2), 619, 377, '#65edd0', 17);
    label('◆ 基础卡     → 桥梁卡     亮框已装备', 176, 385, muted);
    if (hover) {
      const { a, b, name, id } = hover;
      const y = a < 2 ? 259 : 80;
      panel(381, y, 302, 68, '#060e1b', colors[b], 10);
      label(name + '   ·   点击' + (equipped.has(id) ? '卸下' : '装备'), 532, y + 20, colors[b], 14);
      label(a === b ? '每秒' + effects[b] : triggers[a] + '时，' + effects[b], 532, y + 46);
    }
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw(0);
  }
  preset(golden);
  resize();
  window.addEventListener('resize', resize);
  let frame = null;
  function tick(ms) {
    draw(ms / 1000);
    frame = requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && frame === null) frame = requestAnimationFrame(tick);
      if (!entry.isIntersecting && frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
