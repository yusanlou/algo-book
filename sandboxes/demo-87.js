(() => {
  'use strict';
  const id = name => document.getElementById('v87-' + name);
  const canvas = id('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const coyote = id('opt-coyote'), buffer = id('opt-buffer'), corner = id('opt-corner');
  const autoBtn = id('mode-auto'), playBtn = id('mode-play'), resetBtn = id('reset');
  const slider = id('ms'), value = id('val-ms');
  const count = id('metric-saves'), last = id('metric-last');
  const timer = id('metric-win'), mode = id('metric-mode');

  const W = 720, H = 420, step = 5, dt = step / 1000;
  const speed = 200, gravity = 1250, impulse = 520, half = 8, height = 24;
  const gold = '#ffda65', cyan = '#53f6ff', pink = '#ff83e5', mint = '#71ffba';
  const colors = [gold, cyan, pink], names = ['土狼时间', '输入缓冲', '顶角微调'];
  const assists = [coyote, buffer, corner];
  const blocks = [
    { x: 0, y: 310, w: 140, h: 110, color: gold },
    { x: 272, y: 310, w: 148, h: 110, color: cyan },
    { x: 420, y: 236, w: 178, h: 184, color: mint },
    { x: 570, y: 154, w: 150, h: 30, color: pink }
  ];
  const [cliff, pad, stair, goal] = blocks;
  const keys = new Set(), particles = [], effects = [];
  let auto = true, ms, saves = 0, tick = 0, jumpKey = false;
  let p, stage, results, pause, next, hint, hintTime;
  let visible = false, raf = 0, previous = null, lag = 0;

  function spawn(at = 0) {
    if (!at) results = ['', '', ''];
    stage = at;
    // After a failed demo, resume in the air above the pad or on the high step.
    const floor = [cliff, null, stair][at];
    p = {
      x: [34, 275, 460][at], y: floor ? floor.y : 245, vy: 0, floor,
      face: 1, moving: false, leftAt: -Infinity, pressed: -Infinity,
      edge: 0, stretch: 0, shift: 0, bonked: false
    };
    pause = 0;
    hintTime = 0;
    jumpKey = false;
    particles.length = effects.length = 0;
  }

  function show(text, duration = 750) {
    hint = text;
    hintTime = duration;
  }

  function burst(x, y, color, n, power = 1) {
    for (let i = 0; i < n; i++) {
      particles.push({
        x, y, vx: (Math.random() - .5) * 160 * power,
        vy: -(30 + Math.random() * 100) * power, color,
        life: 250 * power + Math.random() * 130, size: 2 + Math.random() * 3
      });
    }
  }

  function effect(type, x, y, color, text = '') {
    effects.push({ type, x, y, color, text, age: 0 });
  }

  function save(i, text, detail) {
    results[i] = '✓';
    count.textContent = String(++saves);
    last.textContent = '最近触发：' + names[i] + ' ' + detail;
    effect('badge', p.x, p.y - 62, colors[i], text);
    show(names[i] + '救场  ·  ' + detail);
  }

  function finish(text, delay, restart = 0) {
    pause = delay;
    next = restart;
    show(text, delay);
  }

  function jump() {
    p.leftAt = p.pressed = -Infinity;
    p.vy = -impulse;
    p.floor = null;
    p.stretch = 1;
    burst(p.x, p.y, '#d7ecff', 9);
  }

  const overlaps = (x, b) => x + half > b.x && x - half < b.x + b.w;
  const inside = (y, b) => y > b.y && y - height < b.y + b.h;
  const grace = () => coyote.checked && tick - p.leftAt <= ms;
  const queued = () => buffer.checked && tick - p.pressed <= ms;

  function press() {
    if (p.floor) jump();
    else if (grace()) {
      effect('ghost', p.edge, p.edgeY, gold);
      save(0, '🐺 COYOTE SAVED!', '晚按 ' + (tick - p.leftAt) + ' ms');
      jump();
    } else if (buffer.checked) {
      p.pressed = tick;
      show('已按跳跃  ·  等待落地');
    }
  }

  function correct(y) {
    if (!corner.checked) return false;
    for (let d = 1; d <= 8; d++) {
      for (const offset of [-d, d]) {
        const x = p.x + offset;
        if (x < half || x > W - half || blocks.some(b => overlaps(x, b) && inside(y, b))) continue;
        p.x = x;
        p.shift = -offset; // Ease only the drawing. The collision box is already clear.
        burst(p.x - Math.sign(offset) * half, y - height, pink, 15);
        save(2, '🧲 CORNER NUDGE!', (offset < 0 ? '左移 ' : '右移 ') + d + ' px');
        return true;
      }
    }
    return false;
  }

  function land(b) {
    p.floor = b;
    p.y = b.y;
    p.vy = 0;
    p.leftAt = -Infinity;
    p.stretch = -.9;
    burst(p.x, p.y, b.color, 10);
    if (p.bonked) {
      p.bonked = false;
      if (auto) return finish('顶到天花板，落回台阶', 800);
    }
    if (b === goal) {
      for (const color of [...colors, mint]) burst(p.x, p.y, color, 16, 2.3);
      effect('badge', 615, 88, mint, '★  GOAL!');
      return finish('抵达终点！  ★  ' + results.filter(r => r === '✓').length + ' / 3 次救场', 1450);
    }
    if (queued()) {
      effect('ring', p.x, p.y, cyan);
      save(1, '⏱️ BUFFER JUMP!', '早按 ' + (tick - p.pressed) + ' ms');
      jump();
    }
    if (b === stair) stage = 2;
  }

  // Same discrete gravity as the movement loop, Include the press frame plus 14 more steps (70 ms).
  function botJump() {
    if (stage === 0 && tick - p.leftAt === 60) {
      stage = 1;
      return true;
    }
    if (stage === 1 && !p.floor && p.vy > 0 && overlaps(p.x, pad)) {
      const future = n => p.y + p.vy * dt * n + gravity * dt * dt * n * (n + 1) / 2;
      return future(14) < pad.y && future(15) >= pad.y;
    }
    return stage === 2 && p.floor === stair && p.x === 556;
  }

  function move() {
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const dir = auto ? Number(!p.bonked) : Number(right) - Number(left);
    if (auto ? botJump() : jumpKey) press();
    jumpKey = false;
    if (dir) p.face = dir;
    let x = Math.max(half, Math.min(W - half, p.x + dir * speed * dt));
    for (const b of blocks) {
      if (!inside(p.y, b) || !overlaps(x, b)) continue;
      x = dir > 0 ? b.x - half : b.x + b.w + half;
      if (auto && b === stair && p.floor === pad) {
        results[1] = '×';
        return finish('早按 70 ms，没跳起来，撞墙了！', 950, 2);
      }
    }
    p.moving = x !== p.x;
    p.x = x;
    if (p.floor && !overlaps(x, p.floor)) {
      p.edge = dir > 0 ? p.floor.x + p.floor.w - half : p.floor.x + half;
      p.edgeY = p.y;
      p.leftAt = tick;
      p.floor = null;
    }
    if (p.floor) return;
    p.vy += gravity * dt;
    let y = p.y + p.vy * dt;
    for (const b of blocks) {
      if (!overlaps(p.x, b)) continue;
      if (p.y <= b.y && y >= b.y) return land(b);
      const bottom = b.y + b.h;
      if (p.y - height >= bottom && y - height < bottom && !correct(y)) {
        y = bottom + height;
        p.vy = 0;
        p.bonked = true;
        results[2] = '×';
        burst(p.x, bottom, '#ff866f', 9);
        show('撞到顶角！');
      }
    }
    p.y = y;
    if (y > H + height) {
      results[0] = '×';
      finish(auto ? '晚按 60 ms，掉进坑了！' : '掉进坑了，回到起点', 700, auto ? 1 : 0);
    }
  }

  function update() {
    tick += step;
    hintTime -= step;
    p.stretch *= .94;
    p.shift *= .85;
    for (let i = particles.length - 1; i >= 0; i--) {
      const a = particles[i];
      a.x += a.vx * dt;
      a.y += (a.vy += 420 * dt) * dt;
      if ((a.life -= step) <= 0) particles.splice(i, 1);
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      if ((effects[i].age += step) > 880) effects.splice(i, 1);
    }
    if (pause) {
      pause -= step;
      if (!pause) spawn(next);
    } else move();
  }

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function label(x, y, text, color, width, size = 14) {
    rect(x - width / 2, y - 13, width, 27, '#090e2cee');
    rect(x - width / 2, y + 13, width, 2, color);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.fillText(text, Math.round(x), Math.round(y), width - 8);
  }

  function arc(x, y, radius, color, fraction = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, Math.PI * (fraction * 2 - .5));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function sky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, '#101336');
    gradient.addColorStop(.65, '#494499');
    gradient.addColorStop(1, '#e273ac');
    rect(0, 0, W, H, gradient);
    for (let i = 1; i < 105; i++) {
      const x = (i * 317 - p.x * .025 + W) % W, y = i * i * 17 % 283;
      ctx.globalAlpha = .64 + .35 * Math.sin(tick / 500 + i);
      rect(x, y, 2, 2, '#e4faff');
      if (!(i % 9)) {
        rect(x - 2, y, 6, 1, '#fff');
        rect(x, y - 2, 1, 6, '#fff');
      }
    }
    ctx.globalAlpha = 1;
    const moon = 254 - p.x * .04;
    for (let y = -24; y <= 24; y += 2) {
      const r = Math.round(Math.sqrt(576 - y * y));
      rect(moon - r, 101 + y, 2 * r, 2, '#ffefc7');
    }
    for (let layer = 0; layer < 2; layer++) {
      for (let i = -1; i < 120; i++) {
        const x = i * 8 - p.x * (.08 + layer * .15);
        const y = 224 + layer * 61 + 42 * Math.sin(i * .17 + layer * 4) + 13 * Math.cos(i * .46);
        rect(x, y, 8, H - y, layer ? '#232456' : '#383574');
      }
    }
    for (let x = 140; x < 272; x += 12) {
      for (let i = 0; i < 5; i++) rect(x + 5 - i, 399 + i * 4, 2 + i * 2, 4, '#ff668d');
    }
  }

  function platform(b) {
    const { x, y, w, h, color } = b;
    rect(x, y, w, h, '#0c1230');
    for (let row = 0; row * 20 < h - 10; row++) {
      for (let col = 0; col * 28 < w - 2; col++) {
        const u = col * 28, v = row * 20;
        const width = Math.min(26, w - u - 3);
        rect(x + u + 2, y + v + 9, width, Math.min(18, h - v - 10),
          (row + col * 3) % 5 ? '#202451' : '#2b3062');
        rect(x + u + 2, y + v + 9, width, 2, '#404378');
      }
    }
    rect(x, y, w, 7, color);
    rect(x, y, w, 2, '#f1ffff');
    for (let i = 3; i < w - 5; i += 11) {
      rect(x + i, y + 6, 5, 1 + i % 5, color);
      if (i % 3 === 0) rect(x + i, y - 3, 2, 4, color);
    }
  }

  function runner(x, y, ghost = false) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    const s = ghost ? 0 : p.stretch;
    ctx.scale((ghost ? 1 : p.face) * (1 - s * .19), 1 + s * .18);
    const stride = ghost ? 0 : p.floor ? (p.moving && !pause ? Math.sin(tick / 48) * 4 : 0) : 3;
    const suit = ghost ? gold : '#fafaff', dark = ghost ? gold : '#171334';
    for (let i = 0; i < 7; i++) {
      rect(-8 - i * 3, -14 + Math.sin(tick / 95 - i * .7) * 3, 4, 5, ghost ? gold : '#ff426b');
    }
    rect(-6, -12, 12, 10, dark);
    rect(-5, -10, 9, 6, ghost ? gold : '#549dfb');
    rect(-6 - stride, -4, 6, 4, suit);
    rect(1 + stride, -4, 6, 4, suit);
    rect(-8, -24, 16, 12, dark);
    rect(-6, -24, 12, 2, suit);
    rect(-7, -22, 14, 9, suit);
    rect(-3, -21, 11, 7, dark);
    if (!ghost) {
      rect(0, -20, 2, 4, cyan);
      rect(5, -20, 2, 4, cyan);
    }
    rect(-8, -14, 15, 4, ghost ? gold : '#ff526d');
    ctx.restore();
  }

  function draw() {
    sky();
    blocks.forEach(platform);
    rect(677, 103, 3, 51, '#fff');
    for (let i = 0; i < 9; i++) rect(680, 104 + i * 2, 25 - i * 2, 2, gold);
    for (const a of particles) {
      ctx.globalAlpha = Math.min(1, a.life / 150);
      rect(a.x, a.y, a.size, a.size, a.color);
    }
    ctx.globalAlpha = 1;
    runner(p.x + p.shift, p.y);
    if (grace()) arc(p.x, p.y - 37, 7, gold, 1 - (tick - p.leftAt) / ms);
    if (queued()) arc(p.x, p.y - 12, 18, cyan, 1 - (tick - p.pressed) / ms);
    for (const e of effects) {
      ctx.globalAlpha = Math.min(1, (880 - e.age) / 320);
      if (e.type === 'ghost') {
        ctx.globalAlpha *= .65;
        runner(e.x, e.y, true);
      } else if (e.type === 'ring') arc(e.x, e.y, 6 + e.age * .06, cyan);
      else label(Math.max(94, Math.min(626, e.x)), Math.max(66, e.y - e.age / 28), e.text, e.color, 182);
    }
    ctx.globalAlpha = 1;
    names.forEach((name, i) => {
      const active = auto ? stage === i : (p.x < pad.x ? 0 : p.x < stair.x ? 1 : 2) === i;
      label(120 + i * 240, 24, (active ? '▶ ' : '') + '0' + (i + 1) + '  ' + name +
        (assists[i].checked ? '  ON ' : '  OFF ') + results[i], assists[i].checked ? colors[i] : '#ffa396', 218);
    });
    const tips = ['踏出悬崖 60 ms 后按跳跃', '落地前 70 ms 按跳跃', '起跳时擦到顶角 6 px'];
    label(360, 384, hintTime > 0 ? hint : auto ? tips[stage] : '← → / A D 移动   ·   空格 / ↑ / W 跳跃', '#f6f5ff', 334);
    const status = grace() ? '🐺 ' + (ms - tick + p.leftAt) + ' ms' :
      queued() ? '⏱️ ' + (ms - tick + p.pressed) + ' ms' : p.floor ? '地面就绪' : '空中';
    if (timer.textContent !== status) timer.textContent = status;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }

  function clearInput() {
    keys.clear();
    jumpKey = false;
  }

  function reset(isAuto) {
    auto = isAuto;
    clearInput();
    autoBtn.classList.toggle('active-good', auto);
    playBtn.classList.toggle('active-good', !auto);
    mode.textContent = auto ? '模式：自动演示' : '模式：亲自玩';
    spawn();
    draw();
    if (!auto) canvas.focus({ preventScroll: true });
  }

  function setWindow() {
    ms = Number(slider.value);
    value.textContent = ms + ' ms';
    for (const input of [coyote, buffer]) {
      const node = input.nextSibling;
      if (node && node.nodeType === 3) node.nodeValue = node.nodeValue.replace(/\d+ms/, ms + 'ms');
    }
  }

  slider.addEventListener('input', setWindow);
  autoBtn.onclick = () => reset(true);
  playBtn.onclick = () => reset(false);
  resetBtn.onclick = () => reset(auto);
  canvas.onclick = () => canvas.focus({ preventScroll: true });
  buffer.onchange = () => { p.pressed = -Infinity; };
  const jumps = ['Space', 'ArrowUp', 'KeyW'];
  window.addEventListener('keydown', e => {
    if (!visible || e.metaKey || e.ctrlKey || (auto && document.activeElement !== canvas)) return;
    if (![...jumps, 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyA', 'KeyD'].includes(e.code)) return;
    e.preventDefault();
    if (auto || e.repeat || pause) return;
    keys.add(e.code);
    if (jumps.includes(e.code)) jumpKey = true;
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', clearInput);
  window.addEventListener('resize', resize);

  function frame(now) {
    lag += previous === null ? 0 : Math.min(100, now - previous);
    previous = now;
    while (lag >= step) {
      update();
      lag -= step;
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (visible && !document.hidden) {
      if (!raf) raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
      raf = lag = 0;
      previous = null;
      clearInput();
    }
  }

  setWindow();
  reset(true);
  resize();
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
})();
