(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v135-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const fold = byId('v135-fold');
  const walk = byId('v135-walk');
  const peek = byId('v135-peek');
  const slider = byId('v135-slider');
  const value = byId('v135-val-fold');
  const box = byId('v135-box-conn');
  const status = byId('v135-metric-conn');
  const progress = byId('v135-metric-fold');
  const equation = byId('v135-metric-eq');
  const side = byId('v135-metric-side');

  const W = 720, H = 420, ground = 245;
  const start = 64, goal = 535, left = 400, right = 496;
  // Leave a margin around the traveler even at maximum travel.
  const travel = 2 * (W - left);
  const bridgeEnd = W - (right - left);
  const clamp = n => Math.max(0, Math.min(100, n));
  let target = +slider.value, amount = target, foldX = W, edge = W;
  let preview = false, walking = false, won = false, connected = false;
  let hero = start, time = 0, drag = null, frame = null, last = null;

  function resize() {
    const scale = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    draw();
  }

  function gradient(x, y, u, v, ...colors) {
    const paint = ctx.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    return paint;
  }
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function polygon(color, ...points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function glow(x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, 'transparent');
    circle(x, y, radius, light);
  }
  function clip(x, width) {
    ctx.beginPath();
    ctx.rect(x, 0, width, H);
    ctx.clip();
  }
  function label(text, x, y, color) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  // Fixed paper grain and silhouettes keep the texture attached to each face.
  function landscape(gold) {
    const sky = gold ? ['#ce7942','#ffe9ac','#f5be67'] : ['#101b46','#285188','#80ccdd'];
    rect(0, 0, W, H, gradient(0, 0, 0, 240, ...sky));
    const sun = gold ? 655 : 166;
    glow(sun, 86, 83, '#fff4b994');
    circle(sun, 86, 30, '#fff6ca');
    if (!gold) circle(sun + 10, 78, 26, '#355a89');
    for (let i = 0; i < 84; i++) {
      const x = i * 137 % W, y = 12 + i * i * 37 % 154;
      circle(x, y, 0.9 + 0.6 * Math.sin(i + time * 2), '#fffadab0');
    }
    const ridges = gold ? ['#dc984f','#b3663c','#83432f'] : ['#4976a4','#29517e','#18345c'];
    ridges.forEach((color, j) => {
      for (let i = -1; i < 9; i++) {
        const x = i * 110 + j * 46, y = 112 + j * 43 + 31 * Math.sin(i * 7.9 + j);
        polygon(color, x - 130, 295, x, y, x + 135, 295);
        polygon('#fff4d11c', x, y, x + 135, 295, x + 37, 295);
      }
    });
    rect(0, 250, W, 170, gradient(0, 250, 0, H, ...(gold ?
      ['#ffcd75','#a45237','#482039'] : ['#57c3d5','#195582','#080e31'])));
    for (let i = 0; i < 105; i++) {
      const x = (i * 91 + 9 * Math.sin(time + i)) % W;
      rect(x, 255 + (i * 47 + time * 17) % 163, 5 + i % 22, 1.4, '#fffee75c');
    }
    for (let i = 0; i < 900; i++) {
      rect(i * 317 % W, i * i * 17 % 419, 1 + i % 5, 1, '#fff5cd14');
    }
  }

  function bank(x, width, gold) {
    const dark = gold ? '#502336' : '#101632';
    const face = gold ? '#a95730' : '#293760';
    rect(x, ground, width, 180, gradient(0, ground, 0, H, face, dark));
    for (let i = 0; i < width; i += 32) {
      polygon('#090d2d45', x+i, 256, x+i+28, 256, x+i+9, 301 + i % 89);
    }
    rect(x, ground, width, 12, gold ? '#da843f' : '#338597');
    rect(x, ground, width, 4, gold ? '#fff2ad' : '#adf4df');
  }
  function pine(x, h, gold) {
    const y = ground - h;
    rect(x-2, y+12, 4, h-12, '#301c36');
    for (let i = 0; i < 3; i++) {
      const top = y + h * i * 0.21, r = h * (0.15 + i * 0.035);
      polygon(gold ? '#78392c' : '#122948', x, top, x-r, top+h*.45, x+r, top+h*.45);
      polygon('#ffe6a127', x, top, x-r, top+h*.45, x, top+h*.4);
    }
  }
  function flag() {
    glow(goal, 189, 44, '#ffdd68b0');
    rect(goal-2, 181, 4, 64, '#fff4bd');
    circle(goal, 180, 4, '#fff7be');
    const tip = goal - 30 + Math.sin(time * 4) * 3;
    polygon('#fd5349', goal, 185, tip, 181, tip+7, 192, tip, 201, goal, 205);
    circle(goal-12, 194, 4, '#ffeb88');
  }
  function bridge() {
    ctx.beginPath();
    ctx.moveTo(bridgeEnd, ground);
    ctx.lineTo(W, ground);
    ctx.lineTo(W, 322);
    ctx.lineTo(W-10, 322);
    ctx.bezierCurveTo(W-10, 240, bridgeEnd+10, 240, bridgeEnd+10, 322);
    ctx.lineTo(bridgeEnd, 322);
    ctx.fillStyle = gradient(0, ground, 0, 322, '#b37146', '#593042');
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const x = bridgeEnd + 12 * i;
      rect(x, ground, 11.5, 13, i % 2 ? '#e9ad66' : '#ffd996');
      rect(x, ground, 12, 3, '#fff6bd');
      rect(x+2, ground+16, 8, 4, '#fad08988');
    }
  }
  function backside() {
    landscape(true);
    bank(0, 386, true);
    [34,95,121,254,305].forEach(x => pine(x, 60 + x % 50, true));
    bridge();
  }
  function traveler() {
    const phase = time * (walking ? 15 : 3);
    const step = walking ? Math.sin(phase) * 6 : 0;
    ctx.save();
    ctx.translate(hero, ground);
    rect(-5-step, -12, 5, 12, '#11152e');
    rect(1+step, -12, 5, 12, '#11152e');
    ctx.translate(0, -Math.abs(Math.sin(phase)) * (walking ? 3 : 1.5));
    polygon('#ef4b40', -3,-26, -27,-24+Math.sin(time*6)*4, -17,-18, -3,-19);
    polygon('#ff9c38', -6,-26, 5,-26, 10,-6, -11,-6);
    circle(0,-32,12,'#ffcb57');
    circle(4,-31,8,'#221e3b');
    circle(7,-32,2,'#fffce8');
    rect(-9,-24,18,5,'#e83d34');
    glow(12,-14,19,'#ffcc67aa');
    circle(12,-14,4,'#fff9bf');
    ctx.restore();
  }

  function draw() {
    rect(0, 0, W, H, '#101529');
    if (preview) {
      backside();
      label('纸背  ·  隐藏石桥 →', 535, 225, '#fffbe0');
      return;
    }
    ctx.save();
    clip(0, foldX);
    landscape(false);
    bank(0, left, false);
    bank(right, W-right, false);
    [10,142,175,217,302,331,626,666,705].forEach(x => pine(x, 43+x%73, false));
    if (edge < W) {
      rect(edge-24, 0, 24, H, gradient(edge-24,0,edge,0,'transparent','#06071daf'));
      ctx.save();
      clip(edge, foldX-edge);
      ctx.translate(2 * foldX, 0);
      ctx.scale(-1, 1);
      backside();
      ctx.restore();
      // The destination ledge stays anchored on the visible side of the crease.
      if (foldX > right) bank(Math.max(edge, right), W, true);
      rect(edge, 0, 2, H, '#fff3bd');
      const curl = Math.min(28, foldX-edge);
      rect(foldX-curl, 0, curl, H, gradient(foldX-curl,0,foldX,0,
        'transparent','#82350d42','#fff7c9cf','#a46538'));
    }
    flag();
    traveler();
    if (won) {
      for (let i = 0; i < 50; i++) {
        rect(goal-110+i*37%140, (i*71+time*65)%242, 4, 6, ['#ff7571','#fff29a','#abffea'][i%3]);
      }
      label('✦  旅人已抵达终点！', 275, 58, '#fff9bd');
    }
    const grip = Math.min(edge, foldX-34);
    polygon('#f8deb0', grip, H, grip+34, H-34, grip+34, H);
    polygon('#fff8d6', grip, H, grip+24, H-34, grip+34, H-34);
    ctx.restore();
    if (foldX < W-54) label('折痕 L', foldX+9, 31, '#ffda94');
  }

  function update() {
    foldX = W - travel * amount / 200;
    edge = 2 * foldX - W;
    connected = Math.abs(edge-left) < 0.01 && Math.abs(2*foldX-bridgeEnd-right) < 0.01;
    const percent = Math.round(amount) + '%';
    value.textContent = percent;
    progress.textContent = '翻折进度：' + percent;
    equation.textContent = 'x′ = 2 × ' + Math.round(foldX) + ' − x';
    side.textContent = '当前露出：' + (preview ? '纸背预览' : amount ? '正面与金色纸背' : '正面地图');
    box.classList.toggle('good', connected);
    box.classList.toggle('bad', !connected);
    status.textContent = won ? '🏆 顺利抵达' : walking ? '旅人过桥中' :
      connected ? '✅ 石桥接通' : amount ? '石桥未对齐' : '❌ 深渊阻断';
    walk.disabled = !connected || walking || preview || target !== 50;
    slider.disabled = fold.disabled = peek.disabled = walking;
    peek.setAttribute('aria-pressed', String(preview));
    peek.classList.toggle('active-good', preview);
    peek.textContent = preview ? '🔄 返回折纸地图' : '🔄 透视纸张背面隐藏地图';
  }
  function moveTo(n) {
    if (walking) return;
    preview = won = false;
    hero = start;
    target = clamp(Math.round(n));
    slider.value = target;
    update();
  }
  fold.onclick = () => moveTo(50);
  slider.oninput = () => moveTo(+slider.value);
  peek.onclick = () => { preview = !preview; update(); };
  walk.onclick = () => {
    if (walk.disabled) return;
    hero = start;
    won = false;
    walking = true;
    update();
  };
  function pointerX(e) {
    const bounds = canvas.getBoundingClientRect();
    return (e.clientX - bounds.left) * W / bounds.width;
  }
  canvas.onpointerdown = e => {
    if (walking || preview || !e.isPrimary || e.button !== 0) return;
    const x = pointerX(e);
    if (x < edge-51 || x > foldX+12) return;
    drag = { id: e.pointerId, x, amount, speed: x > edge+51 ? 2 : 1 };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const n = drag.amount + (drag.x-pointerX(e)) * drag.speed * 100 / travel;
    moveTo(Math.abs(n-50) < 1.6 ? 50 : n);
  };
  canvas.onlostpointercapture = () => { drag = null; };

  function tick(now) {
    const dt = last === null ? 0 : Math.min((now-last)/1000, .05);
    last = now;
    time += dt;
    if (amount !== target) {
      amount += (target-amount) * (1-Math.exp(-dt*(drag ? 32 : 10)));
      if (Math.abs(amount-target) < .05) amount = target;
      update();
    }
    if (walking) {
      hero = Math.min(goal, hero + dt*135);
      if (hero === goal) {
        walking = false;
        won = true;
        update();
      }
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function visible(on) {
    if (on && frame === null) frame = requestAnimationFrame(tick);
    if (!on) {
      cancelAnimationFrame(frame);
      frame = last = null;
    }
  }
  update();
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => visible(entry.isIntersecting)).observe(canvas);
  } else visible(true);
})();
