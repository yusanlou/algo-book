(() => {
  'use strict';
  const $ = (key) => document.getElementById('v13-' + key);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function label(key, value) {
    if ($(key).textContent !== String(value)) $(key).textContent = value;
  }
  let paused = false,
    visible = false,
    frame,
    last = null,
    elapsed = 0,
    pointer = null;
  canvas.style.touchAction = 'none';
  function position(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) * 720) / r.width, 0, 720),
      y: clamp(((e.clientY - r.top) * 420) / r.height, 0, 420),
    };
  }
  canvas.onpointerdown = (e) => {
    if (pointer || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, ...position(e) };
    start(pointer);
  };
  canvas.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId) return;
    const p = position(e);
    move(pointer, p);
    Object.assign(pointer, p);
  };
  canvas.onpointerup = (e) => {
    if (pointer?.id === e.pointerId) {
      canvas.onpointermove(e);
      pointer = null;
    }
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (pointer?.id === e.pointerId) pointer = null;
  };

  const particles = [],
    h = 40,
    cols = 20,
    heads = new Int32Array(260),
    next = new Int32Array(280);
  const pairs = new Float32Array(((280 * 279) / 2) * 5);
  let used = 0,
    dam = true,
    peak = 0,
    dx = 0,
    dy = 0;
  function reset() {
    particles.length = 0;
    dam = true;
    peak = dx = dy = 0;
    $('dam-break').disabled = false;
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 14; x++) {
        particles.push({
          x: 13 + 21 * x + Math.random() * 0.2,
          y: 19 + 20.3 * y,
          vx: 0,
          vy: 0,
          p: 0,
        });
      }
    neighbors();
    draw();
  }
  function neighbors() {
    heads.fill(-1);
    used = 0;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      a.rho = a.ax = a.ay = 0;
      const key = 1 + Math.floor(a.x / h) + cols * (1 + Math.floor(a.y / h));
      for (let row = key - cols; row <= key + cols; row += cols) {
        for (let k = row - 1; k <= row + 1; k++) {
          for (let j = heads[k]; j !== -1; j = next[j]) {
            const b = particles[j],
              x = a.x - b.x,
              y = a.y - b.y,
              r2 = x * x + y * y;
            if (r2 >= h * h) continue;
            const r = Math.sqrt(r2) || 0.0001,
              w = 1 - r / h;
            a.rho += w * w;
            b.rho += w * w;
            pairs[used++] = i;
            pairs[used++] = j;
            pairs[used++] = x / r;
            pairs[used++] = y / r;
            pairs[used++] = w;
          }
        }
      }
      next[i] = heads[key];
      heads[key] = i;
    }
  }
  function integrate(stiff, visc, angle) {
    neighbors();
    peak = 0;
    for (const a of particles) {
      a.p = stiff * Math.max(0, a.rho - 1.06);
      peak = Math.max(peak, a.p);
    }
    for (let i = 0; i < used; i += 5) {
      const a = particles[pairs[i]],
        b = particles[pairs[i + 1]],
        w = pairs[i + 4];
      const push = 5 * (a.p + b.p) * w;
      const drag = (visc * w * w) / Math.max(1, a.rho, b.rho);
      const fx = push * pairs[i + 2] + drag * (b.vx - a.vx);
      const fy = push * pairs[i + 3] + drag * (b.vy - a.vy);
      a.ax += fx;
      b.ax -= fx;
      a.ay += fy;
      b.ay -= fy;
    }
    const right = dam ? 290 : 708;
    for (const a of particles) {
      if (pointer) {
        const x = a.x - pointer.x,
          y = a.y - pointer.y;
        const f = Math.max(0, 1 - Math.hypot(x, y) / 96);
        a.ax += f * (0.45 * dx + x * 0.045);
        a.ay += f * (0.45 * dy + y * 0.045);
      }
      a.vx += 0.5 * (a.ax + 0.45 * Math.sin(angle));
      a.vy += 0.5 * (a.ay + 0.45 * Math.cos(angle));
      const damping = Math.min(
        0.999 - visc * visc * 0.05,
        24 / (Math.hypot(a.vx, a.vy) || 1),
      );
      a.vx *= damping;
      a.vy *= damping;
      a.x += a.vx * 0.5;
      a.y += a.vy * 0.5;
      if (a.x < 12 || a.x > right) {
        a.x = clamp(a.x, 12, right);
        a.vx *= -0.46;
      }
      if (a.y < 12 || a.y > 408) {
        a.y = clamp(a.y, 12, 408);
        a.vy *= -0.38;
      }
    }
  }
  function step() {
    const args = [
      +$('stiff').value,
      +$('visc').value,
      (+$('tilt').value * Math.PI) / 180,
    ];
    for (let i = 0; i < 2; i++) integrate(...args);
    dx *= 0.55;
    dy *= 0.55;
  }
  function start() {
    dx = dy = 0;
  }
  function move(a, b) {
    dx = clamp(dx + b.x - a.x, -32, 32);
    dy = clamp(dy + b.y - a.y, -32, 32);
  }
  function draw() {
    ctx.fillStyle = '#0c192f';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#233852';
    for (let y = 20; y < 420; y += 40)
      for (let x = 20; x < 720; x += 40) ctx.fillRect(x, y, 2, 2);
    const blob = $('opt-blob').checked;
    if (blob) {
      ctx.beginPath();
      for (let i = 0; i < used; i += 5) {
        if (pairs[i + 4] < 0.36) continue;
        const a = particles[pairs[i]],
          b = particles[pairs[i + 1]];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#1061c9';
      ctx.stroke();
    }
    for (const a of particles) {
      const v = clamp(a.p * 0.32 + Math.hypot(a.vx, a.vy) * 0.036, 0, 1);
      const hot = Math.max(0, v * 2 - 1),
        cold = Math.min(1, 2 * v);
      ctx.fillStyle =
        'rgb(' +
        Math.round(14 + 241 * hot) +
        ',' +
        Math.round(79 + 149 * cold + 27 * hot) +
        ',' +
        Math.round(192 + 63 * cold) +
        ')';
      ctx.beginPath();
      ctx.arc(a.x, a.y, blob ? 12 : 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dam) {
      ctx.fillStyle = '#ee8024';
      ctx.fillRect(302, 0, 14, 420);
      ctx.fillStyle = '#ffcb73';
      for (let y = 0; y < 420; y += 28) ctx.fillRect(305, y, 8, 12);
    }
    label('metric-count', particles.length);
    label('metric-press', peak.toFixed(1));
  }
  const modes = { nopress: [0, 0], water: [1.8, 0.12], honey: [2.2, 0.64] };
  function controls() {
    label('val-stiff', Number($('stiff').value).toFixed(1));
    label('val-visc', Number($('visc').value).toFixed(2));
    label('val-tilt', $('tilt').value + '°');
    for (const [name, [s, v]] of Object.entries(modes)) {
      $('mode-' + name).classList.toggle(
        'active-good',
        s === +$('stiff').value && v === +$('visc').value,
      );
    }
  }
  for (const [name, [s, v]] of Object.entries(modes)) {
    $('mode-' + name).onclick = () => {
      $('stiff').value = s;
      $('visc').value = v;
      controls();
    };
  }
  for (const k of ['stiff', 'visc', 'tilt']) $(k).oninput = controls;
  $('opt-blob').onchange = draw;
  $('dam-break').onclick = () => {
    dam = false;
    $('dam-break').disabled = true;
    draw();
  };
  $('reset').onclick = reset;
  controls();
  reset();

  function tick(now) {
    elapsed += last === null ? 0 : Math.min(50, now - last);
    last = now;
    if (elapsed >= 1000 / 60) {
      while (elapsed >= 1000 / 60) {
        step();
        elapsed -= 1000 / 60;
      }
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  $('pause').onclick = () => {
    paused = !paused;
    label('pause', paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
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
