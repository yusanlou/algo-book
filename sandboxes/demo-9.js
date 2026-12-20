(() => {
  'use strict';
  const canvas = document.getElementById('v09-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2;
  function label(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  canvas.style.touchAction = 'none';
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(719.999, ((e.clientX - b.left) * 720) / b.width)),
      Math.max(0, Math.min(419.999, ((e.clientY - b.top) * 420) / b.height)),
    ];
  }
  const slow = document.getElementById('v09-speed-slow'),
    fast = document.getElementById('v09-speed-fast'),
    steps = document.getElementById('v09-metric-steps'),
    phase = document.getElementById('v09-metric-phase'),
    info = document.getElementById('v09-metric-info');
  const rules = document.querySelectorAll('[data-v09-rule]');
  const colors = ['#091327', '#57ecdf', '#ffb84d', '#ae82ff'];
  const map = new Uint8Array(180 * 105),
    dx = [0, 1, 0, -1],
    dy = [-1, 0, 1, 0];
  const trail = document.createElement('canvas');
  trail.width = 720;
  trail.height = 420;
  const grid = trail.getContext('2d');
  let ants = [],
    count = 0,
    rule = 'RL',
    rapid = true,
    elapsed = 0;
  function reset() {
    map.fill(0);
    grid.fillStyle = colors[0];
    grid.fillRect(0, 0, 720, 420);
    ants = [{ x: 90, y: 52, d: 3 }];
    count = elapsed = 0;
    draw();
  }
  function run(n) {
    for (let i = 0; i < n; i++) {
      for (const a of ants) {
        const k = a.x + a.y * 180;
        a.d = (a.d + (rule[map[k]] === 'R' ? 1 : 3)) % 4;
        map[k] = (map[k] + 1) % rule.length;
        grid.fillStyle = colors[map[k]];
        grid.fillRect(a.x * 4, a.y * 4, 4, 4);
        a.x = (a.x + dx[a.d] + 180) % 180;
        a.y = (a.y + dy[a.d] + 105) % 105;
      }
    }
    count += n;
  }
  function advance(dt) {
    if (rapid) run(80);
    else {
      elapsed += dt;
      const ticks = Math.floor(elapsed * 2 + 1e-9);
      if (!ticks) return false;
      elapsed -= ticks / 2;
      run(ticks);
    }
  }
  function draw() {
    ctx.drawImage(trail, 0, 0);
    for (const a of ants) {
      const x = 4 * a.x + 2,
        y = 4 * a.y + 2;
      circle(x, y, rapid ? 7 : 10, '#ff35463f');
      circle(x, y, 4.2, '#fff2dc');
      circle(x, y, 3.4, '#ff203c');
      if (!rapid) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((a.d * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(4, -6);
        ctx.lineTo(-4, -6);
        ctx.closePath();
        ctx.fillStyle = '#ff3544';
        ctx.strokeStyle = 'white';
        ctx.stroke();
        ctx.fill();
        ctx.restore();
      }
    }
    label(steps, count);
    label(info, ants.length + ' 只 · ' + rule);
    label(
      phase,
      count < 500
        ? '初期对称'
        : rule === 'RL' && count >= 10400 && ants.length === 1
          ? '🚀 高速公路已涌现！'
          : rule === 'LLRR'
            ? '对称神殿'
            : '混沌涂鸦',
    );
  }
  function speed(value) {
    rapid = value;
    elapsed = 0;
    slow.classList.toggle('active', !rapid);
    fast.classList.toggle('active', rapid);
    draw();
  }
  slow.onclick = () => speed(false);
  fast.onclick = () => speed(true);
  for (const b of rules)
    b.onclick = () => {
      rule = b.dataset.v09Rule;
      for (const other of rules) other.classList.toggle('active', other === b);
      reset();
    };
  document.getElementById('v09-jump-highway').onclick = () => {
    run(rule === 'RL' && count < 10600 ? 10650 - count : 2000);
    elapsed = 0;
    draw();
  };
  document.getElementById('v09-reset').onclick = reset;
  canvas.onpointerdown = (e) => {
    const [x, y] = point(e);
    ants.push({ x: Math.floor(x / 4), y: Math.floor(y / 4), d: 0 });
    draw();
  };
  reset();

  const pause = document.getElementById('v09-pause');
  let visible = false,
    paused = false,
    frame = 0,
    last = null;
  function animate(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 1);
    last = now;
    if (advance(dt) !== false) draw();
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused) frame = requestAnimationFrame(animate);
  }
  pause.onclick = () => {
    paused = !paused;
    label(pause, paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
  label(pause, '⏸ 暂停');
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
