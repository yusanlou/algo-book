(() => {
  'use strict';
  const $ = (key) => document.getElementById('v27-' + key);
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

  const W = 144,
    H = 84,
    N = W * H;
  const presets = {
    coral: [0.055, 0.062],
    spots: [0.035, 0.065],
    mitosis: [0.028, 0.062],
    waves: [0.015, 0.045],
  };
  let A = new Float32Array(N),
    B = new Float32Array(N),
    nextA = new Float32Array(N),
    nextB = new Float32Array(N);
  let f,
    k,
    steps,
    paused = false,
    seed = true,
    pen = null;
  const playing = () => !paused;
  // 周期边界，预存每个格子的八个邻居。
  const neighbors = new Uint16Array(N * 8);
  for (let i = 0; i < N; i++) {
    const x = i % W,
      y = i - x,
      l = (x + W - 1) % W,
      r = (x + 1) % W,
      u = (y + N - W) % N,
      d = (y + W) % N;
    neighbors.set(
      [y + l, y + r, u + x, d + x, u + l, u + r, d + l, d + r],
      i * 8,
    );
  }
  function lap(field, i) {
    const j = i * 8,
      n = neighbors;
    return (
      0.2 *
        (field[n[j]] + field[n[j + 1]] + field[n[j + 2]] + field[n[j + 3]]) +
      0.05 *
        (field[n[j + 4]] +
          field[n[j + 5]] +
          field[n[j + 6]] +
          field[n[j + 7]]) -
      field[i]
    );
  }
  function evolve() {
    for (let i = 0; i < N; i++) {
      const a = A[i],
        b = B[i],
        reaction = a * b * b;
      nextA[i] = Math.max(
        0,
        Math.min(1, a + 0.22 * lap(A, i) - reaction + f * (1 - a)),
      );
      nextB[i] = Math.max(
        0,
        Math.min(1, b + 0.1 * lap(B, i) + reaction - (f + k) * b),
      );
    }
    [A, nextA] = [nextA, A];
    [B, nextB] = [nextB, B];
    steps++;
  }
  const tile = document.createElement('canvas');
  tile.width = W;
  tile.height = H;
  const ctx = tile.getContext('2d'),
    pixels = ctx.createImageData(W, H);
  const stops = [
    [4, 12, 39],
    [9, 54, 88],
    [7, 155, 154],
    [83, 222, 186],
    [255, 246, 208],
    [255, 138, 95],
    [241, 67, 68],
  ];
  const palette = Array.from({ length: 256 }, (_, i) => {
    const t = (i / 255) * 6,
      j = Math.min(5, Math.floor(t));
    return stops[j].map((v, k) => v + (stops[j + 1][k] - v) * (t - j));
  });
  function render() {
    for (let i = 0; i < N; i++) {
      const rgb = palette[Math.min(255, Math.floor(B[i] * 530))];
      pixels.data[4 * i] = rgb[0];
      pixels.data[4 * i + 1] = rgb[1];
      pixels.data[4 * i + 2] = rgb[2];
      pixels.data[4 * i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(tile, 0, 0, 720, 420);
    $('metric-steps').textContent = steps;
  }
  function tick() {
    for (let i = 0; i < 8; i++) evolve();
    render();
    schedule();
  }
  function dab(x, y, r, add) {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (
          i * i + j * j > r * r ||
          x + i < 0 ||
          x + i >= W ||
          y + j < 0 ||
          y + j >= H
        )
          continue;
        const index = (y + j) * W + x + i;
        A[index] = add ? 0 : 1;
        B[index] = add ? 1 : 0;
      }
  }
  function reset() {
    A.fill(1);
    B.fill(0);
    steps = 0;
    for (let y = 9; y < H; y += 17)
      for (let x = 10; x < W; x += 18)
        dab(
          x + Math.floor(Math.random() * 9) - 4,
          y + Math.floor(Math.random() * 9) - 4,
          3 + Math.floor(Math.random() * 2),
          true,
        );
    render();
    schedule();
  }
  function rates() {
    f = +$('f').value;
    k = +$('k').value;
    $('val-f').textContent = f.toFixed(3);
    $('val-k').textContent = k.toFixed(3);
    $('metric-fk').textContent = f.toFixed(3) + ' / ' + k.toFixed(3);
    for (const key in presets)
      $('preset-' + key).classList.toggle(
        'active-good',
        presets[key][0] === f && presets[key][1] === k,
      );
  }
  for (const key in presets)
    $('preset-' + key).onclick = () => {
      [$('f').value, $('k').value] = presets[key];
      rates();
      reset();
    };
  $('f').oninput = $('k').oninput = rates;
  $('reset').onclick = reset;
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
  };
  function tool(add) {
    seed = add;
    $('tool-seed').classList.toggle('active', seed);
    $('tool-inhibit').classList.toggle('active-bad', !seed);
  }
  $('tool-seed').onclick = () => tool(true);
  $('tool-inhibit').onclick = () => tool(false);
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'crosshair';
  function paint(e) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * W) / rect.width),
      y = Math.floor(((e.clientY - rect.top) * H) / rect.height);
    const dx = x - (pen?.x ?? x),
      dy = y - (pen?.y ?? y),
      n = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let j = 0; j < n; j++)
      dab(
        Math.round(x - (dx * j) / n),
        Math.round(y - (dy * j) / n),
        seed ? 3 : 6,
        seed,
      );
    pen = { x, y };
    render();
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    paint(e);
  };
  canvas.onpointermove = (e) => {
    if (pen && e.isPrimary) paint(e);
  };
  canvas.onlostpointercapture = () => {
    pen = null;
  };
  tool(true);
  rates();
  reset();
})();
