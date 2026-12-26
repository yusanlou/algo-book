(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v200-canvas');
  if (!canvas) return;
  const buttons = {
    solve: get('v200-solve'), naive: get('v200-naive'), tick: get('v200-tick')
  };
  const news = get('v200-news'), fuel = get('v200-slider-fuel'), cap = get('v200-slider-cap');
  const fuelLabel = get('v200-val-fuel'), capLabel = get('v200-val-cap');
  const box = get('v200-box-gold'), gold = get('v200-metric-gold');
  const error = get('v200-metric-err'), steps = get('v200-metric-steps');
  const timing = get('v200-metric-ms');
  const c = canvas.getContext('2d'), ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * ratio);
  canvas.height = Math.round(420 * ratio);
  c.scale(canvas.width / 720, canvas.height / 420);

  const H = 3600, end = 10 * H, ore = 6.5 * H, naive = 1200 * end / H;
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  function clock(t) {
    const s = Math.round(t) + 22 * H;
    const parts = [Math.floor(s / H) % 24, Math.floor(s / 60) % 60];
    if (s % 60) parts.push(s % 60);
    return parts.map(v => String(v).padStart(2, '0')).join(':');
  }

  // Store 1/3600 gold units so a single second always adds an integer.
  function solve(coal, capacity) {
    const segments = [], limit = capacity * H;
    let t = 0, units = 0;
    // Coal has priority. If it lasts past 04:30, skip the bellows phase.
    for (const [until, rate] of [[coal, 1200], [ore, 680], [end, 320]]) {
      if (until <= t) continue;
      const full = limit - units <= (until - t) * rate;
      const stop = full ? t + (limit - units) / rate : until;
      const next = full ? limit : units + (stop - t) * rate;
      segments.push({ start: t, stop, rate, from: units / H, to: next / H });
      units = next;
      t = stop;
      if (full) break;
    }
    return { segments, total: units / H, filled: units === limit ? t : Infinity };
  }

  let mode = 'solve', paper = false, visible = true, frame = 0, last;
  let coal, capacity, result, events, elapsed, seconds, balance, reference;
  function updateModel() {
    coal = Number(fuel.value) * H;
    capacity = Number(cap.value);
    fuelLabel.textContent = (coal / H).toFixed(1) + ' 小时';
    capLabel.textContent = fmt(capacity) + ' 金';
    reference = undefined;
    select(mode);
  }

  function select(key) {
    mode = key;
    cancelAnimationFrame(frame);
    last = undefined;
    seconds = balance = 0;
    const start = performance.now();
    result = solve(coal, capacity);
    elapsed = performance.now() - start;
    const { filled } = result;
    events = [
      { name: '⚡ t₁ 煤炭耗尽', t: coal, color: '#ffba76',
        story: coal < ore ? '炉火熄灭，橘猫学徒踩风箱顶上。' : '煤炭烧光，橘猫扒出一筐废铁。' },
      { name: '⛏️ t₂ 富矿枯竭', t: ore, color: '#b5acff',
        story: coal > ore ? '富矿挖完了，余煤还够锻完这批货。' : '富矿见底，矮人师傅改炼废铁。' },
      { name: '📦 t₃ 仓库满仓', t: filled, color: '#8ee4be',
        story: '最后一箱入库，师徒俩收工打盹。' }
    ];
    for (const [id, button] of Object.entries(buttons)) {
      button.classList.toggle('active-good', id === key && key === 'solve');
      button.classList.toggle('active-bad', id === key && key !== 'solve');
      button.setAttribute('aria-pressed', String(id === key));
    }
    box.classList.toggle('good', key !== 'naive');
    box.classList.toggle('bad', key === 'naive');
    gold.textContent = fmt(result.total) + ' 金';
    error.textContent = '直接乘得 12,000 金，多算 ' + fmt(naive - result.total) +
      ' 金 (+' + ((naive / result.total - 1) * 100).toFixed(1) + '%)';
    render();
    resume();
  }

  // Only the replay runs the slow loop. Pace it over six visible seconds.
  function tick(now) {
    const count = Math.max(1, Math.round(Math.min(80, now - (last ?? now)) * 6));
    last = now;
    const target = Math.min(end, seconds + count);
    for (; seconds < target; seconds++) {
      const rate = seconds < coal ? 1200 : seconds < ore ? 680 : 320;
      balance = Math.min(capacity * H, balance + rate);
    }
    if (seconds === end) reference = balance / H;
    render();
    resume();
  }
  function resume() {
    if (visible && !paper && mode === 'tick' && seconds < end) frame = requestAnimationFrame(tick);
  }

  const white = '#f3f6ff', muted = '#b9c8df', mint = '#79e6d2';
  const amber = '#ffda80', red = '#ff8086', ink = '#17253c';
  const X = t => 68 + 590 * t / end;
  const R = rate => 158 - rate * 72 / 1200;
  function text(str, x, y, color = white, size = 12, align = 'left', weight = 500) {
    c.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y);
  }
  function panel(x, y, w, h, color, radius = 8) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  }
  function line(x, y, u, v, color, width = 1, dash = []) {
    c.beginPath();
    c.setLineDash(dash);
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
    c.setLineDash([]);
  }
  function dot(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }

  function sky() {
    const sky = c.createLinearGradient(0, 0, 720, 90);
    sky.addColorStop(0, '#17233f');
    sky.addColorStop(.66, '#40466c');
    sky.addColorStop(1, '#ac6961');
    panel(0, 0, 720, 420, sky, 0);
    for (let i = 0; i < 25; i++) dot(15 + i * 19, 4 + i * 31 % 43, .8, '#ffffff75');
    dot(29, 24, 12, '#fff2bc');
    dot(34, 20, 11, '#1a2745');
    dot(683, 45, 23, '#ffcb87');
    text('22:00  关灯睡觉', 53, 25, white, 14, 'left', 700);
    text('🐈  矮人铁匠铺 · 一夜十小时', 360, 25, white, 16, 'center', 700);
    text('08:00  早安醒来', 641, 25, white, 14, 'right', 700);
    panel(0, 49, 720, 371, '#111d31', 0);
  }

  function charts() {
    const { segments, filled, total } = result;
    const max = Math.max(capacity, mode === 'naive' ? naive : 0);
    const G = n => 284 - 83 * n / max;
    text('瞬时产速  ·  金 / 小时', 19, 66, mint, 13, 'left', 700);
    text('每段的面积 = 产速 × 持续时间', 658, 66, muted, 12, 'right');
    for (let h = 0; h <= 10; h++) {
      const x = X(h * H);
      line(x, 82, x, 284, '#ffffff12');
      text(clock(h * H), x, 298, muted, 11, 'center');
    }
    for (const n of [0, 320, 680, 1200]) {
      line(68, R(n), 658, R(n), '#ffffff1c');
      text(fmt(n), 58, R(n), muted, 11, 'right');
    }
    text('累计收益  ·  金', 19, 180, amber, 13, 'left', 700);
    if (mode === 'naive') text('错误估算  1,200 × 10 = 12,000 金', 658, 180, red, 13, 'right');
    else text('仓库上限  ' + fmt(capacity) + ' 金', 658, 180, muted, 12, 'right');
    line(68, 284, 658, 284, '#ffffff38');
    text('0', 58, 284, muted, 11, 'right');
    line(68, G(capacity), 658, G(capacity), '#b7c9de90', 1, [4, 4]);
    text(fmt(capacity), 58, G(capacity), muted, 11, 'right');
    let previous = 1200;
    for (const s of segments) {
      const a = X(s.start), b = X(s.stop), y = R(s.rate);
      panel(a, y, b - a, 158 - y, '#64e3c326', 0);
      line(a, R(previous), a, y, mint, 2.5);
      line(a, y, b, y, mint, 2.5);
      if (b - a > 72) text('+' + fmt(s.to - s.from) + ' 金', (a + b) / 2, (158 + y) / 2, white, 12, 'center');
      line(a, G(s.from), b, G(s.to), amber, 3);
      previous = s.rate;
    }
    if (filled <= end) {
      line(X(filled), R(previous), X(filled), 158, mint, 2.5);
      line(X(filled), 158, 658, 158, mint, 2.5);
      line(X(filled), G(total), 658, G(total), amber, 3);
    }
    if (mode === 'naive') line(68, 284, 658, G(naive), red, 2.5, [7, 4]);
    text(fmt(total), 711, G(total), amber, 12, 'right', 700);

    events.forEach(({ name, t, color }, i) => {
      const active = t <= Math.min(end, filled);
      const left = 15 + 232 * i;
      panel(left, 314, 226, 34, '#21314a');
      text(name, left + 10, 331, active ? color : muted, 13);
      text(active ? clock(t) : i === 2 ? '尚未满仓' : '已停工', left + 215, 331, white, 12, 'right');
      if (!active) return;
      const x = X(t), s = segments.find(seg => seg.stop >= t);
      const y = G(s.from + (t - s.start) * s.rate / H);
      line(x, 80, x, 284, color + '99', 1, [3, 4]);
      dot(x, y, 4, color);
      const pinY = [88, 115, 143][i];
      dot(x, pinY, 11, color);
      text(['t₁', 't₂', 't₃'][i], x, pinY, ink, 13, 'center', 800);
    });
    if (mode === 'tick') line(X(seconds), 80, X(seconds), 284, white, 2);
  }

  function progress() {
    const slow = mode === 'tick', bug = mode === 'naive';
    const count = result.segments.length;
    const diff = reference === undefined ? '点逐秒回放可核对' :
      '与逐秒结果相差 ' + Math.abs(reference - result.total).toFixed(2) + ' 金';
    steps.textContent = slow ? fmt(seconds) + ' 步' : bug ? '1 次乘法' : count + ' 次跳算';
    timing.textContent = slow ? (seconds === end ? '回放完成 · ' + diff : '慢放演示 · 共 36,000 步') :
      bug ? '忽略降速和仓库上限' : '实测 ' + elapsed.toFixed(3) + ' ms · 示例 0.05 ms';
    const color = slow ? mint : bug ? red : amber;
    const label = slow ? '🐢 逐秒回放   ' + fmt(seconds) + ' / 36,000 步' :
      bug ? '直接相乘   12,000 金' : '⚡ 分段跳算   ' + count + ' 步';
    text(label, 19, 372, color, 14, 'left', 700);
    text(bug ? '凭空多出 ' + fmt(naive - result.total) + ' 金' :
      slow && seconds < end ? clock(seconds) + '  已入库 ' + fmt(balance / H) + ' 金' : diff,
      700, 372, white, 13, 'right');
    panel(19, 392, 682, 9, '#33435f');
    if (slow || bug) {
      if (bug || seconds) panel(19, 392, bug ? 682 : 682 * seconds / end, 9, color);
    } else {
      result.segments.forEach((s, i) => panel(19 + i * 682 / count, 392, 682 / count - 3, 9, color));
    }
  }

  function newspaper() {
    const brown = '#603e2d';
    panel(0, 0, 720, 420, '#08101fba', 0);
    panel(92, 35, 536, 355, '#b78553', 15);
    panel(92, 29, 536, 355, '#fff0cc', 15);
    text('☀  铁 匠 铺 日 报    /    夜 班 特 刊  ☀', 360, 56, '#9e5e36', 13, 'center');
    text('《早安！小店晨间号外》', 360, 91, brown, 26, 'center', 800);
    line(119, 117, 601, 117, brown, 2);
    const rows = [{ t: 0, story: '矮人师傅添满煤，橘猫守在炉边。' },
      ...events.filter(e => e.t <= Math.min(end, result.filled)).sort((a, b) => a.t - b.t),
      { t: end, story: '面包烤好了，窗台上还留着一串小爪印。' }];
    rows.forEach(({ t, story }, i) => {
      text(clock(t), 124, 142 + i * 33, '#a45429', 14, 'left', 700);
      text(story, 211, 142 + i * 33, brown, 15);
    });
    line(119, 297, 601, 297, '#c59660');
    text('🐾  今晨入账  ' + fmt(result.total) + ' 金', 360, 326, brown, 21, 'center', 800);
    text('点击报纸收起', 360, 362, '#8b603e', 12, 'center');
  }

  function render() {
    sky();
    charts();
    progress();
    if (paper) newspaper();
  }
  function togglePaper() {
    paper = !paper;
    news.setAttribute('aria-pressed', String(paper));
    cancelAnimationFrame(frame);
    last = undefined;
    render();
    resume();
  }
  for (const [key, button] of Object.entries(buttons)) {
    button.addEventListener('click', () => {
      if (paper) togglePaper();
      select(key);
    });
  }
  news.addEventListener('click', togglePaper);
  canvas.addEventListener('click', () => { if (paper) togglePaper(); });
  fuel.addEventListener('input', updateModel);
  cap.addEventListener('input', updateModel);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      last = undefined;
      resume();
    }).observe(canvas);
  }
  updateModel();
})();
