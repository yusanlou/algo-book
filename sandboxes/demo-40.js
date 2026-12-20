(() => {
  const $ = (id) => document.getElementById('v40-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'),
    W = 36,
    H = 21,
    N = W * H;
  const cell = (x, y) => Math.floor(x) + W * Math.floor(y);
  const X = (i) => (i % W) + 0.5,
    Y = (i) => Math.floor(i / W) + 0.5;
  const floor = [],
    links = [],
    wall = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = cell(x, y);
      wall[i] =
        !x ||
        !y ||
        x === 35 ||
        y === 20 ||
        ((x === 11 || x === 24) && ![4, 5, 15, 16].includes(y)) ||
        (y === 10 && ![5, 6, 17, 18, 29, 30].includes(x)) ||
        ((x === 16 || x === 19) && y >= 6 && y <= 7) ||
        (y === 14 && x >= 14 && x <= 20) ||
        ((x === 6 || x === 29) && [6, 7, 13, 14].includes(y));
      if (!wall[i]) floor.push(i);
    }
  for (const i of floor) links[i] = [i + 1, i - 1, i + W, i - W].filter((j) => !wall[j]);
  function route(from, to) {
    const prev = new Int16Array(N).fill(-1),
      queue = [from];
    prev[from] = from;
    for (let k = 0; k < queue.length && prev[to] < 0; k++) {
      const i = queue[k];
      for (const j of links[i])
        if (prev[j] < 0) {
          prev[j] = i;
          queue.push(j);
        }
    }
    const path = [];
    for (let i = to; i !== from && i >= 0; i = prev[i]) path.push(i);
    return path.reverse();
  }
  let time, alarms;
  let player,
    guard,
    peak,
    angle,
    caught,
    alert,
    waves,
    noise = false,
    paused = false,
    visible = false,
    last,
    frame;
  let belief = new Float64Array(N),
    next = new Float64Array(N);
  const range = 7.5,
    half = 0.62;
  function actor(i) {
    return { x: X(i), y: Y(i), at: i, path: [] };
  }
  function move(p, d) {
    if (!p.path.length) return;
    const i = p.path[0],
      dx = X(i) - p.x,
      dy = Y(i) - p.y,
      len = Math.hypot(dx, dy);
    if (p === guard) angle = Math.atan2(dy, dx);
    if (len <= d) {
      p.x = X(i);
      p.y = Y(i);
      p.at = p.path.shift();
    } else {
      p.x += (dx * d) / len;
      p.y += (dy * d) / len;
    }
  }
  // 沿射线逐格跨越网格边界，绘制和检测共用同一堵墙的距离。
  function ray(a) {
    const dx = Math.cos(a),
      dy = Math.sin(a),
      sx = dx < 0 ? -1 : 1,
      sy = dy < 0 ? -W : W;
    let i = cell(guard.x, guard.y);
    const tx = 1 / Math.max(1e-12, Math.abs(dx)),
      ty = 1 / Math.max(1e-12, Math.abs(dy));
    let u = (0.5 + Math.sign(dx) * (X(i) - guard.x)) * tx;
    let v = (0.5 + Math.sign(dy) * (Y(i) - guard.y)) * ty;
    while (Math.min(u, v) < range) {
      const d = Math.min(u, v);
      if (Math.abs(u - v) < 1e-9 && (wall[i + sx] || wall[i + sy])) return d;
      if (u < v) {
        i += sx;
        u += tx;
      } else {
        i += sy;
        v += ty;
      }
      if (wall[i]) return d;
    }
    return range;
  }
  function sees(x, y) {
    const dx = x - guard.x,
      dy = y - guard.y,
      d = Math.hypot(dx, dy);
    if (d < 0.55) return true;
    const a = Math.atan2(dy, dx);
    return d <= range && Math.cos(a - angle) >= Math.cos(half) && d <= ray(a);
  }
  function diffuse(dt) {
    const rate = 1 - Math.pow(1 - Number($('diff').value), dt * 10);
    next.fill(0);
    for (const i of floor) {
      const share = (belief[i] * rate) / links[i].length;
      next[i] += belief[i] * (1 - rate);
      for (const j of links[i]) next[j] += share;
    }
    [belief, next] = [next, belief];
  }
  function observe() {
    const found = sees(player.x, player.y);
    if (found && !alert) {
      caught++;
      alarms.push({ x: guard.x, y: guard.y, age: 0 });
    }
    alert = found;
    if (found) {
      belief.fill(0);
      peak = cell(player.x, player.y);
      belief[peak] = 1;
      return;
    }
    let sum = 0;
    for (const i of floor) {
      if (sees(X(i), Y(i))) belief[i] = 0;
      sum += belief[i];
    }
    if (sum < 1e-12) {
      for (const i of floor) {
        belief[i] = sees(X(i), Y(i)) ? 0 : 1;
        sum += belief[i];
      }
    }
    peak = floor[0];
    for (const i of floor) {
      belief[i] /= sum;
      if (belief[i] > belief[peak]) peak = i;
    }
  }
  function stone(i) {
    waves.push({ x: X(i), y: Y(i), age: 0 });
    for (const j of floor) belief[j] += 2 * Math.exp(-((X(j) - X(i)) ** 2 + (Y(j) - Y(i)) ** 2) / 2.6);
    observe();
  }
  function tick(dt) {
    time += dt;
    alarms = alarms.filter((w) => (w.age += dt) < 0.9);
    move(player, dt * 6);
    diffuse(dt);
    if (!guard.path.length) guard.path = route(guard.at, peak).slice(0, 1);
    move(guard, dt * (alert ? 4.3 : 3));
    observe();
    waves = waves.filter((w) => (w.age += dt) < 1.2);
  }
  function dot(x, y, r, color, ring = false) {
    ctx.beginPath();
    ctx.arc(x * 20, y * 20, r, 0, Math.PI * 2);
    if (ring) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function layer(width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c.getContext('2d');
  }

  // 静态蓝图一次绘制。墙顶覆盖热图边缘，门框只占墙内空间。
  const base = layer(720, 420), masonry = layer(720, 420);
  const corners = [];
  function blueprint() {
    const bg = base.createLinearGradient(0, 0, 720, 420);
    bg.addColorStop(0, '#112c43');
    bg.addColorStop(1, '#061222');
    base.fillStyle = bg;
    base.fillRect(0, 0, 720, 420);
    for (let k = 0; k < 720; k += 10) {
      base.fillStyle = k % 40 ? '#83ddff0c' : '#83ddff1c';
      base.fillRect(k, 0, 1, 420);
      base.fillRect(0, k, 720, 1);
    }
    base.font = 'bold 14px monospace';
    base.fillStyle = '#95dfff50';
    for (let n = 0; n < 6; n++)
      base.fillText('0' + (n + 1), [34, 254, 514][n % 3], n < 3 ? 47 : 247);
    const m = masonry;
    for (let i = 0; i < N; i++) {
      if (!wall[i]) continue;
      const x = X(i) * 20 - 10, y = Y(i) * 20 - 10;
      base.fillStyle = '#01091670';
      base.fillRect(x + 4, y + 6, 20, 20);
      m.fillStyle = '#294761';
      m.fillRect(x, y, 20, 20);
      m.fillStyle = '#162e47';
      if (!wall[i + W]) m.fillRect(x, y + 14, 20, 6);
      if (!wall[i + 1]) m.fillRect(x + 17, y, 3, 20);
      m.fillStyle = '#95c9e2';
      if (!wall[i - W]) m.fillRect(x, y, 20, 2);
      if (!wall[i - 1]) m.fillRect(x, y, 2, 20);
      m.fillStyle = '#5a8ba9';
      if (!wall[i + W]) m.fillRect(x, y + 13, 20, 1);
      if (!wall[i + 1]) m.fillRect(x + 16, y, 1, 20);
      m.fillStyle = '#bdeaff33';
      m.fillRect(x + 8, y + 6, 2, 2);
    }
    function door(x, y, vertical) {
      m.save();
      m.translate(x, y);
      if (vertical) m.rotate(Math.PI / 2);
      m.fillStyle = '#60e5ff14';
      m.fillRect(-20, -10, 40, 20);
      for (const side of [-1, 1]) {
        m.scale(side, 1);
        m.fillStyle = '#092235';
        m.fillRect(20, -10, 7, 20);
        m.fillStyle = '#70e4ee';
        m.fillRect(21, -9, 3, 18);
        for (let j = 0; j < 4; j++) m.fillRect(j * 5 + 1, 0, 2, 1);
        m.scale(side, 1);
      }
      m.restore();
    }
    for (const x of [230, 490]) for (const y of [100, 320]) door(x, y, true);
    for (const x of [120, 360, 600]) door(x, 210, false);
    for (let y = 1; y < H; y++)
      for (let x = 1; x < W; x++) {
        const i = cell(x, y);
        const count = wall[i] + wall[i - 1] + wall[i - W] + wall[i - W - 1];
        if (count % 2) corners.push([x, y]);
      }
  }
  blueprint();

  // 每格一个采样点，放大时在相邻概率之间平滑插值。
  const heat = layer(W, H), pixels = heat.createImageData(W, H);
  function cloudMap() {
    for (const i of floor) {
      const f = Math.sqrt(belief[i] / belief[peak]);
      const a = Math.min(1, Math.sqrt(belief[i] * 340));
      pixels.data[4 * i] = 255;
      pixels.data[4 * i + 1] = 16 + 52 * f ** 3;
      pixels.data[4 * i + 2] = 58 + 20 * f;
      pixels.data[4 * i + 3] = 220 * f * a;
    }
    heat.putImageData(pixels, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(heat.canvas, 0, 0, 720, 420);
    ctx.restore();
  }

  function torch() {
    const offsets = [];
    for (let k = -64; k <= 64; k++) offsets.push(half * k / 64);
    // 墙角两侧分别取射线，避免跨过遮挡边缘连出斜光。
    for (const [x, y] of corners) {
      const a = Math.atan2(y - guard.y, x - guard.x) - angle;
      const offset = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(offset) < half)
        offsets.push(Math.max(-half, offset - 1e-7), offset, Math.min(half, offset + 1e-7));
    }
    const x = guard.x * 20, y = guard.y * 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const offset of offsets.sort((a, b) => a - b)) {
      const a = angle + offset, d = ray(a) * 20;
      ctx.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
    }
    ctx.closePath();
    const light = ctx.createRadialGradient(x, y, 0, x, y, range * 20);
    light.addColorStop(0, '#fffbd6f5');
    light.addColorStop(0.24, '#ffe579ac');
    light.addColorStop(0.75, '#ffcc4048');
    light.addColorStop(1, '#ffcd3918');
    ctx.fillStyle = light;
    ctx.fill();
  }

  function target() {
    const pulse = (time * 1.25) % 1;
    ctx.save();
    ctx.translate(X(peak) * 20, Y(peak) * 20);
    ctx.shadowColor = '#ff103b';
    ctx.shadowBlur = 7;
    ctx.globalAlpha = 1 - pulse;
    dot(0, 0, 12 + pulse * 20, '#ff6172', true);
    ctx.globalAlpha = 1;
    dot(0, 0, 11, '#ff4057', true);
    dot(0, 0, 2, '#fff2de');
    ctx.fillStyle = '#ffded3';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(7, -1, 9, 2);
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }

  function ripple(w, danger) {
    ctx.save();
    const color = danger ? '#ff273e' : '#ffda62';
    ctx.shadowBlur = 9;
    ctx.shadowColor = color;
    for (let k = 0; k < 3; k++) {
      const t = (w.age - k * (danger ? 0.15 : 0.24)) / (danger ? 0.6 : 0.72);
      if (t < 0 || t >= 1) continue;
      ctx.globalAlpha = 1 - t;
      const r = 6 + (danger ? 54 : 86) * (1 - (1 - t) ** 2);
      dot(w.x, w.y, r, color, true);
    }
    if (!danger) dot(w.x, w.y, 3, '#fff3ae');
    ctx.restore();
  }

  function draw() {
    ctx.drawImage(base.canvas, 0, 0);
    const cloud = $('opt-cloud').checked;
    if (cloud) cloudMap();
    torch();
    ctx.drawImage(masonry.canvas, 0, 0);
    for (const i of player.path) dot(X(i), Y(i), 2, '#56ead5');
    if (cloud) target();
    for (const w of waves) ripple(w, false);
    for (const w of alarms) ripple(w, true);
    ctx.save();
    const tint = alert ? '#ff4343' : '#ffdb63';
    ctx.shadowBlur = 12;
    ctx.shadowColor = tint;
    dot(guard.x, guard.y, 10, '#201b21');
    dot(guard.x, guard.y, 8, tint);
    ctx.shadowBlur = 0;
    dot(guard.x + 0.25 * Math.cos(angle), guard.y + 0.25 * Math.sin(angle), 3, '#422c11');
    ctx.shadowColor = '#37eccb';
    ctx.shadowBlur = 10;
    dot(player.x, player.y, 8, '#082b39');
    dot(player.x, player.y, 7, '#37eccb', true);
    dot(player.x, player.y, 3, '#d7fffa');
    if (alert) {
      const x = guard.x * 20, y = guard.y * 20 - 21;
      ctx.shadowColor = '#ff142b';
      dot(x / 20, y / 20, 9, '#ee1638');
      ctx.font = '900 17px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'white';
      ctx.fillText('!', x, y + 6);
    }
    ctx.restore();
    $('box-alert').className = 'metric-box ' + (alert ? 'bad' : 'good');
    $('metric-state').textContent = alert
      ? '警报！发现潜行者'
      : waves.length
        ? '调查声源中'
        : '概率搜查中';
    $('metric-peak').textContent = '最高怀疑点：' + (belief[peak] * 100).toFixed(2) + '%';
    $('metric-caught').textContent = caught + ' 次';
  }
  function reset() {
    player = actor(cell(3, 6));
    guard = actor(cell(17, 9));
    angle = -Math.PI / 2;
    time = 0;
    alarms = [];
    waves = [];
    caught = 0;
    alert = false;
    belief.fill(0);
    for (const i of floor) belief[i] = 0.1 + Math.exp(-((X(i) - 7) ** 2 + (Y(i) - 16) ** 2) / 13);
    observe();
    draw();
  }
  function select(value) {
    noise = value;
    $('tool-noise').classList.toggle('active-bad', noise);
    $('tool-move').classList.toggle('active-good', !noise);
    canvas.style.cursor = noise ? 'crosshair' : 'pointer';
  }
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect();
    const i = cell(((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height);
    if (!links[i]) return;
    if (noise) stone(i);
    else {
      const head = player.path.slice(0, 1);
      player.path = head.concat(route(head[0] ?? player.at, i));
    }
    draw();
  };
  function loop(t) {
    tick(Math.max(0, Math.min(0.05, (t - last) / 1000)));
    last = t;
    draw();
    frame = requestAnimationFrame(loop);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (visible && !paused) frame = requestAnimationFrame(loop);
  }
  $('tool-noise').onclick = () => select(true);
  $('tool-move').onclick = () => select(false);
  $('opt-cloud').onchange = draw;
  $('diff').oninput = () => ($('val-diff').textContent = Number($('diff').value).toFixed(2));
  $('reset').onclick = reset;
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
  };
  select(false);
  reset();
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
