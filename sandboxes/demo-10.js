(() => {
  'use strict';
  const canvas = document.getElementById('v10-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2,
    random = Math.random;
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
      ctx.arc(w.x, w.y, 4 + (w.radius - 4) * w.age, 0, tau);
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
  const k = document.getElementById('v10-k'),
    spread = document.getElementById('v10-spread'),
    local = document.getElementById('v10-opt-local'),
    metric = document.getElementById('v10-metric-r'),
    state = document.getElementById('v10-metric-state'),
    box = document.getElementById('v10-box-r');
  const chaos = document.getElementById('v10-mode-chaos'),
    sync = document.getElementById('v10-mode-sync'),
    wave = document.getElementById('v10-mode-wave');
  const night = document.createElement('canvas');
  night.width = 720;
  night.height = 420;
  const g = night.getContext('2d'),
    sky = g.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, '#060e2b');
  sky.addColorStop(0.55, '#143458');
  sky.addColorStop(1, '#052a32');
  g.fillStyle = sky;
  g.fillRect(0, 0, 720, 420);
  for (let i = 0; i < 165; i++) {
    g.fillStyle = 'rgba(192,222,255,' + random() * 0.6 + ')';
    g.fillRect(random() * 720, random() * 192, 1.4, 1.4);
  }
  for (let j = 0; j < 4; j++) {
    g.fillStyle = ['#112d49', '#0d2a40', '#092636', '#06202b'][j];
    g.beginPath();
    g.moveTo(0, 420);
    for (let x = 0; x <= 720; x += 2)
      g.lineTo(
        x,
        215 +
          58 * j +
          23 * Math.sin(x / 100 + j * 2) +
          9 * Math.cos(x / 39 + j),
      );
    g.lineTo(720, 420);
    g.fill();
  }
  for (let i = 0; i < 2400; i++) {
    const x = random() * 720,
      y = 248 + random() * 186,
      h = (y - 220) * (0.04 + 0.17 * random());
    g.strokeStyle = i % 2 ? '#31737555' : '#03192599';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x, y - h / 2, x + random() * 16 - 8, y - h);
    g.stroke();
  }
  const glow = document.createElement('canvas');
  glow.width = glow.height = 72;
  const light = glow.getContext('2d'),
    halo = light.createRadialGradient(36, 36, 0, 36, 36, 36);
  halo.addColorStop(0, '#fffcc2');
  halo.addColorStop(0.12, '#e9ff7299');
  halo.addColorStop(0.45, '#acff433a');
  halo.addColorStop(1, '#83ef3700');
  light.fillStyle = halo;
  light.fillRect(0, 0, 72, 72);
  const bugs = Array.from({ length: 120 }, (_, i) => {
    let x = 20 + ((i % 15) + random() * 0.75) * 46,
      y = 28 + (Math.floor(i / 15) + random() * 0.8) * 47;
    if (Math.hypot(x - 628, y - 328) < 94) x -= 160;
    return { x, y, theta: random() * tau, offset: random() * 2 - 1 };
  });
  for (const b of bugs)
    b.neighbors = bugs.filter(
      (q) => q !== b && Math.hypot(b.x - q.x, b.y - q.y) < 84,
    );
  let r = 0,
    psi = 0,
    held = null,
    beat = 0;
  function measure() {
    let x = 0,
      y = 0;
    for (const b of bugs) {
      x += Math.cos(b.theta);
      y += Math.sin(b.theta);
    }
    r = Math.hypot(x, y) / bugs.length;
    psi = Math.atan2(y, x);
  }
  function strike(x, y) {
    ripple(x, y, 140, '#ffda68');
    for (const b of bugs)
      if ((b.x - x) ** 2 + (b.y - y) ** 2 <= 140 ** 2) {
        // 敲击时刻是新节拍的亮峰，沿最短圆弧拉近。
        b.theta += 0.9 * Math.atan2(-Math.sin(b.theta), Math.cos(b.theta));
      }
    measure();
  }
  function advance(dt) {
    ageWaves(dt);
    if (held && (beat += dt) >= 0.72) {
      beat -= 0.72;
      strike(...held.xy);
    }
    const strength = +k.value,
      width = +spread.value;
    for (const b of bugs) {
      let pull = r * Math.sin(psi - b.theta);
      if (local.checked) {
        pull = 0;
        for (const q of b.neighbors) pull += Math.sin(q.theta - b.theta);
        pull /= Math.max(1, b.neighbors.length);
      }
      b.next = b.theta + dt * (4.4 + width * b.offset + strength * pull);
    }
    for (const b of bugs) b.theta = (b.next + tau) % tau;
    measure();
  }
  function dial() {
    ctx.save();
    ctx.translate(628, 328);
    circle(0, 0, 81, 'rgba(4,13,34,.83)');
    ctx.strokeStyle = '#7492af88';
    ctx.stroke();
    for (let i = 0; i < 60; i++) {
      ctx.rotate(tau / 60);
      ctx.fillStyle = i % 5 ? '#57728c' : '#d9e9fa';
      ctx.fillRect(-0.6, -75, 1.2, i % 5 ? 2 : 6);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 61, 0, tau);
    ctx.stroke();
    ctx.fillStyle = '#52718a55';
    ctx.fillRect(-61, 0, 122, 1);
    ctx.fillRect(0, -61, 1, 122);
    for (const b of bugs)
      circle(61 * Math.cos(b.theta), -61 * Math.sin(b.theta), 2.4, '#d1fb99bb');
    ctx.rotate(-psi);
    const length = r * 61;
    ctx.fillStyle = '#ffce55';
    ctx.fillRect(0, -1.4, length, 2.8);
    if (length > 8) {
      ctx.beginPath();
      ctx.moveTo(length, 0);
      ctx.lineTo(length - 8, -5);
      ctx.lineTo(length - 8, 5);
      ctx.fill();
    }
    circle(0, 0, 3.6, '#ffdf86');
    ctx.restore();
  }
  function draw() {
    ctx.drawImage(night, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bugs) {
      const v = ((1 + Math.cos(b.theta)) / 2) ** 3;
      ctx.globalAlpha = v;
      ctx.drawImage(glow, b.x - 36, b.y - 36);
      ctx.globalAlpha = 0.14 + 0.86 * v;
      circle(b.x, b.y, 1.5 + 1.3 * v, '#ffffaa');
    }
    ctx.restore();
    drawWaves();
    dial();
    label(metric, r.toFixed(2));
    label(
      state,
      r > 0.85
        ? '同频呼吸'
        : r > 0.45
          ? '渐渐合拍'
          : local.checked && +k.value > 0
            ? '局部光波'
            : '各自闪烁',
    );
    box.classList.toggle('good', r > 0.65);
    box.classList.toggle('bad', r <= 0.65);
  }
  function controls() {
    label(document.getElementById('v10-val-k'), (+k.value).toFixed(1));
    label(
      document.getElementById('v10-val-spread'),
      (+spread.value).toFixed(2),
    );
    label(
      document.getElementById('v10-metric-mode'),
      local.checked ? '只听近邻' : '全局倾听',
    );
    chaos.classList.toggle('active', +k.value === 0);
    sync.classList.toggle('active', !local.checked && +k.value === 2.8);
    wave.classList.toggle('active', local.checked && +k.value > 0);
    draw();
  }
  function preset(value, width, near) {
    k.value = value;
    spread.value = width;
    local.checked = near;
    measure();
    controls();
  }
  function scramble() {
    for (const b of bugs) b.theta = random() * tau;
  }
  function seedWave() {
    // 只设置初始相位差，之后由近邻相互影响。
    for (const b of bugs)
      b.theta = (tau * 2 - Math.hypot(b.x - 300, b.y - 210) / 48 + random() * 0.2) % tau;
  }
  chaos.onclick = () => {
    scramble();
    preset(0, 0.7, false);
  };
  sync.onclick = () => preset(2.8, 0.7, false);
  wave.onclick = () => {
    seedWave();
    preset(3.6, 0.35, true);
  };
  document.getElementById('v10-scramble').onclick = () => {
    scramble();
    measure();
    draw();
  };
  k.oninput = spread.oninput = controls;
  local.onchange = () => {
    if (local.checked && +k.value > 0 && r > 0.85) seedWave();
    measure();
    controls();
  };
  canvas.onpointerdown = (e) => {
    if (held) return;
    held = { id: e.pointerId, xy: point(e) };
    beat = 0;
    canvas.setPointerCapture(e.pointerId);
    strike(...held.xy);
    draw();
  };
  canvas.onpointermove = (e) => {
    if (held && held.id === e.pointerId) held.xy = point(e);
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (held && held.id === e.pointerId) held = null;
      };
  measure();
  controls();

  const pause = document.getElementById('v10-pause');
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
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
