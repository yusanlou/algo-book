(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v234-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const modes = {
    b2f: byId('v234-mode-b2f'),
    f2b: byId('v234-mode-f2b'),
    zpre: byId('v234-mode-zpre')
  };
  const replay = byId('v234-replay');
  const alphaButton = byId('v234-toggle-alpha');
  const slider = byId('v234-slider-layers');
  const layersLabel = byId('v234-val-layers');
  const box = byId('v234-box-over');
  const over = byId('v234-metric-over');
  const waste = byId('v234-metric-waste');
  const ms = byId('v234-metric-ms');
  const skip = byId('v234-metric-skip');

  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);

  const green = '#3bffb0', red = '#ff526e', blue = '#65dfff';
  const ink = '#e2eefc', muted = '#99aec9', amber = '#ffb74d';
  const colors = ['#38bdf8', '#ad92ff', '#fbbf59', '#fb82b8',
    '#40dacb', '#7b98ff', '#ff9971', '#c4e779'];
  const heat = ['#1e3047', '#12d995', '#f6b33c', '#ff622e', '#e40737',
    '#ff3651', '#ff8893', '#ffd2d5', '#ffffff'];
  const columns = 640, left = 40, eyeY = 224;
  const depth = new Uint8Array(columns);
  const calls = new Uint8Array(columns);
  const rejected = new Uint8Array(columns);
  const duration = 760;
  let mode = 'f2b', alpha = false, walls, queue, step;
  let submitted, shaded, blocked, covered;
  let visible = !('IntersectionObserver' in window);
  let frame = 0, last = 0, elapsed = 0;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function label(text, x, y, color = ink, size = 12, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function line(x, y, x2, y2, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Wall spans are half-open intervals in projected screen coordinates.
  function scene(n) {
    const spans = [[118, 424], [212, 573], [43, 507], [95, 615],
      [18, 553], [72, 603], [28, 629], [0, columns]];
    walls = Array.from({ length: n }, (_, i) => {
      const [lo, hi] = spans[i === n - 1 ? 7 : i];
      const z = i + 1;
      const distance = 68 + 107 * i / (n - 1);
      return { lo, hi, z, y: eyeY - distance, scale: distance / 185, color: colors[i] };
    });
    const farFirst = walls.slice().reverse();
    queue = mode === 'f2b' ? walls : farFirst;
    if (mode === 'zpre') queue = farFirst.concat(farFirst);
  }

  function rasterize() {
    const { lo, hi, z } = queue[step];
    const depthOnly = mode === 'zpre' && step < walls.length;
    const equal = mode === 'zpre' && !depthOnly;
    rejected.fill(0);
    for (let x = lo; x < hi; x++) {
      const pass = equal ? z === depth[x] : z < depth[x];
      if (!depthOnly && pass && (equal || depth[x] === 255)) covered++;
      if (pass && !equal) depth[x] = z;
      if (depthOnly) continue;

      // Worst-case AlphaTest model: shade before the late depth test.
      submitted++;
      if (!pass && !alpha) {
        rejected[x] = 1;
        blocked++;
        continue;
      }
      calls[x]++;
      shaded++;
    }
    const ratio = shaded / columns;
    const loss = shaded ? Math.round(100 * (shaded - covered) / shaded) : 0;
    const saved = submitted ? Math.round(100 * blocked / submitted) : 0;
    over.textContent = ratio.toFixed(2) + '×';
    waste.textContent = '无效光照浪费：' + loss + '%';
    ms.textContent = (2.1 * ratio).toFixed(1) + ' ms（估算）';
    skip.textContent = 'Early-Z 拦截丢弃：' + saved + '%';
    box.classList.toggle('bad', shaded > covered);
    box.classList.toggle('good', shaded === covered);
  }

  function project(wall, x) {
    return 360 + (x - columns / 2) * wall.scale;
  }

  function drawScene(progress) {
    const active = queue[step];
    const pre = mode === 'zpre' && step < walls.length;
    const phase = pre ? '只写深度 · LESS' : mode === 'zpre' ? '光照 · EQUAL'
      : mode === 'f2b' ? '由近及远 · LESS' : '由远及近 · LESS';
    label('01   相机俯视', 20, 20, ink, 14);
    label(phase, 158, 20, blue);
    label(alpha ? 'clip() · 延后测深' : 'Early-Z 开启', 442, 20, alpha ? red : green);
    label('墙 ' + active.z + '   /   步骤 ' + (step + 1) + '/' + queue.length,
      700, 20, ink, 12, 'right');

    ctx.beginPath();
    ctx.moveTo(360, eyeY);
    ctx.lineTo(left, 39);
    ctx.lineTo(680, 39);
    ctx.closePath();
    ctx.fillStyle = '#17273e';
    ctx.fill();
    for (let x = 0; x <= columns; x += 80) {
      line(360, eyeY, left + x, 39, x % columns ? '#2b4058' : '#6382a5');
    }
    for (const wall of walls) {
      const a = project(wall, wall.lo), b = project(wall, wall.hi);
      const current = wall === active;
      if (current) {
        ctx.shadowBlur = 13;
        ctx.shadowColor = wall.color;
        rect(a - 2, wall.y - 6, b - a + 4, 12, ink);
        ctx.shadowBlur = 0;
      }
      rect(a, wall.y - 4, b - a, 8, wall.color + (current ? 'ff' : '90'));
      label(wall.z, a - 13, wall.y, current ? ink : wall.color, 11, 'center');
    }

    for (let x = active.lo + 6; x < active.hi; x += 19) {
      const end = project(active, x + 0.5);
      const fail = rejected[x];
      const color = pre ? blue : fail ? red : alpha ? amber : green;
      line(360, eyeY, end, active.y, color + '68', 1.3);
      const t = Math.min(1, progress * 1.7);
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      rect(358 + (end - 360) * t, eyeY + (active.y - eyeY) * t - 2, 4, 4, color);
      if (fail) {
        line(end - 4, active.y - 5, end + 4, active.y + 5, '#480c21', 4);
        line(end - 4, active.y + 5, end + 4, active.y - 5, '#480c21', 4);
        line(end - 4, active.y - 5, end + 4, active.y + 5, red, 2.5);
        line(end - 4, active.y + 5, end + 4, active.y - 5, red, 2.5);
      }
      ctx.shadowBlur = 0;
    }
    rect(350, 220, 20, 11, ink);
    rect(355, 217, 10, 5, blue);
    label('相机', 360, 241, muted, 11, 'center');
    label(pre ? '◆ 仅写 Z，不算光照' : alpha ? '◆ 先着色，再测深' : '◆ 通过，执行光照',
      22, 206, pre ? blue : alpha ? amber : green);
    label(alpha ? '× 提前拦截已关闭' : '× 提前拦截，跳过光照', 22, 228, alpha ? muted : red);
    label('本步覆盖 ' + (active.hi - active.lo) + ' 列', 698, 206, muted, 12, 'right');
    label('累计光照 ' + shaded + ' 次', 698, 228, ink, 12, 'right');
  }

  function drawBuffers() {
    rect(0, 252, 720, 168, '#101d30');
    label('02   屏幕重绘  /  每列光照次数', 20, 272, ink, 14);
    for (let i = 0; i <= 8; i++) {
      const x = 352 + i * 39;
      rect(x, 267, 10, 10, heat[i]);
      label(i + '×', x + 14, 272, muted, 11);
    }
    label('Z-Buffer   /   最近墙编号', left, 341, blue);
    label('虚线表示尚未写入', 680, 341, muted, 11, 'right');
    label('远', 16, 361, muted, 11);
    label('近', 16, 401, muted, 11);
    for (let x = left; x < 680; x += 8) rect(x, 356, 4, 1, muted);

    let previous = null;
    for (let start = 0; start < columns;) {
      let end = start + 1;
      const count = calls[start], z = depth[start];
      while (end < columns && calls[end] === count && depth[end] === z) end++;
      const x = left + start, width = end - start;
      rect(x, 288, width, 33, heat[count]);
      if (count >= 4) rect(x, 288, width, 4, '#ffffff99');
      if (width >= 24) {
        label(count + '×', x + width / 2, 305,
          count === 0 || count === 4 || count === 5 ? ink : '#091526', 13, 'center');
      }
      if (z !== 255) {
        const y = 401 - (z - 1) * 39 / (walls.length - 1);
        rect(x, y, width, 410 - y, '#29557166');
        if (previous !== null) line(x, previous, x, y, blue, 2);
        line(x, y, x + width, y, blue, 2);
        if (width >= 20) label(z, x + width / 2, y - 7, ink, 10, 'center');
        previous = y;
      } else previous = null;
      start = end;
    }
  }

  function paint() {
    rect(0, 0, 720, 420, '#0b1423');
    drawScene(elapsed / duration);
    drawBuffers();
  }

  function schedule() {
    if (visible && !frame && elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (last) elapsed += Math.min(100, now - last);
    last = now;
    if (elapsed >= duration && step + 1 < queue.length) {
      elapsed -= duration;
      step++;
      rasterize();
    }
    paint();
    schedule();
  }

  function pressed(button, on, bad) {
    button.classList.toggle(bad ? 'active-bad' : 'active-good', on);
    button.setAttribute('aria-pressed', String(on));
  }

  function restart() {
    scene(Number(slider.value));
    layersLabel.textContent = walls.length + ' 层墙体';
    for (const [key, button] of Object.entries(modes)) pressed(button, key === mode, key === 'b2f');
    pressed(alphaButton, alpha, true);
    depth.fill(255);
    calls.fill(0);
    submitted = shaded = blocked = covered = step = elapsed = last = 0;
    rasterize();
    paint();
    schedule();
  }

  for (const [key, button] of Object.entries(modes)) {
    button.addEventListener('click', () => {
      mode = key;
      restart();
    });
  }
  alphaButton.addEventListener('click', () => {
    alpha = !alpha;
    restart();
  });
  slider.addEventListener('input', restart);
  replay.addEventListener('click', restart);
  canvas.addEventListener('click', restart);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame);
        frame = last = 0;
      }
    }).observe(canvas);
  }
  restart();
})();
