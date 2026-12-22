(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v232-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const zoomButtons = new Map([
    [2, byId('v232-zoom-2')],
    [12, byId('v232-zoom-12')],
    [22, byId('v232-zoom-22')]
  ]);
  const effects = new Map([
    ['clean', byId('v232-fx-clean')],
    ['outline', byId('v232-fx-outline')],
    ['glow', byId('v232-fx-glow')],
    ['raw', byId('v232-fx-raw')]
  ]);
  const zoomInput = byId('v232-slider-zoom');
  const thresholdInput = byId('v232-slider-thresh');
  const zoomValue = byId('v232-val-zoom');
  const thresholdValue = byId('v232-val-thresh');
  const saving = byId('v232-metric-save');
  const resolution = byId('v232-metric-res');
  const sharpness = byId('v232-metric-sharp');
  const sdfScore = byId('v232-metric-sdf');

  const size = 32, center = size / 2, range = 4;
  const radius = 9.4, waist = 2.8;
  const bitmap = new Uint8Array(size * size);
  const sdf = new Uint8Array(size * size);
  const rgb = Array.from({ length: 3 }, () => new Uint8Array(size * size));
  const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
  const median = (r, g, b) => Math.max(Math.min(r, g), Math.min(Math.max(r, g), b));
  const encode = d => Math.round(255 * clamp(0.5 + d / range));
  const smoothstep = t => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };

  // Clockwise in canvas coordinates. Each edge writes two channels (CMY).
  const vertices = [
    [0, -radius], [waist, -waist], [radius, 0], [waist, waist],
    [0, radius], [-waist, waist], [-radius, 0], [-waist, -waist]
  ];
  const masks = [6, 5, 3, 6, 5, 3, 6, 3];
  const edges = vertices.map(([x, y], i) => {
    const [u, v] = vertices[(i + 1) % vertices.length];
    const length = Math.hypot(u - x, v - y);
    return { x, y, dx: (u - x) / length, dy: (v - y) / length, length, mask: masks[i] };
  });

  function bake(x, y, index) {
    const nearest = [Infinity, Infinity, Infinity];
    const signed = [0, 0, 0];
    let distance = Infinity;
    for (const edge of edges) {
      const px = x - edge.x, py = y - edge.y;
      const along = px * edge.dx + py * edge.dy;
      const line = edge.dx * py - edge.dy * px;
      const beyond = along - clamp(along, 0, edge.length);
      const segment = Math.hypot(line, beyond);
      distance = Math.min(distance, segment);
      // Select by finite segment distance, then extend its tangent past
      // the endpoint. At an endpoint tie prefer the more perpendicular edge.
      for (let c = 0; c < 3; c++) {
        if (!(edge.mask & (1 << c))) continue;
        const delta = segment - nearest[c];
        if (delta < -1e-8 || (Math.abs(delta) < 1e-8 && Math.abs(line) > Math.abs(signed[c]))) {
          nearest[c] = segment;
          signed[c] = line;
        }
      }
    }
    const a = Math.max(Math.abs(x), Math.abs(y));
    const b = Math.min(Math.abs(x), Math.abs(y));
    const inside = a + b * (radius - waist) / waist <= radius;
    bitmap[index] = inside ? 255 : 0;
    sdf[index] = encode(inside ? distance : -distance);
    for (let c = 0; c < 3; c++) rgb[c][index] = encode(signed[c]);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      bake(x + 0.5 - center, y + 0.5 - center, y * size + x);
    }
  }

  // Interpolate each channel independently before taking the median.
  function sample(data, i, u, v) {
    const top = data[i] + (data[i + 1] - data[i]) * u;
    const bottom = data[i + size] + (data[i + size + 1] - data[i + size]) * u;
    return (top + (bottom - top) * v) / 255;
  }

  function field(panel, i, u, v) {
    if (panel === 1) return sample(sdf, i, u, v);
    return median(sample(rgb[0], i, u, v), sample(rgb[1], i, u, v), sample(rgb[2], i, u, v));
  }

  let zoom = +zoomInput.value, threshold = +thresholdInput.value, fx = 'clean';
  let visible = !('IntersectionObserver' in window), frame = 0;
  const titles = ['传统位图', '单通道 SDF', '三通道 MSDF'];
  const accents = ['#ffa48e', '#ffce77', '#5ae9d1'];
  const captions = ['最近邻采样', '双线性插值', 'median(R, G, B)'];
  const modes = { clean: '矢量填充', outline: '金色描边', glow: '霓虹外发光', raw: '原始通道' };
  const width = 220, height = 284;
  let pixels;

  function renderPanel(panel, left, scale) {
    const { data, width: w, height: h } = pixels;
    const raw = fx === 'raw';
    // Keep the top point framed as the magnification exceeds the viewport.
    const stroke = fx === 'outline' ? 0.65 : 0;
    const expansion = fx === 'raw' ? 0 : Math.max(0, (0.5 - threshold) * range + stroke);
    const origin = Math.max(height / 2, 28 + (radius + expansion / edges[0].dx) * zoom);
    const aa = zoom * scale;
    let k = 0;
    for (let row = 0; row < h; row++) {
      const y = center + ((row + 0.5) / scale - origin) / zoom;
      const sy = clamp(y - 0.5, 0, size - 1.00001);
      const iy = Math.floor(sy), v = sy - iy;
      for (let col = 0; col < w; col++) {
        const x = center + ((col + 0.5) / scale - width / 2) / zoom;
        let r = 14, g = 24, b = 41;
        if (x >= 0 && y >= 0 && x < size && y < size) {
          const j = Math.floor(y) * size + Math.floor(x);
          if (raw) {
            if (panel === 2) {
              r = rgb[0][j];
              g = rgb[1][j];
              b = rgb[2][j];
            } else {
              r = g = b = panel ? sdf[j] : bitmap[j];
            }
          } else {
            let fill = bitmap[j] / 255;
            if (panel) {
              const sx = clamp(x - 0.5, 0, size - 1.00001);
              const ix = Math.floor(sx);
              const distance = (field(panel, iy * size + ix, sx - ix, v) - threshold) * range;
              fill = clamp(distance * aa + 0.5);
              if (fx === 'outline') {
                const band = clamp((distance + 0.65) * aa + 0.5);
                r += 241 * band;
                g += 162 * band;
                b += 8 * band;
              } else if (fx === 'glow') {
                const halo = smoothstep(1 + distance / Math.min(1.8, threshold * range));
                r += 114 * halo;
                g += 60 * halo;
                b += 214 * halo;
              }
            }
            r += (225 - r) * fill;
            g += (248 - g) * fill;
            b += (255 - b) * fill;
          }
        }
        data[k++] = r;
        data[k++] = g;
        data[k++] = b;
        data[k++] = 255;
      }
    }
    ctx.putImageData(pixels, Math.round(left * scale), Math.round(56 * scale));
  }

  function label(text, x, y, color, font) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function draw() {
    frame = 0;
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.round(720 * scale), h = Math.round(420 * scale);
    if (!pixels || canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      pixels = ctx.createImageData(Math.round(width * scale), Math.round(height * scale));
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#09111f';
    ctx.fillRect(0, 0, 720, 420);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let p = 0; p < 3; p++) {
      const left = 14 + p * 236, mid = left + width / 2;
      ctx.fillStyle = '#1a2a40';
      ctx.fillRect(left - 1, 14, width + 2, 362);
      ctx.fillStyle = accents[p];
      ctx.fillRect(left - 1, 14, width + 2, 3);
      label(titles[p], mid, 37, accents[p], 'bold 17px sans-serif');
      renderPanel(p, left, scale);
      const caption = fx === 'raw' ? ['1 bit', '灰度距离', 'RGB 距离'][p] : captions[p];
      label(caption, mid, 358, '#c5d6ea', '14px sans-serif');
    }
    const status = fx === 'raw' ? '原始通道 · 未应用阈值' : modes[fx] + '   |   阈值 ' + threshold.toFixed(2);
    label('32 × 32     /     ' + zoom + '×     /     ' + status, 360, 398, '#a5bbd3', '14px sans-serif');
  }

  // Measure the top point along the symmetry axis against the offset lines.
  function tipScore(panel) {
    const ideal = radius - (threshold - 0.5) * range / edges[0].dx;
    let lo = 0, hi = center - 1;
    for (let n = 0; n < 16; n++) {
      const mid = (lo + hi) / 2;
      const y = center - 0.5 - mid;
      const i = Math.floor(y) * size + center - 1;
      if (field(panel, i, 0.5, y % 1) >= threshold) lo = mid;
      else hi = mid;
    }
    return (100 * clamp(1 - Math.abs(lo - ideal) / ideal)).toFixed(1) + '%';
  }

  function schedule() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function active(button, selected) {
    button.classList.toggle('active-good', selected);
    button.setAttribute('aria-pressed', String(selected));
  }

  function update() {
    zoom = +zoomInput.value;
    threshold = +thresholdInput.value;
    zoomValue.textContent = zoom + '×';
    thresholdValue.textContent = threshold.toFixed(2);
    zoomButtons.forEach((button, value) => active(button, value === zoom));
    effects.forEach((button, mode) => active(button, mode === fx));
    // Compare equal RGBA8 allocations at source and target resolutions.
    saving.textContent = (100 * (1 - 1 / (zoom * zoom))).toFixed(1) + '%';
    resolution.textContent = 'RGBA8 · 32² (4 KiB) 对比 ' + size * zoom + '²';
    sharpness.textContent = 'MSDF ' + tipScore(2);
    sdfScore.textContent = '同阈值尖端位置保真度 · SDF ' + tipScore(1);
    schedule();
  }

  zoomButtons.forEach((button, value) => {
    button.addEventListener('click', () => {
      zoomInput.value = value;
      update();
    });
  });
  effects.forEach((button, mode) => {
    button.addEventListener('click', () => {
      fx = mode;
      update();
    });
  });
  zoomInput.addEventListener('input', update);
  thresholdInput.addEventListener('input', update);

  function visibility() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else schedule();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('resize', schedule);
  update();
})();
