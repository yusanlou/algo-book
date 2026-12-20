(() => {
  const $ = (id) => document.getElementById('v42-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'),
    tau = Math.PI * 2;
  const buffer = document.createElement('canvas');
  buffer.width = 240;
  buffer.height = 140;
  const off = buffer.getContext('2d'),
    pixels = off.createImageData(240, 140);
  const field = new Float32Array(240 * 140);
  let bx = 377,
    by = 216,
    mx = bx,
    my = by,
    drag = null,
    op = 'smin',
    k;
  let dirty = true,
    visible = false,
    frame = 0;
  function smoothMin(a, b) {
    const h = Math.max(k - Math.abs(a - b), 0);
    return Math.min(a, b) - (h * h) / (4 * k);
  }
  function sdf(x, y) {
    const u = Math.abs(x - 249) - 59,
      v = Math.abs(y - 176) - 59;
    const box =
      Math.hypot(Math.max(u, 0), Math.max(v, 0)) +
      Math.min(Math.max(u, v), 0) -
      21;
    const ball = Math.hypot(x - 513, y - 238) - 74;
    const mercury = Math.hypot(x - bx, y - by) - 65;
    if (op === 'smin') return smoothMin(smoothMin(box, ball), mercury);
    return Math.max(Math.min(box, ball), op === 'sub' ? -mercury : mercury);
  }
  // 在采样点之间线性插值，单独描出全分辨率的零等值线。
  let contour;
  function triangle(x, y, a, b, d, step) {
    const ab = a < 0 !== b < 0,
      ad = a < 0 !== d < 0;
    if (!ab && !ad) return;
    if (ab) contour.moveTo(x + (step * a) / (a - b), y);
    else contour.moveTo(x, y + (step * a) / (a - d));
    if (ab && ad) contour.lineTo(x, y + (step * a) / (a - d));
    else {
      const t = b / (b - d);
      contour.lineTo(x + step * (1 - t), y + step * t);
    }
  }
  function bake() {
    contour = new Path2D();
    for (let j = 0, i = 0; j < 140; j++)
      for (let l = 0; l < 240; l++, i++) {
        const x = 3 * l + 1.5,
          y = 3 * j + 1.5,
          d = (field[i] = sdf(x, y));
        const r = Math.abs(d),
          haze = Math.exp(-r / 88);
        const wave = 0.5 + 0.5 * Math.cos((r * tau) / 19);
        const line = wave ** 7 * (0.22 + 0.78 * haze);
        const rim = Math.exp(-r / 6),
          white = Math.exp((-d * d) / 7);
        const light = 0.75 + 0.25 * (1 - y / 420);
        const p = i * 4;
        if (d >= 0) {
          pixels.data[p] = 4 + 8 * haze + 22 * line + 97 * rim + 160 * white;
          pixels.data[p + 1] =
            11 + 58 * haze + 92 * line + 90 * rim + 110 * white;
          pixels.data[p + 2] =
            27 + 72 * haze + 99 * line + 88 * rim + 110 * white;
        } else {
          pixels.data[p] = light * (121 + 87 * haze + 66 * line) + 90 * rim;
          pixels.data[p + 1] =
            25 + 48 * haze + 62 * line + 92 * rim + 81 * white;
          pixels.data[p + 2] =
            48 + 13 * haze + 27 * line + 74 * rim + 130 * white;
        }
        pixels.data[p + 3] = 255;
        if (l && j) {
          triangle(x, y, d, field[i - 1], field[i - 240], -3);
          triangle(
            x - 3,
            y - 3,
            field[i - 241],
            field[i - 240],
            field[i - 1],
            3,
          );
        }
      }
    off.putImageData(pixels, 0, 0);
    dirty = false;
  }
  function circle(x, y, r, stroke, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function trace() {
    const angle = (+$('ang').value * Math.PI) / 180;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    let x = 36,
      y = 380,
      steps = 0,
      hit = false;
    if (sdf(x, y) < 0) return '起点在内部';
    c.save();
    c.lineWidth = 1.2;
    while (steps < 96 && x <= 720 && y >= 0 && y <= 420) {
      const d = sdf(x, y);
      steps++;
      if (d < 0.25) {
        hit = true;
        break;
      }
      circle(x, y, d, '#7bfffada', '#59ffee0c');
      circle(x, y, 3, '#052838', '#bfffff');
      x += dx * d;
      y += dy * d;
    }
    c.shadowColor = '#ffad21';
    c.shadowBlur = 8;
    c.strokeStyle = '#ffde71';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(36, 380);
    c.lineTo(x, y);
    c.stroke();
    circle(36, 380, 7, '#ffdc78', '#172035');
    circle(36, 380, 3, null, '#fff9cc');
    if (hit) {
      c.shadowBlur = 13;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 4 : 15;
        c.lineTo(
          x + r * Math.cos((i * tau) / 8),
          y + r * Math.sin((i * tau) / 8),
        );
      }
      c.closePath();
      c.fillStyle = '#ffca32';
      c.fill();
      c.strokeStyle = '#fff9c1';
      c.lineWidth = 1;
      c.stroke();
      circle(x, y, 3, null, 'white');
    }
    c.restore();
    return hit ? steps + ' 步' : '未命中';
  }
  function draw() {
    frame = 0;
    k = +$('k').value;
    if (dirty) bake();
    c.imageSmoothingEnabled = true;
    c.drawImage(buffer, 0, 0, 720, 420);
    c.save();
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.shadowColor = '#caffff';
    c.shadowBlur = 7;
    c.stroke(contour);
    c.restore();
    c.save();
    c.setLineDash([3, 6]);
    if (op === 'inter') {
      circle(513, 238, 74, '#92edff66');
      c.beginPath();
      c.roundRect(169, 96, 160, 160, 21);
      c.stroke();
    }
    circle(bx, by, 65, '#ffffff82');
    c.restore();
    circle(bx, by, 7, '#fffc', '#10223988');
    circle(bx, by, 2, null, 'white');
    $('metric-steps').textContent = $('opt-march').checked ? trace() : '已关闭';
    $('metric-d').textContent = sdf(mx, my).toFixed(1) + ' px';
    $('val-k').textContent = k + ' px';
    $('val-ang').textContent = $('ang').value + '°';
  }
  function refresh(rebuild = false) {
    dirty ||= rebuild;
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }
  const modes = ['smin', 'sub', 'inter'];
  function select(mode) {
    op = mode;
    modes.forEach((name, i) => {
      const el = $('op-' + name);
      el.classList.toggle(
        ['active-good', 'active-bad', 'active'][i],
        name === op,
      );
      el.setAttribute('aria-pressed', String(name === op));
    });
    refresh(true);
  }
  modes.forEach((name) => ($('op-' + name).onclick = () => select(name)));
  $('k').oninput = () => refresh(true);
  $('ang').oninput = $('opt-march').onchange = () => refresh();
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'crosshair';
  function pointer(e) {
    if (!e.isPrimary) return;
    const box = canvas.getBoundingClientRect();
    mx = Math.min(720, Math.max(0, ((e.clientX - box.left) * 720) / box.width));
    my = Math.min(420, Math.max(0, ((e.clientY - box.top) * 420) / box.height));
    const inside = Math.hypot(mx - bx, my - by) <= 65;
    if (e.type === 'pointerdown') {
      canvas.setPointerCapture(e.pointerId);
      drag = inside ? [bx - mx, by - my] : [0, 0];
    }
    if (drag) {
      bx = Math.max(0, Math.min(720, mx + drag[0]));
      by = Math.max(0, Math.min(420, my + drag[1]));
    }
    canvas.style.cursor = drag ? 'grabbing' : inside ? 'grab' : 'crosshair';
    refresh(!!drag);
  }
  canvas.onpointerdown = canvas.onpointermove = pointer;
  canvas.onlostpointercapture = () => {
    drag = null;
    canvas.style.cursor = 'crosshair';
  };
  select(op);
  draw();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) refresh();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }).observe(canvas);
})();
