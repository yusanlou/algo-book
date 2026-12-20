(() => {
  const byId = id => document.getElementById(id);
  const canvas = byId('v115-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const input = byId('v115-in'), output = byId('v115-out'), dynamic = byId('v115-dyn');
  const inLabel = byId('v115-val-in'), outLabel = byId('v115-val-out');
  const box = byId('v115-box-econ'), state = byId('v115-metric-state');
  const balance = byId('v115-metric-gold'), netLabel = byId('v115-metric-net');
  const sinkLabel = byId('v115-metric-sink');
  const presets = [
    [byId('v115-pre-inflate'), 120, 0, false],
    [byId('v115-pre-gold'), 55, 35, true],
    [byId('v115-pre-dry'), 10, 110, false]
  ];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 720 * dpr;
  canvas.height = 420 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const green = '#48efbc', red = '#ff647e', amber = '#ffcf58', blue = '#61caff';
  const white = '#ecf6ff', grey = '#9bb2ca';
  const history = [];
  let gold, cpi, time, inflow, base, extra, net, tone, status;
  const number = n => Math.round(n).toLocaleString('en-US');
  const rate = n => String(+n.toFixed(1));

  function diagnose() {
    extra = dynamic.checked ? gold * 0.045 : 0;
    net = inflow - base - extra;
    const rising = net > 0 && (!dynamic.checked || (inflow - base) / 0.045 > 600);
    const falling = net < 0 && (!dynamic.checked || (inflow - base) / 0.045 < 300);
    if (gold >= 900) [tone, status] = [red, '通胀溢出'];
    else if (gold <= 0) [tone, status] = [blue, '金币耗尽'];
    else if (gold > 600 || rising) [tone, status] = [red, net < 0 ? '通胀回落' : '通胀预警'];
    else if (gold < 300 || falling) [tone, status] = [blue, net > 0 ? '经济复苏' : '经济紧缩'];
    else [tone, status] = [green, Math.abs(net) < 2 ? '健康稳态' : '趋向平衡'];
  }

  function metrics() {
    box.classList.toggle('good', tone === green);
    box.classList.toggle('bad', tone === red);
    state.textContent = status;
    state.style.color = tone;
    balance.textContent = '玩家持币：' + number(gold) + ' G';
    const actual = gold === 0 ? Math.max(0, net) : net;
    netLabel.textContent = (actual >= 0.05 ? '+' : '') + rate(actual) + ' G/秒';
    sinkLabel.textContent = dynamic.checked ? '动态税费：+' + rate(extra) + ' G/秒' : '动态税费：已关闭';
  }

  function rect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function label(s, x, y, color = white, size = 13, align = 'center') {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function line(x, y, a, b, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  }
  function fade(y, bottom, topColor, bottomColor) {
    const gradient = ctx.createLinearGradient(0, y, 0, bottom);
    gradient.addColorStop(0, topColor);
    gradient.addColorStop(1, bottomColor);
    return gradient;
  }
  function coin(x, y, spin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.32 + 0.68 * Math.abs(Math.cos(spin)), 1);
    ctx.fillStyle = amber;
    ctx.strokeStyle = '#ed911d';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    line(-2, -3, 1, -3, '#fff8bd');
    line(0, -2, 0, 2, '#bd7118');
    ctx.restore();
  }
  function stream(x, start, end, speed) {
    if (speed <= 0) return;
    const count = Math.ceil(speed / 8);
    for (let i = 0; i < count; i++) {
      const t = (time * 1.55 + i / count + x * 0.13) % 1;
      coin(x + Math.sin(i * 7 + x) * (4 + t * 10), start + (end - start) * t * t, t * 8 + i);
    }
  }

  function reservoir() {
    const level = Math.max(102, 318 - gold * 0.24);
    const pulse = 0.5 + Math.sin(time * 6) * 0.5;
    label('金币水箱', 26, 30, white, 17, 'left');
    label('+' + inflow + ' G/s', 323, 30, green, 15, 'right');
    rect(43, 102, 262, 216, 15, '#081322', '#50627c');
    for (const [x, name] of [[110, '任务奖励'], [238, '首领掉落']]) {
      label(name, x, 55, green);
      rect(x - 30, 71, 39, 12, 5, '#127c67', green);
      rect(x - 8, 74, 16, 17, 4, '#1cad89');
      rect(x - 12, 87, 24, 6, 3, green);
      line(x - 16, 65, x - 16, 72, green);
      rect(x - 24, 64, 16, 4, 2, green);
      stream(x, 99, level, inflow / 2);
    }
    ctx.save();
    rect(44, 103, 260, 214, 14);
    ctx.clip();
    if (gold > 0) {
      ctx.beginPath();
      for (let x = 43; x <= 305; x++) {
        ctx.lineTo(x, level + Math.sin(x / 12 + time * 4) * 2 + Math.cos(x / 21 - time * 3) * 2);
      }
      ctx.lineTo(305, 320);
      ctx.lineTo(43, 320);
      ctx.closePath();
      ctx.fillStyle = fade(level, 320, '#ffc640cd', '#b96a141a');
      ctx.fill();
      ctx.strokeStyle = amber;
      ctx.stroke();
      ctx.clip();
      ctx.globalAlpha = 0.58;
      for (let i = 0; i < 75; i++) {
        coin(50 + i * 79 % 248, 315 - (i * 37 + time * 12) % 214, i + time);
      }
    }
    ctx.restore();
    ctx.setLineDash([6, 5]);
    rect(50, 174, 248, 72, 8, '#12df9a19', green);
    ctx.setLineDash([]);
    rect(92, 182, 164, 56, 10, '#091726ec');
    label(number(gold) + ' G', 174, 201, amber, 21);
    label('健康区间  300–600 G', 174, 224, green, 12);
    ctx.shadowColor = tone;
    ctx.shadowBlur = tone === red ? 12 + pulse * 17 : 10;
    ctx.lineWidth = 2;
    rect(43, 102, 262, 216, 15, null, tone);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    if (gold >= 900) {
      stream(29, 108, 314, 52);
      stream(319, 108, 314, 52);
    }
    rect(102, 119, 144, 31, 15, '#081322ee', tone);
    label((tone === red ? '▲  ' : '●  ') + status, 174, 135, tone, 15);
    const available = gold === 0 ? Math.min(base, inflow) : base;
    for (const [x, name, cost] of [[78, '修理', available], [174, '拍卖税', extra * 0.4], [270, '刷新', extra * 0.6]]) {
      const color = cost ? red : '#52617a';
      rect(x - 10, 318, 20, 15, 4, '#662e43', color);
      rect(x - 14, 328, 28, 6, 3, color);
      stream(x, 340, 361, cost);
      label(name, x, 375, grey);
      label('−' + rate(cost) + ' G/s', x, 395, color);
    }
  }

  function plot(key, title, color, top, reference) {
    const bottom = top + 104;
    const value = key === 'gold' ? gold : cpi;
    const ceiling = Math.max(reference * 1.5, value, ...history.map(p => p[key]));
    const unit = 10 ** Math.floor(Math.log10(ceiling)) / 2;
    const max = Math.ceil(ceiling * 1.08 / unit) * unit;
    const y = v => bottom - v / max * 104;
    label(title, 370, top - 23, color, 14, 'left');
    label(key === 'gold' ? number(value) + ' G' : value.toFixed(1), 694, top - 23, color, 18, 'right');
    for (let i = 0; i <= 4; i++) line(420 + i * 68, top, 420 + i * 68, bottom, '#25354a');
    for (const v of [0, reference, max]) {
      label(number(v), 413, y(v), grey, 11, 'right');
      ctx.setLineDash(v === reference ? [4, 4] : []);
      line(420, y(v), 692, y(v), v === reference ? '#65819e' : '#30435a');
    }
    ctx.setLineDash([]);
    ctx.beginPath();
    const left = p => 692 - (time - p.time) * 272 / 30;
    for (const p of history) ctx.lineTo(left(p), y(p[key]));
    ctx.lineTo(692, y(value));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.lineTo(692, bottom);
    ctx.lineTo(left(history[0]), bottom);
    ctx.fillStyle = fade(top, bottom, color + '55', color + '03');
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    rect(688, y(value) - 4, 8, 8, 4, color);
    ctx.shadowBlur = 0;
  }

  function draw() {
    rect(0, 0, 720, 420, 0, fade(0, 420, '#192940', '#0a1322'));
    rect(350, 10, 360, 400, 16, '#0b1627', '#31415a');
    label('经济走势', 370, 33, white, 17, 'left');
    label('最近 30 秒', 693, 33, grey, 12, 'right');
    plot('gold', '金币存量', amber, 88, 480);
    plot('cpi', '物价指数 CPI', '#71dafa', 253, 100);
    for (let i = 0; i <= 4; i++) label(i === 4 ? '现在' : '−' + (30 - i * 7.5) + 's', 420 + i * 68, 378, grey, 11);
    reservoir();
  }

  function configure() {
    inflow = +input.value;
    base = +output.value;
    inLabel.textContent = inflow + ' G/s';
    outLabel.textContent = base + ' G/s';
    presets.forEach(([button, a, b, dyn], i) => {
      const selected = inflow === a && base === b && dynamic.checked === dyn;
      button.classList.toggle(i === 1 ? 'active-good' : 'active-bad', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    diagnose();
    metrics();
    draw();
  }
  function reset() {
    time = 0;
    gold = 480;
    cpi = 100;
    history.length = 0;
    history.push({ time, gold, cpi });
    configure();
  }
  presets.forEach(([button, a, b, dyn]) => {
    button.addEventListener('click', () => {
      input.value = a;
      output.value = b;
      dynamic.checked = dyn;
      reset();
    });
  });
  byId('v115-reset').addEventListener('click', reset);
  input.addEventListener('input', configure);
  output.addEventListener('input', configure);
  dynamic.addEventListener('change', configure);

  let previous, frameId, visible = !('IntersectionObserver' in window);
  function frame(now) {
    const dt = previous == null ? 0 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    time += dt;
    gold = Math.max(0, gold + net * dt);
    // 简化物价模型：480 G 对应指数 100，价格滞后于货币变化。
    cpi += (100 * gold / 480 - cpi) * (1 - Math.exp(-dt / 3));
    diagnose();
    if (time - history[history.length - 1].time >= 0.15) {
      history.push({ time, gold, cpi });
      metrics();
    }
    while (history[0].time < time - 30) history.shift();
    draw();
    frameId = requestAnimationFrame(frame);
  }
  function syncPlayback() {
    cancelAnimationFrame(frameId);
    previous = null;
    if (visible && !document.hidden) frameId = requestAnimationFrame(frame);
  }
  reset();
  document.addEventListener('visibilitychange', syncPlayback);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(canvas);
  }
  syncPlayback();
})();
