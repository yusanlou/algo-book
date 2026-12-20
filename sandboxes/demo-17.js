(() => {
  'use strict';
  const $ = (key) => document.getElementById('v17-' + key),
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

  const blue = '#53b5ff',
    orange = '#ffa65f',
    red = '#ff586e',
    green = '#52efb2';
  const regular = (n, r) =>
    Array.from({ length: n }, (_, i) => [
      Math.sin((i * 2 * Math.PI) / n) * r,
      -Math.cos((i * 2 * Math.PI) / n) * r,
    ]);
  const shapes = {
    tri: [regular(3, 94), regular(5, 85)],
    box: [
      [
        [-88, -55],
        [88, -55],
        [88, 55],
        [-88, 55],
      ],
      regular(6, 85),
    ],
    arrow: [
      [
        [0, -91],
        [78, 0],
        [0, 91],
        [-78, 0],
      ],
      [
        [-50, -60],
        [50, -60],
        [95, 60],
        [-95, 60],
      ],
    ],
  };
  let mode = 'box',
    centers = [
      { x: 224, y: 199 },
      { x: 490, y: 209 },
    ],
    drag = null,
    dirty = true;
  const dot = (p, n) => p.x * n.x + p.y * n.y;
  function vertices(i) {
    const a = (+$('rot' + (i ? 'B' : 'A')).value * Math.PI) / 180;
    return shapes[mode][i].map(([x, y]) => ({
      x: centers[i].x + x * Math.cos(a) - y * Math.sin(a),
      y: centers[i].y + x * Math.sin(a) + y * Math.cos(a),
    }));
  }
  function project(poly, n) {
    const vals = poly.map((p) => dot(p, n));
    return [Math.min(...vals), Math.max(...vals)];
  }
  function sat(polys) {
    let best = { depth: Infinity };
    for (const poly of polys)
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          dx = b.x - a.x,
          dy = b.y - a.y,
          len = Math.hypot(dx, dy);
        const n = { x: -dy / len, y: dx / len },
          ranges = polys.map((p) => project(p, n));
        const [[a0, a1], [b0, b1]] = ranges;
        // 比较两个方向移到刚好接触的距离，也涵盖完全包含。
        const forward = b1 - a0,
          back = a1 - b0,
          depth = Math.min(forward, back);
        if (depth < best.depth)
          best = { n, ranges, depth, sign: forward < back ? 1 : -1 };
      }
    return best;
  }
  function fit(i) {
    const poly = vertices(i);
    for (const [axis, max] of [
      ['x', 720],
      ['y', 420],
    ]) {
      const values = poly.map((p) => p[axis]);
      centers[i][axis] += clamp(
        0,
        -Math.min(...values),
        max - Math.max(...values),
      );
    }
  }
  function separate(result) {
    const i = drag?.i ?? 0,
      d = result.sign * (i ? -1 : 1) * result.depth;
    for (const axis of ['x', 'y']) centers[i][axis] += result.n[axis] * d;
    // 若贴近边界，两者一起平移，保持相对距离。
    const all = vertices(0).concat(vertices(1));
    for (const [axis, max] of [
      ['x', 720],
      ['y', 420],
    ]) {
      const values = all.map((p) => p[axis]),
        shift = clamp(0, -Math.min(...values), max - Math.max(...values));
      centers.forEach((p) => (p[axis] += shift));
    }
  }
  function path(poly) {
    c.beginPath();
    for (const p of poly) c.lineTo(p.x, p.y);
    c.closePath();
  }
  function line(a, b, color, w) {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function projections({ n, ranges }, polys, hit) {
    const perp = { x: -n.y, y: n.x },
      mid = { x: 360, y: 210 };
    const lo = Math.min(...ranges.flat()),
      hi = Math.max(...ranges.flat());
    const center = (lo + hi) / 2,
      span = (hi - lo) / 2;
    // 保留法线方向，将投影线放到画布内，优先选择离图形较远的一侧。
    const normalCenter = dot(mid, n),
      lateral = dot(mid, perp);
    let axis = lateral,
      score = -Infinity;
    for (let offset = -400; offset <= 400; offset += 4) {
      const t = lateral + offset;
      const inside = [lo, hi].every((u) => {
        const x = u * n.x + t * perp.x,
          y = u * n.y + t * perp.y;
        return x >= 17 && x <= 703 && y >= 17 && y <= 403;
      });
      if (!inside) continue;
      const s = Math.min(...centers.map((p) => Math.abs(dot(p, perp) - t)));
      if (s > score) {
        axis = t;
        score = s;
      }
    }
    const fitScale = Math.min(
      1,
      337 / (span * Math.abs(n.x)),
      187 / (span * Math.abs(n.y)),
    );
    const at = (u, v = 0) => {
      const d =
        score === -Infinity ? normalCenter + (u - center) * fitScale : u;
      return {
        x: d * n.x + (axis + v) * perp.x,
        y: d * n.y + (axis + v) * perp.y,
      };
    };
    line(at(lo - 12), at(hi + 12), hit ? '#ffb09b' : green, 3);
    ranges.forEach(([a, b], i) => {
      const v = i ? 7 : -7,
        color = i ? red : blue;
      c.setLineDash([4, 5]);
      for (const u of [a, b]) {
        const p = polys[i].find((p) => Math.abs(dot(p, n) - u) < 1e-6);
        line(p, at(u, v), color + 'aa', 1);
      }
      c.setLineDash([]);
      line(at(a, v), at(b, v), color, 6);
      for (const u of [a, b]) line(at(u, v - 5), at(u, v + 5), color, 2);
    });
  }
  function draw(push = false) {
    dirty = false;
    let polys = [vertices(0), vertices(1)],
      result = sat(polys);
    if ((push === true || $('opt-auto').checked) && result.depth > 1e-7) {
      separate(result);
      polys = [vertices(0), vertices(1)];
      result = sat(polys);
    }
    const hit = result.depth > 1e-7;
    backdrop();
    polys.forEach((poly, i) => {
      const color = i ? orange : blue;
      path(poly);
      c.fillStyle = color + '48';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = color;
      c.stroke();
      c.fillStyle = color;
      c.fillText(i ? 'B' : 'A', centers[i].x - 4, centers[i].y - 10);
    });
    if ($('opt-proj').checked) projections(result, polys, hit);
    if (hit) {
      const i = drag?.i ?? 0,
        start = centers[i],
        s = result.sign * (i ? -1 : 1),
        dx = s * result.n.x,
        dy = s * result.n.y;
      const end = {
        x: start.x + dx * result.depth,
        y: start.y + dy * result.depth,
      };
      line(start, end, red, 5);
      const h = Math.min(13, result.depth * 0.7);
      for (const k of [-0.55, 0.55])
        line(
          end,
          { x: end.x - h * (dx + k * dy), y: end.y - h * (dy - k * dx) },
          red,
          4,
        );
      c.fillStyle = '#ffd2da';
      c.fillText('MTV  ' + result.depth.toFixed(2) + ' px', 18, 28);
    }
    $('box-hit').classList.toggle('good', !hit);
    $('box-hit').classList.toggle('bad', hit);
    label('metric-hit', hit ? '碰撞中' : '未碰撞');
    label(
      'metric-sub',
      hit
        ? '沿红色箭头移动即可分离'
        : result.depth < -1e-7
          ? '已找到绿色分离轴！'
          : '边缘刚好接触',
    );
    label('metric-mtv', (hit ? result.depth : 0).toFixed(2) + ' px');
  }
  function invalidate() {
    if (!dirty) {
      dirty = true;
      schedule();
    }
  }
  canvas.onpointerdown = (e) => {
    const p = point(e);
    for (const i of [1, 0]) {
      path(vertices(i));
      if (!c.isPointInPath(p.x, p.y)) continue;
      drag = {
        i,
        x: p.x - centers[i].x,
        y: p.y - centers[i].y,
        id: e.pointerId,
      };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      invalidate();
      break;
    }
  };
  canvas.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const p = point(e);
    centers[drag.i] = { x: p.x - drag.x, y: p.y - drag.y };
    fit(drag.i);
    invalidate();
  };
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) {
      drag = null;
      canvas.style.cursor = 'grab';
      invalidate();
    }
  };
  for (const key of Object.keys(shapes))
    $('shape-' + key).onclick = () => {
      mode = key;
      for (const name of Object.keys(shapes))
        $('shape-' + name).classList.toggle('active-good', name === mode);
      fit(0);
      fit(1);
      invalidate();
    };
  ['rotA', 'rotB'].forEach(
    (key, i) =>
      ($(key).oninput = () => {
        label('val-' + key, $(key).value + '°');
        fit(i);
        invalidate();
      }),
  );
  $('push-out').onclick = () => draw(true);
  $('opt-auto').onchange = $('opt-proj').onchange = invalidate;

  let visible = false,
    paused = false,
    frame,
    last;
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && !paused && dirty)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    draw();
  }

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
