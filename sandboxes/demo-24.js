(() => {
  'use strict';
  const $ = (key) => document.getElementById('v24-' + key);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  let visible = false,
    frame = 0;
  function schedule() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && playing())
      frame = requestAnimationFrame(tick);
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

  const W = 720,
    H = 420,
    layers = { vor: true, del: true, mst: true, loop: true };
  let cities = [],
    cells = [],
    edges = [],
    roads = [],
    spare = [],
    drag = null,
    motion = null;
  const dist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const cross = (a, b, p) =>
    (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

  // Bowyer-Watson：保持逆时针顶点顺序，用行列式判断空圆。
  function triangulate() {
    const n = cities.length,
      R = 1e8;
    const pts = cities.concat([
      { x: -R, y: -R },
      { x: R, y: -R },
      { x: 0, y: R },
    ]);
    let mesh = [[n, n + 1, n + 2]];
    const sides = ([a, b, d]) => [
      [a, b],
      [b, d],
      [d, a],
    ];
    const key = ([a, b]) => Math.min(a, b) * (n + 3) + Math.max(a, b);
    for (let i = 0; i < n; i++) {
      const p = pts[i],
        rim = new Map();
      mesh = mesh.filter((t) => {
        const [a, b, d] = t.map((j) => pts[j]);
        if (
          dist(a, p) * cross(p, b, d) +
            dist(b, p) * cross(p, d, a) +
            dist(d, p) * cross(p, a, b) <
          0
        )
          return true;
        for (const edge of sides(t))
          if (!rim.delete(key(edge))) rim.set(key(edge), edge);
        return false;
      });
      for (const [a, b] of rim.values()) {
        const sign = cross(pts[a], pts[b], p);
        if (sign) mesh.push(sign > 0 ? [a, b, i] : [b, a, i]);
      }
    }
    const unique = new Map();
    for (const t of mesh)
      for (const e of sides(t)) if (e[0] < n && e[1] < n) unique.set(key(e), e);
    const weight = ([a, b]) => dist(pts[a], pts[b]);
    return [...unique.values()].sort((a, b) => weight(a) - weight(b));
  }

  function territory(p) {
    let poly = [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ];
    for (const q of cities) {
      if (q === p) continue;
      const side = (v) => dist(v, p) - dist(v, q);
      const clipped = [];
      let a = poly[poly.length - 1],
        u = side(a);
      for (const b of poly) {
        const v = side(b);
        if (u <= 0 !== v <= 0) {
          const t = u / (u - v);
          clipped.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        }
        if (v <= 0) clipped.push(b);
        a = b;
        u = v;
      }
      poly = clipped;
    }
    return poly;
  }
  function centroid(poly) {
    let x = 0,
      y = 0,
      sum = 0,
      a = poly[poly.length - 1];
    for (const b of poly) {
      const k = a.x * b.y - a.y * b.x;
      x += (a.x + b.x) * k;
      y += (a.y + b.y) * k;
      sum += k;
      a = b;
    }
    return { x: x / (3 * sum), y: y / (3 * sum) };
  }
  function rebuild() {
    cells = cities.map(territory);
    edges = triangulate();
    roads = [];
    spare = [];
    const parent = cities.map((_, i) => i);
    const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    for (const e of edges) {
      const [a, b] = e.map(root);
      if (a === b) spare.push(e);
      else {
        parent[a] = b;
        roads.push(e);
      }
    }
    draw();
  }
  function lines(list, color, width) {
    c.beginPath();
    for (const [a, b] of list) {
      c.moveTo(cities[a].x, cities[a].y);
      c.lineTo(cities[b].x, cities[b].y);
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function draw() {
    const ratio = +$('loop').value,
      loops = spare.slice(0, Math.round((spare.length * ratio) / 100));
    c.fillStyle = '#101c32';
    c.fillRect(0, 0, W, H);
    if (layers.vor)
      cells.forEach((poly, i) => {
        c.beginPath();
        for (const p of poly) c.lineTo(p.x, p.y);
        c.closePath();
        c.fillStyle = 'hsl(' + ((185 + i * 137.5) % 360) + ' 32% 35%)';
        c.fill();
        c.strokeStyle = '#ffffff50';
        c.lineWidth = 1;
        c.stroke();
      });
    if (layers.del) lines(edges, '#bce1ff99', 1.5);
    if (layers.mst) {
      lines(roads, '#123245', 7);
      lines(roads, '#55ffd0', 3.5);
    }
    if (layers.loop) {
      c.setLineDash([8, 4]);
      lines(loops, '#ffbf55', 3.5);
      c.setLineDash([]);
    }
    for (const p of cities) {
      c.beginPath();
      c.arc(p.x, p.y, p === drag ? 9 : 6, 0, Math.PI * 2);
      c.fillStyle = 'white';
      c.fill();
      c.strokeStyle = '#102643';
      c.lineWidth = 2;
      c.stroke();
    }
    $('metric-nodes').textContent = cities.length + ' / ' + roads.length;
    $('metric-loops').textContent = loops.length + ' 条';
    $('val-count').textContent = cities.length + ' 座';
    $('val-loop').textContent = ratio + '%';
    $('layer-loop').textContent = '🔁 4. +' + ratio + '% 环路捷径';
  }
  const playing = () => !!motion;
  function tick(now) {
    const m = motion;
    m.elapsed += Math.min(40, now - (m.last ?? now));
    m.last = now;
    const t = (1 - Math.cos(Math.PI * Math.min(1, m.elapsed / 500))) / 2;
    cities = m.from.map((p, i) => ({
      x: p.x + t * (m.to[i].x - p.x),
      y: p.y + t * (m.to[i].y - p.y),
    }));
    if (t === 1) motion = null;
    rebuild();
    schedule();
  }
  $('relax').onclick = () => {
    motion = { from: cities, to: cells.map(centroid), elapsed: 0 };
    schedule();
  };
  for (const key in layers)
    $('layer-' + key).onclick = function () {
      layers[key] = !layers[key];
      this.classList.toggle(
        key === 'vor' ? 'active-good' : 'active',
        layers[key],
      );
      draw();
    };
  function pointer(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.max(8, Math.min(W - 8, ((e.clientX - r.left) * W) / r.width)),
      y: Math.max(8, Math.min(H - 8, ((e.clientY - r.top) * H) / r.height)),
    };
  }
  canvas.style.touchAction = 'none';
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    const p = pointer(e);
    drag = cities
      .filter((q) => dist(q, p) < 256)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!drag) return;
    motion = null;
    schedule();
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    draw();
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const p = pointer(e);
    if (cities.every((q) => q === drag || dist(q, p) > 196)) {
      Object.assign(drag, p);
      rebuild();
    }
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    canvas.style.cursor = 'grab';
    draw();
  };
  function reset() {
    motion = drag = null;
    schedule();
    cities = [];
    while (cities.length < +$('count').value) {
      const p = {
        x: 24 + Math.random() * (W - 48),
        y: 24 + Math.random() * (H - 48),
      };
      if (cities.every((q) => dist(q, p) > 1600)) cities.push(p);
    }
    rebuild();
  }
  $('loop').oninput = draw;
  $('regen').onclick = $('count').oninput = reset;
  reset();
})();
