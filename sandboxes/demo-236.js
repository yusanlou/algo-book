(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v236-canvas');
  if (!canvas) return;
  const full = byId('v236-mode-full'), kawase = byId('v236-mode-kawase');
  const boom = byId('v236-boom'), glass = byId('v236-glass');
  const passes = byId('v236-slider-passes'), smoke = byId('v236-slider-smoke');
  const passLabel = byId('v236-val-passes'), smokeLabel = byId('v236-val-smoke');
  const fillBox = byId('v236-box-fill'), fill = byId('v236-metric-fill');
  const save = byId('v236-metric-save'), taps = byId('v236-metric-taps');
  const detail = byId('v236-metric-ms');

  const W = 720, H = 420, dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / W, canvas.height / H);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = Math.random, tau = Math.PI * 2;
  let fast = true, shield = true, depth, count, cost;
  let time = 0, blast = -10, bx = 360, by = 277, drag = null;
  const panel = { x: 382, y: 119, w: 238, h: 146 };

  function surface(w, h) {
    const image = document.createElement('canvas');
    image.width = Math.round(w);
    image.height = Math.round(h);
    return image.getContext('2d');
  }
  const low = surface(180, 105);
  low.scale(0.25, 0.25);
  const sky = surface(canvas.width, canvas.height);
  sky.scale(canvas.width / W, canvas.height / H);
  const levels = () => Array.from({ length: 6 }, (_, i) => surface(W / 2 ** i, H / 2 ** i));
  const down = levels(), up = levels();

  function line(g, x, y, u, v, color, width = 1) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  function glow(g, x, y, r, core, rim) {
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, core);
    gradient.addColorStop(0.46, rim);
    gradient.addColorStop(1, rim.slice(0, 7) + '00');
    g.fillStyle = gradient;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  function city(g) {
    const dusk = g.createLinearGradient(0, 0, 0, 320);
    dusk.addColorStop(0, '#080e20');
    dusk.addColorStop(0.62, '#233758');
    dusk.addColorStop(1, '#c66057');
    g.fillStyle = dusk;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 270; i++) {
      g.fillStyle = i % 5 ? '#b5d4ff66' : '#efffff';
      g.fillRect(rand() * W, rand() * 205, 1.2, 1.2);
    }
    glow(g, 143, 104, 97, '#97fdff88', '#46cdff23');
    g.fillStyle = '#b1eaff';
    g.beginPath();
    g.arc(143, 104, 30, 0, tau);
    g.fill();
    for (let i = 0; i < 5; i++) line(g, 110, 109 + i * 5, 176, 109 + i * 5, '#24395c', i + 1);
    for (let row = 0; row < 3; row++) {
      for (let x = -5; x < W;) {
        const w = 15 + Math.floor(rand() * 32);
        const y = Math.floor(265 - rand() * (78 + Math.abs(x - 360) * 0.35) + row * 19);
        const neon = rand() < 0.68 ? '#64eaff' : '#ff846e';
        g.fillStyle = ['#314365', '#182942', '#0b1429'][row];
        g.fillRect(x, y, w, 320 - y);
        g.fillRect(x + 5, y - 8, w / 2, 9);
        line(g, x, y, x, 320, neon + '66');
        if (rand() < 0.4) {
          line(g, x + 9, y, x + 9, y - 32, '#6f93af');
          glow(g, x + 9, y - 32, 5, '#ffffff', '#ff375b99');
        }
        for (let j = y + 6; j < 315; j += 7) {
          g.fillStyle = neon + (rand() < 0.2 ? 'bc' : '44');
          for (let k = x + 4; k < x + w - 3; k += 6) if (rand() < 0.55) g.fillRect(k, j, 3, 2);
        }
        x += w + 2;
      }
    }
    g.fillStyle = '#071326';
    g.fillRect(0, 314, W, 106);
    for (let i = -14; i <= 14; i++) line(g, 360 + i * 28, 314, 360 + i * 92, H, '#185075');
    for (let i = 0; i < 10; i++) line(g, 0, 314 + i ** 2 * 1.5, W, 314 + i ** 2 * 1.5, '#215478');
    line(g, 0, 314, W, 314, '#60e7ff');
  }
  city(sky);

  const seeds = Array.from({ length: 150 }, () => ({
    phase: rand(), side: rand() * 2 - 1, angle: rand() * tau, speed: 0.35 + rand() * 0.65
  }));

  function particles(age) {
    const g = fast ? low : ctx;
    if (fast) g.clearRect(0, 0, W, H);
    const burst = age < 2.4;
    for (let i = 0; i < count; i++) {
      const p = seeds[i];
      const erupt = burst && i % 5 !== 0;
      const t = erupt ? age / 2.4 : (time * (0.28 + p.speed * 0.2) + p.phase) % 1;
      const distance = (1 - Math.exp(-5 * t)) * 268 * p.speed;
      const x = erupt ? bx + Math.cos(p.angle) * distance : 340 + p.side * (24 + 77 * t) + 26 * Math.sin(6 * t + time);
      const y = erupt ? by + Math.sin(p.angle) * distance * 0.67 - 118 * t : 315 - t * 294;
      const r = (38 + 68 * t + (erupt ? 31 : 0)) * (0.67 + p.speed * 0.5);
      g.globalAlpha = Math.min(1, Math.min(1, (1 - t) * 2) * Math.sqrt(38 / count));
      if (t > 0.52 || (i % 4 === 0 && t > 0.15)) glow(g, x, y, r, '#47506caa', '#28284077');
      else if (t > 0.29) glow(g, x, y, r, '#ff7223d9', '#c3261666');
      else glow(g, x, y, r, '#fffbc7', '#ff6600ad');
    }
    g.globalAlpha = 1;
    if (fast) ctx.drawImage(low.canvas, 0, 0, W, H);
  }

  function foreground(age) {
    ctx.globalCompositeOperation = 'lighter';
    if (age < 0.85) {
      ctx.globalAlpha = (1 - age / 0.85) ** 2;
      glow(ctx, bx, by, 290, '#fff6ba', '#ff741e88');
      ctx.beginPath();
      ctx.arc(bx, by, 25 + age * 445, 0, tau);
      ctx.strokeStyle = '#ffda93';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    for (const p of seeds) {
      const erupt = age < 1.9;
      const t = erupt ? age : (p.phase + time * 0.62) % 1;
      const vx = erupt ? 375 * Math.cos(p.angle) * p.speed : 140 * p.side;
      const vy = erupt ? 325 * Math.sin(p.angle) * p.speed - 150 : -335 * p.speed;
      const x = (erupt ? bx : 340) + vx * t;
      const y = (erupt ? by : 307) + vy * t + (erupt ? 162 * t * t : 0);
      ctx.globalAlpha = 1 - t / (erupt ? 1.9 : 1);
      line(ctx, x, y, x - vx * 0.032, y - (vy + (erupt ? 324 * t : 0)) * 0.032, '#ffac43', 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 3; i >= 0; i--) {
      ctx.beginPath();
      ctx.ellipse(340, 320, 66 + i * 24, 10 + i * 6, 0, 0, tau);
      ctx.fillStyle = '#0a182b';
      if (i === 3) ctx.fill();
      ctx.strokeStyle = i < 2 ? '#ffab53' : '#45dfff';
      ctx.setLineDash([26, 5]);
      ctx.lineDashOffset = time * (i % 2 ? 28 : -28);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    glow(ctx, 340, 308, 61, '#fff3aa', '#ff651a77');
  }

  // Offsets are in source texels. Add premultiplied, normalized samples.
  const diagonals = [[-1,-1,2], [1,-1,2], [-1,1,2], [1,1,2]];
  const shrink = [[0,0,4], ...diagonals.map(([x,y]) => [x / 2, y / 2, 1])];
  const expand = [...diagonals, [-2,0,1], [2,0,1], [0,-2,1], [0,2,1]];
  function sample(src, dst, kernel, total) {
    const { width: w, height: h } = dst.canvas;
    dst.clearRect(0, 0, w, h);
    dst.globalCompositeOperation = 'lighter';
    for (const [x, y, weight] of kernel) {
      dst.globalAlpha = weight / total;
      dst.drawImage(src, x * w / src.width, y * h / src.height, w, h);
    }
    dst.globalAlpha = 1;
    dst.globalCompositeOperation = 'source-over';
  }

  function blur() {
    let src = canvas;
    // Extra preview levels never feed back into the selected blur depth.
    for (let i = 1; i <= Math.max(3, depth); i++) {
      sample(src, down[i], shrink, 8);
      src = down[i].canvas;
    }
    src = down[depth].canvas;
    if (shield) for (let i = depth - 1; i >= 0; i--) {
      sample(src, up[i], expand, 12);
      src = up[i].canvas;
    }
    return src;
  }

  function label(str, x, y, color = '#b9f7ff') {
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function overlay() {
    const blurred = fast && blur();
    if (shield) {
      const { x, y, w, h } = panel;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 17);
      ctx.clip();
      if (!fast) {
        ctx.filter = 'blur(' + (2 ** depth * dpr) + 'px)';
        ctx.drawImage(canvas, 0, 0, W, H);
        ctx.filter = 'none';
      } else ctx.drawImage(blurred, 0, 0, W, H);
      const tint = ctx.createLinearGradient(x, y, x + w, y + h);
      tint.addColorStop(0, '#ccffff55');
      tint.addColorStop(1, '#16669844');
      ctx.fillStyle = tint;
      ctx.fill();
      ctx.strokeStyle = '#b7ffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      line(ctx, x + 94, y + 12, x + 144, y + 12, '#ffffffbd', 3);
      label(fast ? '◇  DUAL KAWASE  /  ×' + depth : '◇  GAUSSIAN  /  1:1', x + 16, y + h - 16, '#fff');
      ctx.restore();
    }
    const color = fast ? '#57f5cc' : '#ff647c';
    ctx.fillStyle = '#06101eee';
    ctx.fillRect(12, 12, 196, 46);
    label(fast ? 'FX  180 × 105' : 'FX  FULL RES', 23, 32, color);
    label(cost + '%', 160, 32, color);
    line(ctx, 24, 45, 196, 45, '#324058', 5);
    line(ctx, 24, 45, 24 + 1.72 * cost, 45, color, 5);
    if (!fast) return;
    ctx.fillStyle = '#06101eee';
    ctx.fillRect(12, 337, 192, 73);
    let left = 20;
    for (let i = 1; i <= 3; i++) {
      const w = 160 / 2 ** i;
      ctx.drawImage(down[i].canvas, left, 368 - w * H / W / 2, w, w * H / W);
      label('1/' + 2 ** i, left, 405, i <= depth ? color : '#8293af');
      left += w + 14;
    }
  }

  function sync() {
    depth = +passes.value;
    count = +smoke.value;
    passLabel.textContent = depth + ' 层金字塔';
    smokeLabel.textContent = count + ' 团';
    full.classList.toggle('active-bad', !fast);
    kawase.classList.toggle('active-good', fast);
    glass.classList.toggle('active-good', shield);
    glass.setAttribute('aria-pressed', String(shield));
    fillBox.classList.toggle('good', fast);
    fillBox.classList.toggle('bad', !fast);
    // Model N overlapping layers plus one composite. Compare against a 9×9 Gaussian.
    cost = fast ? Math.round(100 * (count / 16 + 1) / count) : 100;
    fill.textContent = cost + '%';
    save.textContent = '粒子填充估算 · 省 ' + (100 - cost) + '%';
    const reads = (8 + 5 / 4) * (1 - 0.25 ** depth) / 0.75;
    taps.textContent = !shield ? '0 taps' : (fast ? reads.toFixed(1) : '81') + ' taps';
    detail.textContent = !shield ? '护盾已关闭' : fast ? '每输出像素估算 · 降 5 点 / 升 8 点' : '按 9×9 高斯核估算';
  }
  function explode(x, y) { bx = x; by = y; blast = time; }
  full.onclick = () => { fast = false; sync(); };
  kawase.onclick = () => { fast = true; sync(); };
  glass.onclick = () => { shield = !shield; sync(); };
  boom.onclick = () => explode(350, 235);
  passes.oninput = smoke.oninput = sync;
  sync();

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  function inside({ x, y }) {
    return shield && x >= panel.x && x <= panel.x + panel.w && y >= panel.y && y <= panel.y + panel.h;
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const p = point(e);
    if (!inside(p)) return explode(p.x, p.y);
    drag = { ...p, id: e.pointerId, dx: p.x - panel.x, dy: p.y - panel.y };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    const p = point(e);
    canvas.style.cursor = drag ? 'grabbing' : inside(p) ? 'grab' : 'pointer';
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) < 4) return;
    drag.moved = true;
    panel.x = clamp(p.x - drag.dx, 8, W - panel.w - 8);
    panel.y = clamp(p.y - drag.dy, 8, H - panel.h - 8);
  };
  canvas.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) explode(drag.x, drag.y);
    drag = null;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = e => {
    if (drag && drag.id === e.pointerId) drag = null;
  };

  let frameId, last;
  function frame(now) {
    time += last == null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.drawImage(sky.canvas, 0, 0, W, H);
    particles(time - blast);
    foreground(time - blast);
    overlay();
    frameId = requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frameId);
      last = null;
      if (entry.isIntersecting) frameId = requestAnimationFrame(frame);
    }).observe(canvas);
  } else frameId = requestAnimationFrame(frame);
})();
