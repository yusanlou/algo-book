(() => {
  'use strict';
  const $ = (key) => document.getElementById('v26-' + key);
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

  const presets = {
    tree: [
      'F',
      'FF+[+F-F-F]-[-F+F+F]',
      4,
      23,
      12,
      ['#966545', '#ba8958', '#aca957', '#83bd55', '#acce65'],
    ],
    fern: [
      'F',
      'G[++++F][----F]G[+++F][---F]-F',
      4,
      15,
      8,
      ['#227965', '#249c70', '#47c578', '#91df74', '#daf391'],
    ],
    coral: [
      'F',
      'FF[+F][-F][++F]F',
      4,
      28,
      26,
      ['#1b95ac', '#46e9ec', '#c19dff', '#ff83b3', '#ffdad5'],
    ],
    bolt: [
      'F',
      'F+F--F[+G-G+G]+F',
      4,
      32,
      38,
      ['#fafcff', '#cadbff', '#93cbff', '#88aaff', '#9e82fa'],
    ],
  };
  const limit = 25000,
    wind = $('opt-wind');
  let kind,
    word,
    angle,
    jitter,
    noise,
    phase = 0,
    last = 0;
  const playing = () => wind.checked;
  function compile() {
    const rule = $('rule').value.slice(0, limit);
    word = presets[kind][0];
    for (let i = 0; i < +$('iter').value; i++) {
      let next = '';
      for (const ch of word) {
        const replacement = ch === 'F' ? rule : ch === 'G' ? 'GG' : ch;
        next += replacement.slice(0, limit - next.length);
        if (next.length === limit) break;
      }
      word = next;
    }
    let seed = 12345;
    noise = Float32Array.from({ length: word.length }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    });
    $('metric-len').textContent = word.length + ' 字符';
    $('metric-segs').textContent = (word.match(/[FG]/g) || []).length + ' 段';
    update();
  }
  function update() {
    angle = (+$('angle').value * Math.PI) / 180;
    jitter = +$('jitter').value / 100;
    for (const [key, unit] of [
      ['angle', '°'],
      ['iter', ' 代'],
      ['jitter', '%'],
    ])
      $('val-' + key).textContent = $(key).value + unit;
    draw();
    schedule();
  }
  function draw() {
    const bolt = kind === 'bolt',
      glow = bolt || kind === 'coral',
      colors = presets[kind][5];
    const stack = [],
      segments = [],
      tips = new Set();
    let x = 0,
      y = 0,
      a = bolt ? Math.PI / 2 : -Math.PI / 2,
      parent = -1,
      depth = 0,
      maxDepth = 1;
    let left = 0,
      right = 0,
      top = 0,
      bottom = 0;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      if (ch === '[') stack.push([x, y, a, parent, depth]);
      else if (ch === ']') {
        if (stack.length) [x, y, a, parent, depth] = stack.pop();
      } else if (ch === '+' || ch === '-')
        a += (ch === '+' ? 1 : -1) * angle * (1 + jitter * noise[i]);
      else if (ch === 'F' || ch === 'G') {
        depth++;
        maxDepth = Math.max(depth, maxDepth);
        const sway = wind.checked
          ? 0.075 *
            (1 - Math.exp(-depth / 24)) *
            Math.sin(phase - depth * 0.038 + x * 0.025)
          : 0;
        const dir = a + sway + noise[i] * jitter * (bolt ? 1.1 : 0.42);
        const length = bolt && ch === 'G' ? 0.43 : 1;
        const u = x + length * Math.cos(dir),
          v = y + length * Math.sin(dir);
        tips.delete(parent);
        parent = segments.length;
        tips.add(parent);
        segments.push({ x, y, u, v, dir, depth, branch: stack.length });
        x = u;
        y = v;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const bg = c.createLinearGradient(0, 0, 0, 420);
    bg.addColorStop(0, glow ? '#102644' : '#102e39');
    bg.addColorStop(1, glow ? '#050923' : '#081921');
    c.fillStyle = bg;
    c.fillRect(0, 0, 720, 420);
    const scale = Math.min(
      674 / Math.max(0.01, right - left),
      374 / Math.max(0.01, bottom - top),
      374,
    );
    const paths = colors.map(() => new Path2D());
    c.save();
    c.translate(
      360 - (scale * (left + right)) / 2,
      210 - (scale * (top + bottom)) / 2,
    );
    for (const s of segments) {
      const level = bolt
        ? s.branch
          ? 3
          : 0
        : Math.min(4, Math.floor((4 * s.depth) / maxDepth + 0.43 * s.branch));
      paths[level].moveTo(s.x * scale, s.y * scale);
      paths[level].lineTo(s.u * scale, s.v * scale);
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    paths.forEach((path, i) => {
      c.lineWidth = bolt
        ? i
          ? 1
          : 2.6
        : Math.max(0.9, (5 - i) ** 1.55 * Math.min(0.85, scale * 0.12));
      c.strokeStyle = colors[i];
      if (glow) {
        c.shadowBlur = bolt ? 14 : 9;
        c.shadowColor = bolt ? '#4286ff' : colors[i];
        c.stroke(path);
        c.shadowBlur = 0;
      }
      c.stroke(path);
    });
    if (kind === 'tree') {
      const leaves = [new Path2D(), new Path2D()];
      for (const i of tips) {
        const s = segments[i],
          r = Math.min(5, scale * 0.82);
        const path = leaves[i % 2];
        path.moveTo(s.u * scale, s.v * scale);
        path.ellipse(
          s.u * scale,
          s.v * scale,
          r,
          r * 0.48,
          s.dir,
          0,
          2 * Math.PI,
        );
      }
      c.fillStyle = '#86d455';
      c.fill(leaves[0]);
      c.fillStyle = '#d6ef79';
      c.fill(leaves[1]);
    }
    c.restore();
  }
  function tick(now) {
    if (now - last >= (word.length > 12000 ? 65 : 32)) {
      phase += Math.min(80, now - last) * 0.0016;
      last = now;
      draw();
    }
    schedule();
  }
  function preset(key) {
    kind = key;
    const [, rule, iter, deg, variation] = presets[key];
    $('rule').value = rule;
    $('iter').value = iter;
    $('angle').value = deg;
    $('jitter').value = variation;
    for (const k in presets)
      $('preset-' + k).classList.toggle('active-good', k === key);
    compile();
  }
  for (const k in presets) $('preset-' + k).onclick = () => preset(k);
  $('iter').oninput = $('rule').oninput = compile;
  $('angle').oninput = $('jitter').oninput = wind.onchange = update;
  preset('tree');
})();
