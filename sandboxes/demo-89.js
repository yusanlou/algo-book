(() => {
  'use strict';
  const byId = id => document.getElementById('v89-' + id);
  const canvas = byId('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const keys = ['war', 'rog', 'mag', 'tnk'];
  const sliders = keys.map(byId);
  const labels = keys.map(key => byId('val-' + key));
  const names = ['狂战士', '剧毒贼', '烈焰法', '冰霜坦'];
  const icons = ['⚔️', '☠️', '🔥', '❄️'];
  const colors = ['#a599ff', '#60edb1', '#ff936e', '#65caff'];
  const defaults = [26, 7, 36, 15];
  const maxHP = [150, 125, 115, 165];
  const pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
  const total = 10000;

  // One round gives each survivor one action. The tank always responds second.
  function simulateFight(a, b, [attack, stacks, critRate, shield], random) {
    const hp = maxHP.slice();
    let poison = 0;
    const first = b === 3 ? a : b === 2 || random() < 0.5 ? b : a;
    let actor = first;
    for (let turn = 1; ; turn++) {
      const target = a + b - actor;
      const rage = actor === 0 && hp[0] < maxHP[0] / 2;
      const critical = actor === 2 && random() * 100 < critRate;
      let damage;
      switch (actor) {
        case 0: damage = attack * (rage ? 1.2 : 1); break;
        case 1: damage = 9.2; poison += stacks; break;
        case 2: damage = 22 * (critical ? 2.25 : 1); break;
        case 3: damage = 17; break;
      }
      damage *= 0.75 + random() * 0.5;
      // Shield refreshes each round. Rage and criticals pierce 40% of it.
      if (target === 3) damage = Math.max(0, damage - shield * (rage || critical ? 0.6 : 1));
      hp[target] -= damage;
      if (actor === 1) hp[target] -= poison;
      if (hp[target] <= 0) return { winner: actor, rounds: Math.ceil(turn / 2) };
      actor = target;
    }
  }

  function simulate(stats) {
    const wins = names.map(() => 0);
    const games = names.map(() => 0);
    const matrix = names.map(() => names.map(() => 0));
    let rounds = 0;
    // The four extra matches cover each build twice, giving exactly 5,000 games each.
    pairs.forEach(([a, b], index) => {
      const count = Math.floor(total / pairs.length) + Number(index < total % pairs.length);
      games[a] += count;
      games[b] += count;
      for (let i = 0; i < count; i++) {
        const fight = simulateFight(a, b, stats, Math.random);
        wins[fight.winner]++;
        if (fight.winner === a) matrix[a][b]++;
        rounds += fight.rounds;
      }
      matrix[a][b] *= 100 / count;
      matrix[b][a] = 100 - matrix[a][b];
    });
    return { rates: wins.map((w, i) => 100 * w / games[i]), matrix, average: rounds / total };
  }

  const white = '#ecf4ff', muted = '#9bafc7', mint = '#54efb9', rose = '#ff718e', amber = '#ffca6a';
  const percent = n => n.toFixed(1) + '%';
  const outside = n => n < 45 || n > 55;
  const shown = [0, 0, 0, 0];
  let result, from, started, frame = 0, visible = false;

  function rect(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  function label(value, x, y, size, color = white, align = 'left', weight = 600) {
    ctx.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function drawBars(now) {
    label('流派总胜率', 24, 33, 17);
    rect(228, 20, 134, 26, '#123b39', 7);
    label('健康带  45%–55%', 295, 33, 13, mint, 'center');
    const x = 28, width = 330;
    for (let i = 0; i <= 4; i++) {
      const tick = x + width * i / 4;
      label(i * 25 + '%', tick, 72, 11, i === 2 ? mint : muted, i === 0 ? 'left' : i === 4 ? 'right' : 'center');
      if (i !== 2) rect(tick, 88, 1, 298, '#203046');
    }
    const band = x + width * 0.45;
    rect(band, 87, width * 0.1, 301, '#32e69b24', 4);
    result.rates.forEach((rate, i) => {
      const y = 109 + i * 77;
      const op = rate > 56, weak = rate < 44;
      const tone = outside(rate) ? rate > 55 ? rose : amber : colors[i];
      label(icons[i], x, y, 17);
      label(names[i], x + 26, y, 15);
      if (op || weak) {
        ctx.globalAlpha = 0.72 + 0.28 * Math.cos(now / 160);
        rect(111, y - 12, 95, 24, op ? '#9e173c' : '#785015', 6);
        label(op ? '⚠️ 超模 OP' : '❄️ 弱势 UP', 158, y, 13, white, 'center');
        ctx.globalAlpha = 1;
      }
      label(percent(shown[i]), 358, y, 19, tone, 'right', 750);
      rect(x, y + 19, width, 17, '#25364c', 5);
      const fill = width * shown[i] / 100;
      const gradient = ctx.createLinearGradient(x, 0, x + fill, 0);
      gradient.addColorStop(0, tone + '85');
      gradient.addColorStop(1, tone);
      rect(x, y + 19, fill, 17, gradient, 5);
      rect(band, y + 19, width * 0.1, 17, '#45efa84a');
    });
    ctx.strokeStyle = '#bdffe6bb';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(193.5, 87);
    ctx.lineTo(193.5, 388);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawMatrix() {
    label('克制关系', 397, 33, 17);
    label('行 vs 列 · 胜率', 699, 33, 13, muted, 'right');
    names.forEach((name, i) => {
      label(name, 489 + i * 60, 73, 13, colors[i], 'center');
      label(name, 397, 117 + i * 56, 13, colors[i]);
      result.matrix[i].forEach((rate, j) => {
        const x = 489 + j * 60, y = 117 + i * 56;
        const self = i === j;
        const bg = self ? '#142136' : rate > 55 ? '#11644f' : rate < 45 ? '#802f49' : '#33455d';
        rect(x - 28, y - 26, 56, 52, bg, 7);
        label(self ? '—' : percent(rate), x, y, 13, self ? muted : white, 'center', 700);
      });
    });
    ['< 45%', '45–55%', '> 55%'].forEach((text, i) => {
      rect(407 + 102 * i, 327, 10, 10, [rose, muted, mint][i], 3);
      label(text, 425 + 102 * i, 332, 12, muted);
    });
    rect(397, 355, 300, 42, '#192c42', 8);
    label('平均对战时长', 410, 376, 14, muted);
    label(result.average.toFixed(2) + ' 回合', 683, 376, 17, white, 'right');
  }

  function schedule() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    const t = Math.max(0, Math.min(1, (now - started) / 650));
    result.rates.forEach((rate, i) => {
      shown[i] = rate + (from[i] - rate) * (1 - t) ** 3;
    });
    rect(0, 0, 720, 420, '#0d1829');
    rect(381, 18, 1, 384, '#2a4059');
    drawBars(now);
    drawMatrix();
    if (t < 1) {
      const y = 460 * t;
      const scan = ctx.createLinearGradient(0, y - 40, 0, y);
      scan.addColorStop(0, '#59ffcf00');
      scan.addColorStop(1, '#59ffcf24');
      rect(0, y - 40, 720, 40, scan);
      rect(0, y, 720, 1, '#9affdf88');
    }
    if (t < 1 || result.rates.some(n => n > 56 || n < 44)) schedule();
  }

  function resize() {
    const scale = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    schedule();
  }

  function run() {
    const stats = sliders.map((slider, i) => {
      labels[i].textContent = slider.value + (i === 2 ? '%' : '');
      return Number(slider.value);
    });
    const start = performance.now();
    result = simulate(stats);
    const ms = performance.now() - start;
    const healthy = !result.rates.some(outside);
    const spread = Math.max(...result.rates) - Math.min(...result.rates);
    byId('box-health').className = 'metric-box ' + (healthy ? 'good' : 'bad');
    byId('metric-health').textContent = healthy ? '平衡健康' : '平衡预警';
    byId('metric-spread').textContent = '最大胜率差：' + percent(spread);
    byId('metric-runs').textContent = total.toLocaleString('en-US') + ' 场';
    byId('metric-ms').textContent = '耗时：' + ms.toFixed(2) + ' ms';
    from = shown.slice();
    started = performance.now();
    schedule();
  }

  function preset(values) {
    sliders.forEach((slider, i) => { slider.value = values[i]; });
    run();
  }

  function syncVisibility() {
    if (visible && !document.hidden) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  sliders.forEach(slider => slider.addEventListener('input', run));
  byId('run-10k').addEventListener('click', run);
  byId('preset-broken').addEventListener('click', () => preset([26, 12, 36, 15]));
  byId('preset-balanced').addEventListener('click', () => preset(defaults));
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncVisibility);
  resize();
  run();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncVisibility();
  }).observe(canvas);
})();
