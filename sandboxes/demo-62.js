(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v62-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const village = byId('v62-seed-edge'), tavern = byId('v62-seed-hub');
  const cut = byId('v62-cut-mode'), reset = byId('v62-reset');
  const beta = byId('v62-slider-beta'), gamma = byId('v62-slider-gamma');
  const betaText = byId('v62-val-beta'), gammaText = byId('v62-val-gamma');
  const box = byId('v62-box-r0'), index = byId('v62-metric-r0');
  const infected = byId('v62-metric-inf'), susceptible = byId('v62-metric-sus');
  const recovered = byId('v62-metric-rec');

  const width = 720, height = 420, tau = Math.PI * 2;
  const colors = { S: '#61caff', I: '#ff345d', R: '#78ab99' };
  const gold = '#ffcf67', ink = '#101a2a', pale = '#c5d6ea';
  const nodes = [], roads = [], history = [];
  let cutting = false, hover = null, peak = 0, current = 0;
  let visible = true, frame = null, previous = null, elapsed = 0, clock = 0;

  function citizen(x, y, name = '') {
    const node = { x, y, name, state: 'S', roads: [] };
    nodes.push(node);
    return node;
  }

  function connect(a, b, bridge = false) {
    const road = { a, b, bridge, closed: false };
    roads.push(road);
    a.roads.push(road);
    b.roads.push(road);
  }

  // Leave a horizontal corridor between the spokes for both trade routes.
  function district(x, name) {
    const hub = citizen(x, 160, name);
    const ring = Array.from({ length: 14 }, (_, i) => {
      const angle = tau * (i + 0.5) / 14;
      const radius = [96, 76, 99, 85, 94, 74, 99][i % 7];
      return citizen(x + radius * Math.cos(angle), 160 + radius * 1.14 * Math.sin(angle));
    });
    ring.forEach((node, i) => {
      connect(node, ring[(i + 1) % ring.length]);
      if (i !== 6 && i !== 7) connect(hub, node);
    });
    return { hub, ring };
  }

  const west = district(124, '西城驿站');
  const center = district(360, '中央大酒馆');
  const east = district(596, '东港商站');
  connect(west.hub, center.hub, true);
  connect(center.hub, east.hub, true);

  function metrics() {
    const counts = history[history.length - 1];
    const percent = n => Math.round(n * 100 / nodes.length) + '%';
    infected.textContent = peak + ' / ' + current + ' 人';
    susceptible.textContent = percent(counts.S);
    recovered.textContent = '已免疫 / 冷却：' + percent(counts.R);
    box.classList.toggle('bad', current > 0);
    box.classList.toggle('good', current === 0);
    betaText.textContent = beta.value + '%';
    gammaText.textContent = gamma.value + '%';

    // Approximate R0 by transmissibility times the mean excess open degree.
    const b = beta.value / 100, g = gamma.value / 100;
    let degree = 0, excess = 0;
    for (const node of nodes) {
      const k = node.roads.filter(road => !road.closed).length;
      degree += k;
      excess += k * (k - 1);
    }
    const r0 = b / (b + g - b * g) * excess / (degree || 1);
    index.textContent = '等效传播指数 R₀ ≈ ' + r0.toFixed(1);
  }

  function record(advance) {
    const counts = { S: 0, I: 0, R: 0 };
    for (const node of nodes) counts[node.state]++;
    current = counts.I;
    peak = Math.max(peak, current);
    if (advance) history.push(counts);
    else history[history.length - 1] = counts;
    metrics();
  }

  function tick() {
    // Stage both transitions so new infections cannot spread in this step.
    const spread = new Set(), recover = [];
    for (const node of nodes) {
      if (node.state !== 'I') continue;
      for (const road of node.roads) {
        if (road.closed) continue;
        const other = road.a === node ? road.b : road.a;
        if (other.state === 'S' && Math.random() < beta.value / 100) spread.add(other);
      }
      if (Math.random() < gamma.value / 100) recover.push(node);
    }
    for (const node of spread) node.state = 'I';
    for (const node of recover) node.state = 'R';
    record(true);
  }

  function seed(node) {
    if (!node || node.state !== 'S') return;
    node.state = 'I';
    record(false);
    schedule();
  }

  function distance(road, x, y) {
    const { a, b } = road;
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy);
    const u = Math.max(0, Math.min(1, t));
    return Math.hypot(x - a.x - dx * u, y - a.y - dy * u);
  }

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * width / rect.width;
    const y = (event.clientY - rect.top) * height / rect.height;
    let best = Infinity, target = null;
    for (const item of cutting ? roads : nodes) {
      const d = cutting ? distance(item, x, y) : Math.hypot(x - item.x, y - item.y);
      if (d < best && d <= (cutting ? 9 : item.name ? 20 : 13)) {
        best = d;
        target = item;
      }
    }
    return target;
  }

  function circle(x, y, radius, fill, outline, lineWidth = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function label(text, x, y, color, size = 12, align = 'center') {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawRoad(road) {
    const { a, b, closed, bridge } = road;
    ctx.strokeStyle = hover === road ? '#fff' : closed ? colors.I : bridge ? '#c49851' : '#455f7e';
    ctx.lineWidth = hover === road ? 5 : bridge ? 3 : 1.6;
    ctx.setLineDash(closed ? [5, 5] : []);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (closed) {
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      circle(x, y, 9, ink, colors.I);
      label('✕', x, y, '#ff6880', 14);
      return;
    }
    // Moving sparks indicate exposure, with the outcome sampled at the tick.
    const [from, to] = a.state === 'I' ? [a, b] : [b, a];
    if (from.state !== 'I' || to.state !== 'S') return;
    for (let i = 0; i < 3; i++) {
      const t = elapsed / 1000 - i * 0.045;
      if (t < 0) break;
      circle(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t,
        3 - i * 0.7, i ? colors.I : '#ffb2ae');
    }
  }

  function drawNode(node) {
    const { x, y, name, state } = node;
    const phase = (clock / 1200 + x / 720) % 1;
    const pulse = state === 'I' ? 1 + Math.sin(tau * phase) : 0;
    const radius = (name ? 12 : 6) + pulse;
    if (state === 'I') {
      ctx.globalAlpha = 1 - phase;
      circle(x, y, radius + phase * 20, null, colors.I, 2);
      ctx.globalAlpha = 1;
    }
    if (name) {
      label(name, x, 23, gold, 15);
      circle(x, y, 18, ink, gold, 3);
    }
    if (node === hover) circle(x, y, radius + 5, null, '#fff', 2);
    circle(x, y, radius, colors[state], ink, 1.5);
    if (name) label(state, x, y, ink, 13);
  }

  function chart() {
    ctx.fillStyle = '#0a1322';
    ctx.fillRect(0, 300, width, 120);
    const time = history.length - 1, span = Math.max(40, time);
    label('王都传播曲线', 16, 317, pale, 13, 'left');
    label(time + ' 秒', 700, 317, pale, 12, 'right');
    for (const y of [338, 372, 406]) {
      ctx.fillStyle = '#263950';
      ctx.fillRect(38, y, 660, 1);
    }
    label(nodes.length, 21, 338, pale, 11);
    label('0', 21, 406, pale, 11);
    ['S', 'R', 'I'].forEach((key, i) => {
      const name = { S: '易感', R: '免疫', I: '疯传' }[key];
      const last = history[time][key];
      label(key + ' ' + name + ' ' + last, 236 + i * 116, 317, colors[key]);
      ctx.beginPath();
      history.forEach((sample, t) => {
        const x = 38 + 660 * t / span, y = 406 - 68 * sample[key] / nodes.length;
        if (t) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.strokeStyle = colors[key];
      ctx.lineWidth = key === 'I' ? 3 : 2;
      ctx.stroke();
      circle(38 + 660 * time / span, 406 - 68 * last / nodes.length, 3, colors[key]);
    });
  }

  function draw() {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, width, height);
    for (const district of [west, center, east]) {
      circle(district.hub.x, 160, 108, '#15243a', '#233852');
    }
    roads.forEach(drawRoad);
    nodes.forEach(drawNode);
    label(cutting ? '点击道路封锁或恢复' : '点击居民投放传播源', 360, 285, cutting ? gold : pale);
    chart();
  }

  function animate(now) {
    frame = null;
    const dt = previous === null ? 0 : Math.min(250, now - previous);
    previous = now;
    clock += dt;
    elapsed += dt;
    if (elapsed >= 1000) {
      elapsed -= 1000;
      tick();
    }
    draw();
    if (current) frame = requestAnimationFrame(animate);
    else previous = null;
  }

  function schedule() {
    if (visible && !document.hidden && current) {
      if (frame === null) frame = requestAnimationFrame(animate);
    } else {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = previous = null;
    }
    draw();
  }

  function mode(on) {
    cutting = on;
    hover = null;
    cut.classList.toggle('active-bad', on);
    cut.setAttribute('aria-pressed', String(on));
    canvas.style.cursor = on ? 'crosshair' : 'pointer';
  }

  function restart(source) {
    for (const node of nodes) node.state = 'S';
    if (source) source.state = 'I';
    else {
      for (const road of roads) road.closed = false;
      mode(false);
    }
    history.length = peak = elapsed = clock = 0;
    previous = null;
    record(true);
    schedule();
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    draw();
  }

  canvas.addEventListener('click', event => {
    const target = pick(event);
    if (!target) return;
    if (!cutting) return seed(target);
    target.closed = !target.closed;
    metrics();
    draw();
  });
  canvas.addEventListener('pointermove', event => {
    const target = pick(event);
    if (target !== hover) { hover = target; draw(); }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  village.addEventListener('click', () => restart(west.ring[6]));
  tavern.addEventListener('click', () => restart(center.hub));
  reset.addEventListener('click', () => restart());
  cut.addEventListener('click', () => { mode(!cutting); draw(); });
  for (const slider of [beta, gamma]) slider.addEventListener('input', metrics);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  restart();
  resize();
})();
