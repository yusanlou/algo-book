(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v66-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const play = get('v66-play'), reset = get('v66-reset');
  const low = get('v66-tol-low'), high = get('v66-tol-high');
  const diversity = get('v66-diversity'), offLabel = diversity.textContent;
  const tol = get('v66-slider-tol'), empty = get('v66-slider-empty');
  const tolLabel = get('v66-val-tol'), emptyLabel = get('v66-val-empty');
  const box = get('v66-box-seg'), seg = get('v66-metric-seg');
  const happy = get('v66-metric-happy'), moves = get('v66-metric-moves');
  const note = get('v66-metric-note');
  const cols = 18, rows = 14, size = cols * rows, pitch = 27;
  const x = i => 14 + (i % cols + 0.5) * pitch;
  const y = i => 21 + (Math.floor(i / cols) + 0.5) * pitch;
  const indices = Array.from({ length: size }, (_, i) => i);
  const neighbors = indices.map(i => indices.filter(j =>
    i !== j && Math.abs(x(i) - x(j)) <= pitch && Math.abs(y(i) - y(j)) <= pitch));
  const town = [], unhappy = new Set(), hops = new Map(), history = [];
  const coral = '#ff627a', sky = '#62c8ff', mint = '#54ebbc', gold = '#ffbe68';
  let minimum, mixed = false, playing = false, visible = true, count = 0;
  let frame = 0, last = null, time = 0, next = 0, hover = -1;

  function ratio(i, kind) {
    let same = 0, total = 0;
    for (const j of neighbors[i]) {
      if (town[j]) total++;
      if (town[j] === kind) same++;
    }
    return total ? same / total : 0;
  }

  const accepts = r => r >= minimum && (!mixed || r <= 0.8);
  function scan() {
    unhappy.clear();
    let sum = 0, population = 0;
    for (const i of indices) {
      if (!town[i]) continue;
      const r = ratio(i, town[i]);
      sum += r;
      population++;
      if (!accepts(r)) unhappy.add(i);
    }
    return [100 * sum / population, 100 * (population - unhappy.size) / population];
  }

  function running(on) {
    playing = on;
    play.textContent = on ? 'Ⅱ 暂停搬家' : '▶ 开始自由搬家演化';
    play.setAttribute('aria-pressed', on);
    next = time + 100;
    schedule();
  }

  function record() {
    const point = scan();
    history.push(point);
    if (history.length > 100) history.shift();
    const s = Math.round(point[0]);
    seg.textContent = s + '%';
    happy.textContent = Math.round(point[1]) + '%';
    moves.textContent = '累计搬家次数：' + count + ' 次';
    box.classList.toggle('bad', s >= 70);
    box.classList.toggle('good', s < 70);
    note.textContent = s >= 80 ? '同族聚居，街区分明' : s >= 65 ? '同族居民逐渐聚集' : '红蓝居民混居';
    if (!unhappy.size) running(false);
    schedule();
  }

  function relocate(from) {
    const kind = town[from];
    town[from] = 0; // Evaluate the new neighborhood after departure.
    let to = -1, best = -Infinity;
    for (const i of indices) {
      if (i === from || town[i]) continue;
      const r = ratio(i, kind);
      // In mixed mode prefer a home that also suits its immediate neighbors.
      let balance = 0;
      if (mixed) {
        town[i] = kind;
        for (const j of neighbors[i]) {
          if (town[j]) balance += Number(accepts(ratio(j, town[j]))) - Number(!unhappy.has(j));
        }
        town[i] = 0;
      }
      const score = balance * 0.2 + (accepts(r) ? 2 : 0) + (mixed ? -Math.abs(r - 0.5) : r)
        + Math.random() * 0.001;
      if (score > best) { best = score; to = i; }
    }
    town[to] = kind;
    hops.set(to, { ...position(from), start: time });
    hops.delete(from);
    count++;
  }

  function step() {
    for (let n = 0; n < 4 && unhappy.size; n++) {
      const candidates = [...unhappy].filter(i => !hops.has(i));
      if (!candidates.length) break;
      relocate(candidates[Math.floor(Math.random() * candidates.length)]);
      scan();
    }
    record();
  }

  function shuffle() {
    running(false);
    count = history.length = 0;
    hops.clear();
    emptyLabel.textContent = empty.value + '%';
    const population = size - Math.round(size * empty.value / 100);
    for (const i of indices) {
      const j = Math.floor(Math.random() * (i + 1));
      town[i] = town[j];
      town[j] = i < population ? 1 + i % 2 : 0;
    }
    record();
  }

  function preferences() {
    minimum = tol.value / 100;
    tolLabel.textContent = tol.value + '%';
    for (const [button, active] of [[low, minimum === 0.35], [high, minimum === 0.65], [diversity, mixed]]) {
      button.classList.toggle('active-good', active);
      button.setAttribute('aria-pressed', active);
    }
    diversity.textContent = mixed ? '🌈 已开启混居偏好 · 点击关闭' : offLabel;
    if (town.length) record();
  }

  function position(i) {
    const hop = hops.get(i);
    if (!hop) return { x: x(i), y: y(i) };
    const t = Math.min(1, (time - hop.start) / 340);
    const p = t * t * (3 - 2 * t);
    const lift = Math.min(32, hop.y - 13, y(i) - 13);
    return { x: hop.x + (x(i) - hop.x) * p,
      y: hop.y + (y(i) - hop.y) * p - lift * 4 * t * (1 - t) };
  }

  function rect(a, b, w, h, radius, color) {
    ctx.beginPath();
    ctx.roundRect(a, b, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(str, a, b, color, px = 12, align = 'left') {
    ctx.font = '600 ' + px + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, a, b);
  }

  function citizen(i) {
    const pos = position(i), sad = unhappy.has(i), triangle = town[i] === 1;
    const phase = time / 47 + i * 13;
    ctx.save();
    ctx.translate(pos.x + (sad ? Math.sin(phase) * 1.2 : 0), pos.y);
    if (sad) ctx.rotate(Math.cos(phase) * 0.08);
    if (hops.has(i) || hover === i) ctx.scale(1.13, 1.13);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    if (triangle) {
      ctx.moveTo(0, -10);
      ctx.lineTo(9.6, 8);
      ctx.lineTo(-9.6, 8);
      ctx.closePath();
    } else ctx.roundRect(-8.5, -8.5, 17, 17, 3);
    ctx.fillStyle = ctx.strokeStyle = triangle ? coral : sky;
    ctx.lineWidth = 3.6;
    ctx.fill();
    ctx.stroke();
    ctx.translate(0, triangle ? 2.5 : 0);
    ctx.strokeStyle = '#121c32';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const a = side * 4;
      ctx.moveTo(a, -1.8);
      if (sad) ctx.lineTo(a * 0.54, -0.5);
      ctx.lineTo(a, 0.7);
    }
    ctx.moveTo(-2.6, 3);
    ctx.quadraticCurveTo(0, sad ? 0.1 : 6.4, 2.6, 3);
    ctx.stroke();
    if (!sad) {
      for (const a of [-6.4, 4.4]) rect(a, 1.6, 2, 1.5, 1, '#ffe6dbaa');
    }
    ctx.restore();
  }

  function chart() {
    const white = '#eef6ff', muted = '#a2b6ce';
    rect(513, 21, 193, 378, 14, '#19293f');
    label('小镇变迁', 527, 51, white, 17);
    label(playing ? '演化中' : unhappy.size ? '已暂停' : '已安定', 693, 50, mint, 12, 'right');
    const left = 555, right = 692, bottom = 302;
    for (let v = 0; v <= 100; v += 25) {
      const b = bottom - v * 1.6;
      rect(left, b, right - left, 1, 0, '#344760');
      label(v + '%', 550, b + 4, muted, 10, 'right');
    }
    for (const [k, name, color, metric] of [[0, '隔离度', gold, seg], [1, '满意度', mint, happy]]) {
      const b = 82 + k * 28;
      rect(528, b - 8, 9, 9, 4, color);
      label(name, 544, b, white, 14);
      label(metric.textContent, 692, b, color, 17, 'right');
      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      let a, h;
      history.forEach((point, j) => {
        a = left + (right - left) * j / Math.max(24, history.length - 1);
        h = bottom - point[k] * 1.6;
        ctx.lineTo(a, h);
      });
      ctx.stroke();
      rect(a - 3, h - 3, 6, 6, 3, color);
    }
    label('时间 →', 692, 322, muted, 11, 'right');
    label('想搬家   ' + unhappy.size + ' 户', 528, 349, white, 14);
    label('同族占比 ' + tol.value + '% ～ ' + (mixed ? 80 : 100) + '%', 528, 377, muted, 13);
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(720 * dpr), h = Math.round(420 * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / 720, 0, 0, h / 420, 0, 0);
    rect(0, 0, 720, 420, 0, '#101b2c');
    for (const i of indices) {
      rect(x(i) - 12, y(i) - 12, 24, 24, 6, i === hover ? '#475f79' : '#1c3046');
      if (!town[i]) rect(x(i) - 8, y(i) - 8, 16, 16, 4, '#101e31');
      else if (!hops.has(i)) citizen(i);
    }
    for (const i of hops.keys()) citizen(i);
    chart();
  }

  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!visible) return;
    if (last !== null) time += Math.min(80, now - last);
    last = now;
    for (const [i, hop] of hops) if (time - hop.start >= 340) hops.delete(i);
    if (playing && time >= next) {
      step();
      next = time + 420;
    }
    draw();
    if (playing || hops.size || unhappy.size) schedule();
  }

  function hit(event) {
    const bounds = canvas.getBoundingClientRect();
    const a = (event.clientX - bounds.left) * 720 / bounds.width;
    const b = (event.clientY - bounds.top) * 420 / bounds.height;
    for (const i of [...hops.keys()].reverse()) {
      const p = position(i);
      if (Math.hypot(a - p.x, b - p.y) < 13) return i;
    }
    const c = Math.floor((a - 14) / pitch), r = Math.floor((b - 21) / pitch);
    const i = r * cols + c;
    return c >= 0 && c < cols && town[i] && !hops.has(i) ? i : -1;
  }

  canvas.addEventListener('pointermove', event => {
    hover = hit(event);
    canvas.style.cursor = hover < 0 ? 'default' : 'pointer';
    schedule();
  });
  canvas.addEventListener('pointerleave', () => { hover = -1; schedule(); });
  canvas.addEventListener('click', event => {
    const i = hit(event);
    if (i < 0) return;
    hover = -1;
    relocate(i);
    record();
  });
  play.onclick = () => running(!playing && unhappy.size > 0);
  reset.onclick = shuffle;
  low.onclick = () => { tol.value = 35; preferences(); };
  high.onclick = () => { tol.value = 65; preferences(); };
  tol.oninput = preferences;
  empty.oninput = shuffle;
  diversity.onclick = () => {
    mixed = !mixed;
    preferences();
    if (mixed && unhappy.size) running(true);
  };
  window.addEventListener('resize', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = null;
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; }
    }).observe(canvas);
  }
  preferences();
  shuffle();
})();
