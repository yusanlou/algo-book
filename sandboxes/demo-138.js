(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const canvas = $('v138-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const launch = $('v138-launch'), low = $('v138-low'), clear = $('v138-clear');
  const delta = $('v138-slider-delta'), g = $('v138-slider-g');
  const deltaValue = $('v138-val-delta'), gravityValue = $('v138-val-g');
  const box = $('v138-box-div'), divergence = $('v138-metric-div');
  const phase = $('v138-metric-phase'), energyValue = $('v138-metric-energy');
  const timeValue = $('v138-metric-time');

  const W = 720, H = 420, arm = 94, lengthM = 0.25;
  const rad = Math.PI / 180, tau = 2 * Math.PI, step = 1 / 480;
  const colors = ['#ff315d', '#22eaff', '#ffc743'];
  const names = ['绯红', '青蓝', '金黄'];
  const defaultAngle = 123 * rad;
  let angle = defaultAngle, periodic = false, gravity = +g.value;
  let systems, ticks, remainder, previous, frame = null;
  let background, visible = !('IntersectionObserver' in window);

  // Equal 1 kg bobs. Both angles are measured from the downward vertical.
  // Solve [2 c; c 1] * [a'', b''] = [p, q] for the two accelerations.
  function derivative([a, b, u, v]) {
    const c = Math.cos(a - b), s = Math.sin(a - b);
    const k = gravity / lengthM;
    const p = -2 * k * Math.sin(a) - s * v * v;
    const q = -k * Math.sin(b) + s * u * u;
    const det = 2 - c * c;
    return [u, v, (p - c * q) / det, (2 * q - c * p) / det];
  }

  function rk4(state) {
    const offset = (slope, dt) => state.map((x, i) => x + slope[i] * dt);
    const k1 = derivative(state);
    const k2 = derivative(offset(k1, step / 2));
    const k3 = derivative(offset(k2, step / 2));
    const k4 = derivative(offset(k3, step));
    return state.map((x, i) =>
      x + step / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }

  // Potential energy is zero at the bottom of the swing.
  function energy([a, b, u, v]) {
    const kinetic = lengthM ** 2 * (u * u + v * v / 2 + u * v * Math.cos(a - b));
    return kinetic + gravity * lengthM * (3 - 2 * Math.cos(a) - Math.cos(b));
  }

  function positions([a, b]) {
    const x = W / 2 + arm * Math.sin(a);
    const y = H / 2 + arm * Math.cos(a);
    return [[x, y], [x + arm * Math.sin(b), y + arm * Math.cos(b)]];
  }

  function release(start, small) {
    angle = start;
    periodic = small;
    ticks = remainder = 0;
    previous = null;
    deltaValue.textContent = +delta.value + '°';
    launch.textContent = '🦋 同起点释放 3 条双摆（仅差 ' + deltaValue.textContent + '！）';
    launch.classList.toggle('active-good', !small);
    low.classList.toggle('active-good', small);
    systems = colors.map((color, i) => {
      const a = start + (i - 1) * +delta.value * rad;
      // The slow normal mode has θ₂ ≈ √2 θ₁ at small amplitudes.
      const state = [a, small ? Math.SQRT2 * a : start, 0, 0];
      return { color, state, initial: energy(state), trail: [positions(state)] };
    });
    metrics();
    draw();
  }

  function metrics() {
    let spread = 0, drift = 0;
    for (const [i, p] of systems.entries()) {
      drift = Math.max(drift, Math.abs(energy(p.state) - p.initial));
      for (let j = 0; j < i; j++) {
        for (let k = 0; k < 2; k++) {
          const d = p.state[k] - systems[j].state[k];
          spread = Math.max(spread, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / rad);
        }
      }
    }
    divergence.textContent = spread.toFixed(spread < 1 ? 3 : 1) + '°';
    box.classList.toggle('good', spread < 1);
    box.classList.toggle('bad', spread >= 30);
    const label = spread < 1 ? '几乎完全重合' : spread < 30 ? '逐渐分离' : '明显发散';
    phase.textContent = '阶段：' + (periodic ? '小幅周期摆动' : label);
    energyValue.textContent = energy(systems[1].state).toFixed(4) + ' J';
    energyValue.title = '青蓝双摆机械能，三组最大能量偏差 ' + drift.toExponential(2) + ' J';
    timeValue.textContent = '已演化：' + (ticks * step).toFixed(1) + ' s';
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    background = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 405);
    background.addColorStop(0, '#112044');
    background.addColorStop(0.55, '#09112b');
    background.addColorStop(1, '#030615');
    if (systems) draw();
  }

  function disc(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }

  function stage() {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.strokeStyle = '#93bfff24';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(0, -arm * 2);
    ctx.lineTo(0, arm * 2);
    ctx.stroke();
    for (const r of [arm, arm * 2]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.stroke();
    }
    ctx.restore();
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#a3bada';
    ctx.fillText(periodic ? '低能量 · 周期对比' : '双摆 · 蝴蝶效应', 22, 30);
    colors.forEach((color, i) => {
      const y = 56 + 22 * i;
      disc(26, y - 4, 3, color);
      ctx.fillText(names[i] + '  ' + ['−Δθ', '基准', '+Δθ'][i], 38, y);
    });
    ctx.fillStyle = '#8ba5cb';
    ctx.fillText('RK4   /   480 Hz', W - 112, 30);
    ctx.fillText('点击画布重新释放', W - 122, H - 22);
  }

  // Six seconds at 120 samples/s. Batch adjacent segments by age.
  const bandSize = 45, bands = 16;
  function ribbons({ trail, color }) {
    ctx.strokeStyle = color;
    for (let end = trail.length - 1, age = 0; end > 0; end -= bandSize, age++) {
      const start = Math.max(0, end - bandSize);
      const fade = (1 - age / bands) ** 2;
      ctx.beginPath();
      for (let bob = 0; bob < 2; bob++) {
        ctx.moveTo(...trail[start][bob]);
        for (let i = start + 1; i <= end; i++) ctx.lineTo(...trail[i][bob]);
      }
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.09 * fade;
      ctx.stroke();
      ctx.lineWidth = 1.55;
      ctx.globalAlpha = 0.82 * fade;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function pendulum({ state, color }) {
    const [joint, tip] = positions(state);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 9 * canvas.width / W;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(W / 2, H / 2);
    ctx.lineTo(...joint);
    ctx.lineTo(...tip);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffffb0';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    function mass([x, y], r) {
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      halo.addColorStop(0, color);
      halo.addColorStop(1, color + '00');
      disc(x, y, r * 3, halo);
      disc(x, y, r, color);
      disc(x - 1, y - 1, r * 0.54, '#fffafa');
    }
    mass(joint, 5);
    mass(tip, 7);
    ctx.restore();
  }

  function draw() {
    stage();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    systems.forEach(ribbons);
    ctx.restore();
    systems.forEach(pendulum);
    disc(W / 2, H / 2, 7, '#bed7ff');
    disc(W / 2, H / 2, 4, '#111d38');
  }

  function tick(now) {
    remainder += previous === null ? 0 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    const lastUpdate = Math.floor(ticks / 48);
    while (remainder >= step) {
      remainder -= step;
      ticks++;
      for (const p of systems) {
        p.state = rk4(p.state);
        if (ticks % 4 === 0) {
          p.trail.push(positions(p.state));
          if (p.trail.length > bandSize * bands + 1) p.trail.shift();
        }
      }
    }
    if (Math.floor(ticks / 48) !== lastUpdate) metrics();
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    if (visible && !document.hidden) {
      if (frame === null) frame = requestAnimationFrame(tick);
    } else {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = previous = null;
    }
  }

  launch.addEventListener('click', () => release(defaultAngle, false));
  low.addEventListener('click', () => release(10 * rad, true));
  clear.addEventListener('click', () => {
    for (const p of systems) p.trail = [positions(p.state)];
    draw();
  });
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width - W / 2;
    const y = (event.clientY - rect.top) * H / rect.height - H / 2;
    release(Math.atan2(x, y), false);
  });
  delta.addEventListener('input', () => release(angle, periodic));
  g.addEventListener('input', () => {
    gravity = +g.value;
    gravityValue.textContent = gravity.toFixed(1);
    // Changing gravity changes potential energy immediately.
    for (const p of systems) p.initial = energy(p.state);
    metrics();
  });

  resize();
  gravityValue.textContent = gravity.toFixed(1);
  release(defaultAngle, false);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncPlayback);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(canvas);
  } else syncPlayback();
})();
