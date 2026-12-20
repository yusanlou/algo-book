(() => {
  'use strict';
  const $ = (key) => document.getElementById('v29-' + key),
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
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.6));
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

  const W = 36,
    H = 21,
    S = 20,
    stride = W + 1,
    field = new Float32Array(stride * (H + 1));
  let marching = true,
    dig = true,
    texture;
  function generate() {
    const layers = [6, 3, 1.5].map(noiseLayer);
    for (let y = 0; y <= H; y++)
      for (let x = 0; x <= W; x++) {
        const rim = Math.max(0, 1 - Math.min(x, y, W - x, H - y) / 2);
        field[x + y * stride] = Math.min(
          1,
          Math.max(
            0,
            0.5 +
              0.42 * rim +
              layers[0](x, y) +
              0.58 * layers[1](x, y) +
              0.32 * layers[2](x, y),
          ),
        );
      }
    refresh();
  }
  function dab(x, y) {
    for (let b = 0; b <= H; b++)
      for (let a = 0; a <= W; a++) {
        const i = a + b * stride;
        const strength = Math.max(0, 1 - ((a - x) ** 2 + (b - y) ** 2) / 4);
        field[i] = Math.min(
          1,
          Math.max(0, field[i] + (dig ? -0.26 : 0.26) * strength),
        );
      }
  }
  function playing() {
    return pen !== null;
  }
  function step() {
    dab(pen.x, pen.y);
  }
  // 四角按左上、右上、右下、左下取位；边号按上、右、下、左排列。
  // 每对边号连接一条等值线，5 和 10 的两块岩石分别封口。
  const edges = [
    [],
    [3, 0],
    [0, 1],
    [3, 1],
    [1, 2],
    [3, 0, 1, 2],
    [0, 2],
    [3, 2],
    [2, 3],
    [2, 0],
    [0, 1, 2, 3],
    [2, 1],
    [1, 3],
    [1, 0],
    [0, 3],
    [],
  ];
  function rock() {
    const tile = document.createElement('canvas');
    tile.width = 720;
    tile.height = 420;
    const g = tile.getContext('2d'),
      img = g.createImageData(720, 420);
    for (let y = 0, i = 0; y < 420; y++)
      for (let x = 0; x < 720; x++, i += 4) {
        const z =
          y + 0.22 * x + 8 * Math.sin(x / 86) + 3 * Math.sin((x + y) / 38);
        const grain =
          13 * Math.sin(z * 0.19) +
          7 * Math.cos(z * 0.61) +
          23 * Math.random() -
          12 -
          y * 0.05;
        img.data[i] = 108 + grain;
        img.data[i + 1] = 70 + grain * 0.72;
        img.data[i + 2] = 49 + grain * 0.52;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    return c.createPattern(tile, 'no-repeat');
  }
  function draw() {
    const iso = +$('iso').value;
    $('val-iso').textContent = iso.toFixed(2);
    const bg = c.createLinearGradient(0, 0, 0, 420);
    bg.addColorStop(0, '#123644');
    bg.addColorStop(1, '#030b19');
    c.fillStyle = bg;
    c.fillRect(0, 0, 720, 420);
    const solid = new Path2D(),
      rim = new Path2D();
    let count = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = x + y * stride,
          X = x * S,
          Y = y * S;
        const v = [
          field[i],
          field[i + 1],
          field[i + stride + 1],
          field[i + stride],
        ];
        const mask = v.reduce((m, h, k) => (h >= iso ? m | (1 << k) : m), 0);
        if (!mask) continue;
        if (!marching) {
          if (mask & 1) solid.rect(X, Y, S, S);
          continue;
        }
        if (mask === 15) {
          solid.rect(X, Y, S, S);
          continue;
        }
        const corners = [
            [X, Y],
            [X + S, Y],
            [X + S, Y + S],
            [X, Y + S],
          ],
          cross = [];
        const lines = edges[mask];
        for (const a of lines) {
          const b = (a + 1) % 4,
            t = $('opt-lerp').checked ? (iso - v[a]) / (v[b] - v[a]) : 0.5;
          cross[a] = [
            mix(corners[a][0], corners[b][0], t),
            mix(corners[a][1], corners[b][1], t),
          ];
        }
        for (let k = 0; k < lines.length; k += 2) {
          rim.moveTo(...cross[lines[k]]);
          rim.lineTo(...cross[lines[k + 1]]);
          count++;
        }
        if (mask === 5 || mask === 10) {
          for (let a = 0; a < 4; a++)
            if (mask & (1 << a)) {
              solid.moveTo(...corners[a]);
              solid.lineTo(...cross[a]);
              solid.lineTo(...cross[(a + 3) % 4]);
              solid.closePath();
            }
        } else {
          const polygon = [];
          for (let a = 0; a < 4; a++) {
            if (mask & (1 << a)) polygon.push(corners[a]);
            if (cross[a]) polygon.push(cross[a]);
          }
          solid.moveTo(...polygon[0]);
          for (const p of polygon.slice(1)) solid.lineTo(...p);
          solid.closePath();
        }
      }
    c.fillStyle = texture;
    c.fill(solid);
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = '#70fff1';
    c.lineWidth = 2;
    c.shadowColor = '#08e9ff';
    c.shadowBlur = 9;
    c.stroke(rim);
    c.restore();
    if ($('opt-grid').checked) {
      c.strokeStyle = '#d5f6ff45';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= 720; x += S) {
        c.moveTo(x, 0);
        c.lineTo(x, 420);
      }
      for (let y = 0; y <= 420; y += S) {
        c.moveTo(0, y);
        c.lineTo(720, y);
      }
      c.stroke();
      for (let y = 0; y <= H; y++)
        for (let x = 0; x <= W; x++) {
          c.fillStyle = field[x + y * stride] >= iso ? '#ffcd7a' : '#5bdfff';
          c.beginPath();
          c.arc(x * S, y * S, 2.4, 0, 2 * Math.PI);
          c.fill();
        }
    }
    $('metric-segs').textContent = count + ' 条';
  }
  function mode(on) {
    marching = on;
    $('mode-ms').classList.toggle('active-good', on);
    $('mode-block').classList.toggle('active-bad', !on);
    refresh();
  }
  function tool(on) {
    dig = on;
    $('tool-dig').classList.toggle('active', on);
    $('tool-fill').classList.toggle('active', !on);
  }
  $('mode-ms').onclick = () => mode(true);
  $('mode-block').onclick = () => mode(false);
  $('tool-dig').onclick = () => tool(true);
  $('tool-fill').onclick = () => tool(false);
  $('regen').onclick = generate;
  $('iso').step = '.01';
  $('iso').value = $('iso').defaultValue;
  $('iso').oninput = $('opt-grid').onchange = $('opt-lerp').onchange = refresh;
  texture = rock();
  generate();
  draw();
  dirty = false;
})();
