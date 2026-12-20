(() => {
  'use strict';
  const $ = (key) => document.getElementById('v28-' + key),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  let visible = false,
    frame = 0,
    dirty = false;
  function schedule() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    if (!frame && (dirty || playing()))
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (playing()) step();
        draw();
        dirty = false;
        schedule();
      });
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      visible = e.isIntersecting && e.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
  document.addEventListener('visibilitychange', schedule);

  const mix = (a, b, t) => a + (b - a) * t;
  function noiseLayer(scale) {
    const stride = Math.ceil(W / scale) + 2;
    const values = Float32Array.from(
      { length: stride * (Math.ceil(H / scale) + 2) },
      () => Math.random() - 0.5,
    );
    const smooth = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      x /= scale;
      y /= scale;
      const i = Math.floor(x) + stride * Math.floor(y),
        u = smooth(x % 1),
        v = smooth(y % 1);
      return mix(
        mix(values[i], values[i + 1], u),
        mix(values[i + stride], values[i + stride + 1], u),
        v,
      );
    };
  }
  let pen = null;
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'crosshair';
  function paint(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width,
      y = ((e.clientY - r.top) * H) / r.height;
    const dx = pen ? x - pen.x : 0,
      dy = pen ? y - pen.y : 0;
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
    for (let j = 0; j < count; j++)
      dab(x - (dx * j) / count, y - (dy * j) / count);
    pen = { x, y };
    refresh();
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    paint(e);
  };
  canvas.onpointermove = (e) => {
    if (pen && e.isPrimary) paint(e);
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        if (e.isPrimary) pen = null;
      };

  const W = 180,
    H = 105,
    map = new Float32Array(W * H),
    flowMap = new Float32Array(W * H);
  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = H;
  const ctx = layer.getContext('2d'),
    pixels = ctx.createImageData(W, H);
  let origMap,
    drops,
    sediment,
    pending,
    auto = false,
    compare = false,
    erosion,
    deposition;
  function reset() {
    const layers = [32, 16, 8, 4, 2].map(noiseLayer);
    const peaks = [
      [39, 37],
      [80, 68],
      [123, 31],
      [151, 74],
    ].map(([x, y]) => [
      x + Math.random() * 17 - 8,
      y + Math.random() * 15 - 7,
      22 + Math.random() * 10,
      450 + Math.random() * 350,
    ]);
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        let h = 5;
        for (const [a, b, z, r] of peaks)
          h += z * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / r);
        layers.forEach((f, k) => (h += 9 * f(x, y) * 0.54 ** k));
        map[i] = Math.max(0.2, h);
      }
    const scale = 36 / Math.max(...map);
    for (let i = 0; i < map.length; i++) map[i] *= scale;
    origMap = map.slice();
    flowMap.fill(0);
    drops = sediment = pending = 0;
    setAuto(false);
    draw();
  }
  function dab(x, y) {
    for (let b = Math.max(0, Math.floor(y) - 10); b < Math.min(H, y + 11); b++)
      for (
        let a = Math.max(0, Math.floor(x) - 10);
        a < Math.min(W, x + 11);
        a++
      ) {
        const i = a + b * W;
        map[i] = Math.min(
          50,
          map[i] +
            1.3 * Math.max(0, 1 - ((a - x) ** 2 + (b - y) ** 2) / 100) ** 3,
        );
      }
  }
  // 采样高度和两个偏导，泥沙也按相同权重落回四角。
  function sample(x, y) {
    const i = Math.floor(x) + W * Math.floor(y),
      u = x % 1,
      v = y % 1;
    const a = map[i],
      b = map[i + 1],
      d = map[i + W],
      e = map[i + W + 1];
    return {
      i,
      u,
      v,
      h: mix(mix(a, b, u), mix(d, e, u), v),
      gx: mix(b - a, e - d, v),
      gy: mix(d - a, e - b, u),
    };
  }
  function spread(field, { i, u, v }, m) {
    field[i] += m * (1 - u) * (1 - v);
    field[i + 1] += m * u * (1 - v);
    field[i + W] += m * (1 - u) * v;
    field[i + W + 1] += m * u * v;
  }
  const kernel = [];
  let weight = 0;
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) {
      const w = 1.65 - Math.hypot(x, y);
      weight += w;
      kernel.push([x + y * W, w]);
    }
  function rain() {
    let x = 1 + Math.random() * (W - 3),
      y = 1 + Math.random() * (H - 3),
      p = sample(x, y);
    let dx = 0,
      dy = 0,
      speed = 1,
      water = 1,
      load = 0;
    for (let life = 0; life < 64; life++) {
      dx = 0.27 * dx - 0.73 * p.gx;
      dy = 0.27 * dy - 0.73 * p.gy;
      const length = Math.hypot(dx, dy);
      if (length < 1e-6) break;
      dx /= length;
      dy /= length;
      x += dx;
      y += dy;
      if (x < 1 || y < 1 || x >= W - 2 || y >= H - 2) return;
      const fall = p.h - sample(x, y).h;
      const capacity = Math.max(0.012, fall) * speed * water * 2.6;
      spread(flowMap, p, water);
      if (fall < 0 || load > capacity) {
        const amount =
          fall < 0 ? Math.min(-fall, load) : (load - capacity) * deposition;
        spread(map, p, amount);
        load -= amount;
      } else {
        const amount = Math.min(fall, (capacity - load) * erosion);
        const center = p.i + Math.round(p.u) + W * Math.round(p.v);
        for (const [off, w] of kernel) {
          const j = center + off,
            m = Math.min(map[j], (amount * w) / weight);
          map[j] -= m;
          load += m;
          sediment += m;
        }
      }
      speed = Math.sqrt(Math.max(0, speed * speed * 0.92 + fall * 2));
      water *= 0.956;
      p = sample(x, y);
      if (!speed) break;
    }
    spread(map, p, load);
  }
  // 热力侵蚀：坡度超过休止角时，碎石向最低邻格滑落。
  function relax() {
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        let j = i;
        for (const k of [i - 1, i + 1, i - W, i + W])
          if (map[k] < map[j]) j = k;
        const m = (map[i] - map[j] - 1.65) * 0.18;
        if (m > 0) {
          map[i] -= m;
          map[j] += m;
        }
      }
  }
  const colors = [
    [22, 68, 62],
    [59, 114, 77],
    [138, 157, 90],
    [174, 139, 94],
    [137, 100, 79],
    [167, 151, 139],
    [233, 241, 246],
    [255, 255, 255],
  ];
  function draw() {
    const flowScale = Math.max(1, drops / 12000);
    const h = compare ? origMap : map,
      show = !compare && $('opt-water').checked;
    for (let y = 0, i = 0; y < H; y++)
      for (let x = 0; x < W; x++, i++) {
        const dx = h[x < W - 1 ? i + 1 : i] - h[x ? i - 1 : i],
          dy = h[y < H - 1 ? i + W : i] - h[y ? i - W : i];
        const light =
          0.64 +
          (0.69 * (0.62 * dx + 0.55 * dy + 0.56)) /
            Math.sqrt(1 + dx * dx + dy * dy);
        const t = Math.min(6.999, h[i] / 5),
          k = Math.floor(t);
        const river = show
          ? 0.94 *
            (1 - Math.exp(-Math.max(0, flowMap[i] / flowScale - 7) / 19))
          : 0;
        for (let j = 0; j < 3; j++)
          pixels.data[4 * i + j] = mix(
            mix(colors[k][j], colors[k + 1][j], t - k) * light,
            [24, 178, 255][j],
            river,
          );
        pixels.data[4 * i + 3] = 255;
      }
    ctx.putImageData(pixels, 0, 0);
    c.drawImage(layer, 0, 0, 720, 420);
    $('metric-drops').textContent = drops.toLocaleString('en-US') + ' 滴';
    $('metric-sed').textContent = sediment.toFixed(1);
  }
  function playing() {
    return !compare && (pending || auto || pen);
  }
  function step() {
    if (pen) dab(pen.x, pen.y);
    const n = pending ? Math.min(320, pending) : auto ? 100 : 0;
    pending = Math.max(0, pending - n);
    for (let i = 0; i < n; i++) {
      rain();
      if (++drops % 800 === 0) relax();
    }
  }
  function setAuto(on) {
    auto = on;
    $('rain-auto').classList.toggle('active', on);
    $('rain-auto').textContent = on ? '⏸ 暂停自动暴雨' : '⛈️ 持续自动暴雨';
    schedule();
  }
  $('rain-burst').onclick = () => {
    pending += 8000;
    schedule();
  };
  $('rain-auto').onclick = () => setAuto(!auto);
  $('new-map').onclick = reset;
  $('opt-water').onchange = refresh;
  function rates() {
    erosion = +$('erode').value;
    deposition = +$('dep').value;
    $('val-erode').textContent = erosion.toFixed(2);
    $('val-dep').textContent = deposition.toFixed(2);
  }
  $('erode').step = '0.01';
  $('erode').value = $('erode').defaultValue;
  $('erode').oninput = $('dep').oninput = rates;
  const button = $('compare');
  button.style.touchAction = 'none';
  function preview(on) {
    if (compare !== on) {
      compare = on;
      draw();
      schedule();
    }
  }
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId);
    preview(true);
  };
  button.onpointerup =
    button.onlostpointercapture =
    button.onpointercancel =
    button.onblur =
      () => preview(false);
  button.onkeydown = (e) => {
    if ([' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      preview(true);
    }
  };
  button.onkeyup = () => preview(false);
  rates();
  reset();
})();
