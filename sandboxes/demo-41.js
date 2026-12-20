(() => {
  const $ = (id) => document.getElementById('v41-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'),
    tau = 2 * Math.PI;
  const rooms = [
    {
      walls: [
        [180, 0, 18, 118],
        [180, 188, 18, 144],
        [0, 190, 115, 18],
        [198, 314, 90, 18],
        [292, 98, 106, 18],
        [292, 116, 18, 46],
        [458, 0, 18, 175],
        [476, 157, 136, 18],
        [458, 253, 18, 167],
        [476, 282, 65, 18],
        [609, 282, 111, 18],
        [340, 269, 42, 42],
      ],
      ghosts: [
        [83, 95, 47, 53],
        [243, 234, 24, 51],
        [583, 85, 73, 39],
        [579, 355, 70, 29],
      ],
    },
    {
      walls: [
        [0, 126, 120, 20],
        [186, 66, 20, 140],
        [206, 126, 74, 20],
        [340, 0, 20, 110],
        [443, 92, 20, 119],
        [463, 92, 130, 20],
        [650, 92, 70, 20],
        [560, 185, 44, 44],
        [94, 270, 190, 20],
        [94, 290, 20, 130],
        [354, 270, 176, 20],
        [510, 290, 20, 56],
        [605, 294, 20, 126],
        [262, 350, 44, 44],
      ],
      ghosts: [
        [114, 65, 45, 29],
        [284, 211, 46, 33],
        [526, 189, 17, 50],
        [407, 353, 65, 28],
      ],
    },
  ];
  let layout = 0,
    cone = false,
    rays = true,
    heading = 0,
    target = 0;
  let x = 365,
    y = 206,
    time = 0,
    last = 0,
    frame;
  const floor = document.createElement('canvas');
  floor.width = 720;
  floor.height = 420;
  const f = floor.getContext('2d');
  const corners = new Map(),
    edges = [];
  function build() {
    corners.clear();
    edges.length = 0;
    f.fillStyle = '#080d15';
    f.fillRect(0, 0, 720, 420);
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 14; j++) {
        f.fillStyle = ['#141c27', '#111923', '#121b26', '#101822'][
          (i * 7 + j * 11 + i * j) % 4
        ];
        f.fillRect(i * 30, j * 30, 29, 29);
        f.fillStyle = '#ffffff12';
        f.fillRect(i * 30 + 2, j * 30 + 2, 1, 1);
      }
    for (const [a, b, w, h] of [[0, 0, 720, 420], ...rooms[layout].walls]) {
      const pts = [
        [a, b],
        [a + w, b],
        [a + w, b + h],
        [a, b + h],
      ];
      pts.forEach(([u, v], i) => {
        corners.set(u + ',' + v, [u, v]);
        const [p, q] = pts[(i + 1) % 4];
        edges.push([u, v, p - u, q - v]);
      });
      if (w === 720) continue;
      f.fillStyle = '#0007';
      f.fillRect(a + 3, b + 6, w, h);
      f.fillStyle = '#080d15';
      f.fillRect(a, b, w, h);
      f.fillStyle = '#556174';
      f.beginPath();
      f.moveTo(a, b);
      f.lineTo(a + w, b);
      f.lineTo(a + w - 4, b + 4);
      f.lineTo(a + 4, b + h - 4);
      f.lineTo(a, b + h);
      f.fill();
      f.fillStyle = '#344052';
      f.fillRect(a + 3, b + 3, w - 6, h - 8);
      f.fillStyle = '#273140';
      f.fillRect(a + 4, b + 4, w - 8, h - 10);
      f.fillStyle = '#8593a4';
      for (const u of [a + 7, a + w - 8])
        for (const v of [b + 6, b + h - 9]) f.fillRect(u, v, 1.5, 1.5);
    }
  }
  function free(u, v) {
    return (
      u > 0 &&
      u < 720 &&
      v > 0 &&
      v < 420 &&
      !rooms[layout].walls.some(
        ([a, b, w, h]) => u >= a && u <= a + w && v >= b && v <= b + h,
      )
    );
  }
  function visibility(u, v) {
    const hits = [];
    for (const [a, b] of corners.values()) {
      const theta = Math.atan2(b - v, a - u);
      for (const angle of [theta - 0.0001, theta, theta + 0.0001]) {
        const dx = Math.cos(angle),
          dy = Math.sin(angle);
        let near = Infinity;
        for (const [p, q, s, t] of edges) {
          const det = dx * t - dy * s;
          if (Math.abs(det) < 1e-12) continue;
          const along = ((p - u) * dy - (q - v) * dx) / det;
          if (along < -1e-10 || along > 1 + 1e-10) continue;
          const d = ((p - u) * t - (q - v) * s) / det;
          if (d >= 0 && d < near) near = d;
        }
        hits.push({ angle, a: u + near * dx, b: v + near * dy });
      }
    }
    hits.sort((l, r) => l.angle - r.angle);
    const path = new Path2D();
    for (const hit of hits) path.lineTo(hit.a, hit.b);
    path.closePath();
    return { path, hits };
  }
  function glow(u, v, r, colors) {
    const g = c.createRadialGradient(u, v, 0, u, v, r);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    c.fillStyle = g;
    c.fillRect(u - r, v - r, 2 * r, 2 * r);
  }
  function ghost(a, b) {
    c.save();
    c.translate(a, b);
    c.lineWidth = 1;
    glow(0, 0, 33, ['#ff243b', '#ff142678', '#ff002000']);
    c.fillStyle = '#ed1937';
    c.strokeStyle = '#ffacad';
    c.beginPath();
    c.arc(0, -2, 10, Math.PI, tau);
    c.lineTo(10, 10);
    for (let i = 10; i > -10; i -= 5) c.quadraticCurveTo(i - 2.5, 5, i - 5, 10);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#fff6cf';
    for (const i of [-4, 4]) c.fillRect(i - 1.5, -5, 3, 5);
    c.restore();
  }
  function draw(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    heading +=
      Math.atan2(Math.sin(target - heading), Math.cos(target - heading)) *
      (1 - Math.exp(-13 * dt));
    c.drawImage(floor, 0, 0);
    const r = +$('rad').value,
      soft = $('opt-soft').checked;
    const ghosts = rooms[layout].ghosts.map(([a, b, w, h], i) => [
      a + w * Math.sin(time * 0.49 + i * 2),
      b + h * Math.sin(time * 0.71 + i) + 2 * Math.sin(time * 3 + i),
    ]);
    const seen = new Set();
    const sources = soft
      ? [
          [0, 0],
          [-3, 2],
          [3, -2],
        ]
      : [[0, 0]];
    let central;
    for (const [ox, oy] of sources) {
      const [u, v] = free(x + ox, y + oy) ? [x + ox, y + oy] : [x, y];
      const { path, hits } = visibility(u, v);
      if (!ox) central = hits;
      const beam = new Path2D();
      if (cone) beam.moveTo(u, v);
      beam.arc(
        u,
        v,
        r,
        heading - (cone ? 0.53 : Math.PI),
        heading + (cone ? 0.53 : Math.PI),
      );
      beam.closePath();
      c.save();
      c.clip(path);
      c.clip(beam);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 1 / sources.length;
      glow(u, v, r, ['#ffda87', '#dfa451bc', '#ac743959', '#ffb64200']);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = soft ? 0.72 : 1;
      ghosts.forEach(([a, b], i) => {
        if (c.isPointInPath(path, a, b) && c.isPointInPath(beam, a, b)) {
          seen.add(i);
          ghost(a, b);
        }
      });
      c.restore();
    }
    if (rays) {
      c.beginPath();
      for (const { a, b, angle } of central) {
        if (cone && Math.cos(angle - heading) < Math.cos(0.53)) continue;
        c.moveTo(x, y);
        c.lineTo(a, b);
      }
      c.strokeStyle = '#ffda784d';
      c.lineWidth = 0.8;
      c.stroke();
      c.beginPath();
      for (const { a, b, angle } of central) {
        if (cone && Math.cos(angle - heading) < Math.cos(0.53)) continue;
        c.moveTo(a + 1.7, b);
        c.arc(a, b, 1.7, 0, tau);
      }
      c.fillStyle = '#ffe698';
      c.fill();
    }
    glow(x, y, 24 + Math.sin(time * 4), ['#fff', '#ffed96bb', '#ffad3100']);
    c.beginPath();
    c.arc(x, y, 9, 0, tau);
    c.strokeStyle = '#492c16';
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.arc(x, y, 5, 0, tau);
    c.fillStyle = '#fffef0';
    c.fill();
    for (const [id, value] of [
      ['metric-rays', central.length * sources.length + ' 条'],
      ['metric-seen', seen.size + ' / 4'],
      ['val-rad', r + ' px'],
    ]) {
      if ($(id).textContent !== value) $(id).textContent = value;
    }
  }
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'crosshair';
  function move(e) {
    const box = canvas.getBoundingClientRect();
    const u = ((e.clientX - box.left) * 720) / box.width,
      v = ((e.clientY - box.top) * 420) / box.height;
    if (!free(u, v)) return;
    if (Math.hypot(u - x, v - y) > 0.1) target = Math.atan2(v - y, u - x);
    x = u;
    y = v;
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  for (const mode of ['360', 'cone'])
    $('mode-' + mode).onclick = () => {
      cone = mode === 'cone';
      $('mode-360').classList.toggle('active-good', !cone);
      $('mode-cone').classList.toggle('active-good', cone);
    };
  $('toggle-rays').onclick = () =>
    $('toggle-rays').classList.toggle('active', (rays = !rays));
  $('preset').onclick = () => {
    layout = 1 - layout;
    if (!free(x, y)) {
      x = 365;
      y = 206;
    }
    build();
  };
  function tick(now) {
    draw(now);
    frame = requestAnimationFrame(tick);
  }
  build();
  draw(performance.now());
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    last = 0;
    if (entry.isIntersecting) frame = requestAnimationFrame(tick);
  }).observe(canvas);
})();
