(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const canvas = id('v58-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const crime = id('v58-preset-crime'), star = id('v58-preset-star');
  const add = id('v58-add'), scramble = id('v58-scramble');
  const repel = id('v58-repel'), spring = id('v58-spring');
  const charge = id('v58-val-repel'), stiffness = id('v58-val-spring');
  const size = id('v58-metric-nodes'), center = id('v58-metric-hub');
  const energy = id('v58-metric-energy'), state = id('v58-metric-state');
  const W = 720, H = 420, TAU = 2 * Math.PI;
  const gold = '#ffcf69', red = '#fb7185';
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const nodes = [], edges = [];
  let galaxy, hub, extra, drag, mouse, kinetic = 0;
  let k, c, ratio;
  canvas.style.touchAction = 'none';

  function controls() {
    k = Number(repel.value);
    c = Number(spring.value);
    charge.textContent = String(k);
    stiffness.textContent = c.toFixed(2);
  }

  function create(name, group, x, y) {
    const node = { name, group, x, y, vx: 0, vy: 0, links: new Set() };
    nodes.push(node);
    return node;
  }

  function link(a, b) {
    a.links.add(b);
    b.links.add(a);
    edges.push({ a, b });
  }

  function updateGraph() {
    hub = nodes.reduce((a, b) => a.links.size >= b.links.size ? a : b);
    for (const n of nodes) {
      n.r = 7 + Math.min(14, n.links.size * 2);
      n.color = n === hub ? gold : galaxy
        ? ['#67e8f9', '#a5b4fc', '#c4b5fd'][n.group]
        : ['#fda4af', '#8cdbdc', '#fed7aa'][n.group];
    }
    size.textContent = nodes.length + ' 节点 / ' + edges.length + ' 边';
    center.textContent = '★ 暴风眼中心：' + hub.name;
  }

  function preset(space) {
    release(false);
    mouse = null;
    galaxy = space;
    nodes.length = edges.length = extra = 0;
    const groups = space ? [
      ['天琴', '织女', '银弦', '蓝环', '北冕'],
      ['猎户', '参宿', '赤焰', '星门', '天狼'],
      ['仙女', '飞马', '紫微', '远帆', '鲸座']
    ] : [
      ['大小姐', '遗嘱', '保险箱', '密道钥匙', '书房'],
      ['老厨师', '毒药瓶', '酒杯', '厨房'],
      ['女仆', '不在场证明', '怀表', '花园']
    ];
    const root = create(space ? '首都星' : '神秘管家', 0, W / 2, H / 2);
    // Seed three loose fans. Only the springs and charges determine the final positions.
    groups.forEach((names, group) => {
      const fan = names.map((name, i) => {
        const t = i / (names.length - 1);
        const angle = TAU * (group / 3 - .25) + (t - .5) * 1.45;
        const d = 95 + 85 * Math.sin(Math.PI * t);
        return create(name, group, 360 + 1.35 * d * Math.cos(angle), 210 + .85 * d * Math.sin(angle));
      });
      link(root, fan[0]);
      link(root, fan[fan.length - 1]);
      fan.slice(1).forEach((n, i) => link(fan[i], n));
      link(fan[0], fan[2]);
      if (fan.length === 5) link(fan[2], fan[4]);
    });
    updateGraph();
    crime.classList.toggle('active-good', !space);
    star.classList.toggle('active-good', space);
    crime.setAttribute('aria-pressed', String(!space));
    star.setAttribute('aria-pressed', String(space));
    add.textContent = space ? '➕ 添加新星系节点' : '➕ 添加新线索节点';
    for (let i = 0; i < 75; i++) step();
    metrics();
  }

  function tangle() {
    release(false);
    nodes.forEach(n => {
      const a = Math.random() * TAU, d = 18 * Math.random();
      n.x = 360 + d * Math.cos(a);
      n.y = 210 + d * Math.sin(a);
      n.vx = 12 * Math.random() - 6;
      n.vy = 12 * Math.random() - 6;
    });
  }

  function append() {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const a = pick(nodes);
    const b = pick([...a.links]);
    const angle = Math.random() * TAU;
    const dx = 30 * Math.cos(angle), dy = 30 * Math.sin(angle);
    const n = create((galaxy ? '新星 ' : '线索 ') + ++extra, a.group,
      clamp(a.x + dx, 40, 680), clamp(a.y + dy, 30, 370));
    link(a, n);
    if (Math.random() < .65) link(b, n);
    n.vx = dx / 4;
    n.vy = dy / 4;
    updateGraph();
  }

  function pair(a, b, length) {
    const dx = b.x - a.x || (a.y === b.y ? .01 : 0);
    const dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
    const force = length ? c * (d - length)
      : -Math.min(12, k / (d * d + 25)) - .18 * Math.max(0, a.r + b.r + 12 - d);
    const fx = dx / d * force, fy = dy / d * force;
    a.fx += fx;
    a.fy += fy;
    b.fx -= fx;
    b.fy -= fy;
  }

  function step() {
    for (const n of nodes) {
      const gravity = n === hub ? .035 : .004;
      n.fx = (360 - n.x) * gravity + .15 * (clamp(n.x, 54, 666) - n.x);
      n.fy = (205 - n.y) * (gravity + .004) + .15 * (clamp(n.y, 40, 360) - n.y);
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) pair(nodes[i], nodes[j], 0);
    }
    for (const { a, b } of edges) pair(a, b, a === hub || b === hub ? 105 : 66);
    kinetic = 0;
    for (const n of nodes) {
      if (n === drag?.node) continue;
      n.vx = (n.vx + n.fx * .45) * .86;
      n.vy = (n.vy + n.fy * .45) * .86;
      const scale = Math.min(1, 16 / Math.hypot(n.vx, n.vy));
      n.vx *= scale;
      n.vy *= scale;
      n.x += n.vx;
      n.y += n.vy;
      const x = clamp(n.x, 35, 685), y = clamp(n.y, 24, 392 - n.r);
      if (x !== n.x) n.vx *= -.3;
      if (y !== n.y) n.vy *= -.3;
      n.x = x;
      n.y = y;
      kinetic += (n.vx ** 2 + n.vy ** 2) / 2;
    }
  }

  function metrics() {
    const value = kinetic.toFixed(2);
    const status = '物理松弛：' + (drag ? '拖拽中' : kinetic < .005 ? '已稳态平衡' : '正在调整');
    if (energy.textContent !== value) energy.textContent = value;
    if (state.textContent !== status) state.textContent = status;
  }

  function point(e) {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) * W / box.width, y: (e.clientY - box.top) * H / box.height };
  }

  function hit(p, pad = 5) {
    return p && nodes.find(n => Math.hypot(n.x - p.x, n.y - p.y) <= n.r + pad);
  }

  function press(e, touchId) {
    const p = point(e), node = hit(p, touchId == null ? 5 : 13);
    if (!node || drag) return;
    drag = { node, touchId, dx: node.x - p.x, dy: node.y - p.y, time: performance.now() };
    node.vx = node.vy = 0;
    canvas.style.cursor = 'grabbing';
  }

  function move(e) {
    const p = point(e);
    if (drag.touchId == null) mouse = p;
    const n = drag.node, now = performance.now();
    const dt = Math.max(5, now - drag.time);
    const x = clamp(p.x + drag.dx, 35, 685), y = clamp(p.y + drag.dy, 24, 392 - n.r);
    n.vx = .3 * n.vx + .7 * (x - n.x) * 7 / dt;
    n.vy = .3 * n.vy + .7 * (y - n.y) * 7 / dt;
    n.x = x;
    n.y = y;
    drag.time = now;
  }

  function release(throwNode) {
    if (!drag) return;
    if (!throwNode || performance.now() - drag.time > 85) drag.node.vx = drag.node.vy = 0;
    drag = null;
    canvas.style.cursor = 'grab';
  }

  canvas.addEventListener('mousedown', e => { if (e.button === 0) press(e); });
  canvas.addEventListener('mousemove', e => { mouse = point(e); });
  canvas.addEventListener('mouseleave', () => { mouse = null; });
  window.addEventListener('mousemove', e => { if (drag && drag.touchId == null) move(e); });
  window.addEventListener('mouseup', () => { if (drag?.touchId == null) release(true); });
  window.addEventListener('blur', () => release(false));
  canvas.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    press(t, t.identifier);
    if (drag) e.preventDefault();
  }, { passive: false });
  for (const type of ['touchmove', 'touchend', 'touchcancel']) {
    canvas.addEventListener(type, e => {
      const t = Array.from(e.changedTouches).find(t => t.identifier === drag?.touchId);
      if (!t) return;
      if (type === 'touchmove') move(t);
      else release(type === 'touchend');
    });
  }

  function circle(x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  const dust = Array.from({ length: 230 }, () => [Math.random() * W, Math.random() * H, Math.random()]);
  function background() {
    const sky = ctx.createRadialGradient(360, 210, 0, 360, 210, 430);
    sky.addColorStop(0, galaxy ? '#212455' : '#203449');
    sky.addColorStop(1, galaxy ? '#05081a' : '#0a131f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 1;
    if (galaxy) {
      for (const [x, y, s] of dust) circle(x, y, .25 + s * .8, s > .85 ? '#dbeaffaa' : '#b2caff55');
      for (const r of [80, 150, 220, 290]) {
        ctx.beginPath();
        ctx.ellipse(360, 210, r, r * .64, -.21, 0, TAU);
        ctx.strokeStyle = '#91afff1a';
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      for (let x = .5; x < W; x += 24) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = 18.5; y < H; y += 24) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.strokeStyle = '#99c7e414';
      ctx.stroke();
      ctx.fillStyle = '#99c7e436';
      for (let x = 0; x < W; x += 72) {
        for (let y = 18; y < H; y += 72) ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
  }

  function drawNode(n, focused, time) {
    const { x, y, r, color } = n;
    if (n === hub) {
      const pulse = (1 + Math.sin(time / 390)) / 2;
      ctx.lineWidth = 1.5;
      circle(x, y, r + 5 + pulse * 5, '#ffcd621a', '#ffcd6299');
    }
    if (focused) circle(x, y, r + 4, null, '#ffffff');
    const orb = ctx.createRadialGradient(x - r * .3, y - r * .35, 0, x, y, r);
    orb.addColorStop(0, galaxy ? '#ffffff' : color);
    orb.addColorStop(.48, color);
    orb.addColorStop(1, galaxy ? '#303572' : '#322733');
    ctx.shadowColor = color;
    ctx.shadowBlur = focused || n === hub ? 18 : 8;
    ctx.lineWidth = 1.4;
    circle(x, y, r, orb, color);
    ctx.shadowBlur = 0;
    if (n === hub) {
      ctx.font = 'bold 21px sans-serif';
      ctx.fillStyle = '#522f11';
      ctx.fillText('★', x, y + 1);
    } else if (!galaxy) {
      circle(x, y, 4, '#202739', '#ffffffac');
      circle(x - 1, y - 1, 1.4, '#fff');
    }
  }

  function label(n) {
    ctx.font = n === hub ? 'bold 14px sans-serif' : '600 13px sans-serif';
    const y = n.y + n.r + 14;
    ctx.strokeStyle = '#091222';
    ctx.lineWidth = 5;
    ctx.strokeText(n.name, n.x, y);
    ctx.fillStyle = n === hub ? gold : '#f1f5ff';
    ctx.fillText(n.name, n.x, y);
  }

  function draw(time) {
    const dpr = window.devicePixelRatio || 1;
    if (ratio !== dpr) {
      ratio = dpr;
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
    }
    background();
    const focus = drag?.node || hit(mouse);
    const near = n => !focus || focus === n || focus.links.has(n);
    for (const { a, b } of edges) {
      const lit = focus === a || focus === b;
      ctx.globalAlpha = lit ? 1 : focus ? .11 : .78;
      ctx.strokeStyle = galaxy ? (a.group === b.group && a !== hub ? '#67e8f9' : '#929aff') : red;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = lit ? 12 : 5;
      ctx.lineWidth = lit ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (const n of nodes) {
      ctx.globalAlpha = near(n) ? 1 : .25;
      drawNode(n, n === focus, time);
    }
    for (const n of nodes) {
      if (n === focus) continue;
      ctx.globalAlpha = near(n) ? 1 : .3;
      label(n);
    }
    ctx.globalAlpha = 1;
    if (focus) label(focus);
  }

  // Fixed simulation intervals keep the same damping on 60 Hz and 120 Hz displays.
  const interval = 1000 / 180;
  let frame = null, previous = 0, elapsed = 0, visible = false;
  function tick(time) {
    elapsed += Math.min(50, time - previous);
    previous = time;
    while (elapsed >= interval) {
      step();
      elapsed -= interval;
    }
    metrics();
    draw(time);
    frame = requestAnimationFrame(tick);
  }

  function playback() {
    if (!visible || document.hidden) {
      release(false);
      mouse = null;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    } else if (frame === null) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  crime.addEventListener('click', () => preset(false));
  star.addEventListener('click', () => preset(true));
  scramble.addEventListener('click', tangle);
  add.addEventListener('click', append);
  repel.addEventListener('input', controls);
  spring.addEventListener('input', controls);
  controls();
  preset(false);
  document.addEventListener('visibilitychange', playback);
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    playback();
  }).observe(canvas);
})();
