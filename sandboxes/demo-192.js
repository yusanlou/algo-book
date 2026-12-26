(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v192-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const buttons = {
    naive: get('v192-layout-naive'), ikea: get('v192-layout-ikea'), jam: get('v192-layout-jam')
  };
  const heatButton = get('v192-heat'), rate = get('v192-slider-rate'), label = get('v192-val-rate');
  const arpuBox = get('v192-box-arpu'), jamBox = get('v192-box-jam');
  const arpu = get('v192-metric-arpu'), exposure = get('v192-metric-exp');
  const loss = get('v192-metric-jam'), flow = get('v192-metric-flow');

  const W = 17, H = 10, N = W * H, entry = N - W, milk = W - 1, till = N - 1;
  const col = i => i % W, row = i => Math.floor(i / W);
  const X = i => 40 + col(i) * 40, Y = i => 48 + row(i) * 36;
  const cells = Array.from({ length: N }, (_, i) => i);
  const near = cells.map(i => [i - W, i + W, i - 1, i + 1].filter(j =>
    j >= 0 && j < N && Math.abs(col(i) - col(j)) <= 1));
  const displays = cells.map(i => cells.filter(j =>
    Math.abs(row(i) - row(j)) <= 1 && Math.abs(col(i) - col(j)) <= 1));
  // 有些顾客还会留意隔着一条车道的货架。
  const across = displays.map((list, i) => list.concat(
    [i - 2, i + 2].filter(j => row(j) === row(i))));
  const shelves = new Set(), heat = new Float32Array(N), crowd = new Uint16Array(N);
  const shoppers = [], pops = [], results = [];
  let toMilk, toTill, narrow, arrivals, clock = 0, warning = -1, until = 0, showHeat = true;

  // 从终点反向 BFS，所有顾客共用两张距离表。
  function distances(goal) {
    const d = new Int16Array(N).fill(-1), queue = [goal];
    d[goal] = 0;
    for (const i of queue) {
      for (const j of near[i]) {
        if (shelves.has(j) || d[j] >= 0) continue;
        d[j] = d[i] + 1;
        queue.push(j);
      }
    }
    return d;
  }

  function rebuild() {
    const a = distances(milk);
    if (a[entry] < 0 || a[till] < 0) return false;
    toMilk = a;
    toTill = distances(till);
    const blocked = (x, y) => x >= 0 && x < W && y >= 0 && y < H && shelves.has(y * W + x);
    narrow = cells.map(i => {
      const x = col(i), y = row(i);
      return (blocked(x - 1, y) && blocked(x + 1, y)) || (blocked(x, y - 1) && blocked(x, y + 1));
    });
    return true;
  }

  function next(p) {
    const d = p.bag ? toTill : toMilk;
    const options = near[p.i].filter(j => d[j] === d[p.i] - 1);
    // 同样短的路线优先走空闲车道。
    return options.reduce((a, b) => crowd[b] < crowd[a] ? b : a);
  }

  function pop(i, text, angry = false) {
    pops.push({ i, text, angry, age: 0 });
  }

  function step(p, i) {
    p.i = i;
    crowd[i]++;
    heat[i] = Math.min(20, heat[i] + 1.2);
    if (i === milk) p.bag = true;
    for (const j of p.view[i]) {
      if (!shelves.has(j) || p.seen.has(j)) continue;
      if (Math.abs(j - i) === 2 && shelves.has((i + j) / 2)) continue;
      p.seen.add(j);
      if (Math.random() < .098) {
        const amount = 12 + Math.floor(Math.random() * 14);
        p.total += amount;
        pop(i, '＋¥' + amount);
      }
    }
    if (i !== till || !p.bag) p.target = next(p);
  }

  function spawn() {
    const p = { view: Math.random() < .45 ? across : displays, bag: false, total: 10, seen: new Set(), progress: 0, steps: 0,
      speed: 4.5 + Math.random() * 1.6, stress: 0, patience: .7 + Math.random() * 1.3 };
    shoppers.push(p);
    step(p, entry);
  }

  function finish(p, index, quit) {
    if (quit) pop(p.i, '😡 弃购', true);
    if (!p.edited) {
      results.push({ paid: quit ? 0 : p.total, seen: p.seen.size });
      if (results.length > 80) results.shift();
    }
    crowd[p.i]--;
    shoppers.splice(index, 1);
  }

  function update(dt) {
    clock += dt;
    const decay = Math.pow(.96, dt / .2);
    for (const i of cells) heat[i] *= decay;
    for (let k = pops.length - 1; k >= 0; k--) {
      if ((pops[k].age += dt) > .95) pops.splice(k, 1);
    }
    arrivals += dt * [0, .6, 1.3, 2.2, 3.4, 5][rate.value];
    while (arrivals >= 1) {
      spawn();
      arrivals--;
    }
    for (let k = shoppers.length - 1; k >= 0; k--) {
      const p = shoppers[k], jam = narrow[p.i] && crowd[p.i] >= 3;
      if (jam) {
        if (!p.angry) pop(p.i, '😡', true);
        p.stress += dt;
      }
      p.angry = jam;
      if (p.stress >= p.patience) {
        finish(p, k, true);
        continue;
      }
      p.progress += dt * p.speed * (narrow[p.i] ? .40 : 1) * (jam ? .5 : 1);
      if (p.progress < 1) continue;
      p.progress--;
      crowd[p.i]--;
      step(p, p.target);
      p.steps++;
      if (p.bag && p.i === till) finish(p, k, false);
      else if (p.steps >= 96) finish(p, k, true);
    }
  }

  function metrics() {
    const paid = results.filter(r => r.paid);
    const avg = paid.length ? Math.round(paid.reduce((s, r) => s + r.paid, 0) / paid.length) : 0;
    const lost = results.length ? Math.round(100 * (1 - paid.length / results.length)) : 0;
    const seen = results.reduce((s, r) => s + r.seen, 0);
    const pct = Math.round(100 * seen / (results.length * shelves.size || 1));
    arpu.textContent = paid.length ? '¥' + avg : '待结账';
    exposure.textContent = '货架有效曝光率：' + (results.length ? pct + '%' : '统计中');
    loss.textContent = lost + '%';
    flow.textContent = '在店顾客：' + shoppers.length + ' 人';
    arpuBox.classList.toggle('good', avg >= 50);
    jamBox.classList.toggle('bad', lost >= 15);
  }

  function select(name) {
    shelves.clear();
    for (const i of cells) {
      const x = col(i), y = row(i);
      if (name === 'naive') {
        if ((y === 1 && x >= 5 && x <= 8) || ([3, 5, 7].includes(y) && x >= 3 && x <= 12)) shelves.add(i);
      } else {
        const wide = name === 'ikea', gap = wide ? 2 : 1;
        const wall = (x - gap) / (gap + 1);
        if (Number.isInteger(wall) && wall >= 0 && wall < (wide ? 5 : 7) &&
            (wall % 2 ? y < H - gap : y >= gap)) shelves.add(i);
      }
    }
    rebuild();
    for (const [key, button] of Object.entries(buttons)) {
      button.classList.toggle(key === 'jam' ? 'active-bad' : 'active-good', key === name);
      button.setAttribute('aria-pressed', key === name);
    }
    heat.fill(0);
    crowd.fill(0);
    shoppers.length = results.length = pops.length = 0;
    arrivals = until = 0;
    // 快进开店后的第一分钟，让三个布局一切换就有真实样本。
    for (let n = 0; n < 1800; n++) update(1 / 30);
    metrics();
  }

  canvas.addEventListener('click', e => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * 720 / rect.width - 20) / 40);
    const y = Math.floor(((e.clientY - rect.top) * 420 / rect.height - 30) / 36);
    const i = y * W + x;
    if (x < 0 || y < 0 || x >= W || y >= H || [entry, milk, till].includes(i)) return;
    if (!shelves.delete(i)) shelves.add(i);
    if (!rebuild()) {
      shelves.delete(i);
      warning = i;
      until = clock + 1.25;
      return;
    }
    until = 0;
    results.length = 0;
    crowd.fill(0);
    for (const p of shoppers) {
      // 改道后把被困顾客移回可达区域，旧路线不混入新统计。
      if (toMilk[p.i] < 0) p.i = near[p.i].find(j => toMilk[j] >= 0 && j !== till && j !== milk) ?? (p.bag ? milk : entry);
      p.edited = true;
      crowd[p.i]++;
      const target = next(p);
      if (target !== p.target) p.progress = 0;
      p.target = target;
    }
    for (const b of Object.values(buttons)) {
      b.classList.remove('active-good', 'active-bad');
      b.setAttribute('aria-pressed', 'false');
    }
    metrics();
  });

  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = H;
  const paint = layer.getContext('2d');
  const palette = ['#123a94', '#00d99c', '#ffbd31', '#ff147f'];
  function thermal() {
    for (const i of cells) {
      const jam = narrow[i] && crowd[i] >= 3;
      const t = jam ? 3 : Math.min(2.85, heat[i] / 6.5);
      const base = Math.floor(t);
      paint.fillStyle = palette[base];
      paint.fillRect(col(i), row(i), 1, 1);
      if (t > base) {
        paint.globalAlpha = t - base;
        paint.fillStyle = palette[base + 1];
        paint.fillRect(col(i), row(i), 1, 1);
        paint.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = .85;
    ctx.drawImage(layer, 20, 30, 680, 360);
    ctx.globalAlpha = 1;
  }

  function text(str, x, y, color, size = 14) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.fillText(str, x, y);
  }
  function disc(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function draw() {
    ctx.fillStyle = '#0b1425';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#22344b';
    ctx.fillRect(20, 30, 680, 360);
    if (showHeat) thermal();
    for (const i of cells) {
      const x = X(i), y = Y(i);
      ctx.strokeStyle = '#dbeafe22';
      ctx.strokeRect(x - 19.5, y - 17.5, 39, 35);
      if (shelves.has(i)) {
        ctx.fillStyle = '#0c192edf';
        ctx.fillRect(x - 17, y - 14, 34, 28);
        ctx.fillStyle = showHeat && displays[i].every(j => heat[j] < 1) ? '#4472b4' : '#dfa052';
        for (const h of [-10, 1]) {
          for (let a = -13; a < 13; a += 7) ctx.fillRect(x + a, y + h, 5, 7);
          ctx.fillRect(x - 15, y + h + 7, 30, 2);
        }
      }
      if ((narrow[i] && crowd[i] >= 3) || (i === warning && clock < until)) {
        ctx.fillStyle = '#ff1744bb';
        ctx.fillRect(x - 19, y - 17, 38, 34);
      }
    }
    text('顾客动线  /  ' + (showHeat ? '实时热力图' : '货架平面图'), 110, 15, '#b9d1ef');
    text('🥛 刚需鲜奶柜', 641, 15, '#a5f3fc');
    text('入口 ↑', 49, 405, '#6ee7b7');
    text('💰 收银出口', 646, 405, '#ffdc82');
    for (const [i, icon] of [[entry, '🚪'], [milk, '🥛'], [till, '💰']]) {
      disc(X(i), Y(i), 16, '#102238');
      text(icon, X(i), Y(i), '#fff', 21);
    }
    for (const p of shoppers) {
      const offset = (p.speed - 5.3) * 9;
      const x = X(p.i) + (X(p.target) - X(p.i)) * p.progress + offset;
      const y = Y(p.i) + (Y(p.target) - Y(p.i)) * p.progress;
      disc(x, y + 2, 8, '#071425');
      disc(x, y + 2, 6, p.angry ? '#ff395d' : p.bag ? '#ffc446' : '#44e5ff');
      disc(x, y - 4, 4, '#fff1d8');
    }
    for (const p of pops) {
      ctx.globalAlpha = Math.min(1, (1 - p.age) * 3);
      const x = X(p.i), y = Math.max(12, Y(p.i) - 10 - p.age * 32);
      ctx.fillStyle = '#071124df';
      ctx.fillRect(x - 27, y - 10, 54, 20);
      text(p.text, x, y, p.angry ? '#ff8197' : '#ffde65');
    }
    ctx.globalAlpha = 1;
    if (clock < until) text('禁止封路！请保留通往鲜奶柜和收银台的路', 360, 405, '#ff657e');
    else if (showHeat) ['冷区', '经过', '热卖', '拥堵'].forEach((s, i) => {
      disc(230 + i * 76, 405, 6, palette[i]);
      text(s, 256 + i * 76, 405, '#dae7fa', 12);
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    draw();
  }
  function density() {
    label.textContent = ['', '零星客流', '较少客流', '中等客流', '密集客流', '客流高峰'][rate.value];
  }
  rate.addEventListener('input', density);
  heatButton.setAttribute('aria-pressed', 'true');
  heatButton.addEventListener('click', () => {
    showHeat = !showHeat;
    heatButton.setAttribute('aria-pressed', showHeat);
    heatButton.classList.toggle('btn-action', showHeat);
  });
  for (const [name, button] of Object.entries(buttons)) button.addEventListener('click', () => select(name));
  density();
  select('ikea');
  resize();
  window.addEventListener('resize', resize);
  let frame, last, refresh = 0;
  function tick(now) {
    update(last == null ? 0 : Math.min(.1, (now - last) / 1000));
    last = now;
    if (clock >= refresh) {
      metrics();
      refresh = clock + .2;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = null;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
