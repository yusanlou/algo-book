(() => {
  'use strict';
  const canvas = document.getElementById('v07-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2,
    random = Math.random;
  function label(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
  }
  canvas.style.touchAction = 'none';
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(719.999, ((e.clientX - b.left) * 720) / b.width)),
      Math.max(0, Math.min(419.999, ((e.clientY - b.top) * 420) / b.height)),
    ];
  }

  const waves = [];
  function ripple(x, y, radius, color) {
    waves.push({ x, y, radius, color, age: 0 });
    if (waves.length > 16) waves.shift();
  }
  function drawWaves() {
    ctx.save();
    for (const w of waves) {
      ctx.globalAlpha = 0.95 * (1 - w.age);
      ctx.beginPath();
      ctx.arc(w.x, w.y, 4 + w.radius * w.age, 0, tau);
      ctx.lineWidth = 3;
      ctx.strokeStyle = ctx.shadowColor = w.color;
      ctx.shadowBlur = 10;
      ctx.stroke();
    }
    ctx.restore();
  }
  function ageWaves(dt) {
    for (const w of waves) w.age += dt;
    while (waves.length && waves[0].age >= 1) waves.shift();
  }
  const eta = document.getElementById('v07-eta'),
    rad = document.getElementById('v07-rad'),
    chart = document.getElementById('v07-chart').getContext('2d');
  const metric = document.getElementById('v07-metric-phi'),
    state = document.getElementById('v07-metric-state'),
    box = document.getElementById('v07-box-phi');
  const modes = [
      document.getElementById('v07-mode-rout'),
      document.getElementById('v07-mode-crit'),
      document.getElementById('v07-mode-charge'),
    ],
    levels = [4.2, 1.8, 0.3];
  const flock = Array.from({ length: 220 }, () => ({
    x: random() * 720,
    y: random() * 420,
    a: random() * tau,
  }));
  let elapsed = 0,
    ticks = 0,
    phi = 0;
  const history = [];
  function measure(sample) {
    let x = 0,
      y = 0;
    for (const p of flock) {
      x += Math.cos(p.a);
      y += Math.sin(p.a);
    }
    phi = Math.hypot(x, y) / flock.length;
    if (sample) {
      history.push(phi);
      if (history.length > 150) history.shift();
    }
  }
  function step() {
    const radius2 = rad.value ** 2,
      noise = +eta.value;
    for (const p of flock) {
      p.cos = Math.cos(p.a);
      p.sin = Math.sin(p.a);
    }
    for (const p of flock) {
      let sumSin = 0,
        sumCos = 0;
      for (const q of flock) {
        let dx = Math.abs(p.x - q.x),
          dy = Math.abs(p.y - q.y);
        dx = Math.min(dx, 720 - dx);
        dy = Math.min(dy, 420 - dy);
        if (dx * dx + dy * dy <= radius2) {
          sumSin += q.sin;
          sumCos += q.cos;
        }
      }
      let intensity = noise;
      for (const w of waves)
        if (w.color === red && (p.x - w.x) ** 2 + (p.y - w.y) ** 2 < 115 ** 2)
          intensity = Math.max(intensity, tau * (1 - w.age ** 3));
      p.nextAngle = Math.atan2(sumSin, sumCos) + (random() - 0.5) * intensity;
    }
    for (const p of flock) {
      p.a = p.nextAngle;
      p.x = (720 + p.x + 2.45 * Math.cos(p.a)) % 720;
      p.y = (420 + p.y + 2.45 * Math.sin(p.a)) % 420;
    }
    measure(++ticks % 5 === 0);
  }
  function advance(dt) {
    elapsed += dt;
    if (elapsed < 1 / 60) return false;
    while (elapsed >= 1 / 60) {
      ageWaves(1 / 60);
      step();
      elapsed -= 1 / 60;
    }
  }
  function draw() {
    ctx.fillStyle = '#081323';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#243349';
    for (let x = 12; x < 720; x += 24)
      for (let y = 12; y < 420; y += 24) ctx.fillRect(x, y, 1.5, 1.5);
    for (const p of flock) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      const angleDeg = (p.a * 360) / tau;
      ctx.fillStyle = `hsl(${angleDeg}, 82%, 62%)`;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(-16, -1, 14, 2);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, 4.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawWaves();
    label(metric, phi.toFixed(2));
    label(state, phi > 0.8 ? '整齐冲锋' : phi > 0.4 ? '局部结队' : '四散奔逃');
    box.classList.toggle('good', phi > 0.6);
    box.classList.toggle('bad', phi <= 0.6);
    chart.fillStyle = '#101c30';
    chart.fillRect(0, 0, 300, 54);
    chart.fillStyle = '#2c4058';
    chart.fillRect(0, 27, 300, 1);
    chart.beginPath();
    history.forEach((v, i) =>
      chart.lineTo(298 - 2 * (history.length - i - 1), 51 - 48 * v),
    );
    chart.lineTo(300, 51 - 48 * phi);
    chart.strokeStyle = '#62e9ca';
    chart.lineWidth = 2;
    chart.stroke();
  }
  function sync() {
    const value = (+eta.value).toFixed(2);
    label(document.getElementById('v07-metric-eta'), value);
    label(document.getElementById('v07-val-eta'), value + ' rad');
    label(document.getElementById('v07-val-rad'), rad.value + ' px');
    modes.forEach((b, i) =>
      b.classList.toggle('active', +eta.value === levels[i]),
    );
  }
  eta.oninput = rad.oninput = sync;
  modes.forEach(
    (b, i) =>
      (b.onclick = () => {
        eta.value = levels[i];
        sync();
      }),
  );
  document.getElementById('v07-horn').onclick = () => {
    eta.value = 0.25;
    sync();
    ripple(360, 210, 425, '#ffcf55');
    draw();
  };
  const red = '#ff4b53';
  canvas.onpointerdown = (e) => {
    const [x, y] = point(e);
    ripple(x, y, 145, red);
    for (const p of flock)
      if ((p.x - x) ** 2 + (p.y - y) ** 2 < 115 ** 2) p.a = random() * tau;
    measure(true);
    draw();
  };
  sync();
  measure(true);

  const pause = document.getElementById('v07-pause');
  let visible = false,
    paused = false,
    frame = 0,
    last = null;
  function animate(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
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
  draw();
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
