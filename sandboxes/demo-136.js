(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('v136-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const auto = $('v136-auto'), mode = $('v136-mode'), reset = $('v136-reset');
  const slider = $('v136-slider-target'), value = $('v136-val-target');
  const windBox = $('v136-box-wind'), stateBox = $('v136-box-state');
  const wind = $('v136-metric-wind'), degrees = $('v136-metric-deg');
  const state = $('v136-metric-state'), need = $('v136-metric-need');

  const W = 720, H = 420, Y = 210, TAU = 2 * Math.PI;
  const cyan = '#47edff', gold = '#ffb44a', mint = '#69ffc1';
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const turns = leg => leg.angle / TAU;
  let twin = false, target = +slider.value, running = false, pointer = null;
  let legs, ship, sparks, phase, age, won, time = 0, frame = null, last = null;
  canvas.style.touchAction = 'none';
  canvas.style.aspectRatio = '720 / 420';

  function route(t) {
    return twin
      ? { x: 360 - 240 * Math.sin(t), y: Y + 110 * Math.sin(2 * t) }
      : { x: 360 + 188 * Math.cos(t), y: Y + 134 * Math.sin(t) };
  }

  // A figure eight counts only the turns completed in opposite directions.
  function winding() {
    const left = turns(legs[0]);
    if (!twin) return left;
    const right = turns(legs[1]);
    return left * right < 0 ? Math.sign(left) * Math.min(Math.abs(left), Math.abs(right)) : 0;
  }

  function update() {
    const w = winding(), tight = Math.abs(w) >= target * 0.7;
    value.textContent = target + ' 圈';
    wind.textContent = (Math.abs(w) < 0.005 ? 0 : w).toFixed(2) + ' 圈';
    const angles = legs.map(l => Math.round(l.angle * 360 / TAU) + '°');
    degrees.textContent = twin ? '左 ' + angles[0] + ' / 右 ' + angles[1] : '累计有向转角：' + angles[0];
    need.textContent = (twin ? '双腿反向，各自 ' : '绊倒阈值：') + '|W| ≥ ' + target.toFixed(2);
    state.textContent = won ? '💥 机甲倒地！' : tight ? '⚠ 摇摇欲坠' : '⚡ 稳如泰山';
    windBox.classList.toggle('good', tight);
    stateBox.classList.toggle('good', won);
    stateBox.classList.toggle('bad', !won);
    auto.textContent = running ? 'Ⅱ 暂停演示' : '✈ 自动演示绕腿 ' + target + ' 圈';
    mode.textContent = twin ? '🪢 切换到单腿柱子' : '🪢 切换到双腿 8 字缠绕';
    mode.setAttribute('aria-pressed', String(twin));
    canvas.style.cursor = won ? 'default' : pointer === null ? 'grab' : 'grabbing';
  }

  function release() {
    const id = pointer;
    pointer = null;
    if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function start(play = false) {
    release();
    running = play;
    won = false;
    age = phase = 0;
    sparks = [];
    legs = (twin ? [240, 480] : [360]).map(x => ({ x, angle: 0 }));
    ship = { ...route(0), heading: twin ? 2.4 : Math.PI / 2, speed: 0 };
    update();
    draw();
  }

  function burst(x, y) {
    for (let i = 0; i < 45; i++) {
      const a = Math.random() * TAU, v = 55 + Math.random() * 255;
      sparks.push({ x, y, vx: v * Math.cos(a), vy: v * Math.sin(a), life: 0.35 + Math.random() * 0.55 });
    }
  }

  function checkTrip() {
    if (!won && Math.abs(winding()) + 1e-10 >= target) {
      won = true;
      running = false;
      release();
      for (const leg of legs) burst(leg.x, Y);
    }
    update();
  }

  function move(x, y) {
    const dx = x - ship.x, dy = y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || won) return;
    // Stop at the pillar surface even if two pointer samples straddle its center.
    let fraction = 1;
    for (const leg of legs) {
      const ax = ship.x - leg.x, ay = ship.y - Y;
      const along = -(ax * dx + ay * dy) / distance;
      const side = (ax * dy - ay * dx) / distance;
      if (along > 0 && Math.abs(side) < 60) {
        fraction = Math.min(fraction, clamp((along - Math.sqrt(3600 - side * side)) / distance));
      }
    }
    x = ship.x + dx * fraction;
    y = ship.y + dy * fraction;
    for (const leg of legs) {
      const ax = ship.x - leg.x, ay = ship.y - Y, bx = x - leg.x, by = y - Y;
      const cross = ax * by - ay * bx, dot = ax * bx + ay * by;
      leg.angle += Math.atan2(cross, dot);
    }
    ship.heading = Math.atan2(dy, dx);
    ship.speed = Math.min(1, ship.speed + distance * fraction / 12);
    ship.x = x;
    ship.y = y;
    checkTrip();
  }

  auto.onclick = () => {
    if (won || phase < 0) return start(true);
    release();
    running = !running;
    update();
  };
  mode.onclick = () => { twin = !twin; start(); };
  reset.onclick = () => start();
  slider.oninput = () => {
    target = +slider.value;
    if (won) start();
    else checkTrip();
  };

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  let offset;
  canvas.onpointerdown = e => {
    if (won || pointer !== null || e.button !== 0) return;
    const p = point(e);
    if (Math.hypot(p.x - ship.x, p.y - ship.y) > 42) return;
    offset = { x: ship.x - p.x, y: ship.y - p.y };
    running = false;
    phase = -1; // Manual flight leaves the scripted path.
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    update();
  };
  canvas.onpointermove = e => {
    if (e.pointerId !== pointer) return;
    const samples = e.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e]) {
      const p = point(sample);
      move(clamp(p.x + offset.x, 24, W - 24), clamp(p.y + offset.y, 24, H - 24));
    }
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (e.pointerId === pointer) { release(); update(); }
  };

  function stroke(color, width, glow = 0) {
    ctx.strokeStyle = ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  function polygon(color, ...points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function label(text, x, y, color, size = 13) {
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
  }
  function ring(r, color, width, glow = 0, start = 0, arc = TAU) {
    ctx.beginPath();
    ctx.arc(0, 0, r, start, start + arc, arc < 0);
    stroke(color, width, glow);
  }

  function pillar(leg, fall) {
    ctx.save();
    ctx.translate(leg.x, Y);
    const w = turns(leg), color = w < 0 ? gold : cyan;
    ring(45, '#344a60', 6);
    ctx.save();
    ctx.rotate(fall * 1.38 + 0.035 * Math.sin(time * 13) * Math.abs(w) / target);
    ctx.translate(0, -82 * fall);
    ctx.fillStyle = '#263950';
    ctx.fillRect(-23, 0, 46, 82 * fall);
    ctx.fillStyle = '#829ab0';
    for (const s of [-1, 1]) ctx.fillRect(s * 18 - 3, 0, 6, 82 * fall);
    polygon('#8da8bf', -38,-22, -22,-38, 22,-38, 38,-22, 38,22, 22,38, -22,38, -38,22);
    polygon('#172538', -34,-20, -20,-34, 20,-34, 34,-20, 34,20, 20,34, -20,34, -34,20);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.fillRect(-5, -41, 10, 12);
    }
    ring(23, '#405976', 6);
    ring(16, won ? '#ff6247' : gold, 4, 14);
    ring(6, '#ffecab', 9 + Math.sin(time * 5), 12);
    ctx.restore();
    for (let i = 0; i < Math.abs(w); i++) {
      const arc = Math.sign(w) * TAU * Math.min(1, Math.abs(w) - i);
      ring(46 + i * 4 - fall * 8, color, 3, 8, leg.x > 360 ? Math.PI : 0, arc);
    }
    ctx.restore();
  }

  function glider() {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);
    const jet = 26 + ship.speed * 22 + 3 * Math.sin(40 * time);
    for (const s of [-1, 1]) {
      polygon(cyan, -10,s*5, -jet,s*9, -10,s*12);
      polygon('#a5c1d6', 15,0, -18,s*20, -12,0);
      polygon('#ff8740', -6,s*9, -18,s*20, -13,s*8);
    }
    polygon('#f2faff', 26,0, -14,-7, -9,0, -14,7);
    polygon('#126388', 13,0, -3,-4, -6,0, -3,4);
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#0e192a';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    const shake = won ? 8 * clamp(1 - age) : 0;
    ctx.translate(shake * Math.sin(age * 105), shake * Math.sin(age * 83));
    ctx.beginPath();
    for (let x = 0; x <= W; x += 30) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += 30) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    stroke('#1a2b40', 1);
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const p = route(i * TAU / 180);
      ctx.lineTo(p.x, p.y);
    }
    ctx.setLineDash([5, 9]);
    ctx.lineDashOffset = -time * 22;
    stroke('#456884', 2);
    ctx.setLineDash([]);
    const fall = clamp((age - 0.12) / 0.5) ** 2;
    const slack = won ? 0 : (1 - ship.speed) * (1 - Math.abs(winding()) / target);
    ctx.beginPath();
    if (twin) { ctx.moveTo(240, Y); ctx.lineTo(480, Y); }
    const anchor = legs[twin && ship.x > 360 ? 1 : 0];
    ctx.moveTo(anchor.x, Y);
    ctx.quadraticCurveTo((anchor.x + ship.x) / 2, (Y + ship.y) / 2 + slack * (32 + 6 * Math.sin(time * 6)), ship.x, ship.y);
    stroke(won ? gold : cyan, won ? 5 : 3, 12);
    stroke('#edffff', 1);
    for (const leg of legs) pillar(leg, fall);
    glider();
    for (const p of sparks) {
      ctx.globalAlpha = clamp(p.life * 3);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
      stroke(gold, 2, 5);
    }
    ctx.restore();
    label(twin ? '双腿  ∞  左右反向绕行' : '单腿  /  顺时针 +1    逆时针 −1', 360, 31, '#bfd3e6');
    label('W  ' + winding().toFixed(2) + '   /   ' + target + ' 圈', 360, 394, mint, 17);
    if (!running && !won && phase === 0) label('拖动战机', ship.x, ship.y - 37, cyan);
    if (age >= 0.62) {
      ctx.fillStyle = '#071722ed';
      ctx.fillRect(202, 178, 316, 64);
      label('✦  缆绳收紧 · 机甲倒地  ✦', 360, 218, mint, 22);
    }
  }

  function tick(now) {
    const dt = last === null ? 0 : Math.min(0.04, (now - last) / 1000);
    last = now;
    time += dt;
    ship.speed *= Math.exp(-8 * dt);
    if (running) {
      phase += dt * (twin ? 1.85 : 2.8);
      const p = route(phase);
      move(p.x, p.y);
    }
    if (won) {
      const before = age;
      age += dt;
      if (before < 0.62 && age >= 0.62) for (const leg of legs) burst(leg.x + 80, Y);
      for (const p of sparks) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 380 * dt;
        p.life -= dt;
      }
      sparks = sparks.filter(p => p.life > 0);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function resize() {
    const scale = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }
  function visible(on) {
    if (on && frame === null) frame = requestAnimationFrame(tick);
    if (!on) {
      cancelAnimationFrame(frame);
      frame = last = null;
    }
  }
  start();
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => visible(entry.isIntersecting)).observe(canvas);
  } else visible(true);
})();
