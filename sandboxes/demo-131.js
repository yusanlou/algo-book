(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v131-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const blink = byId('v131-blink');
  const photo = byId('v131-photo');
  const entangle = byId('v131-entangle');
  const box = byId('v131-box-obs');
  const status = byId('v131-metric-obs');
  const counter = byId('v131-metric-jumps');
  const switches = byId('v131-metric-ent');
  const camera = byId('v131-metric-photo');
  const takePhoto = photo.textContent;

  const W = 720, H = 420, X = W / 2, Y = H / 2;
  const tau = 2 * Math.PI, halfAngle = Math.PI / 7;
  const anchors = [
    { x: 173, y: 105 }, { x: 547, y: 105 },
    { x: 547, y: 315 }, { x: 173, y: 315 }
  ];
  const stars = Array.from({ length: 270 }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: 0.3 + Math.random() ** 4 * 1.2
  }));
  const gold = '#ffd38b', ice = '#81f4ea', violet = '#c2acff';
  let stone = anchors[1], angle = Math.atan2(stone.y - Y, stone.x - X);
  let observed = true, photographed = false, aOn = true;
  let jumps = 0, time = 0, blinkEnd = 0, pulseStart = -1;
  let ripples = [];

  function inBeam(p) {
    const dx = p.x - X, dy = p.y - Y;
    return dx * Math.cos(angle) + dy * Math.sin(angle) >=
      Math.hypot(dx, dy) * Math.cos(halfAngle);
  }

  function updatePanel() {
    status.textContent = photographed ? '📷 照片锁定' :
      observed ? '🔒 被视线锁定' : '未观测 · 可移动';
    box.classList.toggle('good', observed);
    box.classList.toggle('bad', !observed);
    counter.textContent = '已瞬移次数：' + jumps + ' 次';
    switches.textContent = aOn ? 'A:开 · B:关' : 'A:关 · B:开';
    camera.textContent = photographed ? '相机锁死：已激活' : '相机锁死：未激活';
    photo.textContent = photographed ? '📷 收起照片（解除锁定）' : takePhoto;
    photo.classList.toggle('active-good', photographed);
    photo.setAttribute('aria-pressed', String(photographed));
    entangle.setAttribute('aria-pressed', String(aOn));
    blink.disabled = time < blinkEnd;
  }

  function observe(forceUpdate = false) {
    const locked = photographed || (time >= blinkEnd && inBeam(stone));
    if (observed === locked && !forceUpdate) return;
    // Only the loss of observation moves the stone. Even during a blink,
    // exclude the beam so it cannot reappear in front of the explorer.
    if (observed && !locked) {
      const hidden = anchors.filter(p => p !== stone && !inBeam(p) &&
        Math.hypot(p.x - X, p.y - Y) > 100);
      if (hidden.length) {
        const next = hidden[Math.floor(Math.random() * hidden.length)];
        ripples.push({ p: stone, start: time }, { p: next, start: time });
        stone = next;
        jumps++;
      }
    }
    observed = locked;
    updatePanel();
  }

  function aim(event) {
    const rect = canvas.getBoundingClientRect();
    const dx = (event.clientX - rect.left) * W / rect.width - X;
    const dy = (event.clientY - rect.top) * H / rect.height - Y;
    if (Math.hypot(dx, dy) < 4) return;
    angle = Math.atan2(dy, dx);
    observe();
  }
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', aim);
  blink.addEventListener('click', () => {
    blinkEnd = time + 0.3;
    observe(true);
  });
  photo.addEventListener('click', () => {
    photographed = !photographed;
    observe(true);
  });
  entangle.addEventListener('click', () => {
    aOn = !aOn;
    pulseStart = time;
    updatePanel();
  });

  function disk(x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function glow(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    disk(x, y, r, g);
  }

  function polygon(points, fill) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function label(str, x, y, color) {
    ctx.fillStyle = color;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(str, x, y);
  }

  function sky() {
    ctx.fillStyle = '#080f1c';
    ctx.fillRect(0, 0, W, H);
    glow(150, 390, 390, '#24495e99');
    glow(574, 32, 348, '#47375c88');
    for (const s of stars) {
      ctx.globalAlpha = 0.55 + 0.33 * Math.sin(time * s.r + s.x);
      disk(s.x, s.y, s.r, '#dae9ff');
    }
    ctx.globalAlpha = 1;
    // A distant crescent above the survey grid.
    glow(X, 46, 65, '#ffb87539');
    disk(X, 46, 23, gold);
    disk(X + 5, 43, 22, '#172134');
    ctx.setLineDash([3, 8]);
    ctx.strokeStyle = '#97cce039';
    ctx.beginPath();
    ctx.ellipse(X, Y, 255, 155, 0, 0, tau);
    ctx.stroke();
    ctx.setLineDash([]);
    disk(X, Y, 49, null, '#98cedb44');
    label('◈  QUANTUM  /  131', 85, 25, '#a3bdcf');
    label('跃迁  × ' + jumps, 658, 25, violet);
  }

  function beam() {
    if (time < blinkEnd) return;
    ctx.save();
    ctx.translate(X, Y);
    ctx.rotate(angle);
    const light = ctx.createRadialGradient(0, 0, 15, 0, 0, 355);
    light.addColorStop(0, '#fff5cdbb');
    light.addColorStop(0.6, '#ffcf7c44');
    light.addColorStop(1, '#ffbf6800');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 355, -halfAngle, halfAngle);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = light;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function explorer() {
    ctx.save();
    ctx.translate(X, Y);
    ctx.rotate(angle);
    disk(0, 0, 24, '#101d2e', '#ffcf8490');
    ctx.fillStyle = '#c67943';
    ctx.fillRect(-21, -12, 14, 24);
    for (const y of [-14, 14]) disk(6, y, 6, '#e6d6b8', '#573c35');
    disk(0, 0, 15, '#fff0cd', '#b98655');
    disk(4, 0, 11, '#193648', '#d89655');
    disk(6, -5, 3, '#93d8e5');
    ctx.fillStyle = '#b37340';
    ctx.fillRect(14, -5, 11, 10);
    if (time >= blinkEnd) {
      glow(25, 0, 21, '#ffde87cf');
      disk(25, 0, 4, '#fff9d8');
    }
    ctx.restore();
  }

  function anchor(p, i) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const active = p === stone;
    const color = active ? (photographed ? ice : violet) : '#7495ae';
    disk(0, 0, 37, '#10172c77', color + '66');
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -time * 7;
    disk(0, 0, 32, null, color);
    ctx.setLineDash([]);
    label('0' + (i + 1), 0, 54, color);
    if (active) {
      ctx.translate(0, Math.sin(time * 2) * 2);
      ctx.globalAlpha = observed ? 1 : 0.48 + Math.sin(time * 5) * 0.1;
      glow(0, 0, 46, color + '99');
      polygon([[-20, 19], [-14, -18], [5, -28], [19, -12], [22, 20], [-4, 26]], '#241e42');
      polygon([[-20, 19], [-14, -18], [5, -28], [-5, -6]], '#988abd');
      polygon([[5, -28], [19, -12], [-5, -6]], '#d3c6fb');
      polygon([[19, -12], [22, 20], [11, 5]], '#635984');
      polygon([[-20, 19], [-5, -6], [-4, 26]], '#524772');
      glow(2, 3, 16, color);
      polygon([[2, -7], [9, 3], [2, 13], [-5, 3]], '#fffaff');
      disk(2, 3, 3, '#312549');
      if (photographed) ctx.strokeStyle = ice;
      if (photographed) ctx.strokeRect(-42, -42, 84, 84);
    } else {
      disk(0, 0, 4, color);
    }
    ctx.restore();
  }

  function shimmer() {
    ripples = ripples.filter(r => time - r.start < 0.85);
    for (const { p, start } of ripples) {
      const t = (time - start) / 0.85;
      ctx.globalAlpha = 1 - t;
      disk(p.x, p.y, 24 + t * 64, null, ice);
      disk(p.x, p.y, 18 + t * 48, null, violet);
      for (let i = 0; i < 24; i++) {
        const a = i * tau / 24 + t;
        const r = 30 + t * (40 + 17 * Math.sin(i * 7));
        disk(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1.6, ice);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSwitch(x, name, on) {
    const color = on ? ice : '#94a7bb';
    if (on) glow(x, Y, 38, '#53ffda60');
    disk(x, Y, 17, '#132333', color);
    label(name, x, Y + 4, color);
    label(on ? '开' : '关', x, Y + 35, color);
    const t = (time - pulseStart) * 2;
    if (t < 1) disk(x, Y, 18 + 18 * t, null, ice);
  }

  function draw() {
    sky();
    beam();
    anchors.forEach(anchor);
    explorer();
    drawSwitch(53, 'A', aOn);
    drawSwitch(W - 53, 'B', !aOn);
    if (time < blinkEnd) {
      ctx.fillStyle = '#030715ce';
      ctx.fillRect(0, 0, W, H);
    }
    shimmer();
    label(photographed ? '▣  探针照片已锁定  /  0' + (anchors.indexOf(stone) + 1) :
      time < blinkEnd ? '闭眼中' : observed ? '视线锁定' : '转动光束寻找石像', X, 397, photographed ? ice : gold);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }

  let frame, previous, visible = true;
  function tick(now) {
    const blinking = time < blinkEnd;
    if (previous != null) time += (now - previous) / 1000;
    previous = now;
    if (blinking && time >= blinkEnd) observe(true);
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frame);
    previous = null;
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncPlayback);
  updatePanel();
  resize();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(canvas);
  } else {
    syncPlayback();
  }
})();
