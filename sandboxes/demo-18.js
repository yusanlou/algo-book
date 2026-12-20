(() => {
  'use strict';
  const $ = (key) => document.getElementById('v18-' + key),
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

  const floor = 372,
    pose = [
      [0, -220],
      [0, -184],
      [0, -108],
      [-38, -148],
      [38, -148],
      [-51, -104],
      [51, -104],
      [-22, -58],
      [22, -58],
      [-33, -8],
      [33, -8],
    ];
  const bones = [
    [0, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [3, 5],
    [4, 6],
    [2, 7],
    [2, 8],
    [7, 9],
    [8, 10],
  ].map(([a, b]) => [
    a,
    b,
    Math.hypot(pose[a][0] - pose[b][0], pose[a][1] - pose[b][1]),
  ]);
  let body,
    balls,
    mode = 'active',
    time,
    grab,
    feet,
    stride,
    power,
    stun;
  canvas.style.touchAction = 'none';
  function reset() {
    body = pose.map(([x, y], i) => ({
      x: x + 360,
      y: y + floor,
      px: x + 360,
      py: y + floor,
      r: i === 0 ? 21 : 8,
    }));
    body[0].px -= 0.6;
    balls = [];
    time = power = stun = 0;
    feet = [327, 393];
    grab = stride = null;
    canvas.style.cursor = 'grab';
    paused = false;
    $('pause').textContent = '⏸ 暂停';
    schedule();
    draw();
  }
  function balance() {
    const [h, ch, hip] = body;
    return (h.x + 2 * ch.x + 2 * hip.x) / 5;
  }
  function step() {
    const drunk = mode === 'drunk',
      strength =
        mode === 'dead' ? 0 : Number($('muscle').value) * (drunk ? 0.36 : 1),
      freq = Number($('walk').value);
    time += 0.06 * freq;
    const center = balance(),
      base = (feet[0] + feet[1]) / 2,
      offset = center - base;
    const sway = drunk
      ? 40 * Math.sin(time) + 15 * Math.sin(2.4 * time)
      : 2 * Math.sin(time);
    let lift = 0;
    if (strength && $('opt-walk').checked && freq) {
      if (
        !stride &&
        (Math.abs(offset + sway * 0.42) > 15 || feet[1] - feet[0] > 90)
      ) {
        const i =
          feet[1] - feet[0] > 90
            ? center >= base
              ? 0
              : 1
            : offset + sway * 0.42 > 0
              ? 1
              : 0;
        stride = {
          i,
          start: feet[i],
          end: clamp(center + (i ? 33 : -33) + sway * 0.45, 12, 708),
          t: 0,
        };
      }
      if (stride) {
        stride.t = Math.min(1, stride.t + 0.065 * freq);
        feet[stride.i] = stride.start + (stride.end - stride.start) * stride.t;
        lift = Math.sin(stride.t * Math.PI) * 26;
        if (stride.t >= 1) stride = null;
      }
    } else stride = null;
    // 目标姿势由支撑脚和重心共同决定。离地后减弱肌肉，落地再恢复。
    const ground = Math.max(...body.map((p) => p.y + p.r)),
      gain =
        strength * (stun > 0 ? 0.12 : 1) * clamp((ground - 285) / 77, 0.04, 1);
    if (stun > 0) stun--;
    let effort = 0;
    body.forEach((p, i) => {
      const { x, y } = p,
        vx = x - p.px,
        vy = y - p.py,
        [dx, dy] = pose[i];
      const leg = i >= 7,
        side = (i - 7) % 2,
        up = leg && stride?.i === side ? lift : 0;
      const target = clamp(base + offset * 0.78, 64, 656) + sway * (-dy / 220);
      let tx = target + dx,
        ty = floor + dy - up;
      if (leg)
        tx =
          i >= 9
            ? feet[side]
            : (target + feet[side]) / 2 + dx * 0.24 + up * 0.6;
      if (i === 5 || i === 6) tx += Math.sin(time * 2) * (drunk ? 23 : 4);
      const kp = i >= 9 ? 0.12 : 0.065,
        kd = i >= 9 ? 0.43 : 0.27;
      const fx = clamp(kp * (tx - x) - kd * vx, -3, 3) * gain,
        fy = clamp(kp * (ty - y) - kd * vy - 0.48, -3.6, 3) * gain;
      effort += Math.hypot(fx, fy);
      p.px = x;
      p.py = y;
      p.x += vx * 0.991 + fx;
      p.y += vy * 0.991 + 0.38 + fy;
    });
    power = 0.86 * power + 0.14 * Math.min(100, effort * 6);
    for (const b of balls) {
      b.x += b.vx;
      b.y += b.vy += 0.13;
      if (b.y > floor - b.r) {
        b.y = floor - b.r;
        b.vy *= -0.55;
      }
      for (const p of body) {
        const d = dist(b, p) || 1;
        if (d >= b.r + p.r) continue;
        const nx = (p.x - b.x) / d,
          ny = (p.y - b.y) / d;
        const j =
          Math.max(0, (b.vx - (p.x - p.px)) * nx + (b.vy - (p.y - p.py)) * ny) *
          1.35;
        p.x += nx * (b.r + p.r - d);
        p.y += ny * (b.r + p.r - d);
        if (j > 10) stun = 19;
        p.px -= nx * j * 1.6;
        p.py -= ny * j - 0.65 * j;
        b.vx -= nx * j * 0.24;
        b.vy -= ny * j * 0.24;
      }
    }
    balls = balls.filter((b) => b.x > -30 && b.x < 750 && --b.life > 0);
    for (let k = 0; k < 14; k++) {
      for (const [a, b, len] of bones) {
        const p = body[a],
          q = body[b],
          d = dist(p, q) || 0.001,
          f = ((d - len) / d) * 0.5,
          dx = (q.x - p.x) * f,
          dy = (q.y - p.y) * f;
        p.x += dx;
        p.y += dy;
        q.x -= dx;
        q.y -= dy;
      }
      if (grab) {
        grab.p.x = grab.x;
        grab.p.y = grab.y;
      }
      for (const p of body) {
        p.x = clamp(p.x, p.r, 720 - p.r);
        p.y = clamp(p.y, p.r, floor - p.r);
        if (p.y === floor - p.r) {
          p.px += (p.x - p.px) * 0.09;
          p.py = p.y;
        }
      }
    }
  }
  function draw() {
    c.fillStyle = '#101e32';
    c.fillRect(0, 0, 720, 420);
    for (let x = 0; x <= 720; x += 40)
      line({ x, y: 0 }, { x, y: floor }, '#1b3047', 1);
    c.fillStyle = '#253b51';
    c.fillRect(0, floor, 720, 48);
    line({ x: 0, y: floor }, { x: 720, y: floor }, '#83a6bf', 3);
    const [h, ch, hip] = body,
      tilt = Math.round(
        (Math.atan2(ch.x - hip.x, hip.y - ch.y) * 180) / Math.PI,
      );
    const off = mode === 'dead' || !Number($('muscle').value),
      color = off ? '#a6aec0' : mode === 'drunk' ? '#ffc457' : '#4be6bf';
    const state = off
      ? '肌肉放松'
      : grab
        ? '被揪住了'
        : hip.y > 310
          ? '正在爬起'
          : Math.abs(tilt) > 22
            ? '失去平衡'
            : stride
              ? '迈步调整'
              : mode === 'drunk'
                ? '摇摇晃晃'
                : '稳稳站立';
    c.lineCap = 'round';
    if (!off) {
      const x = balance();
      c.setLineDash([4, 6]);
      line({ x, y: hip.y }, { x, y: floor }, color, 1);
      c.setLineDash([]);
      dot({ x, y: floor }, 5, color);
    }
    for (const [a, b] of bones)
      line(
        body[a],
        body[b],
        b === 2 ? color : b % 2 ? '#8aa8cd' : '#e1efff',
        b === 2 ? 16 : 10,
      );
    for (const p of body) dot(p, p.r, p === grab?.p ? '#fff' : color);
    c.save();
    c.translate(h.x, h.y);
    c.rotate(Math.atan2(h.x - ch.x, ch.y - h.y));
    for (const x of [-7, 7]) dot({ x, y: -2 }, 3, '#152239');
    c.restore();
    for (const b of balls) {
      dot(b, b.r, '#ff7722');
      dot({ x: b.x - 7, y: b.y - 8 }, 5, '#ffce73');
    }
    label(state, 20, 30, color);
    label('拖动身体任意部位，松手甩出', 20, 402);
    $('metric-bal').textContent = state;
    $('metric-tilt').textContent = '倾角：' + tilt + '°';
    $('metric-power').textContent = Math.round(power) + '%';
    $('box-bal').className =
      'metric-box ' + (off || Math.abs(tilt) > 22 ? 'bad' : 'good');
  }
  canvas.onpointerdown = (e) => {
    const pos = point(e);
    let best = 26,
      p;
    for (const [a, b] of bones) {
      const u = body[a],
        v = body[b],
        x = v.x - u.x,
        y = v.y - u.y,
        t = clamp(
          ((pos.x - u.x) * x + (pos.y - u.y) * y) / (x * x + y * y),
          0,
          1,
        );
      const d = dist(pos, { x: u.x + t * x, y: u.y + t * y });
      if (d < best) {
        p = t < 0.5 ? u : v;
        best = d;
      }
    }
    if (!p) return;
    canvas.setPointerCapture(e.pointerId);
    grab = {
      p,
      x: p.x,
      y: p.y,
      dx: p.x - pos.x,
      dy: p.y - pos.y,
      id: e.pointerId,
    };
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = (e) => {
    if (grab?.id === e.pointerId) {
      const p = point(e);
      grab.x = clamp(p.x + grab.dx, 8, 712);
      grab.y = clamp(p.y + grab.dy, 8, floor - 8);
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === grab?.id) {
      grab = null;
      canvas.style.cursor = 'grab';
    }
  };
  for (const key of ['dead', 'active', 'drunk'])
    $('mode-' + key).onclick = () => {
      mode = key;
      for (const k of ['dead', 'active', 'drunk'])
        $('mode-' + k).className =
          'btn' +
          (mode === k ? (k === 'dead' ? ' active-bad' : ' active-good') : '');
      body[0].px -= 1;
      draw();
    };
  $('throw-ball').onclick = () => {
    balls.push({ x: 22, y: 195, r: 22, vx: 23, vy: 0, life: 145 });
    draw();
  };
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
  };
  $('reset').onclick = reset;
  $('muscle').oninput = () =>
    ($('val-muscle').textContent = Number($('muscle').value).toFixed(2));
  $('walk').oninput = () =>
    ($('val-walk').textContent = Number($('walk').value).toFixed(1) + '×');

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
