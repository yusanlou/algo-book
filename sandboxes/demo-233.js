(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v233-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const presets = new Map([
    [0, byId('v233-bit-96')], [8, byId('v233-bit-16')], [4, byId('v233-bit-8')]
  ]);
  const spin = byId('v233-spin');
  const precision = byId('v233-slider-bits');
  const rotation = byId('v233-slider-qang');
  const bitsLabel = byId('v233-val-bits');
  const angleLabel = byId('v233-val-qang');
  const bandwidthBox = byId('v233-box-bw');
  const bandwidth = byId('v233-metric-bw');
  const storage = byId('v233-metric-bits');
  const error = byId('v233-metric-err');
  const quatError = byId('v233-metric-quat');

  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  canvas.style.touchAction = 'none';
  ctx.scale(dpr, dpr);
  const cyan = '#54ebdf', ice = '#e1f1ff', muted = '#97adc7', amber = '#ffb469';
  const degrees = 180 / Math.PI;
  const clamp = x => Math.max(-1, Math.min(1, x));
  const sign = x => x < 0 ? -1 : 1;
  const unit = (x, y, z) => {
    const len = Math.sqrt(x*x + y*y + z*z);
    return [x / len, y / len, z / len];
  };

  function encode(x, y, z) {
    const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
    const u = x / sum, v = y / sum;
    return z >= 0 ? [u, v] : [sign(u) * (1 - Math.abs(v)), sign(v) * (1 - Math.abs(u))];
  }

  function decode(u, v) {
    const z = 1 - Math.abs(u) - Math.abs(v);
    const fold = Math.max(0, -z);
    return unit(u - sign(u) * fold, v - sign(v) * fold, z);
  }

  let bits, levels, light = unit(-0.7, 0.5, 0.65);
  const snap = u => levels ? 2 * Math.round((u + 1) * levels / 2) / levels - 1 : u;
  const side = Math.round(308 * dpr);
  const sphere = ctx.createImageData(side, side);
  const normals = new Float32Array(side * side * 4);
  const mapSide = Math.round(162 * dpr);
  const map = ctx.createImageData(mapSide, mapSide);

  // Cache the decoded normal and a narrow highlight along coarse cell boundaries.
  function rebuildSphere() {
    let sum = 0, count = 0;
    for (let row = 0; row < side; row++) {
      const y = 1 - (2 * row + 1) / side;
      for (let col = 0; col < side; col++) {
        const x = (2 * col + 1) / side;
        const nx = x - 1;
        const r2 = nx*nx + y*y;
        if (r2 >= 1) continue;
        const z = Math.sqrt(1 - r2);
        const i = (row * side + col) * 4;
        let a = nx, b = y, c = z, edge = 0;
        if (bits) {
          const [u, v] = encode(nx, y, z);
          const s = snap(u), t = snap(v);
          [a, b, c] = decode(s, t);
          sum += Math.acos(clamp(nx*a + y*b + z*c));
          if (bits <= 4) {
            const gap = 1 / levels - Math.max(Math.abs(u - s), Math.abs(v - t));
            edge = Math.max(0, 1 - 110 * gap);
          }
        }
        normals[i] = a;
        normals[i+1] = b;
        normals[i+2] = c;
        normals[i+3] = edge;
        sphere.data[i+3] = 255;
        count++;
      }
    }
    error.textContent = (sum * degrees / count).toFixed(3) + '°';
  }

  function shade() {
    const [lx, ly, lz] = light;
    const [hx, hy, hz] = unit(lx, ly, lz + 1);
    const pixels = sphere.data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i+3]) continue;
      const x = normals[i], y = normals[i+1], z = normals[i+2];
      const diffuse = Math.max(0, x*lx + y*ly + z*lz);
      let h = Math.max(0, x*hx + y*hy + z*hz);
      h *= h; h *= h; h *= h; h *= h;
      const spec = 65*h + 220*h*h*h*h;
      const rim = 1 - Math.max(0, z);
      const glow = rim*rim*rim + normals[i+3] * 0.48;
      const fill = Math.max(0, -0.82*x - 0.54*y - 0.22*z);
      pixels[i] = 11 + 56*diffuse + spec + 30*glow + 52*fill;
      pixels[i+1] = 23 + 116*diffuse + spec + 163*glow + 40*fill;
      pixels[i+2] = 46 + 154*diffuse + spec + 182*glow + 119*fill;
    }
  }

  function rebuildMap() {
    for (let row = 0; row < mapSide; row++) {
      for (let col = 0; col < mapSide; col++) {
        const u = snap(2 * (col + 0.5) / mapSide - 1);
        const v = snap(1 - 2 * (row + 0.5) / mapSide);
        const [x, y, z] = decode(u, v);
        const i = 4 * (row * mapSide + col);
        map.data[i] = 115 + 103*x;
        map.data[i+1] = 130 + 105*y;
        map.data[i+2] = 143 + 107*z;
        map.data[i+3] = 255;
      }
    }
  }

  function compress(angle) {
    const half = angle / (2 * degrees);
    const q = unit(3, 4, 2).map(n => n * Math.sin(half));
    q.push(Math.cos(half));
    const drop = q.reduce((best, n, i) => Math.abs(n) > Math.abs(q[best]) ? i : best, 0);
    const canonical = q.map(n => n * sign(q[drop]));
    let packed = drop;
    canonical.forEach((n, i) => {
      if (i !== drop) packed = (packed << 10) | Math.round((n * Math.SQRT2 + 1) * 511.5);
    });

    const index = packed >>> 30;
    const decoded = [], codes = [];
    let sum = 0, shift = 20;
    for (let i = 0; i < 4; i++) {
      if (i === index) continue;
      codes[i] = (packed >>> shift) & 1023;
      shift -= 10;
      const n = (codes[i] / 511.5 - 1) * Math.SQRT1_2;
      decoded[i] = n;
      sum += n*n;
    }
    decoded[index] = Math.sqrt(Math.max(0, 1 - sum));
    const dot = q.reduce((s, n, i) => s + n * decoded[i], 0);
    const delta = 2 * Math.acos(clamp(Math.abs(dot))) * degrees;
    return { canonical, index, decoded, codes, delta };
  }

  function label(value, x, y, color = ice, size = 13, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px ui-monospace, monospace';
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function line(x, y, endX, endY, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  function drawMap() {
    label('02   八面体 UV', 381, 28, cyan, 15);
    ctx.putImageData(map, Math.round(382*dpr), Math.round(40*dpr));
    // Show a subset of the actual bin boundaries when cells are subpixel.
    const stride = Math.max(1, (levels + 1) / 32);
    for (let i = stride; i <= levels; i += stride) {
      const offset = (i - 0.5) * 162 / levels;
      line(382 + offset, 40, 382 + offset, 202, '#08132640');
      line(382, 40 + offset, 544, 40 + offset, '#08132640');
    }
    ctx.strokeStyle = '#ecffffac';
    ctx.strokeRect(382, 40, 162, 162);
    for (const dx of [-81, 81]) {
      for (const dy of [-81, 81]) line(463 + dx, 121, 463, 121 + dy, '#ffffffca');
    }
    const [u, v] = encode(...light);
    const s = snap(u), t = snap(v);
    const x = 463 + s*81, y = 121 - t*81;
    line(463 + u*81, 121 - v*81, x, y, ice);
    ctx.save();
    ctx.shadowBlur = 13*dpr;
    ctx.shadowColor = '#fff376';
    ctx.fillStyle = '#fff87a';
    ctx.strokeStyle = '#17253a';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2*Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    label('光源方向 → UV', 565, 60, muted);
    label('U  ' + s.toFixed(4), 565, 85);
    label('V  ' + t.toFixed(4), 565, 106);
    label('每轴采样点', 565, 140, muted);
    label(bits ? levels + 1 : '连续', 565, 163, cyan, 18);
    label(stride > 1 ? '每 ' + stride + ' 格画线' : '四角为背面', 565, 193, muted, 12);
  }

  let quat;
  function drawQuaternion() {
    const { canonical, index, decoded, codes, delta } = quat;
    label('03   最小三元压缩', 381, 244, cyan, 15);
    label('2 + 3×10 = 32 bit', 699, 244, muted, 13, 'right');
    canonical.forEach((n, i) => {
      const y = 269 + 24*i;
      const lost = i === index;
      label('xyzw'[i] + '  ' + (n >= 0 ? '+' : '') + n.toFixed(4), 382, y, lost ? amber : ice);
      if (lost) {
        line(381, y-5, 464, y-5, amber);
        label('2-bit idx  ' + index.toString(2).padStart(2, '0'), 479, y, amber);
      } else {
        ctx.fillStyle = '#293c55';
        ctx.fillRect(479, y-10, 119, 10);
        ctx.fillStyle = cyan;
        ctx.fillRect(479, y-10, 119 * codes[i] / 1023, 10);
        label(codes[i].toString(2).padStart(10, '0'), 699, y, ice, 13, 'right');
      }
    });
    label('xyzw'[index] + ' = √(1−a²−b²−c²) = ' + decoded[index].toFixed(6), 382, 372, amber);
    label('统一符号后打包', 382, 398, muted);
    label('旋转误差 ' + delta.toFixed(4) + '°', 699, 398, cyan, 13, 'right');
  }

  function render() {
    ctx.fillStyle = '#0d1728';
    ctx.fillRect(0, 0, 720, 420);
    line(360, 16, 360, 404, '#2b4058');
    line(380, 218, 700, 218, '#2b4058');
    label('01   金属球 · 重建法线', 20, 28, cyan, 15);
    label(bits ? bits*2 + ' bit' : 'Float3', 339, 28, ice, 14, 'right');
    shade();
    ctx.putImageData(sphere, Math.round(26*dpr), Math.round(56*dpr));
    // ImageData writes transparent corners too. Restore the slate behind them.
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#0d1728';
    ctx.fillRect(0, 0, 360, 420);
    ctx.globalCompositeOperation = 'source-over';
    label(spinning ? '光源自动旋转中' : '光源已固定', 20, 397, muted);
    label('平均误差 ' + error.textContent, 339, 397, ice, 13, 'right');
    drawMap();
    drawQuaternion();
  }

  let visible = true, spinning = true, pointer = null, frame = 0, last = 0;
  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (spinning && last) {
      const a = Math.min(64, now - last) * 0.00075;
      const [x, y, z] = light;
      light = [x*Math.cos(a) - y*Math.sin(a), x*Math.sin(a) + y*Math.cos(a), z];
    }
    last = now;
    render();
    if (spinning) schedule();
  }
  function setSpin(on) {
    spinning = on;
    spin.setAttribute('aria-pressed', String(on));
    spin.textContent = on ? 'Ⅱ 暂停光源' : '▶ 旋转光源';
    last = 0;
    schedule();
  }
  function setBits(n) {
    bits = n;
    levels = (1 << bits) - 1;
    const total = bits ? bits*2 : 96;
    if (bits) precision.value = bits;
    bitsLabel.textContent = bits ? bits + ' bit/轴 (共 ' + total + ' bit)' : 'Float3 (96 bit)';
    bandwidthBox.classList.toggle('good', !!bits);
    bandwidth.textContent = ((1 - total/96)*100).toFixed(1) + '%';
    storage.textContent = '96 bit → ' + total + ' bit (' + total/8 + ' 字节)';
    presets.forEach((button, value) => {
      button.classList.toggle('active-good', value === bits);
      button.setAttribute('aria-pressed', String(value === bits));
    });
    rebuildSphere();
    rebuildMap();
    schedule();
  }
  function setAngle() {
    quat = compress(Number(rotation.value));
    angleLabel.textContent = rotation.value + '°';
    quatError.textContent = '四元数旋转误差：' + quat.delta.toFixed(4) + '°';
    schedule();
  }

  function drag(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 720 / rect.width - 180) / 154;
    const y = (210 - (e.clientY - rect.top) * 420 / rect.height) / 154;
    const r2 = x*x + y*y;
    if (e.type === 'pointerdown' && pointer === null && e.button === 0 && r2 <= 1) {
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      canvas.style.cursor = 'grabbing';
      setSpin(false);
    }
    if (pointer !== e.pointerId) return;
    light = unit(x, y, Math.sqrt(Math.max(0, 1 - r2)));
    schedule();
  }
  canvas.addEventListener('pointerdown', drag);
  canvas.addEventListener('pointermove', drag);
  canvas.addEventListener('lostpointercapture', e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    canvas.style.cursor = 'grab';
  });
  spin.addEventListener('click', () => {
    if (!spinning && light[2] === 1) light = unit(-0.7, 0.5, 0.65);
    setSpin(!spinning);
  });
  presets.forEach((button, n) => button.addEventListener('click', () => setBits(n)));
  precision.addEventListener('input', () => setBits(Number(precision.value)));
  rotation.addEventListener('input', setAngle);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame);
        last = frame = 0;
      }
    }).observe(canvas);
  }
  setAngle();
  setBits(Number(precision.value));
  setSpin(true);
})();
