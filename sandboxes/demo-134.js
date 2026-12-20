(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v134-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const modes = {
    raw: byId('v134-mode-raw'),
    rle: byId('v134-mode-rle'),
    lz: byId('v134-mode-lz')
  };
  const cast = byId('v134-cast');
  const box = byId('v134-box-mem');
  const memory = byId('v134-metric-mem');
  const fit = byId('v134-metric-fit');
  const length = byId('v134-metric-len');
  const ratio = byId('v134-metric-ratio');
  const list = byId('v134-tokens');

  const W = 720, H = 420, capacity = 6, maxSteps = 64;
  const initial = '0001112'.repeat(5).slice(0, 32).split('').map(Number);
  const runes = ['🔥', '⚡', '❄️'];
  const colors = ['#ff946c', '#ffda62', '#71ceff'];
  const green = '#53f6bc', red = '#ff708a', cyan = '#60e3ff';
  const white = '#eef6ff', muted = '#a3b6d0';
  let cargo = initial.slice(), mode = 'lz', selected = -1;
  let tokens, folds, fits, output = [], message = '';
  let time = 0, started = null, last = null, frame = null;

  // Each instruction costs one slot. Even a two-symbol match saves a slot.
  function encode() {
    const result = [];
    for (let i = 0; i < cargo.length;) {
      let len = 1, back = 0;
      if (mode === 'rle') {
        while (cargo[i + len] === cargo[i]) len++;
      } else if (mode === 'lz') {
        for (let d = 1; d <= i; d++) {
          let n = 0;
          while (i + n < cargo.length && cargo[i + n] === cargo[i + n - d]) n++;
          if (n > len) {
            len = n;
            back = d;
          }
        }
      }
      result.push({ i, len, back, sym: cargo[i] });
      i += len;
    }
    return result;
  }

  function label({ len, back, sym }) {
    if (back) return `←(${back},${len})`;
    return (len > 1 ? len + '×' : '') + runes[sym];
  }

  function refresh() {
    selected = -1;
    started = null;
    output = [];
    message = '';
    tokens = encode();
    folds = tokens.filter(t => t.len > 1);
    fits = tokens.length <= capacity;
    box.classList.toggle('good', fits);
    box.classList.toggle('bad', !fits);
    memory.textContent = `${tokens.length} / ${capacity} 格`;
    fit.textContent = fits ? '✅ 装载成功，可以发射！' : `超出 ${tokens.length - capacity} 格，无法发射`;
    length.textContent = cargo.length + ' 步禁咒';
    ratio.textContent = '折叠放大倍率：' + (cargo.length / tokens.length).toFixed(1) + '×';
    list.textContent = tokens.map(t => '[' + label(t) + ']').join(' ');
    for (const [key, button] of Object.entries(modes)) {
      button.classList.toggle('active-good', key === mode && fits);
      button.classList.toggle('active-bad', key === mode && !fits);
      button.setAttribute('aria-pressed', String(key === mode));
    }
  }

  for (const [key, button] of Object.entries(modes)) {
    button.addEventListener('click', () => {
      mode = key;
      refresh();
    });
  }
  cast.addEventListener('click', () => {
    selected = -1;
    output = [];
    started = time;
    message = '';
  });

  function advance() {
    if (started === null) return;
    const target = Math.min(cargo.length, Math.floor((time - started) / 125) + 1);
    while (output.length < target) {
      const t = tokens.find(t => output.length < t.i + t.len);
      if (!t || output.length >= maxSteps || t.back > output.length) {
        message = '指令越界，已停止展开';
        started = null;
        return;
      }
      // Read from the growing output so overlapping copies work.
      output.push(t.back ? output[output.length - t.back] : t.sym);
    }
    if (output.length === cargo.length) {
      started = null;
      message = fits ? '🚀 发射成功！32 步禁咒已释放' : '模拟展开完成 · 货舱超载，无法发射';
    }
  }

  const xAt = i => 52.5 + (i % 16) * 41;
  const yAt = i => i < 16 ? 211 : 315;
  const presets = [
    { x: 505, title: '挑战一换', pair: [1, 26] },
    { x: 603, title: '恢复原序' }
  ];
  canvas.style.cursor = 'pointer';
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;
    for (const p of presets) {
      if (x < p.x || x > p.x + 88 || y < 123 || y > 153) continue;
      cargo = initial.slice();
      if (p.pair) {
        const [a, b] = p.pair;
        [cargo[a], cargo[b]] = [cargo[b], cargo[a]];
        mode = 'lz';
      }
      refresh();
      return;
    }
    const i = cargo.findIndex((_, j) => Math.abs(x - xAt(j)) <= 20 && Math.abs(y - yAt(j)) <= 21);
    if (i < 0) return;
    if (selected >= 0) {
      [cargo[selected], cargo[i]] = [cargo[i], cargo[selected]];
      refresh();
    } else {
      started = null;
      output = [];
      message = '';
      selected = i;
    }
  });

  function panel(x, y, w, h, fill, stroke, radius = 6) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function text(value, x, y, size, color, align = 'center') {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillText(value, x, y);
  }

  function dashboard(active) {
    const tint = fits ? green : red;
    panel(16, 12, 688, 101, '#142236', tint, 11);
    text('🚀  星舰货舱  /  法杖内存', 32, 33, 15, white, 'left');
    text(fits ? '允许发射' : '超载  +' + (tokens.length - capacity), 687, 33, 15, tint, 'right');
    for (let i = 0; i < capacity; i++) {
      const t = tokens[i], x = 32 + i * 65;
      panel(x, 53, 60, 42, t === active ? '#23465c' : '#0b1526', t ? tint : '#35475e');
      text(t ? label(t) : '·', x + 30, 74, t?.back ? 12 : 17, t ? white : muted);
    }
    const barX = 492, span = 152;
    for (const [name, n, y, color] of [
      ['原始', cargo.length, 61, muted], ['装载', tokens.length, 87, tint]
    ]) {
      text(name, 468, y, 12, muted);
      panel(barX, y - 5, span, 10, '#283b51');
      panel(barX, y - 5, span * n / cargo.length, 10, color);
      text(n + '格', 671, y, 12, color);
    }
    const limit = barX + capacity * span / cargo.length;
    ctx.fillStyle = white;
    ctx.fillRect(limit, 51, 1.5, 45);
    text('上限 6', limit, 103, 10, white);
  }

  function bracket(t, hot) {
    const color = t.back ? cyan : colors[t.sym];
    ctx.strokeStyle = color;
    ctx.globalAlpha = hot ? 0.85 + 0.15 * Math.sin(time / 160) : 0.54;
    for (let a = t.i; a < t.i + t.len;) {
      const b = Math.min(t.i + t.len, a < 16 ? 16 : 32);
      const x = xAt(a) - 17, end = xAt(b - 1) + 17, y = yAt(a) + 23;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(end, y + 5);
      ctx.lineTo(end, y);
      ctx.stroke();
      if (a === t.i && end - x >= 70) text(label(t), (x + end) / 2, y + 16, 12, color);
      a = b;
    }
    ctx.globalAlpha = 1;
  }

  function arc(t, hot) {
    const source = t.i - t.back;
    const x = xAt(t.i), y = yAt(t.i) - 21;
    const u = xAt(source), v = yAt(source) - 21;
    ctx.strokeStyle = hot ? cyan : '#40708e';
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (y === v) {
      const lift = Math.min(44, 18 + t.back * 4);
      ctx.bezierCurveTo(x, y - lift, u, v - lift, u, v);
    } else {
      ctx.bezierCurveTo(x, y - 44, u, v + 94, u, v + 42);
    }
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -time / 45;
    ctx.stroke();
    ctx.setLineDash([]);
    const tip = y === v ? v : v + 42, dy = y === v ? -5 : 5;
    ctx.beginPath();
    ctx.moveTo(u - 4, tip + dy);
    ctx.lineTo(u, tip);
    ctx.lineTo(u + 4, tip + dy);
    ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = '#0a1322';
    ctx.fillRect(0, 0, W, H);
    const step = output.length - 1;
    const active = started !== null
      ? tokens.find(t => step < t.i + t.len)
      : folds[Math.floor(time / 1800) % folds.length];
    dashboard(active);
    text('符文轨道  ·  依次点击两块交换位置', 32, 138, 15, muted, 'left');
    for (const p of presets) {
      panel(p.x, 123, 88, 30, '#192e46', '#395773');
      text(p.title, p.x + 44, 138, 13, cyan);
    }
    for (const t of folds) {
      bracket(t, t === active);
      if (t.back) arc(t, t === active);
    }
    cargo.forEach((sym, i) => {
      const x = xAt(i), y = yAt(i), color = colors[sym];
      const hot = active && i >= active.i && i < active.i + active.len;
      const border = i === selected || i === step ? white : hot ? cyan : color;
      ctx.globalAlpha = started !== null && i > step ? 0.32 : 1;
      ctx.lineWidth = i === selected || i === step ? 3 : 1.4;
      panel(x - 18, y - 19, 36, 38, color + (hot ? '42' : '20'), border);
      text(runes[output[i] ?? sym], x, y, 20, white);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    });
    let hint = '直写每块占一格，试试切换压缩方式';
    if (mode !== 'raw') hint = '还没有可折叠的片段';
    if (active) {
      hint = active.back
        ? `${label(active)}   回退 ${active.back} 步，连续复制 ${active.len} 步`
        : `第 ${active.i + 1} 步起   ${label(active)}`;
    }
    if (selected >= 0) hint = `已选第 ${selected + 1} 块，再点一块交换，点原块取消`;
    if (started !== null) hint = `${fits ? '释放' : '模拟'} ${output.length}/32   ·   ${hint}`;
    panel(16, 371, 688, 37, '#142236');
    text(message || hint, 360, 390, 15, message ? (fits ? green : red) : white);
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = W * scale;
    canvas.height = H * scale;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }

  function tick(now) {
    if (last !== null) time += Math.min(now - last, 100);
    last = now;
    advance();
    draw();
    frame = requestAnimationFrame(tick);
  }

  function setVisible(visible) {
    if (visible && frame === null) frame = requestAnimationFrame(tick);
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = last = null;
    }
  }

  refresh();
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting)).observe(canvas);
  } else setVisible(true);
})();
