(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v239-canvas');
  if (!canvas) return;
  const kill = get('v239-kill-half'), run = get('v239-run');
  const step = get('v239-step'), reset = get('v239-reset');
  const speed = get('v239-slider-spd'), speedText = get('v239-val-spd');
  const box = get('v239-box-stage'), stageText = get('v239-metric-stage');
  const depthText = get('v239-metric-depth'), aliveText = get('v239-metric-alive');
  const cpuText = get('v239-metric-cpu');

  const ctx = canvas.getContext('2d');
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  ctx.scale(canvas.width / 720, canvas.height / 420);
  const N = 32, depth = Math.log2(N), pitch = 21.5;
  const ids = Array.from({ length: N }, (_, i) => i);
  const x = i => 16 + pitch * i + 10;
  const colors = ids.map(i => `hsl(${(185 + i * 137) % 360}, 95%, 70%)`);
  const cyan = '#61eaff', green = '#48efb0', gold = '#ffd27e';
  const violet = '#c5a3ff', muted = '#97aec9';
  const names = ['输入粒子池', '标记存活', '排他前缀和', '写入新数组'];
  const flags = ids.map(i => Number([0, 2, 3, 7].includes(i % 8)));
  let passes, scan, output;
  let stage = 0, elapsed = 0, playing = false, automatic = false;
  let visible = !('IntersectionObserver' in window), frame = 0, last = null;

  // Keep one snapshot per parallel barrier so the display follows the actual tree.
  function compute() {
    const work = flags.slice();
    passes = [];
    function sweep(level, down) {
      const stride = 2 ** level, pairs = [];
      for (let b = 2 * stride - 1; b < N; b += 2 * stride) {
        const a = b - stride, left = work[a];
        if (down) work[a] = work[b];
        work[b] += left;
        pairs.push([a, b]);
      }
      passes.push({ level, down, pairs, values: work.slice() });
    }
    for (let level = 0; level < depth; level++) sweep(level, false);
    output = new Array(work[N - 1]);
    work[N - 1] = 0;
    passes.push({ pairs: [], values: work.slice() });
    for (let level = depth - 1; level >= 0; level--) sweep(level, true);
    scan = work;
    for (const i of ids) if (flags[i]) output[scan[i]] = i;
  }

  function label(str, px, py, color, size = 12, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, px, py);
  }

  function circle(px, py, radius, color, glow = 0) {
    ctx.shadowBlur = glow * dpr;
    ctx.shadowColor = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function cell(i, y, height, edge = '#30415a') {
    ctx.fillStyle = '#091324';
    ctx.strokeStyle = edge;
    ctx.beginPath();
    ctx.roundRect(x(i) - 9.5, y - height / 2, 19, height, 4);
    ctx.fill();
    ctx.stroke();
  }

  function particle(i, px, py) {
    circle(px, py - 7, 6, colors[i], 9);
    circle(px - 1.5, py - 9, 2, '#ffffffce');
    label(i, px, py + 9, colors[i], 11);
  }

  function heading(row, y, title, hint, color) {
    label(title, 16, y, stage === row ? color : '#d9e6fb', 14, 'left');
    label(hint, 703, y, stage === row ? color : muted, 12, 'right');
    ctx.fillStyle = stage === row ? color : '#334760';
    ctx.fillRect(3, y - 7, 4, 14);
  }

  function tree(pass, progress) {
    const color = pass.down ? violet : gold;
    for (const [a, b] of pass.pairs) {
      const from = x(pass.down ? b : a), to = x(pass.down ? a : b);
      const rise = 15 + pass.level * 18;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 5 * dpr;
      ctx.beginPath();
      ctx.moveTo(from, 242);
      ctx.quadraticCurveTo((from + to) / 2, 242 - rise, to, 242);
      ctx.stroke();
      ctx.shadowBlur = 0;
      const t = Math.min(1, progress / 0.75);
      circle(from + (to - from) * t, 242 - 2 * rise * t * (1 - t), 2.5, color, 8);
    }
  }

  // The same cubic Bezier timing for every ID preserves their left-to-right order.
  function scatter(t) {
    const u = t * t * (3 - 2 * t);
    for (const i of output) {
      const start = x(i), end = x(scan[i]);
      ctx.strokeStyle = colors[i];
      ctx.globalAlpha = 0.38 * Math.sin(Math.PI * t);
      ctx.shadowColor = colors[i];
      ctx.shadowBlur = 6 * dpr;
      ctx.beginPath();
      ctx.moveTo(start, 56);
      ctx.bezierCurveTo(start, 158, end, 260, end, 362);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    for (const i of output) {
      const px = x(i) + (x(scan[i]) - x(i)) * u;
      const py = 56 + 306 * t;
      if (t > 0 && t < 1) {
        ctx.fillStyle = '#091324ef';
        ctx.fillRect(px - 9, py - 16, 18, 32);
      }
      particle(i, px, py);
    }
  }

  const passMs = 460;
  function duration() {
    return [600, 850, passes.length * passMs + 650, 1850][stage];
  }

  function draw() {
    const progress = elapsed / duration();
    const index = Math.floor(elapsed / passMs);
    const pass = stage === 2 && passes[index];
    const phase = elapsed / passMs - index;
    let hint = '每个槽位左侧有多少个活粒子？';
    if (pass) {
      hint = !pass.pairs.length ? '根节点清零 · 从 0 开始编号'
        : pass.down ? `Down-Sweep 下传 · 第 ${depth - pass.level} / 5 层`
          : `Up-Sweep 求和 · 第 ${pass.level + 1} / 5 层`;
    } else if (stage >= 2) hint = '亮色数字是活粒子的目标槽号';
    const done = stage === 3 && !playing;
    stageText.textContent = done ? '压缩完成' : names[stage];
    depthText.textContent = pass ? hint : '树深度 5 层 · 上扫 5 轮 + 下扫 5 轮';
    box.classList.toggle('good', !playing);

    ctx.fillStyle = '#0d182a';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#142238';
    ctx.fillRect(0, 94, 720, 72);
    ctx.fillRect(0, 307, 720, 113);
    heading(0, 18, '00   输入粒子池  /  Input', '点击槽位切换存活状态 · 数字为粒子 ID', cyan);
    heading(1, 111, '01   存活标记  /  Flag', '1 存活     0 空位', green);
    heading(2, 184, '02   排他前缀和  /  Exclusive Scan', hint, gold);
    heading(3, 323, '03   紧凑输出  /  Scatter',
      done ? `连续写入 ${output.length} 个粒子 · 0 冲突` : 'out[scan[i]] ← 粒子 i', violet);

    const values = pass && phase < 0.75 ? (passes[index - 1]?.values || flags)
      : pass ? pass.values : scan;
    const touched = new Set(pass ? pass.pairs.flat() : []);
    if (pass && !pass.pairs.length) touched.add(N - 1);
    for (const i of ids) {
      const alive = flags[i];
      cell(i, 56, 39, alive ? colors[i] : undefined);
      if (alive) {
        ctx.globalAlpha = stage === 3 ? 0.28 : 1;
        particle(i, x(i), 56);
        ctx.globalAlpha = 1;
      } else circle(x(i), 56, 5, '#1d2c42');
      label(i, x(i), 85, muted, 10);

      cell(i, 143, 28, stage && alive ? '#28846f' : undefined);
      if (stage >= 1) {
        ctx.globalAlpha = stage === 1 ? Math.min(1, progress * 2) : 1;
        label(alive, x(i), 143, alive ? green : '#73849e', 14);
        ctx.globalAlpha = 1;
      }
      const active = pass ? touched.has(i) : stage >= 2 && alive;
      const accent = pass && pass.down ? violet : gold;
      cell(i, 259, 30, active ? accent : undefined);
      if (stage >= 2) label(values[i], x(i), 259, active ? accent : muted);
      cell(i, 362, 40, stage === 3 && i < output.length ? colors[output[i]] : undefined);
      label(i, x(i), 396, muted, 10);
    }
    if (pass && pass.pairs.length) tree(pass, phase);
    if (!pass) label(stage < 2 ? 'scan[i] = flag[0] + … + flag[i − 1]' :
      '相同的前缀和只由存活粒子使用', 360, 218, muted);
    label(pass ? '树中间值 · 每层同时更新' : '槽号从 0 开始，空位不写入', 360, 290, muted);
    if (stage === 3) scatter(progress * progress * (3 - 2 * progress));
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = null;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (last !== null) elapsed += (now - last) * Number(speed.value);
    last = now;
    if (elapsed >= duration()) {
      if (automatic && stage < 3) {
        stage++;
        elapsed = 0;
      } else {
        elapsed = duration();
        playing = false;
      }
    }
    draw();
    if (playing) frame = requestAnimationFrame(tick);
  }

  function start(next, auto = false) {
    stage = next;
    automatic = auto;
    playing = auto || stage > 0;
    elapsed = 0;
    draw();
    sync();
  }

  function updatePool() {
    compute();
    aliveText.textContent = `${output.length} / 32 存活`;
    cpuText.textContent = `CPU↔GPU 回传：0 字节 · 绘制 ${output.length} 个`;
    start(0);
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * 720 / rect.width;
    const py = (event.clientY - rect.top) * 420 / rect.height;
    const i = Math.floor((px - 16) / pitch);
    if (i < 0 || i >= N || Math.abs(py - 56) > 20) return;
    flags[i] ^= 1;
    updatePool();
  });
  kill.addEventListener('click', () => {
    const live = ids.filter(i => flags[i]);
    const count = Math.ceil(live.length / 2);
    for (let k = 0; k < count; k++) {
      const j = Math.floor(Math.random() * live.length);
      flags[live.splice(j, 1)[0]] = 0;
    }
    updatePool();
  });
  reset.addEventListener('click', () => {
    flags.fill(1);
    updatePool();
  });
  run.addEventListener('click', () => start(0, true));
  step.addEventListener('click', () => start((stage + 1) % 4));
  function showSpeed() {
    speedText.textContent = Number(speed.value).toFixed(1) + '×';
  }
  speed.addEventListener('input', showSpeed);
  document.addEventListener('visibilitychange', sync);
  if (!visible) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  showSpeed();
  updatePool();
})();
