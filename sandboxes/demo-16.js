(() => {
  'use strict';
  const $ = (key) => document.getElementById('v16-' + key),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  canvas.style.touchAction = 'none';
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 720) / r.width,
      y: ((e.clientY - r.top) * 420) / r.height,
    };
  }
  function label(key, text) {
    if ($(key).textContent !== text) $(key).textContent = text;
  }
  function backdrop() {
    c.fillStyle = '#0b1527';
    c.fillRect(0, 0, 720, 420);
    c.fillStyle = '#25354a';
    for (let x = 8; x < 720; x += 24)
      for (let y = 8; y < 420; y += 24) c.fillRect(x, y, 1.6, 1.6);
    c.font = '13px system-ui';
    c.lineCap = 'round';
  }

  const presets = {
    snappy: [2.6, 0.42, 1.2],
    heavy: [1.4, 1.14, 0],
    antic: [2, 0.52, -2.2],
    jelly: [2.1, 0.1, 1.5],
  };
  const red = '#ff697a',
    green = '#44edac',
    gray = '#b5c5da';
  let target = { x: 210, y: 129 },
    prev = target,
    lerp = { ...target },
    pos = { ...target },
    vel = { x: 0, y: 0 };
  let time = 0,
    history = [
      [-4, 210, 210, 210],
      [0, 210, 210, 210],
    ],
    trail = [];
  function sync() {
    const f = +$('f').value,
      z = +$('z').value,
      r = +$('r').value;
    label('val-f', f.toFixed(1) + ' Hz');
    label('val-z', z.toFixed(2));
    label('val-r', r.toFixed(1));
    label(
      'metric-feel',
      r < 0
        ? '反向预冲'
        : z < 0.22
          ? '果冻抖动'
          : z < 1
            ? '欠阻尼 Q 弹'
            : z === 1
              ? '临界阻尼'
              : '过阻尼稳停',
    );
    for (const [name, values] of Object.entries(presets))
      $('preset-' + name).classList.toggle(
        'active-good',
        values.every((v, i) => v === [f, z, r][i]),
      );
  }
  for (const key of 'fzr') $(key).oninput = sync;
  for (const [name, values] of Object.entries(presets))
    $('preset-' + name).onclick = () => {
      values.forEach((v, i) => ($('fzr'[i]).value = v));
      sync();
    };
  $('pulse').onclick = () => {
    target = { x: target.x < 360 ? 510 : 210, y: 129 };
    draw();
  };
  canvas.onpointermove = canvas.onpointerdown = (e) => {
    const p = point(e);
    if (p.y >= 0 && p.y < 250) target = p;
  };
  function update(dt) {
    const f = +$('f').value,
      z = +$('z').value,
      r = +$('r').value;
    const k1 = z / (Math.PI * f),
      k2 = 1 / (2 * Math.PI * f) ** 2,
      k3 = (r * z) / (2 * Math.PI * f);
    const k2s = Math.max(k2, (dt * dt) / 2 + (dt * k1) / 2, dt * k1);
    for (const axis of 'xy') {
      const x = target[axis],
        xd = (x - prev[axis]) / dt;
      lerp[axis] += (x - lerp[axis]) * (1 - Math.exp(-7 * dt));
      pos[axis] += dt * vel[axis];
      vel[axis] += (dt * (x + k3 * xd - pos[axis] - k1 * vel[axis])) / k2s;
    }
    prev = target;
    time += dt;
    history.push([time, target.x, lerp.x, pos.x]);
    while (history[1][0] < time - 4) history.shift();
    trail.push({ time, ...pos });
    while (trail[0].time < time - 0.19) trail.shift();
  }
  function draw() {
    backdrop();
    const speed = Math.hypot(vel.x, vel.y);
    label('metric-vel', Math.round(speed) + ' px/s');
    c.save();
    c.beginPath();
    c.rect(0, 0, 720, 250);
    c.clip();
    c.strokeStyle = gray;
    c.lineWidth = 1.5;
    c.setLineDash([4, 4]);
    c.strokeRect(target.x - 24, target.y - 24, 48, 48);
    c.setLineDash([]);
    c.fillStyle = red;
    c.fillRect(lerp.x - 18, lerp.y - 18, 36, 36);
    c.fillStyle = green;
    for (const p of trail) {
      c.globalAlpha = 0.17 * (1 - (time - p.time) / 0.19);
      c.fillRect(p.x - 9, p.y - 9, 18, 18);
    }
    c.globalAlpha = 1;
    c.translate(pos.x, pos.y);
    if ($('opt-squash').checked) {
      const s = 1 + Math.min(0.9, speed / 2600),
        a = Math.atan2(vel.y, vel.x);
      c.rotate(a);
      c.scale(s, 1 / s);
      c.rotate(-a);
    }
    c.fillRect(-13, -13, 26, 26);
    c.restore();
    c.fillStyle = '#071120';
    c.fillRect(0, 250, 720, 170);
    c.fillStyle = gray;
    c.fillText('目标 X  ·  最近 4 秒', 18, 273);
    c.fillStyle = red;
    c.fillText('■  Lerp', 185, 273);
    c.fillStyle = green;
    c.fillText('■  二阶动力学', 265, 273);
    let low = 0,
      high = 720;
    for (const row of history) {
      low = Math.min(low, row[3]);
      high = Math.max(high, row[3]);
    }
    const y = (x) => 405 - (119 * (x - low)) / (high - low);
    c.fillStyle = '#1f3449';
    for (let x = 0; x <= 720; x += 180) c.fillRect(0, y(x), 720, 1);
    for (let i = 1; i <= 4; i++) c.fillRect(720 - i * 180, 283, 1, 125);
    for (const i of [1, 2, 3]) {
      c.strokeStyle = [null, gray, red, green][i];
      c.lineWidth = i === 1 ? 1.6 : 2.3;
      c.setLineDash(i === 1 ? [6, 5] : []);
      c.beginPath();
      let last = history[0][i];
      for (const row of history) {
        const x = 720 - (time - row[0]) * 180;
        if (i === 1) c.lineTo(x, y(last));
        c.lineTo(x, y(row[i]));
        last = row[i];
      }
      c.stroke();
    }
  }

  let visible = false,
    paused = false,
    frame,
    last;
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && !paused)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt) update(dt);
    draw();
    if (visible && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  $('pause').onclick = () => {
    paused = !paused;
    label('pause', paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
  sync();
  $('opt-squash').onchange = draw;
  draw();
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
