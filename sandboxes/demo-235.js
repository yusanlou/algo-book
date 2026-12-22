(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const canvas = byId('v235-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const naiveButton = byId('v235-mode-naive');
  const tiledButton = byId('v235-mode-tiled');
  const heatButton = byId('v235-toggle-heat');
  const burstButton = byId('v235-burst');
  const countSlider = byId('v235-slider-count');
  const radiusSlider = byId('v235-slider-rad');
  const countLabel = byId('v235-val-count');
  const radiusLabel = byId('v235-val-rad');
  const opsBox = byId('v235-box-ops');
  const avgLabel = byId('v235-metric-avg');
  const saveLabel = byId('v235-metric-save');
  const lightsLabel = byId('v235-metric-lights');
  const maxLabel = byId('v235-metric-max');

  const W = 720, H = 420, size = 60, cols = W / size;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const sx = canvas.width / W, sy = canvas.height / H;
  ctx.scale(sx, sy);

  const tiles = Array.from({ length: cols * H / size }, (_, i) => ({
    x: i % cols * size, y: Math.floor(i / cols) * size, local: []
  }));
  const colors = ['#00eaff', '#ff209b', '#ffac24', '#09ff97', '#9950ff'];
  const lights = [];
  let radius = +radiusSlider.value;
  let tiled = true, heat = false, hovered = null;
  let time = 0, last = 0, frame = 0;

  // Cache the masonry and the five light profiles outside the animation loop.
  function makeFloor() {
    const floor = document.createElement('canvas');
    floor.width = canvas.width;
    floor.height = canvas.height;
    const g = floor.getContext('2d');
    g.scale(sx, sy);
    g.fillStyle = '#030512';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 30) {
      for (let x = 0; x < W; x += 30) {
        g.fillStyle = 'hsl(226 40% ' + (8 + Math.random() * 5) + '%)';
        g.fillRect(x + 1, y + 1, 28, 28);
        g.fillStyle = '#93cbff1c';
        g.fillRect(x + 2, y + 1, 26, 1);
        for (let i = 0; i < 12; i++) {
          g.fillRect(x + Math.random() * 28, y + Math.random() * 28, 1, 1);
        }
      }
    }
    for (const y of [90, 330]) {
      for (const x of [90, 270, 450, 630]) {
        g.save();
        g.translate(x, y);
        g.fillStyle = '#01010ccc';
        g.fillRect(-20, -14, 46, 46);
        for (const [r, offset, color] of [
          [22, 3, '#191f38'], [17, 0, '#080c1e'], [19, -5, '#252e48'], [14, -5, '#101529']
        ]) {
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i + 0.5) * Math.PI / 4;
            g.lineTo(Math.cos(a) * r, offset + Math.sin(a) * r);
          }
          g.closePath();
          g.fillStyle = color;
          g.fill();
          g.strokeStyle = '#586883';
          g.stroke();
        }
        g.rotate(Math.PI / 4);
        g.strokeStyle = '#56deff99';
        g.strokeRect(-7, -7, 7, 7);
        g.restore();
      }
    }
    return floor;
  }

  function makeGlow(color) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 512;
    const g = sprite.getContext('2d');
    const glow = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    for (const [stop, alpha] of [[0, 'ff'], [.05, 'c0'], [.16, '62'],
      [.35, '2b'], [.65, '0e'], [1, '00']]) {
      glow.addColorStop(stop, color + alpha);
    }
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 512);
    return sprite;
  }

  const floor = makeFloor();
  const glows = colors.map(makeGlow);

  function setCount(target, origin) {
    target = Math.min(+countSlider.max, Math.max(+countSlider.min, target));
    if (lights.length > target) lights.length = target;
    while (lights.length < target) {
      const angle = Math.random() * Math.PI * 2;
      const speed = origin ? 120 + Math.random() * 300 : 0;
      lights.push({
        x: origin ? origin.x : Math.random() * W,
        y: origin ? origin.y : Math.random() * H,
        vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
        angle, speed: 12 + Math.random() * 23,
        phase: Math.random() * Math.PI * 2, color: lights.length % colors.length
      });
    }
    countSlider.value = target;
    countLabel.textContent = lightsLabel.textContent = target + ' 盏';
  }

  function burst(amount, origin) {
    // At capacity, recycle the oldest lights so clicks still produce fireworks.
    const overflow = lights.length + amount - Number(countSlider.max);
    if (overflow > 0) lights.splice(0, overflow);
    setCount(lights.length + amount, origin);
  }

  function move(dt) {
    const decay = Math.exp(-2.4 * dt);
    for (const l of lights) {
      l.angle += Math.sin(time * .8 + l.phase) * dt;
      l.x += (Math.cos(l.angle) * l.speed + l.vx) * dt;
      l.y += (Math.sin(l.angle) * l.speed + l.vy) * dt;
      l.vx *= decay;
      l.vy *= decay;
      if (l.x < 0 || l.x > W) {
        l.x = l.x < 0 ? -l.x : 2 * W - l.x;
        l.angle = Math.PI - l.angle;
        l.vx *= -1;
      }
      if (l.y < 0 || l.y > H) {
        l.y = l.y < 0 ? -l.y : 2 * H - l.y;
        l.angle *= -1;
        l.vy *= -1;
      }
    }
  }

  function cull() {
    let total = 0, peak = 0;
    for (const tile of tiles) {
      tile.local.length = 0;
      for (const l of lights) {
        // Squared distance to the nearest point of the closed tile rectangle.
        const dx = Math.max(tile.x - l.x, 0, l.x - tile.x - size);
        const dy = Math.max(tile.y - l.y, 0, l.y - tile.y - size);
        if (dx * dx + dy * dy <= radius * radius) tile.local.push(l);
      }
      total += tile.local.length;
      peak = Math.max(peak, tile.local.length);
    }
    const avg = tiled ? total / tiles.length : lights.length;
    const saved = Math.round(100 * (1 - avg / lights.length));
    avgLabel.textContent = avg.toFixed(1) + ' 盏';
    saveLabel.textContent = '相比传统前向减少 ' + saved + '%';
    maxLabel.textContent = '最拥挤单格：' + peak + ' 盏灯';
    return peak;
  }

  function illuminate(list) {
    for (const l of list) {
      ctx.drawImage(glows[l.color], l.x - radius, l.y - radius, radius * 2, radius * 2);
    }
  }

  function drawLights() {
    ctx.drawImage(floor, 0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, 1000 / (radius * Math.sqrt(lights.length)));
    if (tiled) {
      // Snap shared clip edges to device pixels to avoid seams at fractional DPR.
      for (const { x, y, local } of tiles) {
        if (!local.length) continue;
        const left = Math.round(x * sx), top = Math.round(y * sy);
        ctx.save();
        ctx.beginPath();
        ctx.rect(left / sx, top / sy, (Math.round((x + size) * sx) - left) / sx,
          (Math.round((y + size) * sy) - top) / sy);
        ctx.clip();
        illuminate(local);
        ctx.restore();
      }
    } else {
      illuminate(lights);
    }
    ctx.globalAlpha = 1;
    for (const l of lights) {
      ctx.fillStyle = colors[l.color];
      ctx.fillRect(l.x - 6, l.y - .5, 12, 1);
      ctx.fillRect(l.x - .5, l.y - 4, 1, 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 1.8 + .4 * Math.sin(3 * time + l.phase), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawGrid(peak) {
    ctx.strokeStyle = '#67dfff40';
    for (const { x, y, local } of tiles) {
      if (heat) {
        const hue = 225 * (1 - local.length / peak);
        ctx.fillStyle = 'hsla(' + hue + ',95%,50%,.38)';
        ctx.fillRect(x, y, size, size);
      }
      ctx.strokeRect(x + .5, y + .5, size - 1, size - 1);
    }
    if (hovered) {
      const { x, y, local } = hovered;
      const color = tiled ? '#37ffff' : '#ff334e';
      ctx.save();
      ctx.strokeStyle = ctx.shadowColor = color;
      ctx.shadowBlur = 5 * dpr;
      ctx.globalAlpha = tiled ? .93 : .66;
      for (const l of tiled ? local : lights) {
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 30);
        ctx.lineTo(l.x, l.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = color + '30';
      ctx.fillRect(x, y, size, size);
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      ctx.restore();
    }
    if (!heat) return;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    for (const { x, y, local } of tiles) {
      ctx.fillStyle = '#03081ddb';
      ctx.fillRect(x + 4, y + 4, 27, 17);
      ctx.fillStyle = '#fff';
      ctx.fillText(local.length, x + 17.5, y + 17);
    }
  }

  function toggle(button, on, style = 'active-good') {
    button.classList.toggle(style, on);
    button.setAttribute('aria-pressed', String(on));
  }

  function setMode(value) {
    tiled = value;
    toggle(naiveButton, !tiled, 'active-bad');
    toggle(tiledButton, tiled);
    opsBox.classList.toggle('good', tiled);
    opsBox.classList.toggle('bad', !tiled);
  }

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W - .001, (event.clientX - rect.left) * W / rect.width)),
      y: Math.max(0, Math.min(H - .001, (event.clientY - rect.top) * H / rect.height))
    };
  }

  canvas.addEventListener('pointermove', event => {
    const { x, y } = position(event);
    hovered = tiles[Math.floor(y / size) * cols + Math.floor(x / size)];
  });
  canvas.addEventListener('pointerleave', () => { hovered = null; });
  canvas.addEventListener('click', event => burst(10, position(event)));
  burstButton.addEventListener('click', () => burst(40));
  naiveButton.addEventListener('click', () => setMode(false));
  tiledButton.addEventListener('click', () => setMode(true));
  heatButton.addEventListener('click', () => toggle(heatButton, heat = !heat));
  countSlider.addEventListener('input', () => setCount(+countSlider.value));
  radiusSlider.addEventListener('input', () => {
    radius = +radiusSlider.value;
    radiusLabel.textContent = radius + ' px';
  });

  function animate(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    move(dt);
    const peak = cull();
    drawLights();
    drawGrid(peak);
    frame = requestAnimationFrame(animate);
  }

  setCount(+countSlider.value);
  radiusLabel.textContent = radius + ' px';
  setMode(true);
  toggle(heatButton, heat);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!frame) frame = requestAnimationFrame(animate);
      } else {
        cancelAnimationFrame(frame);
        frame = last = 0;
      }
    }).observe(canvas);
  } else {
    frame = requestAnimationFrame(animate);
  }
})();
