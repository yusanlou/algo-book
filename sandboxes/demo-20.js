(() => {
  'use strict';
  const $ = (key) => document.getElementById('v20-' + key),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'),
    clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 720) / r.width,
      y: ((e.clientY - r.top) * 420) / r.height,
    };
  }
  function line(a, b, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  function dot(p, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fill();
  }
  function label(s, x, y, color = '#e1f4ff') {
    c.font = 'bold 14px sans-serif';
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  let visible = false,
    paused = false,
    frame,
    last,
    lag = 0;

  const W = 48,
    N = W * 28,
    grid = () => new Float64Array(N),
    dirs = [-1, 1, -W, W];
  let pressure = grid(),
    nextP = grid(),
    temp = grid(),
    nextT = grid(),
    door,
    breach,
    heater,
    pressView = false,
    items,
    tickCount;
  const cells = [],
    walls = [],
    mask = new Uint8Array(N),
    neighbors = new Int32Array(N * 4);
  const at = (x, y) => x + y * W,
    opening = (y) => y >= 11 && y <= 16;
  function layout() {
    cells.length = walls.length = 0;
    mask.fill(0);
    for (let y = 4; y <= 23; y++)
      for (let x = 3; x <= 41; x++) {
        const i = at(x, y);
        if (x === 41 && breach && opening(y)) continue;
        if (
          y === 4 ||
          y === 23 ||
          x === 3 ||
          x === 41 ||
          (x === 22 && !(door && opening(y)))
        ) {
          mask[i] = 2;
          walls.push(i);
        } else {
          mask[i] = 1;
          cells.push(i);
        }
      }
    // 绝热边界读自身，破口直接读外部真空。
    for (const i of cells)
      for (let d = 0; d < 4; d++) {
        const j = i + dirs[d];
        neighbors[4 * i + d] = mask[j] === 2 ? i : j;
      }
  }
  function spawn(x, y) {
    items.push({
      x,
      y,
      vx: 0,
      vy: 0,
      alien: items.length % 3 === 1,
      phase: items.length * 2.3,
    });
  }
  function reset() {
    door = breach = heater = false;
    items = [];
    tickCount = 0;
    layout();
    for (const a of [pressure, temp, nextP, nextT]) a.fill(0);
    for (const i of cells) {
      pressure[i] = 1;
      temp[i] = i % W < 22 ? 85 : 22;
    }
    for (const [x, y] of [
      [7, 9],
      [12, 16],
      [16, 7],
      [18, 19],
      [26, 9],
      [30, 18],
      [34, 12],
      [38, 20],
    ])
      spawn(x * 15 + 7, y * 15 + 7);
    sync();
  }
  function sync() {
    $('toggle-door').textContent =
      '🚪 开关中间气闸门（当前：' + (door ? '开' : '关') + '）';
    $('toggle-breach').textContent = breach
      ? '🛠 封堵破口'
      : '💥 炸开右舱外太空破口！';
    $('toggle-heater').textContent = heater
      ? '🔥 停止超频升温'
      : '🔥 左舱引擎室超频升温';
    $('toggle-heater').classList.toggle('active-bad', heater);
    $('view-both').classList.toggle('active-good', !pressView);
    $('view-press').classList.toggle('active-good', pressView);
    draw();
  }
  function toggleDoor() {
    door = !door;
    for (let y = 11; y <= 16; y++) {
      const i = at(22, y);
      for (const a of [pressure, temp])
        a[i] = door ? (a[i - 1] + a[i + 1]) / 2 : 0;
    }
    if (!door)
      for (const p of items)
        if (Math.floor(p.x / 15) === 22) p.x = p.x < 337.5 ? 322 : 352;
    layout();
    sync();
  }
  function flow(i) {
    const k = i * 4;
    return [
      pressure[neighbors[k]] - pressure[neighbors[k + 1]],
      pressure[neighbors[k + 2]] - pressure[neighbors[k + 3]],
    ];
  }
  function step() {
    tickCount++;
    const kp = Number($('kpress').value),
      kt = Number($('ktemp').value);
    const count = Math.ceil((10 * Math.max(kp, kt)) / 0.24),
      dp = Math.min(0.24, (10 * kp) / count),
      dt = Math.min(0.24, (10 * kt) / count);
    for (let s = 0; s < count; s++) {
      for (const i of cells) {
        const k = i * 4,
          a = neighbors[k],
          b = neighbors[k + 1],
          u = neighbors[k + 2],
          v = neighbors[k + 3];
        const p = pressure[i],
          t = temp[i];
        nextP[i] =
          p +
          dp * (pressure[a] + pressure[b] + pressure[u] + pressure[v] - 4 * p);
        let heat = temp[a] + temp[b] + temp[u] + temp[v] - 4 * t;
        // 隔墙只导热，利用原本无通量的那一侧传递少量热量。
        if (i % W === 21 && b === i) heat += 0.014 * (temp[i + 2] - t);
        if (i % W === 23 && a === i) heat += 0.014 * (temp[i - 2] - t);
        let value = t + dt * heat;
        if (heater && i % W < 10 && nextP[i] > 0.15)
          value += ((140 - value) * 0.1) / count;
        nextT[i] = value * Math.min(1, nextP[i] / Math.max(0.00001, p));
      }
      [pressure, nextP] = [nextP, pressure];
      [temp, nextT] = [nextT, temp];
    }
    for (const p of items) {
      if (p.out) {
        p.x += p.vx;
        p.y += p.vy;
        continue;
      }
      const i = at(Math.floor(p.x / 15), Math.floor(p.y / 15)),
        [gx, gy] = flow(i);
      const force = (1.6 * Math.sqrt(kp / 0.32)) / (0.006 + Math.hypot(gx, gy));
      p.vx =
        p.vx * 0.861 +
        gx * force +
        0.027 * Math.sin(tickCount * 0.024 + p.phase);
      p.vy =
        p.vy * 0.861 +
        gy * force +
        0.027 * Math.cos(tickCount * 0.032 + p.phase);
      const free = (x, y) =>
        mask[at(Math.floor(x / 15), Math.floor(y / 15))] !== 2;
      if (free(p.x + p.vx, p.y)) p.x += p.vx;
      else p.vx = 0;
      if (p.x >= 615) {
        p.out = true;
        p.vx = Math.max(5, p.vx);
      } else if (free(p.x, p.y + p.vy)) p.y += p.vy;
      else p.vy = 0;
    }
    items = items.filter((p) => p.x < 740);
  }
  function arrow(x, y, gx, gy) {
    const mag = Math.hypot(gx, gy);
    if (mag < 0.00035) return;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(gy, gx));
    const l = 5 + Math.min(12, mag * 380);
    c.globalAlpha = 0.42 + Math.min(0.56, mag * 30);
    for (const [x, y] of [
      [-l / 2, 0],
      [l / 2 - 5, 4],
      [l / 2 - 5, -4],
    ])
      line({ x, y }, { x: l / 2, y: 0 }, '#fff', 1.8);
    c.restore();
  }
  function draw() {
    c.fillStyle = '#050c1e';
    c.fillRect(0, 0, 720, 420);
    for (let i = 1; i < 190; i++)
      dot(
        { x: (i * 163.7) % 720, y: (i * i * 13.31) % 420 },
        0.5 + (i % 4) * 0.24,
        '#94b6cf',
      );
    const stats = [
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (const i of cells) {
      const x = i % W,
        y = Math.floor(i / W),
        p = pressure[i],
        t = temp[i],
        hot = clamp((t - 22) / 63, 0, 1);
      if (x !== 22) {
        const r = stats[+(x > 22)];
        r[0] += t;
        r[1] += p;
        r[2]++;
      }
      c.fillStyle = pressView
        ? 'hsl(' + (260 - 85 * p) + ' 80% ' + (8 + 38 * p) + '%)'
        : 'rgb(' +
          (11 + p * (23 + 199 * hot)) +
          ',' +
          (19 + p * (105 - 74 * hot)) +
          ',' +
          (39 + p * (155 - 141 * hot)) +
          ')';
      c.fillRect(x * 15, y * 15, 15, 15);
    }
    for (const i of walls) {
      const x = i % W,
        y = Math.floor(i / W);
      c.fillStyle =
        x === 22 && opening(y)
          ? '#fbbf24'
          : x === 41 && opening(y)
            ? '#f26450'
            : '#627d98';
      c.fillRect(x * 15, y * 15, 14, 14);
      c.fillStyle = '#ffffff45';
      c.fillRect(x * 15, y * 15, 14, 2);
    }
    if (!pressView && $('opt-arrows').checked)
      for (const i of cells)
        if (i % 2 === 0 && Math.floor(i / W) % 2 === 0)
          arrow((i % W) * 15 + 7, Math.floor(i / W) * 15 + 7, ...flow(i));
    if (!pressView && heater && pressure[at(7, 14)] > 0.15)
      for (let i = 0; i < 6; i++)
        label(
          '🔥',
          76 + (i % 3) * 19,
          200 + 34 * (i % 2) + 4 * Math.sin(i + tickCount * 0.17),
        );
    for (const p of items) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(0.16 * Math.sin(tickCount * 0.04 + p.phase));
      if (p.alien) {
        dot({ x: 0, y: 0 }, 11, '#b1fc66');
        for (const x of [-4, 4]) dot({ x, y: -1 }, 3, '#193037');
      } else {
        c.fillStyle = '#612f20';
        c.fillRect(-11, -11, 22, 22);
        c.fillStyle = '#ffbe62';
        c.fillRect(-9, -9, 18, 18);
        for (const y of [-8, 8])
          line({ x: -8, y }, { x: 8, y: -y }, '#a55b2d', 2);
      }
      c.restore();
    }
    for (let j = 0; j < 2; j++) {
      const [t, p, n] = stats[j],
        key = j ? 'right' : 'left',
        value = Math.round(t / n) + '°C · ' + (p / n).toFixed(2) + ' atm';
      $('metric-' + key).textContent = value;
      $('box-' + key).className =
        'metric-box ' + (p / n < 0.5 || t / n > 50 ? 'bad' : 'good');
      label((j ? '生活区  ' : '引擎室  ') + value, j ? 386 : 65, 38);
    }
    label(door ? '气闸开启' : '气闸关闭', 308, 391, '#ffcf65');
    label(
      breach ? '真空 →' : '外壁完好',
      635,
      211,
      breach ? '#ff977a' : '#a5bfd7',
    );
    label(pressView ? '气压 · 紫低 / 青高' : '温度 · 蓝冷 / 红热', 46, 391);
  }
  canvas.style.cursor = 'pointer';
  canvas.onclick = (e) => {
    const p = point(e),
      x = Math.floor(p.x / 15),
      y = Math.floor(p.y / 15);
    if (x === 22 && opening(y)) toggleDoor();
    else if (x === 41 && opening(y)) $('toggle-breach').onclick();
    else if (mask[at(x, y)] === 1) {
      spawn(p.x, p.y);
      draw();
    }
  };
  $('toggle-door').onclick = toggleDoor;
  $('toggle-breach').onclick = () => {
    breach = !breach;
    layout();
    sync();
  };
  $('toggle-heater').onclick = () => {
    heater = !heater;
    sync();
  };
  $('view-both').onclick = () => {
    pressView = false;
    sync();
  };
  $('view-press').onclick = () => {
    pressView = true;
    sync();
  };
  $('reset').onclick = reset;
  $('opt-arrows').onchange = draw;
  for (const k of ['kpress', 'ktemp'])
    $(k).oninput = () =>
      ($('val-' + k).textContent = Number($(k).value).toFixed(2));

  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    lag += Math.min(80, now - (last ?? now));
    last = now;
    while (lag >= 1000 / 60) {
      step();
      lag -= 1000 / 60;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  reset();
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      visible = e.isIntersecting && e.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
