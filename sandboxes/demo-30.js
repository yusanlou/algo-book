(() => {
  'use strict';
  const $ = (key) => document.getElementById('v30-' + key),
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
    if (!frame && dirty)
      frame = requestAnimationFrame(() => {
        frame = 0;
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

  const W = 224,
    H = 350,
    colors = ['#ff737d', '#ffcf58', '#55efbb'];
  let white,
    points = true,
    dither;
  function radical(i, base) {
    let t = 0,
      scale = 1;
    while (i) {
      scale /= base;
      t += (i % base) * scale;
      i = Math.floor(i / base);
    }
    return t;
  }
  function grid(n) {
    const rows = Math.round(Math.sqrt((n * H) / W)),
      out = [];
    for (let y = 0; y < rows; y++) {
      const cols =
        Math.round(((y + 1) * n) / rows) - Math.round((y * n) / rows);
      for (let x = 0; x < cols; x++)
        out.push([((x + 0.5) * W) / cols, ((y + 0.5) * H) / rows]);
    }
    return out;
  }
  function spacing(list) {
    let min = Infinity;
    for (let i = 0; i < list.length; i++) {
      const [x, y] = list[i];
      for (let j = 0; j < i; j++) {
        const p = list[j];
        min = Math.min(min, (x - p[0]) ** 2 + (y - p[1]) ** 2);
      }
    }
    return Math.sqrt(min).toFixed(1) + ' px';
  }
  // 圆不能越过栏边。子区域内的半径至多增加半条对角线，误差控制在半像素内。
  function hole(list) {
    let best = { r: 0 };
    function search(x, y, w, h) {
      let r = Math.min(x, W - x, y, H - y) ** 2;
      const reach = Math.hypot(w, h);
      for (const p of list) {
        r = Math.min(r, (x - p[0]) ** 2 + (y - p[1]) ** 2);
        if (Math.sqrt(r) + reach <= best.r + 0.45) return;
      }
      r = Math.sqrt(r);
      if (r > best.r) best = { x, y, r };
      if (reach <= 0.45) return;
      for (const dx of [-w / 2, w / 2])
        for (const dy of [-h / 2, h / 2]) search(x + dx, y + dy, w / 2, h / 2);
    }
    search(W / 2, H / 2, W / 2, H / 2);
    return best;
  }
  function heading(x, y, label, color, size = 16) {
    c.textAlign = 'center';
    c.font = 'bold ' + size + 'px sans-serif';
    c.fillStyle = color;
    c.fillText(label, x, y);
  }
  function column(list, index, min) {
    c.save();
    c.translate(index * 240, 0);
    const color = colors[index];
    heading(
      120,
      23,
      ['白噪声 · 随机', '规则网格', 'Halton · 2 / 3'][index],
      color,
    );
    heading(120, 45, '最小间距  ' + min, '#c3d4e4', 13);
    c.translate(8, 60);
    c.fillStyle = '#0e2033';
    c.fillRect(0, 0, W, H);
    if ($('opt-vor').checked) {
      const { x, y, r } = hole(list);
      c.fillStyle = '#ff334840';
      c.strokeStyle = '#ff4258';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y] of list) {
      c.moveTo(x + 2.35, y);
      c.arc(x, y, 2.35, 0, Math.PI * 2);
    }
    c.fill();
    c.restore();
  }
  // 周期纹理：反复填入邻域密度最低的像素，让亮部剩余的黑点也尽量分散，避免白点或黑点成团。
  function thresholds() {
    const size = 32,
      total = size * size,
      rank = new Float32Array(total),
      density = new Float32Array(total);
    const used = new Uint8Array(total);
    for (let i = 0; i < total; i++) density[i] = Math.random() * 0.002;
    function update(i, sign) {
      for (let y = -6; y <= 6; y++)
        for (let x = -6; x <= 6; x++) {
          const j = ((i + x) & 31) + ((((i >> 5) + y) & 31) << 5);
          density[j] += sign * Math.exp(-(x * x + y * y) / 4.5);
        }
    }
    for (let k = 0; k < total; k++) {
      let pick = -1;
      for (let j = 0; j < total; j++)
        if (!used[j] && (pick < 0 || density[j] < density[pick])) pick = j;
      rank[pick] = (k + 0.5) / total;
      used[pick] = 1;
      update(pick, 1);
    }
    return rank;
  }
  function sphere() {
    const img = c.createImageData(720, 370),
      tile = thresholds();
    for (let y = 0; y < 370; y++)
      for (let x = 0; x < 360; x++) {
        const u = (x - 180) / 155,
          v = (y - 184) / 155,
          r = u * u + v * v;
        const tone =
          r <= 1
            ? 0.06 +
              0.94 * Math.max(0, 0.84 * Math.sqrt(1 - r) - 0.32 * u - 0.43 * v)
            : 0.055;
        const blue = tile[(x & 31) + 32 * (y & 31)];
        for (let side = 0; side < 2; side++) {
          const i = (y * 720 + x + 360 * side) * 4;
          const value = tone > (side ? blue : Math.random()) ? 255 : 0;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = value;
          img.data[i + 3] = 255;
        }
      }
    return img;
  }
  function draw() {
    const n = +$('n').value;
    const lists = [
      white.slice(0, n),
      grid(n),
      Array.from({ length: n }, (_, k) => [
        W * radical(k + 1, 2),
        H * radical(k + 1, 3),
      ]),
    ];
    const mins = lists.map(spacing);
    $('val-n').textContent = n + ' 点';
    $('metric-white').textContent = mins[0];
    $('metric-blue').textContent = mins[2];
    c.fillStyle = '#071321';
    c.fillRect(0, 0, 720, 420);
    if (points) lists.forEach((list, i) => column(list, i, mins[i]));
    else {
      heading(180, 31, '白噪声 · 1-bit', colors[0]);
      heading(540, 31, '蓝噪声 · 1-bit', colors[2]);
      if (!dither) dither = sphere();
      c.putImageData(dither, 0, 50);
    }
    c.fillStyle = '#375068';
    const width = points ? 240 : 360;
    for (let x = width; x < 720; x += width) c.fillRect(x - 1, 0, 2, 420);
  }
  function mode(on) {
    points = on;
    $('mode-points').classList.toggle('active-good', on);
    $('mode-dither').classList.toggle('active-good', !on);
    refresh();
  }
  function reset() {
    white = Array.from({ length: 420 }, () => [
      Math.random() * W,
      Math.random() * H,
    ]);
    dither = null;
  }
  $('mode-points').onclick = () => mode(true);
  $('mode-dither').onclick = () => mode(false);
  $('regen').onclick = () => {
    reset();
    refresh();
  };
  $('n').oninput = $('opt-vor').onchange = refresh;
  reset();
  draw();
})();
