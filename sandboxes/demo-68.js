(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v68-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const degreeBtn = get('v68-mode-deg'), rankBtn = get('v68-mode-pr');
  const cutBtn = get('v68-cut'), resetBtn = get('v68-reset');
  const slider = get('v68-slider-damp'), damping = get('v68-val-damp');
  const box = get('v68-box-boss'), boss = get('v68-metric-boss');
  const score = get('v68-metric-score'), puppet = get('v68-metric-puppet');
  const puppetRank = get('v68-metric-ppr'), board = get('v68-rank');
  const W = 720, H = 420, scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.scale(canvas.width / W, canvas.height / H);
  const gold = '#ffcf61', red = '#ff6474', jade = '#65e5c2';
  const blue = '#89bcff', gray = '#a0afc5', ink = '#101927';
  const percent = n => (n * 100).toFixed(1) + '%';

  // Each list names the recipients of this person's tribute.
  const nodes = [
    ['傀儡镇长', '🎭', 186, 207, red, [2]],
    ['青龙堂主', '🐉', 466, 80, jade, [4]],
    ['黑水船王', '⚓', 466, 207, jade, [4]],
    ['钱庄掌柜', '🧮', 466, 336, jade, [4]],
    ['茶馆老板', '🍵', 630, 207, jade, []],
    ['巡街副手', '🗡️', 308, 80, blue, [1, 2]],
    ['漕运副手', '📜', 308, 336, blue, [2, 3]],
    ['阿六', '六', 172, 67, gray, [0]],
    ['刀仔', '刀', 82, 89, gray, [0]],
    ['石头', '石', 42, 162, gray, [0]],
    ['阿虎', '虎', 42, 251, gray, [0]],
    ['瘦猴', '猴', 82, 325, gray, [0]],
    ['老九', '九', 172, 346, gray, [0]]
  ].map(([name, icon, x, y, color, targets]) => ({
    name, icon, x, y, color, targets, radius: 14, halo: 0
  }));
  const edges = nodes.flatMap(a => a.targets.map(i => ({ a, b: nodes[i], cut: false })));
  const mayor = nodes[0], N = nodes.length;
  let useRank = true, cutting = false, hover = null;
  let time = 0, previous = 0, frame = 0;

  function calculate(d) {
    for (const n of nodes) {
      n.degree = n.out = 0;
      n.pr = 1 / N;
    }
    const active = edges.filter(e => !e.cut);
    for (const { a, b } of active) {
      a.out++;
      b.degree++;
    }
    for (let round = 0; round < 500; round++) {
      // Redistribute dangling mass uniformly, including after the last link is cut.
      let dangling = 0;
      for (const n of nodes) if (!n.out) dangling += n.pr;
      for (const n of nodes) n.next = (1 - d + d * dangling) / N;
      for (const { a, b } of active) b.next += d * a.pr / a.out;
      let delta = 0;
      for (const n of nodes) {
        delta += Math.abs(n.next - n.pr);
        n.pr = n.next;
      }
      if (delta < 1e-12) break;
    }
  }

  function update() {
    const d = Number(slider.value);
    damping.textContent = d.toFixed(2);
    calculate(d);
    for (const n of nodes) n.value = useRank ? n.pr : n.degree;
    const order = [...nodes].sort((a, b) => b.value - a.value);
    const top = order[0], low = order[N - 1].value;
    const spread = top.value - low;
    const format = n => useRank ? percent(n.pr) : n.degree + ' 人';
    for (const n of nodes) {
      n.leader = spread > 1e-10 && top.value - n.value < 1e-10;
      n.target = 14 + (spread > 1e-10 ? 24 * Math.sqrt((n.value - low) / spread) : 0);
    }
    const tied = order.filter(n => n.leader).length;
    boss.textContent = tied === 0 ? '全员并列' : tied > 1 ? tied + ' 人并列第一' : top.icon + ' ' + top.name;
    score.textContent = (useRank ? 'PageRank 权重：' : '直接听命：') + format(top);
    puppet.textContent = '傀儡镇长 (' + mayor.degree + '小弟)';
    puppetRank.textContent = '真实权力占比：' + percent(mayor.pr);
    box.classList.toggle('good', useRank);
    box.classList.toggle('bad', !useRank);
    board.textContent = useRank ? '全城权力占比 · TOP 5' : '直接听命人数 · TOP 5';
    let place = 1;
    order.slice(0, 5).forEach((n, i) => {
      if (i && order[i - 1].value - n.value > 1e-10) place = i + 1;
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;padding-top:3px';
      if (n.leader) row.style.fontWeight = 'bold';
      const amount = document.createElement('span');
      amount.textContent = format(n);
      row.textContent = '#' + place + '  ' + n.icon + ' ' + n.name;
      row.appendChild(amount);
      board.appendChild(row);
    });
    for (const [btn, on] of [[degreeBtn, !useRank], [rankBtn, useRank], [cutBtn, cutting]]) {
      btn.classList.toggle(btn === rankBtn ? 'active-good' : 'active-bad', on);
      btn.setAttribute('aria-pressed', String(on));
    }
    canvas.style.cursor = cutting ? 'crosshair' : 'default';
    draw();
  }

  function disk(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(str, x, y, size, color, align = 'center') {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // Use the same clipped segment for drawing and picking, even while pins grow.
  function segment({ a, b }) {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const start = a.radius + 3;
    return {
      x: a.x + dx * start, y: a.y + dy * start, dx, dy, angle,
      length: Math.hypot(b.x - a.x, b.y - a.y) - start - b.radius - 3
    };
  }

  function drawEdge(e, index) {
    const { x, y, angle, length } = segment(e);
    const color = e.cut ? red : e === hover ? '#fff' : e.b === mayor ? '#dc7880' : jade;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = e === hover ? 3 : 1.5;
    ctx.globalAlpha = e === hover ? 1 : 0.64;
    if (e.cut) ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length - 7, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(length, 0);
    ctx.lineTo(length - 10, -4);
    ctx.lineTo(length - 10, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (e.cut) {
      ctx.translate(length / 2, 0);
      ctx.rotate(-angle);
      disk(0, 0, 10, '#391e2a');
      label('✕', 0, 0, 15, red);
    } else {
      const progress = (time * 0.62 + index * 0.37) % 1;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      disk(progress * (length - 8), 0, 2.4, '#fff3ca');
    }
    ctx.restore();
  }

  function drawPin(n) {
    const { x, y, radius: r, halo } = n;
    ctx.save();
    ctx.translate(x, y);
    if (halo > 0.01) {
      ctx.globalAlpha = halo;
      const outer = r + 29 + Math.sin(time * 3) * 3;
      const glow = ctx.createRadialGradient(0, 0, r, 0, 0, outer);
      glow.addColorStop(0, '#ffc34599');
      glow.addColorStop(1, '#ffc34500');
      disk(0, 0, outer, glow);
      label('👑', 0, -r - 13, 22, gold);
      ctx.globalAlpha = 1;
    }
    disk(0, 0, r, n.color);
    ctx.globalAlpha = halo;
    disk(0, 0, r, gold);
    ctx.globalAlpha = 1;
    disk(0, 0, r - 2, ink);
    disk(0, 0, r - 4, n.color + '25');
    label(n.icon, 0, 0, Math.round(r * 0.72 + 4), '#eef5ff');
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#233042';
    for (let x = 10; x < W; x += 16)
      for (let y = 10; y < H; y += 16) ctx.fillRect(x, y, 1.5, 1.5);
    label('卷宗 068   /   地下人脉', 18, 19, 12, gray, 'left');
    label(cutting ? '斩断模式  ·  点击断线可恢复' : useRank ? '权力追踪  /  PageRank' : '入度调查  /  直接听命人数',
      702, 19, 12, cutting ? red : jade, 'right');
    edges.forEach(drawEdge);
    nodes.forEach(drawPin);
    for (const n of nodes) {
      // Keep captions off the vertical strings above and below the mayor.
      const side = n === mayor || n === nodes[7];
      const x = n.x + (side ? n.radius + 40 : 0);
      const y = n.y + (side ? 18 : n.radius + 13);
      const value = useRank ? percent(n.pr) : n.degree + '人';
      const text = n.name + ' ' + value;
      const width = n.name.length * 12 + 52;
      ctx.fillStyle = '#0b1321';
      ctx.fillRect(x - width / 2, y - 9, width, 18);
      label(text, x, y, 12, n.leader ? gold : '#d4dfef');
    }
    label('街头混混', 69, 399, 12, gray);
    label('副手', 308, 399, 12, blue);
    label('三大帮派', 466, 399, 12, jade);
    label('进贡方向  →', 636, 399, 12, gray);
  }

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;
    let nearest = null, distance = 12;
    for (const e of edges) {
      const s = segment(e);
      const u = x - s.x, v = y - s.y;
      const t = Math.max(0, Math.min(s.length, u * s.dx + v * s.dy));
      const gap = Math.hypot(u - t * s.dx, v - t * s.dy);
      if (gap < distance) {
        nearest = e;
        distance = gap;
      }
    }
    return nearest;
  }

  canvas.addEventListener('pointermove', event => {
    hover = cutting ? pick(event) : null;
    canvas.style.cursor = hover ? 'pointer' : cutting ? 'crosshair' : 'default';
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('click', event => {
    if (!cutting) return;
    const edge = pick(event);
    if (edge) {
      edge.cut = !edge.cut;
      update();
    }
  });
  degreeBtn.addEventListener('click', () => { useRank = false; update(); });
  rankBtn.addEventListener('click', () => { useRank = true; update(); });
  cutBtn.addEventListener('click', () => {
    cutting = !cutting;
    hover = null;
    update();
  });
  slider.addEventListener('input', update);
  resetBtn.addEventListener('click', () => {
    for (const e of edges) e.cut = false;
    slider.value = '0.85';
    useRank = true;
    cutting = false;
    hover = null;
    update();
  });

  function tick(now) {
    const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    time += dt;
    const blend = 1 - Math.exp(-7 * dt);
    for (const n of nodes) {
      n.radius += (n.target - n.radius) * blend;
      n.halo += (Number(n.leader) - n.halo) * blend;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }

  update();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) frame = requestAnimationFrame(tick);
      if (!entry.isIntersecting) {
        cancelAnimationFrame(frame);
        previous = frame = 0;
      }
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
