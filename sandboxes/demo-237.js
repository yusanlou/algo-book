(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v237-canvas');
  if (!canvas) return;
  const buttons = {
    native: get('v237-mode-native'),
    low: get('v237-mode-low'),
    taa: get('v237-mode-taa')
  };
  const spike = get('v237-spike');
  const res = get('v237-slider-res'), hist = get('v237-slider-hist');
  const resLabel = get('v237-val-res'), histLabel = get('v237-val-hist');
  const fpsBox = get('v237-box-fps'), fpsLabel = get('v237-metric-fps');
  const scaleLabel = get('v237-metric-scale'), jitterLabel = get('v237-metric-jit');
  const ghostLabel = get('v237-metric-ghost');

  const W = 720, H = 420, floor = 336;
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const view = canvas.getContext('2d');
  const dx = canvas.width / W, dy = canvas.height / H;
  view.scale(dx, dy);
  const scene = document.createElement('canvas').getContext('2d');
  const history = document.createElement('canvas').getContext('2d');
  history.canvas.width = canvas.width;
  history.canvas.height = canvas.height;
  const cyan = '#5cffff', violet = '#c092ff', amber = '#ffbf65';
  const names = { native: 'NATIVE', low: 'RAW', taa: 'DRS + TAA' };
  let mode = 'taa', time = 0, bossUntil = 0, resScale = +res.value / 100;
  let phase = 0, valid = false, fps = 60, nextPoint = 0;
  const points = [];

  function halton(n, base) {
    let value = 0, unit = 1;
    while (n) {
      unit /= base;
      value += (n % base) * unit;
      n = Math.floor(n / base);
    }
    return value - 0.5;
  }
  const samples = Array.from({ length: 8 }, (_, i) => [halton(i + 1, 2), halton(i + 1, 3)]);

  function line(c, x, y, u, v, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }

  function label(str, x, y, color, size = 12) {
    view.fillStyle = color;
    view.font = 'bold ' + size + 'px monospace';
    view.fillText(str, x, y);
  }

  function city(boss) {
    const c = scene;
    const sky = c.createLinearGradient(0, 0, 0, floor);
    sky.addColorStop(0, '#060b20');
    sky.addColorStop(0.62, boss ? '#992957' : '#493581');
    sky.addColorStop(1, '#08132c');
    c.fillStyle = sky;
    c.fillRect(-3, -3, W + 6, H + 6);
    for (let i = 1; i < 93; i++) {
      c.fillStyle = i % 4 ? '#b6daff80' : cyan;
      c.fillRect(i * 157 % W, i * i * 17 % 156, 1.2, 1.2);
    }
    const sun = c.createLinearGradient(0, 51, 0, 164);
    sun.addColorStop(0, '#ffca96');
    sun.addColorStop(1, '#ff3888');
    c.fillStyle = sun;
    c.beginPath();
    c.arc(265, 114, 56, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#472664';
    for (let i = 0; i < 7; i++) c.fillRect(207, 111 + i * 8, 116, 1 + i * 0.55);

    for (let layer = 0; layer < 2; layer++) {
      const step = layer ? 47 : 29;
      const scroll = time * (layer ? 15 : 6);
      for (let i = Math.floor(scroll / step) - 1; i * step - scroll < W + 3; i++) {
        const x = i * step - scroll, seed = Math.abs(i + 37);
        const y = 213 - (seed * 73 % 113) + layer * 23;
        const ink = layer ? '#080f29' : '#211d49';
        const trim = seed % 3 ? '#49caff' : '#fc5cd7';
        c.fillStyle = ink;
        c.fillRect(x, y, step - 2, floor - y);
        c.fillRect(x + 6, y - 9, step / 2, 10);
        line(c, x + 9, y, x + 9, y - 29, ink, 2);
        c.fillStyle = trim;
        c.fillRect(x + 8, y - 30, 2, 2);
        c.fillRect(x, y, 1, 39);
        if (!layer) continue;
        for (let j = 0; j < 17; j++) {
          c.fillStyle = j % 5 ? trim + '66' : trim;
          c.fillRect(x + 6 + j * seed % 27, y + 8 + j * 7, 8, 1.4);
        }
      }
    }
    c.fillStyle = '#080e20';
    c.fillRect(-3, 285, W + 6, 55);
    for (let x = -400; x < 1200; x += 48) line(c, 360, 264, x, floor, '#23457c');
    for (const y of [286, 291, 300, 314, 334]) line(c, 0, y, W, y, '#414989');
    if (boss) {
      for (let i = 0; i < 110; i++) {
        const x = (i * 137 + time * 240) % 800 - 40;
        const y = (i * 83 + time * 390) % floor;
        line(c, x, y, x - 14, y - 23, '#ff826881', 1.6);
      }
    }
  }

  function ghost() {
    const c = scene;
    c.save();
    c.translate(342 + 242 * Math.sin(time * 1.65), 155 + 31 * Math.sin(time * 3.3));
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 68);
    glow.addColorStop(0, '#32ffffaa');
    glow.addColorStop(1, '#603cff00');
    c.fillStyle = glow;
    c.fillRect(-68, -68, 136, 136);
    const body = c.createLinearGradient(0, -31, 0, 34);
    body.addColorStop(0, '#bdfffffa');
    body.addColorStop(0.54, '#22eaffe6');
    body.addColorStop(1, '#a64aff99');
    c.fillStyle = body;
    c.beginPath();
    c.arc(0, -4, 28, Math.PI, Math.PI * 2);
    for (let i = 0; i <= 6; i++) c.lineTo(29 - i * 58 / 6, i % 2 ? 20 : 34);
    c.closePath();
    c.fill();
    c.strokeStyle = '#d6ffff';
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = '#101035';
    c.fillRect(-19, -13, 38, 17);
    c.fillStyle = cyan;
    for (const x of [-11, 6]) c.fillRect(x, -10, 5, 10);
    c.restore();
  }

  const railY = x => 283 - x * 0.148 + 2 * Math.sin(time * 1.7);
  function fence(sx, sy, jx, jy) {
    const c = scene;
    for (let x = -60; x < W; x += 16) {
      const y = railY(x);
      line(c, x, y + 2, x + 54, y + 76, '#63d9fc', 1);
      line(c, x + 54, y - 6, x, y + 84, '#935cff', 0.85);
      if (x % 96 === 36) line(c, x, y - 6, x, floor, '#101734', 7);
    }
    // Point-sample the rail at actual buffer pixel centers, bypassing path AA.
    c.save();
    c.resetTransform();
    for (const [offset, width, ink] of [[-4, 11, '#080f25'], [-1, 2, cyan],
      [6, 1, violet], [76, 5, '#121636'], [77, 1.5, '#ff62dc']]) {
      c.fillStyle = ink;
      for (let x = 0; x < c.canvas.width; x++) {
        const y = (railY((x + 0.5 - jx) / sx) + offset) * sy + jy;
        c.fillRect(x, Math.round(y), 1, Math.max(1, Math.round(y + width * sy) - Math.round(y)));
      }
    }
    c.restore();
  }

  function render(boss) {
    const w = Math.round(canvas.width * resScale), h = Math.round(canvas.height * resScale);
    if (scene.canvas.width !== w || scene.canvas.height !== h) {
      scene.canvas.width = w;
      scene.canvas.height = h;
    }
    const sx = w / W, sy = h / H;
    const [jx, jy] = mode === 'taa' ? samples[phase] : [0, 0];
    scene.setTransform(sx, 0, 0, sy, jx, jy);
    city(boss);
    ghost();
    fence(sx, sy, jx, jy);

    // Undo projection jitter in output pixels. Leave moving objects uncompensated
    // so the history slider exposes the temporal trail directly.
    history.imageSmoothingEnabled = false;
    history.globalAlpha = valid && mode === 'taa' ? 1 - hist.value / 100 : 1;
    history.drawImage(scene.canvas, -jx * dx / sx, -jy * dy / sy, canvas.width, canvas.height);
    valid = true;
    view.drawImage(history.canvas, 0, 0, W, H);
  }

  function loupe() {
    const x = 460, y = Math.round(railY(x));
    view.strokeStyle = cyan;
    view.strokeRect(x - 14, y - 8, 28, 16);
    line(view, x + 14, y - 8, 530, 136, '#76ffff99');
    view.fillStyle = '#060d20';
    view.fillRect(529, 13, 178, 126);
    view.imageSmoothingEnabled = false;
    view.drawImage(history.canvas, (x - 14) * dx, (y - 8) * dy, 28 * dx, 16 * dy, 534, 38, 168, 96);
    view.strokeRect(529.5, 13.5, 177, 125);
    label('6×  PIXEL  /  栅栏细节', 539, 30, cyan);
  }

  function graph(boss) {
    if (time >= nextPoint) {
      points.push({ t: time, fps, scale: resScale });
      nextPoint = time + 0.05;
      while (points.length && time - points[0].t > 10) points.shift();
    }
    view.fillStyle = '#060b1c';
    view.fillRect(0, floor, W, H - floor);
    label('模拟负载  /  10 s', 16, 355, '#a6b6da');
    label(fps + ' FPS', 192, 355, cyan);
    label('分辨率 ' + Math.round(resScale * 100) + '%', 287, 355, violet);
    label(boss ? 'BOSS  ×  ' + Math.ceil(bossUntil - time) + ' s' : 'NORMAL', 608, 355, boss ? amber : cyan);
    for (const y of [365, 386, 407]) line(view, 16, y, 704, y, '#223352');
    for (const key of ['scale', 'fps']) {
      view.beginPath();
      for (const p of points) {
        const y = key === 'fps' ? 365 + (60 - p.fps) * 1.18 : 407 - (p.scale - 0.35) * 58;
        view.lineTo(704 - (time - p.t) * 68.8, y);
      }
      view.strokeStyle = key === 'fps' ? cyan : violet;
      view.lineWidth = 2;
      view.stroke();
    }
  }

  function frame(dt) {
    time += dt;
    const boss = time < bossUntil;
    // Simulated GPU time = fixed work + pixel work proportional to area.
    const cost = boss ? 27 : 7, budget = 1000 / 60;
    const ceiling = mode === 'native' ? 1 : res.value / 100;
    const target = mode === 'taa' ? Math.min(ceiling, Math.sqrt((budget - 9) / cost)) : ceiling;
    const step = dt * (target < resScale ? 2.5 : 0.48);
    resScale += Math.max(-step, Math.min(step, target - resScale));
    fps = Math.round(Math.min(60, 1000 / (9 + cost * resScale ** 2)));
    render(boss);
    view.fillStyle = '#050e22dd';
    view.fillRect(13, 13, 216, 32);
    label(names[mode] + '  /  ' + scene.canvas.width + ' × ' + scene.canvas.height, 23, 34, cyan, 14);
    loupe();
    graph(boss);
    fpsLabel.textContent = fps + ' FPS';
    fpsBox.classList.toggle('good', fps >= 59);
    fpsBox.classList.toggle('bad', fps < 59);
    scaleLabel.textContent = '当前内部渲染比例：' + Math.round(resScale * 100) + '%';
    jitterLabel.textContent = mode === 'taa' ? 'Halton #' + (phase + 1) + '/8' : '关闭';
    ghostLabel.textContent = mode === 'taa' ? '当前帧权重 α = ' + (1 - hist.value / 100).toFixed(2) : '无历史混合';
    phase = (phase + 1) % 8;
  }

  function select(key) {
    mode = key;
    valid = false;
    phase = 0;
    resScale = mode === 'native' ? 1 : res.value / 100;
    for (const [name, button] of Object.entries(buttons)) {
      button.classList.toggle('active-good', name === key);
      button.setAttribute('aria-pressed', String(name === key));
    }
  }
  for (const [key, button] of Object.entries(buttons)) button.onclick = () => select(key);
  spike.onclick = () => { bossUntil = time + 8; };
  res.oninput = () => { resLabel.textContent = res.value + '%'; };
  hist.oninput = () => { histLabel.textContent = hist.value + '%'; };
  res.oninput();
  hist.oninput();
  select(mode);

  let raf = 0, last = null, due = 0, visible = !('IntersectionObserver' in window);
  function tick(now) {
    if (now >= due - 0.5) {
      frame(last === null ? 0 : Math.min(0.1, (now - last) / 1000));
      last = now;
      due = Math.max(due, now - 16) + 1000 / fps;
    }
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = null;
    due = 0;
    if (visible && !document.hidden) raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', sync);
  if (!visible) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  } else sync();
})();
