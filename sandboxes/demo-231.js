(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v231-canvas');
  if (!canvas) return;
  const formats = [byId('v231-fmt-raw'), byId('v231-fmt-astc4'), byId('v231-fmt-astc8')];
  const channels = [byId('v231-ch-pbr'), byId('v231-ch-r'), byId('v231-ch-g'), byId('v231-ch-b')];
  const slider = byId('v231-slider-zoom'), zoomLabel = byId('v231-val-zoom');
  const gridButton = byId('v231-toggle-grid'), packButton = byId('v231-toggle-pack');
  const vramBox = byId('v231-box-vram'), vram = byId('v231-metric-vram');
  const saving = byId('v231-metric-save'), samples = byId('v231-metric-sample');
  const depth = byId('v231-metric-bpp');
  const c = canvas.getContext('2d');
  const W = 360, H = 344, X = 16, Y = 42;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const mint = '#58efd0', white = '#edf5ff', muted = '#a0b4ca';
  const colors = ['#ff8389', '#68eba1', '#74b8ff'];
  const names = ['PBR 合成', 'R · AO 遮蔽', 'G · 粗糙度', 'B · 金属度'];
  let format = 1, channel = 0, packed = true, grid = false, zoom = +slider.value;
  let pointer = null, frame = 0, visible = false, last = 0;
  const block = () => [0, 4, 8][format];
  const size = () => [16, 4, 1][format];
  const count = () => packed ? 1 : 3;
  const bars = [0, 0, 0];

  // A staggered hex lattice with recessed seams, raised lips and slotted studs.
  function material() {
    const orm = c.createImageData(W, H), lit = c.createImageData(W, H);
    const height = new Float32Array(W * H), gold = new Uint8Array(W * H);
    let seed = 231;
    const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296 - .5);
    for (let y = 0; y < H; y++) {
      const brush = noise() * .15 + .05 * Math.sin(y * .33);
      for (let x = 0; x < W; x++) {
        const i = y * W + x, k = i * 4;
        let u, v, tile, best = Infinity;
        const row = Math.round((y - 172) / 93.531);
        for (let r = row - 1; r <= row + 1; r++) {
          const a = x - 180 - (r & 1) * 54, col = Math.round(a / 108);
          const dx = a - col * 108, dy = y - 172 - r * 93.531;
          if (dx * dx + dy * dy < best) {
            best = dx * dx + dy * dy;
            u = dx; v = dy; tile = (col + 3 * r + 20) % 5;
          }
        }
        const edge = 54 - Math.max(Math.abs(u), Math.abs(u) * .5 + Math.abs(v) * .8660254);
        const stud = Math.hypot(Math.abs(u) - 34, Math.abs(v) - 19);
        const slot = Math.abs(v - Math.sign(v) * 19 + .55 * (u - Math.sign(u) * 34)) < 1;
        const groove = Math.abs(edge - 9) < 1 || Math.abs(Math.sqrt(best) - 21) < 1.2;
        const stripe = Math.abs(v) < 6 && Math.abs(u) > 21 && edge > 10;
        const grain = brush + .06 * noise() + .04 * Math.sin(x * .08 + y * 2);
        let h = clamp((edge - 2) / 5) * 3, ao = .14 + .82 * clamp(edge / 8);
        let rough = .24 + tile * .085 + grain, metal = edge < 3 ? .08 : .94;
        gold[i] = tile === 0 || tile === 3 || (edge > 6 && edge < 8);
        if (groove) { h -= 1; ao *= .46; metal = .22; }
        if (stripe) { rough = .78 + grain; metal = .12; h -= .45; }
        if (stud < 8) {
          gold[i] = tile !== 0;
          const cap = stud < 5.8 && !(slot && stud < 4.5);
          h = cap ? 6 - stud * stud * .075 : 1.4;
          ao = cap ? 1 : .2; metal = cap ? 1 : .1; rough = cap ? .18 : .8;
        }
        height[i] = h + grain * .38;
        orm.data.set([255 * ao, 255 * rough, 255 * metal, 255], k);
      }
    }
    // Height gradients bend two reflected strip lights across brushed metal.
    for (let i = 0; i < height.length; i++) {
      const k = i * 4, x = i % W, y = Math.floor(i / W);
      const nx = height[i - (x > 0)] - height[i + (x < W - 1)];
      const ny = height[i - (y > 0 ? W : 0)] - height[i + (y < H - 1 ? W : 0)];
      const ao = orm.data[k] / 255, rough = orm.data[k + 1] / 255, m = orm.data[k + 2] / 255;
      const t = (x + .58 * y) / 48 + nx * .64 + ny * .85;
      const reflection = Math.pow(.5 + .5 * Math.cos(t), 8 - 7 * rough);
      const bevel = clamp(-(nx + ny) * .28, -.32, .72);
      const light = ao * (.34 + bevel + reflection * (1.2 - rough) + .11 * Math.sin(t * 2));
      const base = gold[i] ? [255, 172, 60] : [158, 189, 222];
      for (let j = 0; j < 3; j++)
        lit.data[k + j] = light * (base[j] * m + 58 * (1 - m)) + ao * reflection * 38;
      lit.data[k + 3] = 255;
    }
    return [lit, orm];
  }

  // Visual approximation only. Quantize per-block endpoints and interpolation weights.
  function compress(source, n) {
    if (!n) return source;
    const out = c.createImageData(W, H), src = source.data;
    const step = n === 4 ? 3 : 24, levels = n === 4 ? 31 : 4;
    for (let y = 0; y < H; y += n) for (let x = 0; x < W; x += n) {
      for (let j = 0; j < 3; j++) {
        let lo = 255, hi = 0, sum = 0;
        for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) {
          const p = src[(v * W + u) * 4 + j];
          lo = Math.min(lo, p); hi = Math.max(hi, p); sum += p;
        }
        lo = Math.round(lo / step) * step;
        hi = Math.round(hi / step) * step;
        const range = hi - lo || 1;
        for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) {
          const k = (v * W + u) * 4;
          const w = Math.round(clamp((src[k + j] - lo) / range) * levels) / levels;
          const p = lo + w * range;
          out.data[k + j] = n === 8 ? p * .64 + .36 * sum / (n * n) : p;
          out.data[k + 3] = 255;
        }
      }
    }
    return out;
  }

  const cache = [];
  let original;
  function textures() {
    if (cache[format]) return cache[format];
    original ||= material();
    const [lit, orm] = original.map(map => compress(map, block()));
    return cache[format] = [lit, 0, 1, 2, orm].map(map => {
      const surface = document.createElement('canvas');
      surface.width = W; surface.height = H;
      if (typeof map === 'number') {
        const gray = c.createImageData(W, H);
        for (let k = 0; k < gray.data.length; k += 4) {
          gray.data.fill(orm.data[k + map], k, k + 3);
          gray.data[k + 3] = 255;
        }
        map = gray;
      }
      surface.getContext('2d').putImageData(map, 0, 0);
      return surface;
    });
  }

  function label(str, x, y, color = muted, px = 12, align = 'left') {
    c.font = '600 ' + px + 'px system-ui, sans-serif';
    c.fillStyle = color; c.textAlign = align;
    c.fillText(str, x, y);
  }
  function box(x, y, w, h, color, radius = 6) {
    c.beginPath(); c.roundRect(x, y, w, h, radius); c.fillStyle = color; c.fill();
  }
  function lattice(x, y, w, h, pitch, color) {
    if (!grid || !pitch) return;
    c.beginPath();
    for (let i = x; i <= x + w; i += pitch) { c.moveTo(i, y); c.lineTo(i, y + h); }
    for (let i = y; i <= y + h; i += pitch) { c.moveTo(x, i); c.lineTo(x + w, i); }
    c.strokeStyle = color; c.lineWidth = .75; c.stroke();
  }
  function inspect(map) {
    const n = block();
    label(names[channel], X, 28, channel ? colors[channel - 1] : white, 15);
    label(n ? 'ASTC  ' + n + '×' + n + '  /  模拟' : 'RGBA32  /  原图', 376, 28, mint, 12, 'right');
    c.imageSmoothingEnabled = false;
    c.drawImage(map, X, Y);
    lattice(X, Y, W, H, n, '#68fff538');
    label(pointer ? '像素  ' + pointer.join(' , ') : '移入贴图查看像素', X, 407);
    label((n ? '128 bit / 块' : '无压缩块') + '    ·    ' + zoom + '×', 376, 407, muted, 12, 'right');
    if (!pointer) return;
    const [u, v] = pointer, cx = X + u, cy = Y + v;
    const lx = u < W / 2 ? 282 : 110, ly = clamp(cy, 134, 294);
    const ox = lx - (u + .5) * zoom, oy = ly - (v + .5) * zoom;
    c.save();
    c.beginPath(); c.arc(lx, ly, 80, 0, Math.PI * 2);
    c.strokeStyle = '#07101e'; c.lineWidth = 9; c.stroke();
    c.strokeStyle = mint; c.lineWidth = 4; c.stroke(); c.clip();
    c.fillStyle = '#111c2c'; c.fillRect(lx - 80, ly - 80, 160, 160);
    c.drawImage(map, ox, oy, W * zoom, H * zoom);
    lattice(ox, oy, W * zoom, H * zoom, n * zoom, '#64ffeec9');
    c.strokeStyle = white; c.lineWidth = 1;
    c.strokeRect(lx - zoom / 2, ly - zoom / 2, zoom, zoom);
    c.restore();
    c.strokeStyle = mint; c.lineWidth = 2;
    c.strokeRect(cx - 7, cy - 7, 14, 14);
  }

  function diagram(maps) {
    c.imageSmoothingEnabled = true;
    box(392, 12, 316, 222, '#172538', 12);
    label('ORM 通道打包', 408, 36, white, 15);
    label(count() + ' 次采样', 692, 36, mint, 13, 'right');
    for (let i = 0; i < 3; i++) {
      const y = 75 + 58 * i, color = colors[i];
      box(407, y - 24, 50, 48, color, 3);
      c.drawImage(maps[i + 1], 409, y - 22, 46, 44);
      label(names[i + 1], 465, y + 4, color);
      const end = packed ? 131 + (i - 1) * 23 : y;
      c.strokeStyle = color; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(539, y); c.bezierCurveTo(565, y, 566, end, 591, end);
      c.lineTo(585, end - 4); c.moveTo(591, end); c.lineTo(585, end + 4); c.stroke();
      if (!packed) {
        c.drawImage(maps[i + 1], 600, y - 20, 42, 40);
        label(size() + ' MB', 692, y + 4, white, 12, 'right');
      }
    }
    if (packed) {
      label('RGB', 646, 70, mint, 13, 'center');
      c.drawImage(maps[4], 600, 87, 92, 88);
      label(size() + ' MB', 646, 198, white, 14, 'center');
    }
    box(392, 246, 316, 162, '#172538', 12);
    label('2K 显存对比', 408, 271, white, 15);
    label('总计省 ' + +(100 - size() * count() / 48 * 100).toFixed(1) + '%', 692, 271, mint, 13, 'right');
    const titles = ['RGBA32 × 3', 'RGBA32 × 1', '当前方案 × ' + count()];
    bars.forEach((value, i) => {
      const y = 295 + 38 * i, color = ['#f69580', '#81acfa', mint][i];
      label(titles[i], 408, y, muted);
      label(+value.toFixed(1) + ' MB', 692, y, color, 12, 'right');
      box(408, y + 8, 284, 8, '#0a1524');
      box(408, y + 8, 284 * value / 48, 8, color);
    });
  }

  function schedule() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(720 * ratio), height = Math.round(420 * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width; canvas.height = height;
    }
    c.setTransform(width / 720, 0, 0, height / 420, 0, 0);
    c.fillStyle = '#0c1625'; c.fillRect(0, 0, 720, 420);
    const ease = 1 - Math.exp(-(last ? now - last : 16) / 95);
    last = now;
    [48, 16, size() * count()].forEach((target, i) => {
      bars[i] += (target - bars[i]) * ease;
      if (Math.abs(target - bars[i]) < .015) bars[i] = target;
      else schedule();
    });
    if (!frame) last = 0;
    const maps = textures();
    inspect(maps[channel]);
    diagram(maps);
  }
  function press(button, on) {
    button.classList.toggle('active-good', on);
    button.setAttribute('aria-pressed', String(on));
  }
  function update() {
    formats.forEach((button, i) => press(button, i === format));
    channels.forEach((button, i) => press(button, i === channel));
    press(packButton, packed); press(gridButton, grid && !!block());
    packButton.textContent = '📦 ORM 打包：' + (packed ? '开' : '关');
    gridButton.disabled = !block();
    gridButton.textContent = !block() ? '无压缩块' : grid ? '# 隐藏硬件块边界' : '# 显示硬件块边界';
    zoomLabel.textContent = zoom + '×';
    vramBox.classList.toggle('good', size() * count() < 16);
    vram.textContent = (size() * count()).toFixed(1) + ' MB';
    saving.textContent = '单张比 RGBA32 省 ' + (100 - size() / 16 * 100) + '%';
    samples.textContent = count() + ' 次采样';
    depth.textContent = '每张 ' + size() * 2 + ' bpp · ' + (packed ? 'ORM 三合一' : '3 张独立图');
    schedule();
  }
  formats.forEach((button, i) => button.onclick = () => { format = i; update(); });
  channels.forEach((button, i) => button.onclick = () => { channel = i; update(); });
  packButton.onclick = () => { packed = !packed; update(); };
  gridButton.onclick = () => { grid = !grid; update(); };
  slider.oninput = () => { zoom = +slider.value; update(); };
  canvas.onpointerdown = canvas.onpointermove = event => {
    const rect = canvas.getBoundingClientRect();
    const u = Math.floor((event.clientX - rect.left) * 720 / rect.width - X);
    const v = Math.floor((event.clientY - rect.top) * 420 / rect.height - Y);
    pointer = u >= 0 && u < W && v >= 0 && v < H ? [u, v] : null;
    schedule();
  };
  canvas.onpointerleave = canvas.onpointercancel = () => { pointer = null; schedule(); };
  function visibility() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      pointer = null;
    } else schedule();
  }
  document.addEventListener('visibilitychange', visibility);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    }).observe(canvas);
  } else visible = true;
  window.addEventListener('resize', schedule);
  update();
})();
