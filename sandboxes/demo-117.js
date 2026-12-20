(() => {
  const byId = id => document.getElementById(id);
  const canvas = byId('v117-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const saw = byId('v117-mode-saw');
  const flat = byId('v117-mode-flat');
  const play = byId('v117-play');
  const slider = byId('v117-spike');
  const value = byId('v117-val-spike');
  const box = byId('v117-box-feel');
  const feel = byId('v117-metric-feel');
  const minute = byId('v117-metric-min');
  const ratio = byId('v117-metric-ratio');
  const peaks = byId('v117-metric-peaks');

  const W = 720, H = 420, left = 54, right = 694;
  const green = '#48eac4', red = '#ff647e', gold = '#ffcf70';
  const muted = '#a1b5cb', white = '#eef6ff', grid = '#26384f';
  const upgrades = [4, 9, 14, 18];
  const rewards = ['换装', '遗物', '超武', '觉醒'];
  const x = t => left + 32 * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const backdrop = document.createElement('canvas');
  const g = backdrop.getContext('2d');
  let rhythmic = true, time = 0, running = false, visible = true;
  let frame = null, last = null, spike, ceiling;

  // 怪物按默认成长速度独立设计，调整装备时保留同一批敌人。
  function sample(t, stage = upgrades.filter(u => u <= t).length) {
    if (!rhythmic) {
      const power = 100 + 35 * t;
      return { t, player: power, enemy: power, r: 1 };
    }
    const base = 100 * (1 + t * 0.02);
    const player = base * spike ** stage;
    const start = upgrades[stage - 1] || 0;
    const end = upgrades[stage];
    const rise = end ? clamp((t - start - 2) / (end - start - 2), 0, 1) : 0;
    const surge = end ? clamp(t - end + 1, 0, 1) : 0;
    const enemy = 100 * (1 + start * 0.02) * 1.6 ** stage *
      (0.69 + 0.31 * rise + 0.4 * surge);
    return { t, player, enemy, r: player / enemy };
  }

  // 对数刻度让相同百分比的成长在前后期看起来一样高。
  const y = power => 265 - 191 * Math.log(power / 50) / Math.log(ceiling / 50);
  const moodY = r => 354 - 27 * Math.tanh(2.6 * Math.log(r));
  function label(c, str, px, py, color = muted, align = 'left', size = 12) {
    c.font = '600 ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(str, px, py);
  }
  function line(c, a, b, d, e, color, width = 1) {
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(d, e);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function dot(c, px, py, color, radius) {
    c.beginPath();
    c.arc(px, py, radius, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }

  function rebuild() {
    spike = Number(slider.value);
    value.textContent = spike.toFixed(1) + '×';
    slider.disabled = !rhythmic;
    saw.classList.toggle('active-good', rhythmic);
    flat.classList.toggle('active-bad', !rhythmic);
    saw.setAttribute('aria-pressed', String(rhythmic));
    flat.setAttribute('aria-pressed', String(!rhythmic));
    peaks.textContent = '全局质变次数：' + (rhythmic ? upgrades.length : 0) + ' 次';
    ceiling = Math.max(1000, sample(20).player * 1.08);
    const points = [];
    for (let i = 0; i <= 640; i++) {
      const t = i / 32;
      const index = upgrades.indexOf(t);
      // 在同一横坐标保留换装前后两个值，画出垂直阶梯。
      if (index >= 0) points.push(sample(t, index));
      points.push(sample(t));
    }
    g.fillStyle = '#0e192b';
    g.fillRect(0, 0, W, H);
    label(g, '战力（对数刻度）', 15, 49);
    label(g, '玩家战力', 41, 21, green, 'left', 14);
    line(g, 15, 21, 35, 21, green, 3);
    label(g, '怪物难度', 139, 21, red, 'left', 14);
    line(g, 113, 21, 133, 21, red, 3);
    label(g, '■ 爽感碾压区', 215, 21, green);
    label(g, '■ 绝望高压区', 315, 21, red);
    for (const p of [50, 100, 200, 400, 800, 1600, 3200]) {
      if (p > ceiling) break;
      line(g, left, y(p), right, y(p), grid);
      label(g, String(p), left - 9, y(p), muted, 'right');
    }
    for (let t = 0; t <= 20; t += 2) {
      line(g, x(t), 71, x(t), 265, grid);
      label(g, t + (t === 20 ? ' 分' : ''), x(t), 283, muted, 'center');
    }
    label(g, '情绪起伏', 14, 308, white, 'left', 14);
    label(g, '点击图表跳转 · 1 秒模拟 1 分钟', right, 308, muted, 'right');
    label(g, '爽快', 15, 332, green);
    label(g, '紧张', 15, 376, red);
    line(g, left, 354, right, 354, '#495c74');
    const player = new Path2D(), enemy = new Path2D(), mood = new Path2D();
    for (const p of points) {
      player.lineTo(x(p.t), y(p.player));
      enemy.lineTo(x(p.t), y(p.enemy));
      mood.lineTo(x(p.t), moodY(p.r));
    }
    function shade(upper, lower, color) {
      const area = new Path2D(upper);
      area.lineTo(right, 265);
      area.lineTo(left, 265);
      area.closePath();
      const mask = new Path2D(lower);
      mask.lineTo(right, 71);
      mask.lineTo(left, 71);
      mask.closePath();
      g.save();
      g.clip(mask);
      g.fillStyle = color;
      g.fill(area);
      g.restore();
    }
    if (rhythmic) {
      shade(player, enemy, 'rgba(28,224,174,.28)');
      shade(enemy, player, 'rgba(245,44,88,.43)');
      upgrades.forEach((t, i) => {
        const bossY = y(sample(t, i).enemy);
        line(g, x(t), 67, x(t), 265, '#ffcf7044');
        label(g, t + '′ ' + rewards[i], x(t), 50, gold, 'center');
        label(g, 'BOSS', x(t) - 5, bossY - 11, red, 'right', 11);
        dot(g, x(t), bossY, red, 4);
        dot(g, x(t), y(sample(t).player), gold, 5);
      });
    } else {
      label(g, '同步成长 · 全程 1 : 1', 360, 50, white, 'center', 14);
    }
    g.lineJoin = 'round';
    g.lineWidth = 2.8;
    g.strokeStyle = green;
    g.stroke(player);
    if (!rhythmic) g.setLineDash([7, 7]);
    g.strokeStyle = red;
    g.stroke(enemy);
    g.setLineDash([]);
    const tint = g.createLinearGradient(0, 345, 0, 363);
    tint.addColorStop(0, green);
    tint.addColorStop(0.5, muted);
    tint.addColorStop(1, red);
    g.strokeStyle = tint;
    g.stroke(mood);
    draw();
  }

  function draw() {
    const p = sample(time);
    const level = Math.min(20, 1 + Math.floor(time));
    const color = p.r > 1 ? green : p.r < 1 ? red : white;
    const feeling = !rhythmic ? '😐 一成不变' : p.r > 1.2 ? '🔥 无双割草！'
      : p.r < 0.9 ? '😰 高压苦战' : p.r > 1 ? '🙂 略占上风' : '⚔️ 势均力敌';
    box.classList.toggle('good', p.r > 1);
    box.classList.toggle('bad', p.r < 1);
    feel.textContent = feeling;
    ratio.textContent = p.r.toFixed(2) + '×';
    minute.textContent = '第 ' + time.toFixed(1) + ' 分钟 · Lv.' + level;
    ctx.drawImage(backdrop, 0, 0, W, H);
    const px = x(time);
    label(ctx, 'Lv.' + level + '   ' + feeling, right, 21, color, 'right', 15);
    ctx.setLineDash([4, 4]);
    line(ctx, px, 68, px, 384, '#ffffff99');
    ctx.setLineDash([]);
    dot(ctx, px, y(p.enemy), red, 5);
    dot(ctx, px, y(p.player), white, 7);
    dot(ctx, px, y(p.player), green, 4.5);
    dot(ctx, px, moodY(p.r), color, 5);
    label(ctx, '玩家 ' + Math.round(p.player), left, 401, green, 'left', 14);
    label(ctx, '怪物 ' + Math.round(p.enemy), 195, 401, red, 'left', 14);
    label(ctx, time.toFixed(1) + ' / 20 分钟    ·    压制比 ' + ratio.textContent,
      right, 401, color, 'right', 14);
  }

  function sync() {
    play.textContent = running ? '⏸ 暂停试玩' : time === 20 ? '↻ 重新试玩'
      : time > 0 ? '▶ 继续试玩' : '▶ 播放 20 分钟心流试玩探针';
    if (running && visible && !document.hidden) {
      if (frame === null) frame = requestAnimationFrame(tick);
    } else {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = last = null;
    }
  }
  function tick(now) {
    frame = null;
    if (last !== null) time = Math.min(20, time + (now - last) / 1000);
    last = now;
    draw();
    if (time === 20) {
      running = false;
      sync();
    } else frame = requestAnimationFrame(tick);
  }
  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = backdrop.width = Math.round(W * scale);
    canvas.height = backdrop.height = Math.round(H * scale);
    for (const c of [ctx, g]) c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    rebuild();
  }
  saw.addEventListener('click', () => { rhythmic = true; rebuild(); });
  flat.addEventListener('click', () => { rhythmic = false; rebuild(); });
  slider.addEventListener('input', rebuild);
  play.addEventListener('click', () => {
    if (time === 20) time = 0;
    running = !running;
    draw();
    sync();
  });
  canvas.style.cursor = 'crosshair';
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    time = clamp(((event.clientX - rect.left) * W / rect.width - left) / 32, 0, 20);
    if (time === 20) running = false;
    last = null;
    draw();
    sync();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', resize);
  resize();
  sync();
})();
