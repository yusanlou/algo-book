(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const canvas = el('v119-canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const fire = el('v119-fire'), loop = el('v119-toggle-loop');
  const clear = el('v119-clear'), log = el('v119-log');
  const box = el('v119-box-chain'), chain = el('v119-metric-chain');
  const guard = el('v119-metric-guard'), dmg = el('v119-metric-dmg');
  const coins = el('v119-metric-gold');
  const MAX = 12, gold = '#ffd369', red = '#ff657b', mint = '#51e3c0';
  const white = '#ecf4ff', gray = '#96aac4', blue = '#73baff';
  const source = { x: 82, y: 105, name: '玩家受伤', emit: 'OnHurt', color: red, on: true };
  const relics = [
    { x: 263, y: 105, name: '招财袋', listen: 'OnHurt', emit: 'OnGold', color: gold, effect: '+5 G' },
    { x: 444, y: 105, name: '生命瓶', listen: 'OnGold', emit: 'OnHeal', color: mint, effect: '+2 HP' },
    { x: 444, y: 288, name: '雷鸣石', listen: 'OnHeal', emit: 'OnZap', color: blue, effect: '放电' },
    { x: 263, y: 288, name: '雷击剑', listen: 'OnZap', color: '#bd9bff', effect: '30 伤害' },
    { x: 82, y: 288, name: '反噬镜', listen: 'OnZap', emit: 'OnHurt', color: red, effect: '再次受伤' }
  ];
  relics.forEach((r, i) => {
    r.on = i !== 4;
    r.priority = i + 1;
  });
  const mirror = relics[4];
  const stack = [];
  let count = 0, damage = 0, money = 0, tripped = false;
  let run, step, elapsed = 0, frame, last, visible = true;

  function record(message) {
    const line = document.createElement('div');
    line.textContent = message;
    log.prepend(line);
    while (log.children.length > 6) log.lastElementChild.remove();
  }

  function sync() {
    chain.textContent = count + ' 连环';
    dmg.textContent = damage + ' 伤害';
    coins.textContent = '累计产出金币：' + money + ' G';
    guard.textContent = tripped ? '已拦截第 13 层 · 当前 ' + stack.length + '/12'
      : '递归保护栈：安全 (' + stack.length + '/12)';
    box.classList.toggle('bad', tripped);
    box.classList.toggle('good', !tripped);
    loop.textContent = mirror.on ? '卸下第 5 遗物（关闭自循环）' : '♾️ 装上第 5 遗物（开启永动自循环！）';
    loop.setAttribute('aria-pressed', String(mirror.on));
    fire.disabled = !!run;
  }

  // Yield at each visual step so a nested emission finishes before the next listener.
  function* emit(from) {
    const listeners = relics.filter(r => r.on && r.listen === from.emit)
      .sort((a, b) => a.priority - b.priority);
    if (!listeners.length) {
      record(from.emit + ' · 无遗物响应');
      return;
    }
    if (stack.length >= MAX) {
      tripped = true;
      record('⚠ 深度上限 12 · 拦截 ' + from.emit);
      yield { kind: 'break', ms: 850 };
      return;
    }
    for (const target of listeners) {
      yield { kind: 'wire', from, target, ms: target === mirror || from === mirror ? 530 : 340 };
      stack.push(target);
      count++;
      if (target.emit === 'OnGold') money += 5;
      if (target === relics[3]) damage += 30;
      record('↑ ' + stack.length + ' ' + target.listen + ' → ' + target.name + ' ' + target.effect);
      yield { kind: 'push', target, ms: 230 };
      if (target.emit) yield* emit(target);
      stack.pop();
      yield { kind: 'pop', target, ms: 115 };
    }
  }

  function advance() {
    elapsed = 0;
    step = run.next().value;
    if (!step) {
      run = null;
      record((tripped ? '护栏已切断循环' : '结算完成') + ' · 共触发 ' + count + ' 次');
    }
    sync();
  }

  function toggle(r) {
    if (run) {
      run = step = null;
      stack.length = 0;
      record('装备变更 · 本次连锁已停止');
    }
    r.on = !r.on;
    record((r.on ? '装上 ' : '卸下 ') + r.name);
    sync();
    resume();
  }

  function label(value, x, y, color = white, size = 12, align = 'center') {
    c.fillStyle = color;
    c.font = '600 ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(value, x, y);
  }

  function panel(x, y, w, h, fill, stroke, radius = 9) {
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = 1;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  // Routes start and end at card edges. The two OnZap subscribers share a publisher.
  const [bag, bottle, stone, sword] = relics;
  const wires = [
    [source, bag, [[142,105], [203,105]]],
    [bag, bottle, [[323,105], [384,105]]],
    [bottle, stone, [[444,145], [444,248]]],
    [stone, sword, [[384,288], [323,288]]],
    [stone, mirror, [[444,328], [444,376], [82,376], [82,328]]],
    [mirror, bag, [[82,248], [82,192], [263,192], [263,145]]]
  ];

  function wire([from, to, points], progress) {
    const active = step?.from === from && step.target === to;
    const enabled = from.on && to.on;
    const color = active ? gold : enabled ? from.color : '#42526a';
    c.save();
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = active ? 3 : 1.6;
    c.lineJoin = 'round';
    if (!enabled) c.setLineDash([4, 5]);
    if (active) {
      c.shadowBlur = 12;
      c.shadowColor = gold;
    }
    c.beginPath();
    const lengths = [];
    let total = 0;
    points.forEach(([x, y], i) => {
      c.lineTo(x, y);
      if (!i) return;
      const [px, py] = points[i - 1];
      lengths.push(Math.hypot(x - px, y - py));
      total += lengths[i - 1];
    });
    c.stroke();
    const [x, y] = points.at(-1), [px, py] = points.at(-2);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(y - py, x - px));
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-10, -5);
    c.lineTo(-10, 5);
    c.fill();
    c.restore();
    if (active) {
      for (let k = 8; k >= 0; k--) {
        let d = total * progress - k * 4, i = 0;
        if (d < 0) continue;
        while (d > lengths[i]) d -= lengths[i++];
        const [a, b] = points[i], [u, v] = points[i + 1];
        c.globalAlpha = 1 - k / 9;
        c.fillStyle = k ? gold : '#fffce0';
        c.beginPath();
        c.arc(a + (u - a) * d / lengths[i], b + (v - b) * d / lengths[i], 5 - k / 2, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  function node(r, t) {
    const { x, y, on, color } = r;
    const hit = step?.kind === 'push' && step.target === r;
    const tint = on ? color : '#657690';
    c.save();
    c.translate(x, y);
    if (hit) {
      const scale = 1 + 0.09 * Math.sin(Math.PI * t);
      c.scale(scale, scale);
    }
    c.shadowColor = tint;
    c.shadowBlur = hit ? 24 : on ? 7 : 0;
    panel(-60, -40, 120, 80, '#152439', tint, 12);
    c.shadowBlur = 0;
    label(r === source ? '入口' : 'P' + r.priority + (on ? '  已装备' : '  已卸下'), 0, -24, tint, 11);
    label(r.name, 0, -2, on ? white : gray, 17);
    label(hit ? r.effect : r.listen || r.emit, 0, 21, hit ? gold : tint, 13);
    c.restore();
  }

  function drawStack(t) {
    panel(527, 14, 180, 392, '#0c1525', '#30435b', 14);
    label('触发栈', 543, 39, white, 16, 'left');
    label(stack.length + ' / ' + MAX, 691, 39, tripped ? red : mint, 14, 'right');
    for (let i = 0; i < MAX; i++) {
      const y = 343 - i * 25;
      const pop = step?.kind === 'pop' && i === stack.length;
      const r = pop ? step.target : stack[i];
      c.save();
      if (pop) {
        c.globalAlpha = 1 - t;
        c.translate(0, -14 * t);
      } else if (step?.kind === 'push' && i === stack.length - 1) {
        c.translate(0, -12 * (1 - t));
      }
      panel(539, y, 156, 22, r ? r.color + '22' : '#142135', r?.color, 5);
      label(i + 1, 554, y + 11, gray, 11);
      if (r) {
        label(r.listen, 596, y + 11, r.color, 12);
        label(r.name, 662, y + 11);
      }
      c.restore();
    }
    const state = { wire: '传输中', push: '↑ 入栈', pop: '↓ 出栈', break: '超出上限' };
    label(state[step?.kind] || (tripped ? '循环已切断' : '等待受击'), 617, 385, tripped ? red : mint, 13);
  }

  function paint() {
    const t = step ? Math.min(elapsed / step.ms, 1) : 0;
    c.fillStyle = '#101b2c';
    c.fillRect(0, 0, 720, 420);
    c.fillStyle = '#26374c';
    for (let x = 10; x < 520; x += 18)
      for (let y = 10; y < 420; y += 18) c.fillRect(x, y, 1.5, 1.5);
    label('事件总线', 22, 31, white, 17, 'left');
    label('数字越小，优先级越高', 504, 31, gray, 12, 'right');
    wires.forEach(w => wire(w, t));
    label('OnGold', 353, 87, gold, 11);
    label('OnHeal', 480, 194, mint);
    label('OnZap', 353, 271, blue, 11);
    label('OnZap · 第二响应', 263, 396, mirror.on ? blue : gray);
    label('OnHurt · 反噬', 169, 174, mirror.on ? red : gray);
    [source, ...relics].forEach(r => node(r, t));
    drawStack(t);
    if (step?.kind === 'break') {
      c.fillStyle = 'rgba(255,24,57,' + (0.12 + 0.57 * (1 - t) ** 4) + ')';
      c.fillRect(0, 0, 720, 420);
      c.save();
      c.shadowBlur = 32;
      c.shadowColor = red;
      panel(60, 158, 406, 78, '#390e1d', red);
      label('⚠  连锁已切断', 263, 183, white, 21);
      label('触发栈已满  ·  拒绝第 13 层事件', 263, 213, '#ffadb9', 14);
      c.restore();
    }
  }

  function tick(now) {
    if (last != null) elapsed += Math.min(now - last, 80);
    last = now;
    if (elapsed >= step.ms) advance();
    paint();
    if (run) frame = requestAnimationFrame(tick);
  }

  function resume() {
    cancelAnimationFrame(frame);
    last = null;
    paint();
    if (run && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * dpr);
    canvas.height = Math.round(420 * dpr);
    c.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    paint();
  }

  fire.addEventListener('click', () => {
    if (run) return;
    count = damage = money = 0;
    tripped = false;
    log.textContent = '';
    record('玩家受伤 → OnHurt');
    run = emit(source);
    advance();
    resume();
  });
  loop.addEventListener('click', () => toggle(mirror));
  clear.addEventListener('click', () => { log.textContent = ''; });
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 720 / rect.width;
    const y = (event.clientY - rect.top) * 420 / rect.height;
    const hit = relics.find(r => Math.abs(x - r.x) <= 60 && Math.abs(y - r.y) <= 40);
    if (hit) toggle(hit);
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', resume);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    }).observe(canvas);
  }
  sync();
  resize();
})();
