(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v60-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const rewind = byId('v60-rewind'), summon = byId('v60-ghost');
  const auto = byId('v60-auto'), reset = byId('v60-reset');
  const speed = byId('v60-spd'), value = byId('v60-val-spd');
  const box = byId('v60-box-time'), state = byId('v60-metric-state');
  const frames = byId('v60-metric-frame'), memory = byId('v60-metric-mem');
  const count = byId('v60-metric-ghosts');
  const W = 720, H = 420, capacity = 600, stride = 6;
  const history = new Float32Array(capacity * stride);
  const keys = new Set();
  const directions = { ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2,
    ArrowUp: 4, KeyW: 4, ArrowDown: 8, KeyS: 8 };
  const stars = [[119, 227], [167, 159], [203, 288], [327, 288], [450, 288], [587, 288]];
  const plate = [205, 105], goal = [650, 288], gate = 530;
  const cyan = '#50faff', gold = '#ffd45e', purple = '#bf87ff', pink = '#ff508f';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const near = (p, [x, y], r) => Math.hypot(p.x - x, p.y - y) <= r;
  const pressed = p => near(p, plate, 29);
  const player = {};
  let ghosts = [], frame, size, automatic = true, wait, celebration, demoBack;
  let toggle, held, fraction, clock = 0, aperture = 0;
  const reversing = () => toggle || held || demoBack;
  const slot = t => (t % capacity) * stride;
  const position = (data, i) => ({ x: data[i], y: data[i + 1] });
  // Every loop starts all echoes together. Their last pose keeps the plate down.
  const echo = (track, t = frame) => position(track, clamp(t, 0, track.length / 2 - 1) * 2);
  const open = () => pressed(player) || ghosts.some(track => pressed(echo(track)));

  function start(clear) {
    if (clear) ghosts = [];
    Object.assign(player, { x: 76, y: 288, vx: 0, vy: 0, starMask: 0 });
    frame = size = wait = celebration = fraction = aperture = 0;
    toggle = held = demoBack = false;
    keys.clear();
  }

  function createGhost() {
    if (!size) return;
    const track = new Float32Array((size + 1) * 2);
    for (let n = 0; n < size; n++) {
      const i = slot(frame - size + n);
      track[2 * n] = history[i];
      track[2 * n + 1] = history[i + 1];
    }
    track.set([player.x, player.y], size * 2);
    if (ghosts.length === 3) ghosts.shift();
    ghosts.push(track);
    start(false);
  }

  // Save the state BEFORE each input so even the first step can be undone.
  function record(command) {
    const i = slot(frame);
    history[i] = player.x;
    history[i + 1] = player.y;
    history[i + 2] = player.vx;
    history[i + 3] = player.vy;
    history[i + 4] = player.starMask;
    history[i + 5] = command;
    size = Math.min(size + 1, capacity);
  }

  function backward() {
    fraction += Number(speed.value);
    while (size && fraction >= 1) {
      const i = slot(--frame);
      size--;
      fraction--;
      Object.assign(player, { ...position(history, i), vx: history[i + 2],
        vy: history[i + 3], starMask: history[i + 4] });
      celebration = wait = 0;
    }
    if (demoBack && frame <= 48) start(true);
    if (!size) {
      toggle = false;
      fraction = 0;
    }
  }

  function forward() {
    if (celebration) {
      celebration = Math.min(110, celebration + 1);
      if (automatic && celebration >= 72) demoBack = true;
      return;
    }
    const p = player;
    let dx = 0, dy = 0, command = 0;
    if (automatic) {
      const [x, y] = ghosts.length ? goal : plate;
      dx = x - p.x;
      dy = y - p.y;
      command = ghosts.length ? 32 : 16;
      if (!ghosts.length && !dx && !dy && ++wait > 120) {
        createGhost();
        return;
      }
    } else {
      for (const key of keys) command |= directions[key];
      dx = Number(!!(command & 2)) - Number(!!(command & 1));
      dy = Number(!!(command & 8)) - Number(!!(command & 4));
    }
    record(command);
    const scale = 2.65 / Math.max(automatic ? 2.65 : 1, Math.hypot(dx, dy));
    let x = clamp(p.x + dx * scale, 37, 683);
    let y = clamp(p.y + dy * scale, 68, 346);
    frame++;
    // The two solid wall segments leave a single passage at the laser.
    if (Math.abs(x - gate) < 20) {
      if (!open()) x = p.x < gate ? gate - 20 : gate + 20;
      else if (Math.abs(p.x - gate) < 20) y = clamp(y, 252, 324);
      else if (y < 252 || y > 324) x = p.x < gate ? gate - 20 : gate + 20;
    }
    p.vx = Math.fround(x - p.x);
    p.vy = Math.fround(y - p.y);
    p.x = Math.fround(x);
    p.y = Math.fround(y);
    stars.forEach((s, i) => { if (near(p, s, 21)) p.starMask |= 1 << i; });
    if (near(p, goal, 19)) celebration = 1;
  }

  function manual() {
    automatic = demoBack = toggle = false;
    fraction = 0;
  }
  function focus() { canvas.focus({ preventScroll: true }); }
  auto.onclick = () => {
    if (automatic) manual();
    else {
      automatic = true;
      start(true);
    }
    focus();
  };
  reset.onclick = () => { start(true); focus(); };
  summon.onclick = () => {
    if (size) { manual(); createGhost(); }
    focus();
  };
  function switchRewind() {
    const active = reversing();
    manual();
    toggle = !active && size > 0;
    focus();
  }
  let pressTimer, longPress = false;
  rewind.onpointerdown = e => {
    if (e.button !== 0) return;
    longPress = false;
    rewind.setPointerCapture(e.pointerId);
    pressTimer = setTimeout(() => {
      manual();
      longPress = held = true;
    }, 220);
  };
  rewind.onlostpointercapture = () => {
    clearTimeout(pressTimer);
    held = keys.has('KeyR');
  };
  rewind.onclick = e => {
    if (!e.detail || !longPress) switchRewind();
    longPress = false;
  };
  rewind.onpointerup = () => clearTimeout(pressTimer);
  speed.oninput = () => { value.textContent = Number(speed.value).toFixed(1) + '×'; };
  speed.oninput();
  canvas.onpointerdown = focus;
  document.addEventListener('keydown', e => {
    if (!visible || (e.target !== canvas && e.target !== document.body)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || !(directions[e.code] || e.code === 'KeyR')) return;
    if (e.target === document.body) focus();
    e.preventDefault();
    if (e.repeat) return;
    manual();
    keys.add(e.code);
    if (e.code === 'KeyR') held = true;
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'KeyR') held = false;
  });
  function release() {
    keys.clear();
    clearTimeout(pressTimer);
    held = false;
  }
  canvas.addEventListener('blur', release);
  window.addEventListener('blur', release);

  function metrics() {
    const back = reversing();
    box.classList.toggle('bad', back);
    box.classList.toggle('good', !back);
    for (const [button, on] of [[auto, automatic], [rewind, back]]) {
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
    }
    const values = [
      [state, back ? '⏪ 时光倒流' : celebration ? '💎 协作成功' : '▶ 正向录制'],
      [frames, '时间轴：第 ' + frame + ' 帧'],
      [memory, (size * stride * 4 / 1024).toFixed(1) + ' KB'],
      [count, '活跃过去分身：' + ghosts.length + ' 个']
    ];
    for (const [el, text] of values) if (el.textContent !== text) el.textContent = text;
  }

  function label(text, x, y, color, font = 13, align = 'center') {
    ctx.font = 'bold ' + font + 'px ui-monospace, monospace';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }
  function path(points, color, width = 0) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function ring(x, y, r, color, width = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function glow(color, blur = 12) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }
  function route(points, color) {
    ctx.setLineDash([4, 8]);
    path(points, color, 2);
    ctx.setLineDash([]);
  }
  function room(unlocked, pulse) {
    ctx.fillStyle = '#060d20';
    ctx.fillRect(0, 0, W, H);
    const floor = ctx.createLinearGradient(0, 46, 660, 356);
    floor.addColorStop(0, '#221844');
    floor.addColorStop(0.5, '#0a1932');
    floor.addColorStop(1, '#0b2736');
    ctx.fillStyle = floor;
    ctx.fillRect(22, 52, 676, 310);
    for (let i = 40; i < 696; i += 32) path([[i, 52], [i, 362]], '#87baff10', 1);
    for (let i = 64; i < 362; i += 32) path([[22, i], [698, i]], '#87baff10', 1);
    ctx.strokeStyle = '#345478';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 52, 676, 310);
    route([[76, 288], plate], '#cb99ff65');
    route([[76, 288], goal], '#5fe9ff53');
    ring(76, 288, 26, '#399dbb');
    ring(76, 288, 22, '#399dbb66');
    label('START', 76, 337, cyan);
    const signal = unlocked ? cyan : purple;
    route([[235, 105], [413, 105], [454, 146], [530, 146]], signal);
    glow(signal);
    ring(...plate, 30 + pulse * 2, signal);
    ring(...plate, 24, signal, unlocked ? 5 : 1);
    ctx.shadowBlur = 0;
    label('A', 205, 112, signal, 21);
    label(unlocked ? 'A · 已踩下' : 'A · 压力板', 205, 158, signal);
    ctx.fillStyle = '#24344f';
    ctx.fillRect(521, 52, 18, 186);
    ctx.fillRect(521, 338, 18, 24);
    for (let y = 64; y < 234; y += 12) path([[524, y], [536, y - 6]], '#526684', 2);
    const laser = unlocked ? cyan : pink;
    label('B', 566, 183, laser, 25);
    label(unlocked ? 'OPEN' : 'LOCKED', 566, 202, laser, 12);
    glow(laser);
    for (const d of [-1, 1]) {
      const y = 288 + d * 50;
      path([[516, y], [544, y]], laser, 6);
      for (const x of [526, 534]) {
        path([[x, y], [x, 288 + d * aperture * 50]], laser, 2 + pulse);
      }
    }
    ctx.shadowBlur = 0;
  }

  function collectibles() {
    glow(gold, 9);
    stars.forEach(([x, y], i) => {
      if (player.starMask & (1 << i)) return;
      y += 4 * Math.sin(frame / 17 + i);
      const points = [];
      for (let j = 0; j < 10; j++) {
        const a = j * Math.PI / 5, r = j % 2 ? 5 : 11;
        points.push([x + r * Math.sin(a), y - r * Math.cos(a)]);
      }
      path(points, gold);
    });
    ctx.shadowBlur = 0;
    if (!celebration) {
      ctx.save();
      ctx.translate(goal[0], goal[1] + 4 * Math.sin(frame / 15));
      glow('#29ffcb', 18);
      path([[-21,-4], [-12,-15], [12,-15], [21,-4], [0,20]], '#33efc7');
      path([[-21,-4], [21,-4], [0,20]], '#148fc9');
      path([[-9,-4], [0,-15], [9,-4], [0,20]], '#acfff7');
      path([[-21,-4], [21,-4]], 'white', 2);
      ctx.restore();
      label('GOAL', 650, 337, '#79ffcf');
    }
  }

  function actor(p, index, sample, length) {
    const color = index ? gold : cyan;
    ctx.save();
    let last = p;
    for (let n = 1; n <= length; n++) {
      const q = sample(n);
      ctx.globalAlpha = (1 - n / 42) * (index ? 0.38 : 0.7);
      path([[last.x, last.y], [q.x, q.y]], color, 10 - n / 5);
      last = q;
    }
    ctx.globalAlpha = index ? 0.68 : 1;
    ctx.translate(p.x, p.y);
    glow(color, 13);
    if (index) ring(0, 0, 17 + 3 * Math.sin(clock * 5), gold, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -2, 12, Math.PI, 2 * Math.PI);
    for (const point of [[12,12], [6,8], [0,13], [-6,8], [-12,12]]) ctx.lineTo(...point);
    ctx.fill();
    ctx.shadowBlur = 0;
    path([[-5,-3], [5,-3]], '#081534', 9);
    for (const x of [-4, 4]) path([[x,-4], [x,-2]], 'white', 2);
    ctx.restore();
    if (index) label('过去的自己 #' + index, clamp(p.x, 83, 637),
      p.y < 92 ? p.y + 32 + index * 15 : p.y - 12 - index * 15, gold, 12);
  }

  function victory() {
    const t = celebration / 60;
    for (let i = 0; i < 88; i++) {
      const x = 650 + Math.cos(i * 13) * t * (100 + i * 3);
      const y = 288 - (135 + (i * 73 % 255)) * t + 217 * t * t;
      ctx.fillStyle = [cyan, gold, pink, purple][i % 4];
      ctx.fillRect(x, y, 5, 3 + 5 * Math.sin(t * 8 + i));
    }
    ctx.fillStyle = '#071328ee';
    ctx.fillRect(249, 173, 222, 54);
    label('💎  协作成功！', 360, 208, gold, 23);
  }

  function draw() {
    const back = reversing();
    const pulse = (1 + Math.sin(clock * 6)) / 2;
    room(open(), pulse);
    collectibles();
    ghosts.forEach((track, i) => actor(echo(track), i + 1,
      n => echo(track, frame - n), Math.min(32, frame)));
    actor(player, 0, n => position(history, slot(frame - n)), Math.min(size, 40));
    if (celebration) victory();
    label(automatic ? 'AUTO  /  0' + (ghosts.length + 1) : 'MANUAL', 23, 32, cyan, 15, 'left');
    const hint = automatic ? ghosts.length ? '分身踩住 A，穿过 B 门' :
      wait ? '站稳，' + Math.ceil((121 - wait) / 60) + ' 秒后召唤分身' : '前往压力板 A' :
      open() ? pressed(player) ? '点击召唤，留下分身' : '门已打开，去拿钻石' : 'WASD / 方向键移动 · 按住 R 倒带';
    label(hint, 360, 32, '#ddedff', 15);
    label('★ ' + stars.filter((_, i) => player.starMask & (1 << i)).length + ' / ' + stars.length,
      696, 32, gold, 16, 'right');
    if (back) {
      for (let y = 0; y < H; y += 4) {
        ctx.fillStyle = y % 8 ? '#00ffff22' : '#ff00aa24';
        ctx.fillRect(0, y, W, 1);
      }
      ctx.fillStyle = '#58ffff21';
      ctx.fillRect(0, clock * 270 % H, W, 8);
      ctx.fillStyle = '#060d20';
      ctx.fillRect(162, 6, 396, 37);
      label('⏪ REWINDING  ' + value.textContent, 362, 33, pink, 20);
      label('⏪ REWINDING  ' + value.textContent, 360, 31, cyan, 20);
    }
    const end = 23 + 525 * size / capacity;
    path([[23,389], [548,389]], '#2a3855', 6);
    path([[23,389], [end,389]], back ? pink : cyan, 5);
    for (let i = 0; i <= 10; i++) {
      const x = 23 + i * 52.5;
      path([[x,383], [x,395]], '#96b1d1', 1);
    }
    path([[end,381], [end,397]], 'white', 3);
    label(size + ' / 600  帧', 696, 394, '#b4d7ff', 14, 'right');
    metrics();
  }

  let visible = false, raf = 0, previous = null, elapsed = 0;
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    draw();
  }
  function animate(now) {
    elapsed += Math.min(100, now - (previous ?? now));
    previous = now;
    while (elapsed >= 1000 / 60) {
      elapsed -= 1000 / 60;
      clock += 1 / 60;
      if (reversing()) backward();
      else forward();
      aperture = clamp(aperture + (open() ? 0.1 : -0.1), 0, 1);
    }
    draw();
    raf = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    previous = null;
    if (visible && !document.hidden) raf = requestAnimationFrame(animate);
    else release();
  }
  start(true);
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
})();
