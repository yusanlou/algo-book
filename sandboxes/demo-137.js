(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('v137-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const solve = $('v137-preset-solve'), dark = $('v137-preset-dark'), reset = $('v137-reset');
  const beam = $('v137-slider-beam'), ior = $('v137-slider-ior'), pol = $('v137-slider-pol');
  const beamVal = $('v137-val-beam'), iorVal = $('v137-val-ior'), polVal = $('v137-val-pol');
  const malus = $('v137-metric-malus'), angle = $('v137-metric-angle');
  const goal = $('v137-metric-goal'), hits = $('v137-metric-hits');
  const malusBox = $('v137-box-malus'), goalBox = $('v137-box-goal');

  const W = 720, H = 420, rad = Math.PI / 180;
  const mint = '#64ffcf', ice = '#91dfff', muted = '#85a4bd';
  const colors = ['#ff344c', '#ff8727', '#ffe33a', '#46ff82', '#28edff', '#467aff', '#b44aff'];
  const wavelengths = [690, 610, 575, 535, 495, 455, 410];
  const point = (x, y) => ({ x, y });
  const direction = a => point(Math.cos(a * rad), Math.sin(a * rad));
  const add = (p, v, t) => point(p.x + v.x * t, p.y + v.y * t);
  const sub = (a, b) => point(a.x - b.x, a.y - b.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const normal = v => point(-v.y, v.x);
  const source = point(65, 132), center = point(274, 133);
  const prism = [-74, 46, 166].map(a => add(center, direction(a), 107));
  const faces = prism.map((p, i) => {
    const edge = sub(prism[(i + 1) % 3], p);
    return { p, edge, n: direction(166 + 120 * i) };
  });

  function intersect(p, v) {
    let nearest = Infinity, hit = null;
    for (const face of faces) {
      const delta = sub(face.p, p), det = cross(v, face.edge);
      if (Math.abs(det) < 1e-9) continue;
      const t = cross(delta, face.edge) / det, u = cross(delta, v) / det;
      if (t > 1e-6 && t < nearest && u >= 0 && u <= 1) {
        nearest = t;
        hit = { p: add(p, v, t), n: face.n };
      }
    }
    return hit;
  }

  // Orient the surface normal against the incident ray on either side.
  function refract(v, n, eta) {
    if (dot(v, n) > 0) n = point(-n.x, -n.y);
    const c = -dot(v, n), k = 1 - eta * eta * (1 - c * c);
    if (k < 0) return { v: add(v, n, 2 * c), reflected: true };
    return { v: add(point(v.x * eta, v.y * eta), n, eta * c - Math.sqrt(k)) };
  }

  function trace(degrees, baseIOR) {
    const incoming = direction(degrees), entry = intersect(source, incoming);
    if (!entry) return { end: add(source, incoming, 900), rays: [] };
    const rays = wavelengths.map((nm, i) => {
      // Exaggerated Cauchy coefficient, with the nominal index at 530 nm.
      const n = baseIOR + 44000 * (1 / (nm * nm) - 1 / (530 * 530));
      let p = entry.p, v = refract(incoming, entry.n, 1 / n).v;
      const path = [p];
      for (let bounce = 0; bounce < 12; bounce++) {
        const face = intersect(p, v);
        if (!face) break;
        path.push(p = face.p);
        const next = refract(v, face.n, n);
        v = next.v;
        if (!next.reflected) return { path, p, v, color: colors[i] };
      }
      return { path, color: colors[i] };
    });
    return { end: entry.p, rays };
  }

  // Calibrate fixed hardware once. During play only the light paths move.
  const alignment = [-10, 1.62, 60];
  const reference = trace(...alignment).rays;
  const atX = (ray, x) => add(ray.p, ray.v, (x - ray.p.x) / ray.v.x);
  const red = atX(reference[0], 620), blue = atX(reference[5], 551);
  const filter = add(add(reference[5].p, reference[5].v, 165), normal(reference[5].v), 10);
  const radius = 24;
  let scene, transmission, redHit, blueHit, won, drag, frame = null;

  function distanceAlong(ray, target, aperture) {
    if (!ray?.v) return Infinity;
    const delta = sub(target, ray.p), t = dot(delta, ray.v);
    return t > 0 && Math.abs(cross(delta, ray.v)) <= aperture ? t : Infinity;
  }

  function update() {
    const a = +beam.value, n = +ior.value, theta = +pol.value;
    transmission = theta === 90 ? 0 : Math.cos(theta * rad) ** 2;
    scene = trace(a, n);
    for (const ray of scene.rays) {
      ray.cut = distanceAlong(ray, filter, radius);
      ray.power = Number.isFinite(ray.cut) ? transmission : 1;
    }
    const [r, , , , , b] = scene.rays;
    const redDist = distanceAlong(r, red, 9), blueDist = distanceAlong(b, blue, 9);
    redHit = Number.isFinite(redDist) && (redDist < r.cut || r.power > 0);
    blueHit = Number.isFinite(blueDist) && b.cut < blueDist && Math.abs(b.power - .25) <= .02;
    won = redHit && blueHit;
    beamVal.textContent = a + '°';
    iorVal.textContent = (n === 1.62 ? '火石玻璃 ' : '玻璃 ') + n.toFixed(2);
    polVal.textContent = theta + '°';
    malus.textContent = +(transmission * 100).toFixed(2) + '%';
    angle.textContent = '偏振夹角 θ = ' + theta + '°';
    goal.textContent = won ? '🔓 已解锁' : '🔒 未解锁';
    hits.textContent = '红靶：' + (redHit ? '命中' : '未命中') + ' · 偏振靶：' + (blueHit ? '达标' : '未达标');
    goalBox.classList.toggle('good', won);
    goalBox.classList.toggle('bad', !won);
    malusBox.classList.toggle('good', blueHit);
    malusBox.classList.toggle('bad', !transmission);
    draw(performance.now());
  }

  function line(a, b, color, width = 1, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function circle(p, r, color, width = 0) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function label(str, x, y, color = muted, size = 12) {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px ui-monospace, monospace';
    ctx.fillText(str, x, y);
  }
  function glow(p, r, color) {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, color + '99');
    g.addColorStop(1, color + '00');
    circle(p, r, g);
  }

  function bench() {
    const bg = ctx.createRadialGradient(310, 145, 0, 310, 145, 465);
    bg.addColorStop(0, '#102946');
    bg.addColorStop(1, '#030715');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (let x = 0; x <= W; x += 24) line(point(x, 0), point(x, H), '#80caff10');
    for (let y = 0; y <= H; y += 24) line(point(0, y), point(W, y), '#80caff10');
    label('137   /   光学实验台', 22, 30, ice, 14);
    label('690 nm', 458, 32);
    label('410 nm', 650, 32);
    colors.forEach((c, i) => line(point(515 + i * 18, 28), point(527 + i * 18, 28), c, 4));
    const glass = ctx.createLinearGradient(180, 80, 345, 206);
    glass.addColorStop(0, '#91edff44');
    glass.addColorStop(.55, '#3775ca15');
    glass.addColorStop(1, '#9d9aff60');
    ctx.beginPath();
    prism.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = '#a8eaffbd';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (const { p, edge } of faces) {
      line(add(p, sub(center, p), .06), add(add(p, edge, .94), sub(center, p), .06), '#b0eaff40');
      glow(p, 10, ice);
    }
    label('△  n = ' + (+ior.value).toFixed(2), 219, 257, ice);
    ctx.save();
    ctx.translate(source.x, source.y);
    ctx.rotate(+beam.value * rad);
    for (const [x, y, w, h, c] of [[-48,-12,38,24,'#376080'],[-46,-9,34,18,'#122339'],
      [-42,-6,24,3,ice],[-12,-8,11,16,'#82abc8'],[-4,-6,5,12,'#ffffff']]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    label('白光  ' + beamVal.textContent, 20, 180, '#e6f6ff');
  }

  function laser(a, b, color, power, phase) {
    if (!power) return;
    const w = Math.sqrt(power);
    line(a, b, color, 17 * w, .055 * power);
    line(a, b, color, 7 * w, .16 * power);
    line(a, b, color, 2.4 * w, .96 * power);
    const delta = sub(b, a), length = Math.hypot(delta.x, delta.y);
    for (let d = phase; d < length; d += 93) {
      line(add(a, delta, d / length), add(a, delta, Math.min(1, (d + 10) / length)), '#ffffff', w, .62 * power);
    }
  }

  function sensor(p, color, active, text, pulse) {
    const c = active ? mint : color;
    if (active) glow(p, 38 + pulse * 4, c);
    circle(p, 16, c, 1.5);
    circle(p, 9, c, 2);
    circle(p, 4, active ? '#ffffff' : c);
    label(text, p.x + 22, p.y - 9, c, 13);
    label(active ? '已达标' : '待校准', p.x + 22, p.y + 9);
  }

  function draw(time) {
    bench();
    const phase = time * .065 % 93, pulse = Math.sin(time * .004);
    ctx.globalCompositeOperation = 'lighter';
    glow(source, 29, '#c7edff');
    laser(source, scene.end, '#ffffff', 1, phase);
    glow(scene.end, 19, '#c7edff');
    for (const { path, p, v, color, cut, power } of scene.rays) {
      for (let i = 1; i < path.length; i++) laser(path[i - 1], path[i], color, .52, phase);
      if (!v) continue;
      glow(p, 12, color);
      const start = Number.isFinite(cut) ? add(p, v, cut) : p;
      if (start !== p) laser(p, start, color, 1, phase);
      laser(start, add(p, v, 900), color, power, phase);
    }
    ctx.globalCompositeOperation = 'source-over';
    circle(filter, radius, '#10213a55');
    circle(filter, radius, ice, 2);
    const axis = direction(+pol.value), side = normal(axis);
    for (let i = -18; i <= 18; i += 6) {
      const p = add(filter, side, i), half = Math.sqrt(radius ** 2 - i ** 2);
      line(add(p, axis, -half), add(p, axis, half), ice, i ? 1 : 2, i ? .36 : 1);
    }
    circle(add(filter, axis, radius), 4, '#ffffff');
    line(add(filter, direction(135), radius), point(371, 327), '#85cfff80');
    label('θ ' + polVal.textContent + '  /  ' + malus.textContent, 307, 346, ice, 14);
    sensor(red, colors[0], redHit, '红光', pulse);
    sensor(blue, '#82acff', blueHit, '蓝光 25% ±2%', pulse);
    label(won ? '双靶已点亮  /  已解锁' : '拖动白光调方向，转动圆片调亮度', 22, 392, won ? mint : muted, 14);
  }

  function preset(a, n, theta) {
    beam.value = a;
    ior.value = n;
    pol.value = theta;
    update();
  }
  solve.onclick = () => preset(...alignment);
  dark.onclick = () => preset(alignment[0], alignment[1], 90);
  reset.onclick = () => preset(-8, 1.62, 0);
  for (const slider of [beam, ior, pol]) slider.addEventListener('input', update);

  canvas.style.touchAction = 'none';
  canvas.style.aspectRatio = '720 / 420';
  function pointer(e) {
    const box = canvas.getBoundingClientRect();
    return point((e.clientX - box.left) * W / box.width, (e.clientY - box.top) * H / box.height);
  }
  function move(e) {
    if (drag?.id !== e.pointerId) return;
    const { x, y } = sub(pointer(e), drag.origin);
    if (Math.hypot(x, y) < 4) return;
    const degrees = Math.atan2(y, x) / rad;
    if (drag.origin === filter) pol.value = Math.round((degrees + 180) % 180);
    else beam.value = Math.round(degrees * 2) / 2;
    update();
  }
  canvas.onpointerdown = e => {
    if (drag) return;
    const d = sub(pointer(e), filter);
    drag = { id: e.pointerId, origin: Math.hypot(d.x, d.y) < 38 ? filter : source };
    canvas.setPointerCapture(e.pointerId);
    move(e);
  };
  canvas.onpointermove = move;
  canvas.onlostpointercapture = () => { drag = null; };

  function resize() {
    const scale = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.lineCap = 'round';
    update();
  }
  function tick(time) {
    draw(time);
    frame = requestAnimationFrame(tick);
  }
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && frame === null) frame = requestAnimationFrame(tick);
      if (!entry.isIntersecting) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
