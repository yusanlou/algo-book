(() => {
  'use strict';
  const $ = (key) => document.getElementById('v11-' + key);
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

  const W = 242,
    H = 142,
    N = W * H;
  const cells = new Uint8Array(N),
    life = new Uint8Array(N),
    seen = new Uint8Array(N);
  const mat = {
    erase: 0,
    sand: 1,
    water: 2,
    oil: 3,
    wood: 4,
    fire: 5,
    acid: 6,
    stone: 7,
  };
  const smoke = 8,
    steam = 9,
    wall = 10;
  const density = [0, 4, 2, 1, 99, -1, 3, 99, -2, -2, 99];
  const colors = [
    '#101c30',
    '#f6c45d',
    '#238bf5',
    '#be661e',
    '#995130',
    '#ff6818',
    '#a8fa35',
    '#889ab3',
    '#050709',
    '#effaff',
  ];
  const surface = document.createElement('canvas');
  surface.width = 240;
  surface.height = 140;
  const g = surface.getContext('2d'),
    img = g.createImageData(240, 140);
  const rgb = colors.map((c) => parseInt(c.slice(1), 16));
  const random = Math.random;
  let selected = 1,
    time = 0;
  function put(i, m) {
    cells[i] = m;
    life[i] =
      m === 5
        ? 12 + random() * 20
        : m === 6
          ? 6 + random() * 6
          : m >= 8
            ? 45 + random() * 55
            : 0;
    seen[i] = 1;
  }
  function swap(i, j) {
    const m = cells[i],
      l = life[i];
    cells[i] = cells[j];
    life[i] = life[j];
    cells[j] = m;
    life[j] = l;
    seen[i] = seen[j] = 1;
  }
  const sides = [-W, -1, 1, W];
  function gas(i, m, d) {
    if (m === 5) {
      for (const offset of sides) {
        const j = i + offset;
        if (cells[j] === 2) {
          put(j, steam);
          put(i, 0);
          return;
        }
      }
      for (const offset of sides) {
        const j = i + offset;
        if (cells[j] === 3 || (cells[j] === 4 && random() < 0.23)) put(j, 5);
      }
    }
    if (!--life[i] || i < 2 * W) {
      put(i, m === 5 && random() < 0.7 ? smoke : 0);
      return;
    }
    if (m === 5 && random() < 0.45) return;
    const up = i - W;
    if (!cells[up + d] && random() < 0.32) swap(i, up + d);
    else if (!cells[up]) swap(i, up);
    else if (!cells[up + d]) swap(i, up + d);
    else if (!cells[up - d]) swap(i, up - d);
    else if (!cells[i + d]) swap(i, i + d);
  }
  function fall(i, m, d) {
    const down = i + W;
    if (m === 6) {
      for (const j of [down, down + d, down - d, i + d, i - d]) {
        const target = cells[j];
        if (target !== 4 && target !== 1 && target !== 7) continue;
        if (random() < (target === 7 ? 0.055 : 0.19)) {
          put(j, 0);
          if (!--life[i]) put(i, 0);
          else swap(i, j);
        }
        return;
      }
    }
    if (density[cells[down]] < density[m]) swap(i, down);
    else if (density[cells[down + d]] < density[m]) swap(i, down + d);
    else if (density[cells[down - d]] < density[m]) swap(i, down - d);
    else if (m !== 1) {
      if (density[cells[i + d]] <= 0) swap(i, i + d);
      else if (density[cells[i - d]] <= 0) swap(i, i - d);
    }
  }
  function step() {
    if (pointer) paint(pointer);
    time++;
    seen.fill(0);
    const wick = 77 * W + 120;
    if (
      furnace &&
      cells[wick + W] === 7 &&
      (!cells[wick] || cells[wick] === 3) &&
      time % 3 === 0
    ) {
      put(wick, 5);
      life[wick] = 7;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let row = 1; row <= 140; row++) {
        const y = pass ? 141 - row : row,
          dir = (row + time) % 2 ? 1 : -1;
        let i = y * W + (dir === 1 ? 1 : 240);
        for (let x = 0; x < 240; x++, i += dir) {
          const m = cells[i];
          if (!m || seen[i]) continue;
          if (!pass && density[m] < 0) gas(i, m, random() < 0.5 ? 1 : -1);
          if (pass && (m === 1 || m === 2 || m === 3 || m === 6))
            fall(i, m, random() < 0.5 ? 1 : -1);
        }
      }
    }
  }
  function draw() {
    let total = 0,
      fire = 0,
      fumes = 0,
      k = 0;
    for (let y = 1; y <= 140; y++)
      for (let x = 1; x <= 240; x++) {
        const i = y * W + x,
          m = cells[i];
        if (m) total++;
        if (m === 5) fire++;
        if (m === smoke) fumes++;
        const c = m === 5 && (time + i) % 5 < 2 ? 0xffda41 : rgb[m];
        const shade =
          m === 4
            ? (y * 7 + (x >> 3)) % 13
            : m === 1 || m === 7
              ? ((i * 31) % 19) - 9
              : 0;
        img.data[k++] = (c >> 16) + shade;
        img.data[k++] = ((c >> 8) & 255) + shade;
        img.data[k++] = (c & 255) + shade;
        img.data[k++] = 255;
      }
    g.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(surface, 0, 0, 720, 420);
    label('metric-total', total);
    label('metric-fire', fire + ' / ' + fumes);
  }
  function reset(preset) {
    cells.fill(wall);
    life.fill(0);
    function box(x, y, w, h, m) {
      for (let r = y; r < y + h; r++) cells.fill(m, r * W + x, r * W + x + w);
    }
    box(1, 1, 240, 140, 0);
    if (preset) {
      box(1, 137, 240, 4, 7);
      box(13, 102, 214, 35, 2);
      box(13, 95, 214, 7, 3);
      for (const x of [9, 227]) box(x, 85, 4, 52, 7);
      for (const x of [49, 185]) box(x, 44, 5, 62, 4);
      box(49, 58, 141, 4, 4);
      box(68, 58, 102, 4, 7);
      box(108, 58, 24, 4, 4);
      box(72, 36, 94, 22, 3);
      box(72, 29, 94, 7, 3);
      for (const x of [68, 166]) box(x, 22, 4, 36, 4);
      box(49, 43, 23, 4, 4);
      box(166, 43, 24, 4, 4);
      // Elevated brazier below the wooden spillway.
      box(112, 78, 17, 3, 7);
      put(77 * W + 120, 5);
      life[77 * W + 120] = 7;
    }
    furnace = preset;
    draw();
  }
  let furnace = false;
  function paint(p) {
    const r = +$('brush').value,
      cx = Math.floor(p.x / 3) + 1,
      cy = Math.floor(p.y / 3) + 1;
    for (let y = Math.max(1, cy - r); y <= Math.min(140, cy + r); y++)
      for (let x = Math.max(1, cx - r); x <= Math.min(240, cx + r); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) put(y * W + x, selected);
  }
  function start(p) {
    paint(p);
    draw();
  }
  function move(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
    for (let j = 1; j <= n; j++)
      paint({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n });
    if (paused) draw();
  }
  const buttons = document.querySelectorAll('[data-v11-mat]');
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        selected = mat[b.dataset.v11Mat];
        buttons.forEach((t) => t.classList.toggle('active', t === b));
      }),
  );
  $('brush').oninput = () => label('val-brush', $('brush').value + ' px');
  $('clear').onclick = () => reset(false);
  $('preset-alchemy').onclick = () => reset(true);
  reset(true);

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
