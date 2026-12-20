(() => {
  'use strict';
  const get = id => document.getElementById('v83-' + id);
  const canvas = get('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const last = get('metric-last'), path = get('metric-path');
  const totalLabel = get('metric-total'), table = get('stats-table');
  const code = ['SSR', 'SR', 'R', 'N', 'C'];
  const names = ['金传说', '紫史诗', '蓝稀有', '绿优秀', '灰普通'];
  const colors = ['#ffcf51', '#cc94ff', '#53bcff', '#4ce5aa', '#bac7dc'];
  const weights = [2, 8, 20, 30, 40];
  const n = weights.length, unit = weights.reduce((a, b) => a + b) / n;
  const prob = weights.map(() => 1), alias = weights.map((_, i) => i);
  const steps = [], small = [], large = [], remaining = weights.slice();

  // Keep integer percentage points until the cut, so an exact full bucket stays full.
  function classify(i) {
    if (remaining[i] < unit) small.push(i);
    if (remaining[i] > unit) large.push(i);
  }
  weights.forEach((_, i) => classify(i));
  while (small.length && large.length) {
    const to = small.pop(), from = large.pop();
    const amount = unit - remaining[to];
    steps.push({ from, to, amount: amount / unit });
    prob[to] = remaining[to] / unit;
    alias[to] = from;
    remaining[from] -= amount;
    classify(from);
  }

  const counts = weights.map(() => 0);
  let total = 0, hit = null, elapsed = 0, mode = 'raw', runtime = '';
  const pourTime = 1100, flight = 560, zoomTime = 520;
  const buildTime = steps.length * pourTime;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = x => x * x * (3 - 2 * x);
  const center = i => 124 + 124 * i;
  const floorY = 333;
  const fixed = x => x.toFixed(2);

  function sample() {
    const i = Math.floor(Math.random() * n), y = Math.random();
    const item = y < prob[i] ? i : alias[i];
    counts[item]++;
    return { i, y, item };
  }

  function stats() {
    totalLabel.textContent = total.toLocaleString('en-US') + ' 次';
    const rows = weights.map((weight, i) => {
      const actual = counts[i] * 100 / total, delta = actual - weight;
      const error = Math.abs(delta) < 0.005 ? '0.00' : (delta > 0 ? '+' : '') + fixed(delta);
      return `<tr title="${names[i]} · ${counts[i]} 次">
        <td style="text-align:left"><b style="color:${colors[i]}">◆</b> ${code[i]}</td>
        <td>${weight}%</td><td>${total ? fixed(actual) + '%' : '—'}</td>
        <td>${total ? error : '—'}</td></tr>`;
    });
    table.innerHTML = `<table style="width:100%;text-align:right;border-spacing:0 3px;font-size:inherit">
      <thead><tr><th style="text-align:left">稀有度</th><th>理论</th><th>实测</th>
      <th>误差</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <div style="opacity:.8">误差单位为百分点${runtime ? ' · 万抽 ' + runtime : ''}</div>`;
  }

  function record(result, count) {
    total += count;
    const { i, item, y } = result;
    last.textContent = code[item] + ' ' + names[item];
    last.style.color = colors[item];
    // Keep the displayed comparison true even if rounding lands on the cut.
    let height = y.toFixed(4);
    if (+height === prob[i] && y !== prob[i]) height = String(y);
    path.textContent = (count > 1 ? '万抽 ' + runtime + '，末次 ' : '') +
      `① 等概率选桶 #${i}　② y=${height} ` +
      (item === i ? `< ${fixed(prob[i])}，取下层 ${code[i]}` :
        `≥ ${fixed(prob[i])}，取上层 alias[${i}] = ${code[item]}`);
    stats();
  }

  function label(str, x, y, size = 14, color = '#eaf4ff', align = 'center') {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function line(x, y, endX, endY, color, width = 1, dash = []) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function block(x, bottom, height, item, title, glow) {
    if (height < 0.1) return;
    const top = bottom - height, color = colors[item];
    const glass = ctx.createLinearGradient(x - 45, 0, x + 45, 0);
    glass.addColorStop(0, color + '95');
    glass.addColorStop(.12, color);
    glass.addColorStop(.86, color + 'ed');
    glass.addColorStop(1, color + '99');
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.fillStyle = glass;
    ctx.fillRect(x - 45, top, 90, height);
    ctx.restore();
    line(x - 45, top, x + 45, top, '#ffffffba', 1.5);
    if (height >= 20) label(title, x, top + height / 2, 13, '#08152a');
  }

  function pour(step, start, end, t) {
    const { from, to } = step;
    const a = center(from), b = center(to), peak = Math.min(start, end) - 80;
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * t) ** .5;
    ctx.shadowColor = ctx.strokeStyle = colors[from];
    ctx.shadowBlur = 13;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(a, start);
    ctx.quadraticCurveTo((a + b) / 2, peak, b, end);
    ctx.stroke();
    for (let j = 0; j < 7; j++) {
      const p = (j / 7 + t * 1.6) % 1, q = 1 - p;
      const x = a * q + b * p, y = q * q * start + 2 * q * p * peak + p * p * end;
      line(x, y, x + .2, y, '#fff', 4);
    }
    ctx.restore();
  }

  function dart(x, y, item) {
    const p = 1 - (1 - clamp(elapsed / flight)) ** 3;
    const dx = x + 29 + (331 - x) * (1 - p), dy = 50 + (y - 50) * p;
    const dir = 1;
    ctx.save();
    ctx.shadowColor = colors[item];
    ctx.shadowBlur = 14;
    line(dx, dy, dx + dir * 29, dy - 38, '#102038', 7);
    line(dx, dy, dx + dir * 29, dy - 38, 'white', 3);
    label('◆', dx + dir * 29, dy - 38, 20, colors[item]);
    ctx.beginPath();
    ctx.arc(dx, dy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#091529';
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.stroke();
    const age = clamp((elapsed - flight) / 900);
    if (age > 0 && age < 1) {
      ctx.globalAlpha = 1 - age;
      for (let j = 0; j < (item === 0 ? 66 : 24); j++) {
        const radius = (item === 0 ? 165 : 87) * (1 - (1 - age) ** 3) * (.4 + j % 7 / 10);
        label('✦', x + Math.cos(j * 2.4) * radius,
          y + Math.sin(j * 2.4) * radius + 48 * age ** 2, 11 + j % 9,
          j % 3 ? colors[item] : '#fff');
      }
    }
    ctx.restore();
  }

  function paint() {
    const raw = mode === 'raw', building = mode === 'build';
    const zoom = raw ? 0 : building ? ease(clamp((elapsed - buildTime) / zoomTime)) : 1;
    const scale = 117 * (1 + zoom);
    const base = weights.map(w => w / unit), cap = weights.map(() => 0);
    let active, progress;
    if (!raw) steps.forEach((step, k) => {
      const t = building ? clamp((elapsed / pourTime - k - .1) / .8) : 1;
      const moved = step.amount * ease(t);
      base[step.from] -= moved;
      cap[step.to] = moved;
      if (building && Math.floor(elapsed / pourTime) === k) {
        active = step;
        progress = t;
      }
    });
    const bg = ctx.createLinearGradient(0, 0, 0, 420);
    bg.addColorStop(0, '#142342');
    bg.addColorStop(1, '#080f20');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 420);
    let title = '等高桶', detail = '每桶占 20%  ·  下层是原装备，上层是借来的装备';
    if (raw) {
      title = '原始权重';
      detail = '柱高 = 掉率 ÷ 20%  ·  虚线是平均高度 1.00';
    } else if (active) {
      title = `切桶  ${1 + Math.floor(elapsed / pourTime)} / ${steps.length}`;
      detail = `${code[active.from]} 倒出 ${fixed(active.amount)}  →  补满 ${code[active.to]} 桶`;
    } else if (hit) {
      title = `选中桶 #${hit.i}`;
      detail = `切线 prob[${hit.i}] = ${fixed(prob[hit.i])}` +
        (elapsed < flight ? '  ·  飞镖落下中' : `  ·  命中${hit.i === hit.item ? '下' : '上'}层 ${code[hit.item]}`);
    } else if (mode === 'batch') {
      title = '万抽完成';
      detail = '10,000 次采样  ·  耗时 ' + runtime;
    }
    label(title, 24, 30, 19, '#87edff', 'left');
    label(detail, 696, 30, 15, '#e2edff', 'right');
    line(24, 56, 696, 56, '#ffffff22');
    for (let v = 0; v <= 2; v += .5) {
      const y = floorY - scale * v;
      if (y < 78) continue;
      label(fixed(v), 51, y, 13, v === 1 ? '#87edff' : '#91a5c5', 'right');
      line(62, y, 682, y, v === 1 ? '#87edff' : '#ffffff21', 1, v === 1 ? [5, 4] : []);
    }
    const flash = mode === 'batch' ? 1 - clamp(elapsed / 650) : 0;
    base.forEach((h, i) => {
      const x = center(i), cut = floorY - scale * h;
      const selected = hit && hit.i === i;
      ctx.fillStyle = selected ? '#ffffff21' : '#ffffff08';
      ctx.fillRect(x - 49, floorY - scale, 98, scale);
      ctx.strokeStyle = selected ? '#fff' : '#91dfff55';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.strokeRect(x - 49, floorY - scale - 4, 98, scale + 8);
      const glow = item => 7 + 22 * flash + (selected && elapsed >= flight && hit.item === item ? 20 : 0);
      block(x, floorY, scale * h, i, code[i] + ' ' + fixed(h), glow(i));
      block(x, cut, scale * cap[i], alias[i], code[alias[i]], glow(alias[i]));
      if (scale * h < 20 && !cap[i]) label(fixed(h), x, cut - 14);
      if (selected) {
        line(x - 53, cut, x + 53, cut, '#071123', 5);
        line(x - 53, cut, x + 53, cut, '#fff', 2, [6, 3]);
      }
      label(`#${i}  ${code[i]}`, x, 359, 16, colors[i]);
      label(names[i] + ' ' + weights[i] + '%', x, 386, 14, '#c5d4ec');
    });
    if (active) pour(active, floorY - scale * base[active.from],
      floorY - scale * (base[active.to] + cap[active.to]), progress);
    if (hit) dart(center(hit.i), floorY - scale * hit.y, hit.item);
  }

  let visible = !('IntersectionObserver' in window), frame = 0, previous = null;
  const durations = { raw: 0, build: buildTime + zoomTime, single: flight + 900, batch: 650 };
  function schedule() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (visible && !document.hidden && elapsed < durations[mode]) {
      frame = requestAnimationFrame(tick);
    } else previous = null;
  }
  function tick(now) {
    frame = 0;
    if (previous !== null) elapsed += now - previous;
    previous = now;
    paint();
    schedule();
  }
  function show(next, result = null) {
    mode = next;
    hit = result;
    previous = null;
    elapsed = 0;
    paint();
    schedule();
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    paint();
  }
  function reset() {
    counts.fill(0);
    total = 0;
    runtime = '';
    last.style.color = '';
    last.textContent = '等待抽奖';
    path.textContent = '先看切桶，或直接抽奖';
    stats();
    show('raw');
  }
  get('build').addEventListener('click', () => show('build'));
  get('draw-1').addEventListener('click', () => {
    const result = sample();
    record(result, 1);
    show('single', result);
  });
  get('draw-10k').addEventListener('click', () => {
    let result;
    const start = performance.now();
    for (let j = 0; j < 10000; j++) result = sample();
    const ms = performance.now() - start;
    runtime = ms >= .01 ? fixed(ms) + ' ms' : '<0.01 ms';
    record(result, 10000);
    show('batch');
  });
  get('reset').addEventListener('click', reset);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  if (!visible) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  resize();
  reset();
})();
