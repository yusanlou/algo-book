(() => {
  'use strict';
  const $ = (key) => document.getElementById('v14-' + key),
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

  const styles = {
    glass: ['#88effc', '#23679e', '#123559', '#affaff', 24, 1],
    stone: ['#c0b7a8', '#655f65', '#373342', '#ebd8bd', 12, 0.67],
    ice: ['#e5ffff', '#6ed5fb', '#435abd', '#ffffff', 34, 1.2],
  };
  const texture = document.createElement('canvas');
  texture.width = 540;
  texture.height = 250;
  let mat = 'glass',
    pieces = [],
    slow = false,
    moving = false;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
    cross = (a, b) => a.x * b.y - a.y * b.x;
  function reset() {
    const t = texture.getContext('2d'),
      s = styles[mat],
      g = t.createLinearGradient(50, 0, 440, 250);
    g.addColorStop(0, s[0]);
    g.addColorStop(0.45, s[1]);
    g.addColorStop(0.81, s[2]);
    g.addColorStop(1, s[1]);
    t.fillStyle = g;
    t.fillRect(0, 0, 540, 250);
    for (
      let i = 0;
      i < (mat === 'stone' ? 15000 : mat === 'ice' ? 95 : 11);
      i++
    ) {
      const x = Math.random() * 540,
        y = Math.random() * 250;
      t.fillStyle =
        mat === 'stone'
          ? Math.random() < 0.5
            ? '#15142566'
            : '#fff9df66'
          : '#ffffff20';
      if (mat === 'stone') t.fillRect(x, y, Math.random() * 4, 2);
      else {
        t.beginPath();
        t.moveTo(x, y);
        t.lineTo(x - 120, y + 140);
        t.lineTo(x + (mat === 'ice' ? Math.random() * 120 - 60 : 25), y - 30);
        t.fill();
      }
    }
    t.strokeStyle = '#ffffff77';
    t.lineWidth = 3;
    t.strokeRect(4, 4, 532, 242);
    pieces = [
      {
        x: 360,
        y: 181,
        a: 0,
        vx: 0,
        vy: 0,
        w: 0,
        ox: 270,
        oy: 125,
        area: 135000,
        rest: true,
        poly: [
          { x: -270, y: -125 },
          { x: 270, y: -125 },
          { x: 270, y: 125 },
          { x: -270, y: 125 },
        ],
      },
    ];
    moving = false;
    label('metric-ms', '0.0 ms');
    draw();
    schedule();
  }
  function rotate(p, a) {
    return {
      x: p.x * Math.cos(a) - p.y * Math.sin(a),
      y: p.x * Math.sin(a) + p.y * Math.cos(a),
    };
  }
  // 沿中垂线截取更靠近 s 的半平面
  function clip(poly, s, t) {
    const n = sub(t, s),
      d = (p) =>
        (p.x - s.x) * n.x + (p.y - s.y) * n.y - (n.x * n.x + n.y * n.y) / 2;
    const out = [];
    let a = poly[poly.length - 1],
      u = d(a);
    for (const b of poly) {
      const v = d(b);
      if (u <= 0 !== v <= 0) {
        const f = u / (u - v);
        out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      }
      if (v <= 0) out.push(b);
      a = b;
      u = v;
    }
    return out;
  }
  function fracture(piece, hit) {
    const start = performance.now(),
      poly = piece.poly,
      seeds = [],
      count = +$('seeds').value;
    // 将撞击点与各边连成三角形，按面积选边，沿射线以平方半径撒点。
    let sum = 0;
    const edges = poly.map((b, i) => {
      const a = poly[(i + 1) % poly.length];
      sum += Math.abs(cross(sub(a, hit), sub(b, hit)));
      return { a, b, sum };
    });
    for (let i = 0; i < count; i++) {
      const k = ((i + Math.random()) * sum) / count,
        { a, b } = edges.find((e) => e.sum > k) || edges[edges.length - 1];
      const f = Math.random(),
        dx = a.x + (b.x - a.x) * f - hit.x,
        dy = a.y + (b.y - a.y) * f - hit.y;
      const angle = Math.atan2(dy, dx),
        r = Math.hypot(dx, dy) * (0.012 + 0.988 * Math.random()) ** 2;
      seeds.push({
        x: hit.x + Math.cos(angle) * r,
        y: hit.y + Math.sin(angle) * r,
      });
    }
    const children = [];
    for (const seed of seeds) {
      let cell = poly;
      for (const other of seeds)
        if (other !== seed) cell = clip(cell, seed, other);
      let area2 = 0,
        x = 0,
        y = 0;
      cell.forEach((p, i) => {
        const q = cell[(i + 1) % cell.length],
          z = cross(p, q);
        area2 += z;
        x += (p.x + q.x) * z;
        y += (p.y + q.y) * z;
      });
      if (area2 <= 1e-10) continue;
      const center = { x: x / (3 * area2), y: y / (3 * area2) },
        off = rotate(center, piece.a),
        dir = rotate(sub(center, hit), piece.a);
      const angle = Math.atan2(dir.y, dir.x),
        power = +$('force').value * styles[mat][5],
        v = power * (145 + Math.random() * 135);
      children.push({
        x: piece.x + off.x,
        y: piece.y + off.y,
        a: piece.a,
        ox: piece.ox + center.x,
        oy: piece.oy + center.y,
        poly: cell.map((p) => sub(p, center)),
        area: area2 / 2,
        seed: sub(seed, center),
        vx: piece.vx + Math.cos(angle) * v,
        vy: piece.vy + Math.sin(angle) * v - 110 * power,
        w: (Math.random() - 0.5) * 9 * power,
      });
    }
    pieces.splice(pieces.indexOf(piece), 1, ...children);
    label('metric-ms', (performance.now() - start).toFixed(2) + ' ms');
    moving = true;
    draw();
    schedule();
  }
  canvas.style.cursor = 'crosshair';
  canvas.onpointerdown = (e) => {
    for (const p of [...pieces].reverse()) {
      if (p.area < 600) continue;
      const h = rotate(sub(point(e), p), -p.a);
      if (
        p.poly.every(
          (a, i) =>
            cross(sub(p.poly[(i + 1) % p.poly.length], a), sub(h, a)) >= 0,
        )
      ) {
        fracture(p, h);
        break;
      }
    }
  };
  function update(dt) {
    if (slow) dt *= 0.25;
    moving = false;
    for (const p of pieces) {
      if (p.rest) continue;
      p.vy += 850 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.w * dt;
      let left = Infinity,
        right = -Infinity,
        bottom = -Infinity;
      for (const v of p.poly) {
        const q = rotate(v, p.a);
        left = Math.min(left, q.x);
        right = Math.max(right, q.x);
        bottom = Math.max(bottom, q.y);
      }
      if (p.x + left < 0 || p.x + right > 720) {
        p.x = clamp(p.x, -left, 720 - right);
        p.vx *= -0.48;
      }
      if (p.y + bottom >= 394 && p.vy >= 0) {
        p.y = 394 - bottom;
        p.vy *= -0.36;
        p.vx *= 0.72;
        p.w *= 0.6;
        if (Math.abs(p.vy) < 26) {
          p.rest = true;
          p.vx = p.vy = p.w = 0;
        }
      }
      moving ||= !p.rest;
    }
  }
  function draw() {
    backdrop();
    c.fillStyle = '#21344b';
    c.fillRect(0, 394, 720, 26);
    c.fillStyle = styles[mat][3];
    c.fillRect(0, 394, 720, 2);
    for (const p of pieces) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      c.beginPath();
      for (const v of p.poly) c.lineTo(v.x, v.y);
      c.closePath();
      c.save();
      c.clip();
      c.drawImage(texture, -p.ox, -p.oy);
      c.restore();
      c.lineJoin = 'round';
      c.strokeStyle = styles[mat][3];
      c.lineWidth = p.seed ? 1 : 3;
      c.stroke();
      if ($('opt-seeds').checked) {
        if (p.seed) {
          c.fillStyle = '#ffba35';
          c.beginPath();
          c.arc(p.seed.x, p.seed.y, 3, 0, 7);
          c.fill();
        }
        c.fillStyle = '#ff427a';
        c.fillRect(-4, -1, 8, 2);
        c.fillRect(-1, -4, 2, 8);
      }
      c.restore();
    }
    c.fillStyle = '#defaff';
    c.fillText(
      $('opt-seeds').checked
        ? '● 金色种子    ＋ 红色质心'
        : pieces.length === 1
          ? '点击板材，观察撞击点附近的裂纹'
          : '点击较大的碎片可再次破碎',
      20,
      29,
    );
    label('metric-shards', String(pieces.length));
  }
  function values() {
    label('val-seeds', $('seeds').value + ' 块');
    label('val-force', (+$('force').value).toFixed(1) + '×');
  }
  $('force').oninput = $('seeds').oninput = values;
  $('opt-seeds').onchange = draw;
  $('slowmo').onclick = () => {
    $('slowmo').classList.toggle('active', (slow = !slow));
  };
  $('reset').onclick = reset;
  const buttons = document.querySelectorAll('[data-v14-mat]');
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        mat = b.dataset.v14Mat;
        buttons.forEach((el) => el.classList.toggle('active', el === b));
        $('seeds').value = styles[mat][4];
        values();
        reset();
      }),
  );

  let visible = false,
    paused = false,
    frame,
    last;
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && !paused && moving)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt) update(dt);
    draw();
    if (visible && !paused && !document.hidden && moving)
      frame = requestAnimationFrame(tick);
  }

  values();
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
