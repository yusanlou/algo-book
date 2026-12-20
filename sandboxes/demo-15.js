(() => {
  'use strict';
  const $ = (key) => document.getElementById('v15-' + key),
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

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ground = (x) => 306 + 23 * Math.sin(x / 86) + 10 * Math.cos(x / 41);
  let spider = false,
    target = { x: 485, y: 135 },
    body = 360,
    arm,
    legs,
    group = 0;
  const root = { x: 360, y: 350 };
  function chain(a, b, n, length) {
    return Array.from({ length: n + 1 }, (_, i) => ({
      x:
        a.x +
        ((b.x - a.x) * i) / n +
        length * 0.3 * Math.sin((Math.PI * i) / n),
      y: a.y + ((b.y - a.y) * i) / n,
    }));
  }
  function reach(from, to, len) {
    const d = dist(from, to);
    if (d < 1e-8) return { x: from.x, y: from.y - len };
    return {
      x: from.x + ((to.x - from.x) * len) / d,
      y: from.y + ((to.y - from.y) * len) / d,
    };
  }
  function solve(p, base, goal, length, side = 0) {
    const n = p.length - 1,
      len = length / n;
    if (dist(base, goal) >= length) {
      p[0] = base;
      for (let i = 1; i <= n; i++) p[i] = reach(p[i - 1], goal, len);
    } else {
      for (let j = 0; j < +$('iter').value; j++) {
        p[n] = goal;
        for (let i = n - 1; i >= 0; i--) p[i] = reach(p[i + 1], p[i], len);
        p[0] = base;
        for (let i = 1; i <= n; i++) p[i] = reach(p[i - 1], p[i], len);
      }
    }
    // 将朝内的膝盖绕髋到脚尖的直线镜像，保持两段骨长。
    if (side && $('opt-pole').checked) {
      const dx = p[2].x - base.x,
        dy = p[2].y - base.y;
      const h =
        ((p[1].x - base.x) * dy - (p[1].y - base.y) * dx) /
        (dx * dx + dy * dy || 1);
      if (h * side < 0)
        p[1] = { x: p[1].x - 2 * h * dy, y: p[1].y + 2 * h * dx };
    }
    return dist(p[n], goal);
  }
  const hip = (i) => ({ x: body + (i - 1.5) * 19, y: ground(body) - 98 });
  function foot(i, lead = 0) {
    const x = body + [-111, -51, 51, 111][i] + lead;
    return { x, y: ground(x) };
  }
  function reset() {
    arm = chain(root, target, +$('segs').value, 280);
    body = clamp(target.x, 135, 585);
    group = 0;
    legs = Array.from({ length: 4 }, (_, i) => ({
      p: chain(hip(i), foot(i), 2, 176),
      goal: foot(i),
    }));
    update(0);
    draw();
  }
  function update(dt) {
    if (!spider) {
      solve(arm, root, target, 280);
      return;
    }
    const delta = clamp(target.x, 135, 585) - body;
    body += clamp(delta * (1 - Math.exp(-6 * dt)), -148 * dt, 148 * dt);
    if (!legs.some((l) => l.step)) {
      for (let k = 0; k < 2; k++) {
        const pair = [group, group + 2];
        group = 1 - group;
        if (!pair.some((i) => dist(legs[i].goal, foot(i)) > 22)) continue;
        for (const i of pair) {
          const l = legs[i];
          l.step = { a: l.goal, b: foot(i, clamp(delta, -31, 31)), t: 0 };
        }
        break;
      }
    }
    legs.forEach((l, i) => {
      const s = l.step;
      if (s) {
        s.t = Math.min(1, s.t + dt / 0.19);
        const u = s.t * s.t * (3 - 2 * s.t),
          x = s.a.x + (s.b.x - s.a.x) * u;
        l.goal = { x, y: ground(x) - 28 * Math.sin(s.t * Math.PI) };
        if (s.t === 1) l.step = null;
      }
      l.err = solve(l.p, hip(i), l.goal, 176, i < 2 ? -1 : 1);
    });
  }
  function dot(p, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, 7);
    c.fill();
  }
  function render(p, goal, color) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i];
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      const w = spider ? 8 : 18 - (10 * i) / p.length;
      for (const [width, ink] of [
        [w + 6, '#06111f'],
        [w, color],
        [2, '#ffffff61'],
      ]) {
        c.lineWidth = width;
        c.strokeStyle = ink;
        c.stroke();
      }
    }
    if ($('opt-debug').checked) {
      p.forEach((q) => {
        dot(q, 6, '#102440');
        dot(q, 3, '#abffff');
      });
      c.strokeStyle = '#ffbc59';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(goal.x, goal.y, 10, 0, 7);
      c.stroke();
      c.fillStyle = '#ffbc59';
      c.fillRect(goal.x - 4, goal.y - 1, 8, 2);
      c.fillRect(goal.x - 1, goal.y - 4, 2, 8);
    }
  }
  function draw() {
    backdrop();
    let err;
    if (spider) {
      c.beginPath();
      for (let x = 0; x <= 720; x += 2) c.lineTo(x, ground(x));
      c.strokeStyle = '#539db6';
      c.lineWidth = 3;
      c.stroke();
      c.lineTo(720, 420);
      c.lineTo(0, 420);
      c.fillStyle = '#19324a';
      c.fill();
      legs.forEach((l, i) =>
        render(l.p, l.goal, i % 2 ? '#69ead7' : '#548fcf'),
      );
      const y = hip(0).y;
      c.fillStyle = '#326696';
      c.beginPath();
      c.ellipse(body, y - 9, 46, 24, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#8adfff';
      c.stroke();
      for (const d of [-1, 1])
        dot({ x: body + d * 13, y: y - 13 }, 5, '#89ffe4');
      err = Math.max(...legs.map((l) => l.err));
    } else {
      if ($('opt-debug').checked) {
        c.strokeStyle = '#315072';
        c.lineWidth = 1;
        c.setLineDash([5, 7]);
        c.beginPath();
        c.arc(root.x, root.y, 280, 0, 7);
        c.stroke();
        c.setLineDash([]);
      }
      dot(root, 22, '#23486a');
      render(arm, target, '#38c6bf');
      err = dist(arm[arm.length - 1], target);
    }
    c.fillStyle = '#c9dff4';
    c.fillText(
      spider
        ? '交替迈步  ·  显示四足最大误差'
        : '移动指针控制末端  ·  虚线为最大臂展',
      20,
      28,
    );
    label('metric-err', err.toFixed(2) + ' px');
    label('metric-len', spider ? '176 px × 4' : '280 px');
  }
  canvas.onpointermove = canvas.onpointerdown = (e) => {
    target = point(e);
  };
  for (const mode of ['arm', 'spider'])
    $('mode-' + mode).onclick = () => {
      spider = mode === 'spider';
      $('mode-arm').classList.toggle('active-good', !spider);
      $('mode-spider').classList.toggle('active-good', spider);
      reset();
    };
  $('segs').oninput = () => {
    label('val-segs', $('segs').value + ' 节');
    if (!spider) reset();
  };
  $('iter').oninput = () => label('val-iter', $('iter').value + ' 轮');
  $('opt-debug').onchange = draw;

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
  reset();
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
