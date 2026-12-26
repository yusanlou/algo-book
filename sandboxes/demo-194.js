(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v194-canvas');
  if (!canvas) return;
  const rush = get('v194-rush'), auto = get('v194-auto'), upgrade = get('v194-upgrade');
  const reset = get('v194-reset'), slider = get('v194-slider-arrival'), level = get('v194-val-arrival');
  const cashBox = get('v194-box-cash'), angerBox = get('v194-box-anger');
  const revenue = get('v194-metric-cash'), streak = get('v194-metric-combo');
  const losses = get('v194-metric-burn'), neck = get('v194-metric-neck');
  const c = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  c.scale(canvas.width / 720, canvas.height / 420);

  const PREP = 0.8, COOK = 2.6, WINDOW = 2.2, WRAP = 0.4;
  const gold = '#ffbd46', mint = '#42edaf', red = '#ff646c', white = '#fff6df';
  const ink = '#101b2c', slate = '#263952', muted = '#a7bbd2';
  const slots = [80, 220, 360, 500, 640];
  const faces = ['😋', '🤠', '🤓', '😎', '🥳', '😊'];
  const nextArrival = () => -Math.log(Math.max(Number.EPSILON, Math.random()));
  const empty = () => ({state: 'empty', start: 0});
  let time, hazard, guests, effects, grills, raw, cooked, cutting, wrapping;
  let cash, combo, burnt, angry, peak, chef, dual, frame, last;
  const multiplier = () => 1 + Math.min(5, Math.max(0, combo - 1)) * 0.2;
  const guestX = guest => slots[guest.seat];
  const phase = () => time % 35;
  function rate() {
    const wave = phase() < 25 ? Math.sin(Math.PI * phase() / 25) : 0;
    const base = [0, 0.11, 0.19, 0.28, 0.38, 0.46][slider.value];
    return base * (0.8 + 0.55 * wave) + (peak ? 0.13 + 0.14 * wave : 0);
  }
  function arrive() {
    const seat = slots.findIndex((_, i) => !guests.some(g => g.seat === i));
    if (seat < 0) return;
    const patience = 10 + Math.random() * 6;
    guests.push({seat, patience, end: time + patience, face: faces[Math.floor(Math.random() * faces.length)]});
  }
  function pop(x, y, text, color, coins = false) {
    effects.push({x, y, text, color, coins, start: time});
  }
  function cut() {
    if (!cutting && raw < 5) cutting = time + PREP;
  }
  function grill(g) {
    if (g.state === 'golden') {
      cooked++;
      pop(360, 285, '完美出锅 +1', mint);
    } else if (g.state === 'empty') {
      if (!raw) return pop(360, 285, '先切肉！', gold);
      raw--;
      g.start = time;
      g.state = 'cooking';
      return;
    } else if (g.state === 'cooking') return;
    g.state = 'empty';
  }
  function wrap() {
    if (wrapping) return;
    if (!cooked || !guests.length) return pop(594, 285, cooked ? '等待客人' : '先收熟肉！', gold);
    cooked--;
    wrapping = time + WRAP;
  }
  function serve() {
    wrapping = 0;
    if (!guests.length) { cooked++; return; }
    const urgent = guests.reduce((a, b) => a.end <= b.end ? a : b);
    guests.splice(guests.indexOf(urgent), 1);
    combo++;
    cash += Math.round(25 * multiplier());
    pop(guestX(urgent), 130, '+¥25 ×' + multiplier().toFixed(1), gold, true);
  }
  function assist() {
    if (raw < 3) cut();
    for (const g of grills) {
      if (g.state === 'golden' || g.state === 'burnt') grill(g);
    }
    if (cooked && guests.length) wrap();
    // Keep a small reserve, without stockpiling through quiet periods.
    let need = Math.max(2, guests.length) - cooked - grills.filter(g => g.state === 'cooking').length;
    for (const g of grills.slice(0, dual ? 2 : 1)) {
      if (g.state === 'empty' && raw && need > 0) { grill(g); need--; }
    }
  }
  function step(dt) {
    time += dt;
    // Integrate the varying Poisson rate so slider changes apply immediately.
    hazard -= rate() * dt;
    while (hazard <= 0) { arrive(); hazard += nextArrival(); }
    guests = guests.filter(g => {
      if (time < g.end) return true;
      angry++;
      combo = 0;
      pop(guestX(g), 145, '😡 不等了！', red);
      return false;
    });
    if (cutting && time >= cutting) { raw++; cutting = 0; }
    if (wrapping && time >= wrapping) serve();
    for (const g of grills) {
      const age = time - g.start;
      if (g.state === 'cooking' && age >= COOK) g.state = 'golden';
      if (g.state === 'golden' && age >= COOK + WINDOW) {
        g.state = 'burnt';
        burnt++;
        pop(360, 285, '糊锅了！', red);
      }
    }
    if (chef) assist();
    if (!dual && grills[1]?.state === 'empty') grills.pop();
    effects = effects.filter(e => time - e.start < 1);
  }
  function bottleneck() {
    if (grills.some(g => g.state === 'burnt')) return '清理焦炭';
    if (grills.some(g => g.state === 'golden')) return '趁热出锅';
    if (!guests.length) return '等待客人';
    if (cooked || wrapping) return '🌯 卷饼出餐';
    if (!raw && grills.some(g => g.state === 'empty')) return '🔪 切肉备料';
    if (dual && guests.length <= 2) return '双炉运转顺畅';
    return dual ? '🔥 双炉赶单中' : '🔥 单炉煎烤';
  }
  function setText(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function metrics() {
    setText(revenue, '¥' + cash);
    setText(streak, '准点好评连击：' + combo + ' 连 ×' + multiplier().toFixed(1));
    setText(losses, burnt + ' 糊 / ' + angry + ' 怒');
    setText(neck, '当前瓶颈工位：' + bottleneck());
    cashBox.classList.toggle('good', combo > 0);
    angerBox.classList.toggle('bad', burnt + angry > 0);
  }

  function box(x, y, w, h, color, radius = 8) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  }
  function label(text, x, y, size = 14, color = white) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + size + 'px system-ui, sans-serif';
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function bar(x, y, w, fraction, color) {
    box(x, y, w, 8, ink, 4);
    if (fraction > 0) box(x, y, w * Math.min(1, fraction), 8, color, 4);
  }
  function counter() {
    box(0, 0, 720, 420, ink, 0);
    for (let i = 0; i < 24; i++) {
      box(i * 30, -10, 30, 37, i % 2 ? '#e86c40' : gold, 10);
      box(i * 30 + 12, 24, 6, 6, white, 3);
    }
    label('★  街头沙威玛  ★', 100, 49, 17, gold);
    label((peak ? '午市高峰' : '今日客流') + '  ·  ' + Math.round(rate() * 60) + ' 人/分', 360, 49);
    label(chef ? '🤖 大厨值班' : '👋 亲手料理', 624, 49, 15, mint);
    slots.forEach((x, i) => {
      box(x - 62, 68, 124, 116, '#1b2b40', 14);
      const g = guests.find(g => g.seat === i);
      if (!g) return label('空位 0' + (i + 1), x, 126, 14, '#69809c');
      const left = g.end - time, p = left / g.patience;
      const color = p > 0.5 ? mint : p > 0.22 ? gold : red;
      box(x - 48, 74, 96, 27, white, 12);
      box(x - 6, 96, 12, 9, white, 4);
      label('🌯 × 1', x, 88, 16, ink);
      label(p < 0.22 ? '😡' : p < 0.5 ? '😟' : g.face, x, 130 + 2 * Math.sin(time * 4 + i), 41);
      if (p < 0.22) c.globalAlpha = 0.7 + 0.3 * Math.sin(time * 12);
      bar(x - 52, 162, 74, p, color);
      label(Math.ceil(left) + 's', x + 40, 166, 12, color);
      c.globalAlpha = 1;
    });
    box(0, 189, 720, 32, '#89452a', 0);
    box(0, 189, 720, 4, gold, 0);
    label('等餐 ' + guests.length + ' / 5', 90, 207);
    label('切肉  →  煎烤  →  绿灯出锅  →  卷饼', 360, 207, 14);
    label('¥' + cash + '  ·  ' + combo + ' 连', 625, 207, 15, gold);
  }
  function card(x, title, color) {
    box(x - 111, 232, 222, 176, color, 16);
    box(x - 109, 234, 218, 172, slate, 14);
    label(title, x, 257, 18);
  }
  function tray(x, stock, icon, end, duration, action, busy, color) {
    box(x - 95, 278, 190, 54, ink, 12);
    label(icon, x - 50, 305, 32);
    label(stock, x + 30, 305, 17, color);
    bar(x - 93, 341, 186, end ? 1 - (end - time) / duration : 0, color);
    box(x - 95, 360, 190, 34, color, 10);
    label(end ? busy + ' ' + (end - time).toFixed(1) + 's' : action, x, 377, 15, ink);
  }
  function burner(g, i) {
    const w = grills.length === 1 ? 198 : 96, x = grills.length === 1 ? 360 : 309 + i * 102;
    const age = time - g.start, ready = g.state === 'golden', black = g.state === 'burnt';
    const cooking = g.state === 'cooking', color = ready ? mint : black ? red : gold;
    if (ready) { c.shadowBlur = 12 + 6 * Math.sin(time * 9); c.shadowColor = mint; }
    box(x - w / 2, 278, w, 116, ready ? '#095542' : ink, 12);
    c.shadowBlur = 0;
    for (let j = -2; j <= 2; j++) box(x + j * 15 - 2, 286, 4, 38, '#34445a', 2);
    label(black ? '⚫' : ready ? '🥩' : cooking ? '🔥' : '＋', x, 305, 30, muted);
    if (black) {
      for (let j = 0; j < 3; j++) {
        const f = (time * 1.4 + j / 3) % 1;
        c.globalAlpha = 1 - f;
        box(x + Math.sin(f * 7) * 9 - 6, 298 - f * 34, 14, 14, muted, 7);
      }
      c.globalAlpha = 1;
    }
    const left = ready ? COOK + WINDOW - age : COOK - age;
    label(black ? '黑炭 BURNT' : ready || cooking ? left.toFixed(1) + 's' : '空炉', x, 335, 13, color);
    bar(x - w / 2 + 7, 346, w - 14, ready ? left / WINDOW : cooking ? age / COOK : 0, color);
    box(x - w / 2 + 5, 362, w - 10, 27, color);
    label(black ? '刮净' : ready ? '黄金出锅！' : cooking ? '煎烤中' : '下肉 2.6s', x, 376, 14, ink);
  }
  function draw() {
    counter();
    card(126, '🔪 切肉备料台', '#ff987c');
    tray(126, '生肉 × ' + raw, '🥩', cutting, PREP, raw === 5 ? '肉盘已满' : '切肉 0.8s', '切肉中', '#ff987c');
    card(360, '🔥 铁板煎烤炉', gold);
    grills.forEach(burner);
    card(594, '🌯 卷饼出餐台', mint);
    tray(594, '熟肉 × ' + cooked, '🌯', wrapping, WRAP, '卷饼出餐 0.4s', '打包中', mint);
    for (const e of effects) {
      const t = time - e.start;
      c.globalAlpha = Math.min(1, 3 * (1 - t));
      box(e.x - 61, e.y - 15 - t * 54, 122, 30, ink);
      label(e.text, e.x, e.y - t * 54, 16, e.color);
      if (e.coins) for (let j = -2; j <= 2; j++) {
        label('🪙', e.x + j * t * 35, e.y + 28 - (85 + j * 8) * Math.sin(t * Math.PI), 18);
      }
      c.globalAlpha = 1;
    }
    metrics();
  }

  canvas.addEventListener('click', event => {
    const r = canvas.getBoundingClientRect();
    const x = (event.clientX - r.left) * 720 / r.width, y = (event.clientY - r.top) * 420 / r.height;
    if (y < 232 || y > 408) return;
    if (Math.abs(x - 126) <= 111) cut();
    if (Math.abs(x - 360) <= 111) grill(grills[grills.length === 2 && x >= 360 ? 1 : 0]);
    if (Math.abs(x - 594) <= 111) wrap();
    draw();
  });
  const titles = [rush, auto, upgrade].map(b => b.textContent);
  function controls() {
    [rush, auto, upgrade].forEach((b, i) => {
      const on = [peak, chef, dual][i];
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('active-good', on);
      b.textContent = on ? ['🔔 结束午市高峰', '🤖 大厨值班中 · 切回手动', '⚡ 双炉已开 · 切回单炉'][i] : titles[i];
    });
    level.textContent = ['', '零星客人', '悠闲早市', '正常午市', '排队热卖', '人潮汹涌'][slider.value];
    draw();
  }
  rush.onclick = () => { peak = !peak; controls(); };
  auto.onclick = () => { chef = !chef; controls(); };
  upgrade.onclick = () => {
    dual = !dual;
    if (dual && grills.length === 1) grills.push(empty());
    // Finish any active second pan before retiring it.
    if (!dual && grills[1]?.state === 'empty') grills.pop();
    if (chef) assist();
    controls();
  };
  slider.oninput = controls;
  reset.onclick = () => {
    time = raw = cooked = cutting = wrapping = cash = combo = angry = burnt = 0;
    peak = chef = dual = false;
    slider.value = '3';
    guests = [];
    effects = [];
    grills = [empty()];
    hazard = nextArrival();
    last = null;
    arrive();
    arrive();
    controls();
  };
  function tick(now) {
    let dt = last === null ? 0 : Math.min(0.25, (now - last) / 1000);
    last = now;
    while (dt > 0) {
      const slice = Math.min(dt, 1 / 60);
      step(slice);
      dt -= slice;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function run(visible) {
    cancelAnimationFrame(frame);
    last = null;
    if (visible) frame = requestAnimationFrame(tick);
  }
  reset.onclick();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => run(entries[entries.length - 1].isIntersecting)).observe(canvas);
  } else run(true);
})();
