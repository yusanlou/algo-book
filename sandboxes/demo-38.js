(() => {
  const $ = (id) => document.getElementById('v38-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'),
    turn = 2 * Math.PI,
    speed = 66,
    radius = 6;
  let agents,
    hall = false,
    avoid = true,
    paused = false,
    visible = false,
    hits,
    rest,
    last,
    frame,
    elapsed;
  const trailLength = 153;
  let time, pulses;
  const samples = [];
  for (const scale of [1, 0.82, 0.55, 0.28, 0]) {
    for (let i = -24; i < 24; i++) {
      samples.push([scale * Math.cos((turn * i) / 48), scale * Math.sin((turn * i) / 48)]);
      if (!scale) break;
    }
  }
  function reset() {
    time = 0;
    pulses = [];
    rest = hits = elapsed = 0;
    agents = Array.from({ length: 24 }, (_, i) => {
      const a = (turn * i) / 24,
        side = i < 12 ? 1 : -1;
      const x = hall ? 360 - side * 295 : 360 + 175 * Math.cos(a);
      const y = hall ? 56 + (i % 12) * 28 : 210 + 175 * Math.sin(a);
      return {
        x,
        y,
        sx: x,
        sy: y,
        gx: 720 - x,
        gy: hall ? y : 420 - y,
        vx: 0,
        vy: 0,
        color: hall ? (side > 0 ? '#4adfff' : '#ff9c64') : 'hsl(' + (180 + i * 12) + ' 90% 69%)',
        trail: [[x, y]],
        flash: 0,
      };
    });
    plan();
    draw();
  }
  function plan() {
    const tau = +$('tau').value;
    for (const p of agents) {
      const dx = p.gx - p.x,
        dy = p.gy - p.y,
        d = Math.hypot(dx, dy);
      p.ix = d ? (speed * dx) / d : 0;
      p.iy = d ? (speed * dy) / d : 0;
      p.ax = p.ix;
      p.ay = p.iy;
      if (!avoid || p.done) continue;
      // 对称的迎面相遇统一向右让。圆环按相邻两人的安全间距估算转弯半径。
      if (hall) {
        const gap = Math.abs(360 - p.x);
        const offset = Math.max(0, Math.min(1, (speed * tau + 55 - gap) / 55));
        const angle = Math.atan2((p.gy + Math.sign(dx) * 7 * offset - p.y) * 4, dx > 0 ? speed : -speed);
        p.ax = speed * Math.cos(angle);
        p.ay = speed * Math.sin(angle);
      } else {
        const r = Math.hypot(p.x - 360, p.y - 210);
        const clearance = (radius + 1.5) / Math.sin(Math.PI / 24);
        if ((360 - p.x) * dx + (210 - p.y) * dy > 0 && r > clearance) {
          const blend = Math.min(1, (r - clearance) / (tau * speed));
          const angle = Math.atan2(210 - p.y, 360 - p.x) + Math.asin(clearance / r) * (1 - blend);
          p.ax = speed * Math.cos(angle);
          p.ay = speed * Math.sin(angle);
        }
      }
    }
    for (const p of agents) {
      if (p.done || !avoid) {
        p.nx = p.ix;
        p.ny = p.iy;
        continue;
      }
      const neighbors = [];
      for (const q of agents) {
        const x = q.x - p.x,
          y = q.y - p.y;
        if (q !== p && Math.hypot(x, y) < 2 * speed * tau + 16)
          neighbors.push({ x, y, u: p.ax + q.ax, v: p.ay + q.ay });
      }
      let best = Infinity;
      for (const [c, s] of samples) {
        const vx = p.ax * c - p.ay * s,
          vy = p.ay * c + p.ax * s;
        let cost = (vx - p.ax) ** 2 + (vy - p.ay) ** 2 + 0.12 * ((vx - p.vx) ** 2 + (vy - p.vy) ** 2);
        if (cost >= best) continue;
        // 假设对方承担另一半修正，预测相对速度为 2v - (vA + vB)。
        for (const n of neighbors) {
          const u = 2 * vx - n.u,
            v = 2 * vy - n.v;
          const t = Math.min(tau, (u * n.x + v * n.y) / (u * u + v * v + 1e-8));
          if (t <= 0) continue;
          const shortfall = 14 ** 2 - (n.x - t * u) ** 2 - (n.y - t * v) ** 2;
          if (shortfall > 0) cost += (shortfall * 8) / (t + 0.05) ** 2;
          if (cost >= best) break;
        }
        if (cost < best) {
          best = cost;
          p.nx = vx;
          p.ny = vy;
        }
      }
    }
  }
  function tick(dt) {
    time += dt;
    pulses = pulses.filter((b) => (b.age += dt) < 0.58);
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0)
        for (const p of agents) {
          [p.sx, p.gx] = [p.gx, p.sx];
          [p.sy, p.gy] = [p.gy, p.sy];
          p.done = false;
        }
      return;
    }
    plan();
    for (const p of agents) {
      p.flash = Math.max(0, p.flash - dt);
      p.vx = p.nx;
      p.vy = p.ny;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      if (Math.hypot(p.x - p.gx, p.y - p.gy) < 2) {
        p.done = true;
        p.x = p.gx;
        p.y = p.gy;
        p.vx = p.vy = 0;
      }
      p.trail.push([p.x, p.y]);
      if (p.trail.length > trailLength) p.trail.shift();
    }
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < i; j++) {
        const p = agents[i],
          q = agents[j];
        if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < 4 * radius ** 2) {
          // 同一处密集穿模合并成一次冲击，计数仍逐对逐帧累计。
          const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2;
          if (!pulses.some((b) => b.age < 0.17 && Math.hypot(b.x - x, b.y - y) < 26))
            pulses.push({ x, y, age: 0 });
          p.flash = q.flash = 0.24;
          hits++;
        }
      }
    if (agents.every((p) => p.done)) rest = 0.85;
  }
  function circle(x, y, r, color, fill = false) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, turn);
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
  function arrow(p, x, y, color, width, scale = 1) {
    const len = Math.hypot(x, y) * scale;
    if (!len) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(y, x));
    const tip = Math.min(len * 0.6, 8 + width);
    ctx.fillStyle = color;
    ctx.shadowColor = '#020817';
    ctx.shadowBlur = 4;
    ctx.fillRect(0, -width / 2, len - tip + 1, width);
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(len - tip, -tip / 2);
    ctx.lineTo(len - tip, tip / 2);
    ctx.fill();
    ctx.restore();
  }

  function ribbon(p) {
    const path = p.trail;
    ctx.strokeStyle = p.color;
    // 分段收尖，宽而淡的外层包住亮芯。
    for (let end = path.length - 1; end > 0; end -= 9) {
      const start = Math.max(0, end - 9);
      const strength = 1 - (path.length - 1 - end) / trailLength;
      ctx.beginPath();
      ctx.moveTo(...path[start]);
      for (let i = start + 1; i <= end; i++) ctx.lineTo(...path[i]);
      ctx.lineWidth = 13 * strength;
      ctx.globalAlpha = 0.09 * strength;
      ctx.stroke();
      ctx.lineWidth = 7 * strength;
      ctx.globalAlpha = 0.24 * strength;
      ctx.stroke();
      ctx.lineWidth = 2.6 * strength;
      ctx.globalAlpha = 0.85 * strength ** 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const sky = ctx.createRadialGradient(360, 210, 5, 360, 210, 390);
  sky.addColorStop(0, '#142f49');
  sky.addColorStop(0.55, '#0a1a32');
  sky.addColorStop(1, '#040a18');
  function draw() {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#86dfff24';
    for (let x = 0; x < 720; x += 20)
      for (let y = 10; y < 420; y += 20) ctx.fillRect(x, y, 1, 1);
    ctx.lineWidth = 1;
    if (hall) {
      ctx.fillStyle = '#6fa7c4';
      for (const y of [32, 386]) ctx.fillRect(0, y, 720, 2);
      ctx.fillStyle = '#92d8ff32';
      for (let y = 70; y < 380; y += 28)
        for (let x = 0; x < 720; x += 20) ctx.fillRect(x, y, 7, 1);
    } else {
      ctx.save();
      ctx.setLineDash([3, 6]);
      for (const r of [58, 116, 175]) circle(360, 210, r, '#74c9ff44');
      ctx.translate(360, 210);
      ctx.fillStyle = '#82cbff66';
      for (let i = 0; i < 120; i++) {
        ctx.fillRect(187, 0, i % 5 ? 3 : 8, 1);
        ctx.rotate(turn / 120);
      }
      ctx.restore();
    }
    const p = agents[0], debug = $('opt-debug').checked;
    if (debug) {
      const r = speed * Number($('tau').value);
      circle(p.x, p.y, r, '#53ffbd08', true);
      circle(p.x, p.y, r * (time % 1), '#5fffc333');
      ctx.setLineDash([4, 5]);
      circle(p.x, p.y, r, '#72ffd66b');
      ctx.setLineDash([]);
    }
    for (const a of agents) circle(a.gx, a.gy, 8, a.color);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const a of agents) ribbon(a);
    ctx.restore();
    ctx.save();
    for (const a of agents) {
      const color = a.flash ? '#ff1739' : a.color;
      ctx.shadowColor = color;
      ctx.shadowBlur = a.flash ? 20 : 10;
      circle(a.x, a.y, radius, color, true);
      ctx.shadowBlur = 0;
      circle(a.x, a.y, radius, a.flash ? '#ff9182' : '#ffffffbd');
      circle(a.x - 1, a.y - 1, 2.1, '#ffffffcf', true);
    }
    for (const b of pulses) {
      const f = 1 - b.age / 0.58;
      ctx.globalAlpha = f;
      ctx.shadowBlur = 0;
      ctx.shadowColor = '#ff002b';
      ctx.lineWidth = 1 + 3 * f;
      const r = 8 + 58 * (1 - f * f);
      circle(b.x, b.y, r, '#ff092932', true);
      ctx.shadowBlur = 10;
      circle(b.x, b.y, r, '#ff2647');
      ctx.lineWidth = 1.5;
      circle(b.x, b.y, r * 0.83, '#ffb6a8');
    }
    ctx.restore();
    const green = '#44ff97';
    if (debug) {
      if (!p.done) {
        arrow(p, p.ix, p.iy, green, 5);
        arrow(p, p.nx, p.ny, 'white', 2.5, 0.76);
      }
      ctx.lineWidth = 2;
      circle(p.x, p.y, 10, 'white');
      circle(p.x, p.y, 7, '#081528', true);
      ctx.font = 'bold 12px system-ui';
      ctx.fillStyle = 'white';
      ctx.fillText('1', p.x - 3.5, p.y + 4);
    }
    ctx.fillStyle = '#030b19de';
    ctx.fillRect(8, 4, debug ? 326 : 98, 28);
    ctx.font = 'bold 13px system-ui';
    ctx.fillStyle = avoid ? '#56edba' : '#ff7888';
    ctx.fillText(avoid ? '● 互惠避让' : '● 无避障', 18, 23);
    if (debug) {
      arrow({ x: 108, y: 18 }, 24, 0, green, 3);
      arrow({ x: 216, y: 18 }, 24, 0, 'white', 3);
      ctx.fillStyle = green;
      ctx.fillText('理想速度', 139, 23);
      ctx.fillStyle = 'white';
      ctx.fillText('安全速度', 247, 23);
    }
    $('metric-col').textContent = hits + ' 次';
    $('metric-arr').textContent = agents.filter((p) => p.done).length + ' / 24';
    $('box-col').className = 'metric-box ' + (hits ? 'bad' : 'good');
  }
  function loop(t) {
    elapsed += Math.max(0, Math.min(0.08, (t - last) / 1000));
    last = t;
    while (elapsed >= 1 / 60) {
      tick(1 / 60);
      elapsed -= 1 / 60;
    }
    draw();
    frame = requestAnimationFrame(loop);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (!paused && visible) frame = requestAnimationFrame(loop);
  }
  function choose() {
    $('mode-none').classList.toggle('active-bad', !avoid);
    $('mode-orca').classList.toggle('active-good', avoid);
    $('scene-circle').classList.toggle('active', !hall);
    $('scene-hall').classList.toggle('active', hall);
    reset();
  }
  $('mode-none').onclick = () => {
    avoid = false;
    choose();
  };
  $('mode-orca').onclick = () => {
    avoid = true;
    choose();
  };
  $('scene-circle').onclick = () => {
    hall = false;
    choose();
  };
  $('scene-hall').onclick = () => {
    hall = true;
    choose();
  };
  $('reset').onclick = reset;
  $('tau').oninput = () => {
    $('val-tau').textContent = (+$('tau').value).toFixed(1) + ' s';
    plan();
    draw();
  };
  $('opt-debug').onchange = draw;
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
  };
  choose();
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
