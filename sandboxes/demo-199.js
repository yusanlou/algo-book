(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v199-canvas');
  if (!canvas) return;
  const dead = get('v199-mode-dead'), trap = get('v199-mode-trap');
  const fov = get('v199-fov'), sign = get('v199-sign');
  const wait = get('v199-slider-wait'), budget = get('v199-slider-budget');
  const waitLabel = get('v199-val-wait'), budgetLabel = get('v199-val-budget');
  const profitBox = get('v199-box-imp'), profit = get('v199-metric-imp');
  const extra = get('v199-metric-extra'), conversion = get('v199-metric-conv');
  const gaze = get('v199-metric-gaze');
  const c = canvas.getContext('2d'), ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * ratio);
  canvas.height = Math.round(420 * ratio);
  c.scale(canvas.width / 720, canvas.height / 420);
  canvas.style.touchAction = 'none';

  // Keep the authored 2.2 s default representable between half-second marks.
  wait.step = '0.1';
  wait.value = wait.defaultValue;
  const racks = [
    { name: '🍬 口香糖端架', price: 12, color: '#f9a8d4' },
    { name: '🍢 热气关东煮', price: 18, color: '#fdba74' },
    { name: '🥔 限量薯片塔', price: 15, color: '#fde68a' }
  ];
  const layouts = {
    dead: [[56, 43], [430, 44], [70, 165]],
    trap: [[392, 368], [288, 368], [186, 182]]
  };
  const route = [[134, 380], [134, 88], [340, 88], [340, 320], [340, 404]];
  const colors = ['#7dd3fc', '#c4b5fd', '#5eead4', '#fda4af'];
  const stages = ['进店客流', '视线扫中', '驻足心动', '冲动加购'];
  const people = [], pops = [];
  let mode, drag, elapsed, next, counts, revenue, seconds, paid, sales;
  let cones = true, lit = false;
  const percent = n => Math.round(n * 100) + '%';
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  function pressed(button, on) {
    button.classList.toggle('active-good', on);
    button.setAttribute('aria-pressed', String(on));
  }
  function metrics() {
    const cash = +budget.value;
    waitLabel.textContent = (+wait.value).toFixed(1) + ' 秒';
    budgetLabel.textContent = (cash < 35 ? '拮据' : cash < 60 ? '适中' : '充裕') + ' (¥' + cash + ')';
    // Illustrative gross margins: 20% on water, 50% on impulse items.
    const share = revenue / (paid * 1.2 + revenue || 1);
    profit.textContent = percent(share);
    profitBox.classList.toggle('good', share >= .4);
    extra.textContent = '人均多花：+¥' + (revenue / (paid || 1)).toFixed(1);
    conversion.textContent = percent(counts[3] / counts[0]) + ' 剁手';
    gaze.textContent = '展架平均凝视时长：' + (seconds / (counts[1] || 1)).toFixed(1) + 's';
  }
  function enter() {
    const id = counts[0]++;
    // Repeat the same evenly distributed mix of shoppers for each experiment.
    const u = (id * .618033989 + .32) % 1;
    people.push({
      x: 134 + (id * 7 % 19) - 9, y: 380, angle: -Math.PI / 2, target: 1, color: colors[id % 4],
      will: .06 + 1.4 * u + 7 * u * u, time: 0, stage: 0,
      urge: [0, 0, 0], bought: new Set(), cooldown: 0, spent: 0, ring: 0
    });
  }
  function reset(layout) {
    mode = layout;
    if (layouts[mode]) racks.forEach((r, i) => { [r.x, r.y] = layouts[mode][i]; });
    pressed(dead, mode === 'dead');
    pressed(trap, mode === 'trap');
    pressed(fov, cones);
    pressed(sign, lit);
    people.length = pops.length = 0;
    counts = [0, 0, 0, 0];
    elapsed = revenue = seconds = paid = sales = 0;
    next = 1.65;
    enter();
    metrics();
    render();
  }
  function advance(p, stage) {
    while (p.stage < stage) counts[++p.stage]++;
  }
  function view(boost) {
    return { radius: boost ? 124 : 90, half: (boost ? 72 : 50) * Math.PI / 180 };
  }
  function scan(p, dt) {
    let looking = false;
    p.cooldown -= dt;
    p.ring = 0;
    racks.forEach((r, i) => {
      if (p.bought.has(i)) return;
      const boost = lit && i === 1;
      const { radius, half } = view(boost);
      const dx = r.x - p.x, dy = r.y - p.y, d = Math.hypot(dx, dy);
      const dot = dx * Math.cos(p.angle) + dy * Math.sin(p.angle);
      if (d > radius || dot < d * Math.cos(half)) return;
      looking = true;
      advance(p, 1);
      const left = +budget.value - 3 - p.spent;
      if (left < r.price) return;
      p.urge[i] += dt * (boost ? 1.45 : 1) * Math.sqrt(left / 57 * 15 / r.price);
      const level = p.urge[i] / p.will;
      p.ring = Math.max(p.ring, Math.min(level, 1));
      if (level >= .48) advance(p, 2);
      if (level < 1 || p.cooldown > 0) return;
      advance(p, 3);
      p.spent += r.price;
      p.bought.add(i);
      p.cooldown = .8;
      pops.push({ x: p.x, y: p.y, text: '💡 剁手 +¥' + r.price + '!', life: 1.2 });
    });
    if (looking) seconds += dt;
  }
  function step(dt) {
    elapsed += dt;
    next -= dt;
    // Leave room for the queue on the return aisle, even at slow service speeds.
    if (next <= 0 && people.filter(p => p.target < 4).length < 7) {
      enter();
      next = 1.65;
    }
    let queue = 0;
    for (const p of people) {
      let [x, y] = route[p.target];
      if (p.target === 1) x = p.x;
      const inLine = p.target === 3;
      if (inLine) y -= 38 * queue++;
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > 0) {
        p.angle = Math.atan2(dy, dx);
        const fraction = Math.min(1, dt * (p.target === 4 ? 136 : 90) / d);
        p.x += dx * fraction;
        p.y += dy * fraction;
        if (fraction === 1 && !inLine) p.target++;
      } else if (inLine && y === 320) {
        p.time += dt;
      }
      if (p.target <= 3) scan(p, dt);
      if (inLine && p.time + 1e-9 >= +wait.value) {
        paid++;
        revenue += p.spent;
        sales += p.bought.size;
        p.target = 4;
      }
    }
    while (people[0]?.target === 5) people.shift();
    for (const pop of pops) pop.life -= dt;
    while (pops[0]?.life <= 0) pops.shift();
  }

  function box(x, y, w, h, fill, radius = 7) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  }
  function label(text, x, y, size = 12, color = '#e2e8f0', align = 'center') {
    c.font = '600 ' + size + 'px system-ui, sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(text, x, y);
  }
  function floor() {
    box(8, 8, 482, 404, '#1e3045', 14);
    c.fillStyle = '#35485d';
    for (let x = 24; x < 490; x += 24)
      for (let y = 24; y < 408; y += 24) c.fillRect(x, y, 1.5, 1.5);
    box(111, 65, 46, 338, '#2a4157');
    box(134, 65, 206, 46, '#2a4157');
    box(317, 65, 46, 338, '#2a4157');
    for (let i = 0; i < 6; i++) {
      label('↑', 134, 133 + i * 42, 17, '#68869e');
      label('↓', 340, 133 + i * 38, 17, '#68869e');
      label('›', 160 + i * 32, 86, 21, '#68869e');
    }
    box(108, 19, 161, 42, '#135675');
    label('💧 ¥3 矿泉水', 188, 37, 15);
    box(117, 53, 143, 3, '#67e8f9');
    box(203, 301, 105, 37, '#10675e');
    label('💰 收银台', 255, 319, 15);
    label('入口 ↑', 86, 384, 13, '#99f6e4');
    label('↓ 出口', 340, 397, 11);
    label('排 队 区', 409, 268, 12, '#94a3b8');
    for (const p of people) {
      if (!cones || p.target > 3) continue;
      for (const boost of lit ? [true, false] : [false]) {
        const { radius, half } = view(boost);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.arc(p.x, p.y, radius, p.angle - half, p.angle + half);
        c.closePath();
        c.fillStyle = boost ? '#fb923c18' : '#facc1538';
        c.fill();
        c.strokeStyle = boost ? '#fb923c50' : '#fde04790';
        c.stroke();
      }
    }
  }
  function rack(r) {
    const { x, y, color } = r;
    box(x - 48, y - 22, 96, 46, color);
    box(x - 46, y - 20, 92, 40, '#172438');
    label(r.name, x, y - 9, 12, color);
    label('⠿   +¥' + r.price, x, y + 10, 13);
    if (lit && r === racks[1]) {
      const sy = y < 54 || (y > 350 && y <= 378) ? y + 34 : y - 35;
      box(x - 44, sy - 10, 88, 20, '#fde047');
      label('🪧 半价吸睛灯箱', x, sy, 10, '#422006');
    }
  }
  function shopper(p) {
    const { x, y, angle } = p;
    box(x - 13, y - 13, 26, 26, p.color, 13);
    label(p.spent ? '🛍️' : p.target > 1 ? '💧' : '🙂', x, y, 16);
    box(x + 12 * Math.cos(angle) - 3, y + 12 * Math.sin(angle) - 3, 6, 6, '#fff', 3);
    if (p.ring || p.cooldown > 0) {
      c.beginPath();
      c.arc(x, y, 16, -Math.PI / 2, Math.PI * (2 * (p.cooldown > 0 ? 1 : p.ring) - .5));
      c.strokeStyle = p.cooldown > 0 ? '#4ade80' : '#facc15';
      c.lineWidth = 3;
      c.stroke();
      c.lineWidth = 1;
    }
    if (p.time && p.target === 3) label((+wait.value - p.time).toFixed(1) + 's', 401, 319, 14, '#fde68a');
  }
  function panel() {
    box(499, 8, 213, 404, '#182437', 14);
    label('加购转化漏斗', 605, 36, 18);
    label(({ dead: '背阴死角', trap: '黄金端架' })[mode] || '自由摆放', 605, 62, 13, '#fde68a');
    counts.forEach((n, i) => {
      const y = 93 + i * 54, rate = n / counts[0];
      label((i + 1) + '. ' + stages[i], 515, y, 13, colors[i], 'left');
      label(percent(rate), 695, y, 14, colors[i], 'right');
      box(515, y + 13, 180, 20, '#0f172a');
      if (n) box(605 - rate * 90, y + 13, rate * 180, 20, colors[i], 5);
      label(n + ' 人', 605, y + 23, 11, rate > .28 ? '#0f172a' : '#fff');
    });
    box(513, 309, 185, 88, '#0f172a');
    label('已结账 ' + paid + ' 人  ·  加购 ' + sales + ' 件', 605, 328);
    label('多收 ¥' + revenue, 605, 354, 19, '#6ee7b7');
    label('毛利率  水 20%  ·  零食 50%', 605, 381, 11, '#94a3b8');
  }
  function render() {
    c.fillStyle = '#0f172a';
    c.fillRect(0, 0, 720, 420);
    c.save();
    c.beginPath();
    c.rect(8, 8, 482, 404);
    c.clip();
    floor();
    racks.forEach(rack);
    people.forEach(shopper);
    for (const p of pops) {
      c.globalAlpha = Math.min(1, p.life * 3);
      label(p.text, p.x, p.y - 25 - (1.2 - p.life) * 23, 15, '#fff59d');
    }
    c.restore();
    panel();
  }

  dead.onclick = () => reset('dead');
  trap.onclick = () => reset('trap');
  sign.onclick = () => { lit = !lit; reset(mode); };
  fov.onclick = () => { cones = !cones; pressed(fov, cones); render(); };
  wait.oninput = budget.oninput = () => reset(mode);
  function pointer(e) {
    const b = canvas.getBoundingClientRect();
    return [(e.clientX - b.left) * 720 / b.width, (e.clientY - b.top) * 420 / b.height];
  }
  canvas.onpointerdown = e => {
    const [x, y] = pointer(e);
    const r = racks.find(r => Math.abs(x - r.x) <= 48 && Math.abs(y - r.y) <= 24);
    if (!r || drag) return;
    drag = { r, start: [r.x, r.y], dx: x - r.x, dy: y - r.y, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const [x, y] = pointer(e);
    drag.r.x = clamp(x - drag.dx, 56, 442);
    drag.r.y = clamp(y - drag.dy, 31, 388);
    render();
  };
  canvas.onlostpointercapture = () => {
    if (!drag) return;
    const { r, start } = drag;
    if (racks.some(other => other !== r && Math.abs(other.x - r.x) < 96 && Math.abs(other.y - r.y) < 46)) {
      [r.x, r.y] = start;
    }
    drag = null;
    canvas.style.cursor = 'grab';
    reset('custom');
  };
  let last, frame;
  function tick(now) {
    const dt = Math.min((now - (last ?? now)) / 1000, .1);
    last = now;
    if (!drag) {
      const before = elapsed;
      for (let t = dt; t > 0; t -= 1 / 60) step(Math.min(t, 1 / 60));
      if (Math.floor(before * 5) !== Math.floor(elapsed * 5)) metrics();
      render();
    }
    frame = requestAnimationFrame(tick);
  }
  reset('trap');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = undefined;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
