(() => {
  'use strict';
  const $ = (k) => document.getElementById('v21-' + k),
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

  const buffer = document.createElement('canvas');
  buffer.width = 180;
  buffer.height = 105;
  const ctx = buffer.getContext('2d'),
    image = ctx.createImageData(180, 105),
    pixels = image.data;
  c.imageSmoothingEnabled = false;
  let seed = 4201,
    mode = 'biome',
    paused = false,
    time = 0,
    ox = 0,
    oy = 0;
  const perm = new Uint16Array(1024),
    wet = new Float32Array(180 * 105);
  let dirty = true;
  function shuffle() {
    let state = seed;
    for (let i = 0; i < 512; i++) perm[i] = i;
    for (let i = 511; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((state / 4294967296) * (i + 1));
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    perm.set(perm.subarray(0, 512), 512);
    dirty = true;
    $('metric-seed').textContent = '#' + seed;
  }
  const fade = (t) => t * t * t * (t * (6 * t - 15) + 10),
    mix = (a, b, t) => a + t * (b - a);
  function grad(hash, x, y, z) {
    const h = hash & 15,
      u = h < 8 ? x : y,
      v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  function plane(a, b, x, y, z, u, v) {
    return mix(
      mix(grad(perm[a], x, y, z), grad(perm[b], x - 1, y, z), u),
      mix(
        grad(perm[a + 1], x, y - 1, z),
        grad(perm[b + 1], x - 1, y - 1, z),
        u,
      ),
      v,
    );
  }
  // 先按 z、x 哈希，再对每个水平切片做双线性插值。
  function noise(x, y, z = 0) {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(z);
    x -= i;
    y -= j;
    z -= k;
    const u = fade(x),
      v = fade(y),
      p = perm[k & 511] + (i & 511),
      q = j & 511;
    const lo = plane(perm[p] + q, perm[p + 1] + q, x, y, z, u, v);
    if (!z) return lo;
    const r = perm[(k + 1) & 511] + (i & 511);
    return mix(
      lo,
      plane(perm[r] + q, perm[r + 1] + q, x, y, z - 1, u, v),
      fade(z),
    );
  }
  function biome(h, m, sea) {
    const d = h - sea;
    if (d < -0.16) return 0x123567;
    if (d < -0.08) return 0x185887;
    if (d < -0.035) return 0x218bb0;
    if (d < 0) return 0x45c5c7;
    if (d < 0.025) return 0xffe3a2;
    if (h > 0.78) return 0xf4fbff;
    if (h > 0.706) return 0x969189;
    if (m < -0.16) return 0xe3b562;
    if (m > 0.19) return 0x095848;
    if (m > 0.04 || h > 0.626) return 0x2a8150;
    return 0x86bc56;
  }
  function draw() {
    const count = +$('oct').value,
      scale = +$('scale').value / 105,
      sea = +$('sea').value,
      pers = +$('pers').value;
    const z = mode === 'wave' ? time : 0;
    let land = 0,
      norm = 0;
    for (let i = 0; i < count; i++) norm = 1 + pers * norm;
    for (let y = 0, p = 0; y < 105; y++)
      for (let x = 0; x < 180; x++, p++) {
        let a = (x - 90 + ox) * scale + 13.42,
          b = (y - 52 + oy) * scale + 5.67;
        if (dirty) wet[p] = noise(a * 0.79 + 1000, b * 0.79 + 5321);
        let sum = 0,
          amp = 1,
          t = z;
        for (let j = 0; j < count; j++) {
          sum += amp * noise(a, b, t);
          a *= 2;
          b *= 2;
          t *= 2;
          amp *= pers;
        }
        const h = Math.max(0, Math.min(1, 0.5 + (0.84 * sum) / norm));
        if (h >= sea) land++;
        const color =
          mode === 'gray' ? Math.round(h * 255) * 65793 : biome(h, wet[p], sea);
        const shade = mode === 'gray' ? 1 : 0.86 + 0.22 * h;
        pixels[p * 4] = (color >> 16) * shade;
        pixels[p * 4 + 1] = ((color >> 8) & 255) * shade;
        pixels[p * 4 + 2] = (color & 255) * shade;
        pixels[p * 4 + 3] = 255;
      }
    dirty = false;
    ctx.putImageData(image, 0, 0);
    c.drawImage(buffer, 0, 0, 720, 420);
    const pct = Math.round(land / 189);
    $('metric-land').textContent = pct + '% / ' + (100 - pct) + '%';
  }
  function playing() {
    return mode === 'wave' && !paused;
  }
  function advance(dt) {
    time += dt * 0.00016;
    draw();
  }
  for (const name of ['biome', 'gray', 'wave'])
    $('view-' + name).onclick = () => {
      $('view-' + mode).classList.remove('active-good');
      mode = name;
      $('view-' + mode).classList.add('active-good');
      draw();
      schedule();
    };
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
  };
  $('seed-next').onclick = () => {
    seed = (seed + 1 + Math.floor(Math.random() * 99998)) % 100000;
    time = 0;
    shuffle();
    draw();
  };
  for (const key of ['oct', 'scale', 'sea', 'pers'])
    $(key).oninput = () => {
      const val = +$(key).value;
      $('val-' + key).textContent =
        key === 'oct' ? val + ' 层' : val.toFixed(key === 'scale' ? 1 : 2);
      if (key === 'scale') dirty = true;
      draw();
    };
  let drag;
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox, oy };
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    canvas.style.cursor = 'grab';
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    ox = drag.ox + ((drag.x - e.clientX) * 180) / rect.width;
    oy = drag.oy + ((drag.y - e.clientY) * 105) / rect.height;
    dirty = true;
    if (!playing() || !visible) draw();
  };
  shuffle();
  draw();
})();
