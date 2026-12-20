(() => {
  'use strict';
  const $ = (k) => document.getElementById('v23-' + k),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  let frame = 0,
    visible = false,
    last = null;
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && playing())
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    advance(Math.min(80, now - (last ?? now)));
    last = now;
    if (playing()) frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);

  let anim = false,
    r,
    width,
    height,
    cell,
    cols,
    grid,
    points,
    active,
    random,
    collisions,
    source,
    tries,
    probe,
    success;
  const rand = Math.random;
  const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  function add(p) {
    points.push(p);
    active.push(p);
    grid[Math.floor(p.y / cell) * cols + Math.floor(p.x / cell)] = p;
  }
  function valid(p) {
    if (p.x < 0 || p.y < 0 || p.x >= width || p.y >= height) return false;
    const x = Math.floor(p.x / cell),
      y = Math.floor(p.y / cell);
    for (let j = Math.max(0, y - 2); j <= y + 2; j++)
      for (let i = Math.max(0, x - 2); i <= Math.min(cols - 1, x + 2); i++) {
        const q = grid[j * cols + i];
        if (q && distance2(p, q) < r * r) return false;
      }
    return true;
  }
  function attempt() {
    if (!tries) source = Math.floor(rand() * active.length);
    const a = active[source],
      theta = rand() * Math.PI * 2,
      d = r * Math.sqrt(1 + 3 * rand());
    const p = { x: a.x + d * Math.cos(theta), y: a.y + d * Math.sin(theta) };
    const ok = valid(p);
    probe = { a, p, ok };
    if (ok) {
      add(p);
      success = p;
      tries = 0;
    } else if (++tries === 30) {
      const lastPoint = active.pop();
      if (source < active.length) active[source] = lastPoint;
      tries = 0;
    }
  }
  function reset() {
    r = +$('rad').value;
    cell = r / Math.SQRT2;
    width = (anim ? 720 : 360) - r;
    height = 380 - r;
    cols = Math.ceil(width / cell);
    grid = [];
    points = [];
    active = [];
    random = [];
    collisions = tries = 0;
    probe = success = null;
    add(
      anim
        ? { x: width / 2, y: height / 2 }
        : { x: rand() * width, y: rand() * height },
    );
    if (!anim) {
      while (active.length) attempt();
      for (let i = 0; i < points.length; i++) {
        const p = { x: rand() * width, y: rand() * height };
        for (const q of random)
          if (distance2(p, q) < r * r) {
            p.hit = q.hit = true;
            collisions++;
          }
        random.push(p);
      }
    }
    $('val-rad').textContent = r + ' px';
    $('metric-overlap').textContent = anim ? '—' : collisions + ' 对';
    draw();
    schedule();
  }
  function circle(p, size, color, fill = false) {
    c.beginPath();
    c.arc(p.x, p.y, size, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.strokeStyle = color;
      c.stroke();
    }
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  const pine = document.createElement('canvas');
  pine.width = pine.height = 20;
  const pen = pine.getContext('2d');
  function block(color, x, y, w, h) {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  }
  block('#143f393d', 3, 16, 16, 3);
  block('#784e36', 9, 14, 3, 5);
  for (let tier = 2; tier >= 0; tier--) {
    for (let row = 0; row < 3; row++) {
      const w = 1 + row * 2 + tier,
        y = 1 + tier * 4 + row * 2;
      block('#103f36', 10 - w, y, 2 * w, 3);
      block(['#47a860', '#238354', '#176244'][tier], 10 - w, y, w + 1, 2);
    }
  }
  function plot(list, offset) {
    c.save();
    c.translate(offset + r / 2, 40 + r / 2);
    if ($('opt-rings').checked)
      for (const p of list) circle(p, r / 2, p.hit ? '#e0404c99' : '#18696b66');
    const size = Math.min(36, r * 0.92);
    c.imageSmoothingEnabled = false;
    for (const p of list) {
      if ($('opt-trees').checked)
        c.drawImage(pine, p.x - size / 2, p.y - size / 2, size, size);
      else circle(p, size * 0.24, p.hit ? '#d72641' : '#186457', true);
      if (p.hit) {
        c.lineWidth = 2;
        circle(p, size * 0.46, '#ef3045');
        circle(p, 2.5, '#ef3045', true);
      }
    }
    if (anim) {
      for (const a of active) circle(a, Math.min(4, r * 0.2), '#00efff', true);
      if (probe && active.length) {
        const { a, p, ok } = probe;
        c.lineWidth = r;
        circle(a, r * 1.5, '#0cadbe30');
        c.lineWidth = 1.5;
        circle(a, r, '#008694');
        circle(a, r * 2, '#008694');
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(p.x, p.y);
        c.stroke();
        circle(p, 4, ok ? '#1ab845' : '#ec5353', true);
        if (success) {
          circle(success, 7, '#087f37');
          circle(success, 5, '#63ff52', true);
        }
      }
    }
    c.restore();
  }
  function label(x, w, title, color) {
    rect(color, x, 0, w, 40);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = 'bold 15px sans-serif';
    c.fillText(title, x + w / 2, 26);
  }
  function draw() {
    rect('#d6eacb', 0, 0, 720, 420);
    if (anim) {
      plot(points, 0);
      label(
        0,
        720,
        active.length
          ? '青色活跃点 ' +
              active.length +
              '    ·    环内试探 ' +
              tries +
              '/30    ·    绿色落点'
          : '生长完成  ·  ' + points.length + ' 个点  ·  0 对重叠',
        '#165867',
      );
    } else {
      rect('#f2e8cf', 0, 40, 360, 380);
      plot(random, 0);
      plot(points, 360);
      rect('#ffffff', 359, 40, 2, 380);
      label(
        0,
        360,
        '纯随机  ·  ' + points.length + ' 点  ·  重叠 ' + collisions + ' 对',
        '#904455',
      );
      label(
        360,
        360,
        '泊松盘  ·  ' + points.length + ' 点  ·  0 对重叠',
        '#176354',
      );
    }
    $('metric-count').textContent = points.length;
  }
  function playing() {
    return anim && active.length > 0;
  }
  function advance() {
    success = null;
    attempt();
    if (active.length && !success) attempt();
    draw();
  }
  for (const key of ['split', 'anim'])
    $('mode-' + key).onclick = () => {
      anim = key === 'anim';
      $('mode-split').classList.toggle('active-good', !anim);
      $('mode-anim').classList.toggle('active-good', anim);
      reset();
    };
  $('regen').onclick = $('rad').oninput = reset;
  $('opt-trees').onchange = $('opt-rings').onchange = draw;
  reset();
})();
