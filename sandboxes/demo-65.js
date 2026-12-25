(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v65-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const buttons = {
    plur: get('v65-rule-plur'), irv: get('v65-rule-irv'),
    borda: get('v65-rule-borda'), cond: get('v65-rule-cond')
  };
  const sliders = [get('v65-slider-g1'), get('v65-slider-g2')];
  const values = [get('v65-val-g1'), get('v65-val-g2')];
  const winBox = get('v65-box-win'), winner = get('v65-metric-win');
  const method = get('v65-metric-rule'), anger = get('v65-metric-anger');
  const note = get('v65-metric-note');
  const names = { plur: '简单多数制', irv: '排序复选 IRV', borda: '博达积分制', cond: '康多塞两两对决' };
  const ids = [0, 1, 2], letters = 'ABC', icons = ['🔴', '🔵', '🟢'];
  const colors = ['#ff707b', '#60b4ff', '#45e1ab'];
  const white = '#eef5ff', muted = '#a2b6ce', gold = '#ffda83', track = '#263a52';
  const normal = ['ACB', 'BCA', 'CBA'], cyclic = ['ABC', 'BCA', 'CAB'];
  let rule = 'plur', orders = normal, saved = [42, 34], seats, result;
  let elapsed = 0, frame = 0, last = null, visible = true;

  // Each bloc ranks its own candidate first, so seats double as first-round totals.
  function count() {
    const scores = seats.slice();
    const duels = [];
    let transfer = null, message = '', cycle = false;
    if (rule === 'cond') {
      scores.fill(0);
      for (const a of ids) {
        const b = (a + 1) % 3;
        const votes = seats.reduce((sum, n, i) =>
          sum + (orders[i].indexOf(letters[a]) < orders[i].indexOf(letters[b]) ? n : 0), 0);
        const win = votes === 50 ? -1 : votes > 50 ? a : b;
        if (win !== -1) scores[win]++;
        duels.push({ a, b, votes, win });
      }
      cycle = scores.every(n => n === 1);
      message = cycle ? 'A 胜 B，B 胜 C，C 又胜 A' : '只有连胜两场，才能当选';
    } else if (rule === 'borda') {
      for (const i of ids) scores[i] = seats.reduce((sum, n, j) =>
        sum + n * (2 - orders[j].indexOf(letters[i])), 0);
      message = '第一名 2 分  ·  第二名 1 分  ·  第三名 0 分';
    } else if (rule === 'irv') {
      if (Math.max(...seats) > 50) {
        message = '首轮已过半，无需转票';
      } else {
        const bottom = ids.filter(i => seats[i] === Math.min(...seats));
        if (bottom.length > 1) {
          return { scores, win: -1, message: '末位同票，需先决定淘汰谁', stalled: true };
        }
        const from = bottom[0], to = letters.indexOf(orders[from][1]);
        scores[to] += seats[from];
        scores[from] = 0;
        transfer = { from, to, n: seats[from] };
        message = letters[from] + ' 出局  ·  ' + seats[from] + ' 票转给 ' + letters[to];
      }
    } else {
      message = '只计第一志愿，票数最多者当选';
    }
    const top = ids.filter(i => scores[i] === Math.max(...scores));
    const win = top.length === 1 && (rule !== 'cond' || scores[top[0]] === 2) ? top[0] : -1;
    return { scores, win, transfer, duels, message, cycle };
  }

  function update() {
    const [a, b] = sliders.map(s => Number(s.value));
    seats = [a, b, 100 - a - b];
    result = count();
    const { win, cycle, stalled } = result;
    for (const [key, button] of Object.entries(buttons)) {
      button.classList.toggle('active-good', key === rule);
      button.setAttribute('aria-pressed', String(key === rule));
    }
    values.forEach((el, i) => {
      el.textContent = seats[i] + ' 席';
      const label = el.previousElementSibling;
      label.textContent = label.textContent.replace(/\([ABC>]+\)/, '(' + orders[i].split('').join('>') + ')');
    });
    method.textContent = '当前规则：' + names[rule];
    winBox.style.borderColor = winner.style.color = colors[win] || gold;
    if (win >= 0) {
      const unhappy = seats.reduce((sum, n, i) => sum + (orders[i][2] === letters[win] ? n : 0), 0);
      winner.textContent = icons[win] + ' 派系 ' + letters[win];
      anger.textContent = unhappy + '% ' + (unhappy > 50 ? '极度不满' : unhappy ? '不满' : '排在末位');
      note.textContent = unhappy + '% 议员把 ' + letters[win] + ' 排在最后';
    } else {
      winner.textContent = cycle ? '♾️ 循环胜负' : stalled ? '末位同票' : '平票';
      anger.textContent = '— 暂无赢家';
      note.textContent = cycle ? '先让 A 和 B 对决，再让 C 出场，C 就能赢。' : result.message;
    }
    elapsed = 0;
    last = null;
    if (visible) {
      draw();
      schedule();
    }
  }

  for (const [key, button] of Object.entries(buttons)) {
    button.addEventListener('click', () => {
      if (key === 'cond') {
        if (rule !== 'cond') saved = seats.slice(0, 2);
        orders = cyclic;
        sliders.forEach((s, i) => { s.value = [35, 33][i]; });
      } else if (rule === 'cond') {
        orders = normal;
        sliders.forEach((s, i) => { s.value = saved[i]; });
      }
      rule = key;
      update();
    });
  }
  sliders.forEach((slider, i) => slider.addEventListener('input', () => {
    const other = sliders[1 - i];
    other.value = Math.min(Number(other.value), 100 - Number(slider.value));
    update();
  }));

  function text(value, x, y, color = muted, size = 14, align = 'left') {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillText(value, x, y);
  }

  function rect(x, y, w, h, color, r = 5) {
    if (w <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function dot(x, y, radius, color, glow = 0) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Sort by angle across all five rows to form contiguous party sectors.
  const chamber = [12, 16, 20, 24, 28].flatMap((n, row) =>
    Array.from({ length: n }, (_, j) => {
      const angle = Math.PI * (j + 0.5) / n, radius = 61 + row * 23;
      return { angle, x: 180 - radius * Math.cos(angle), y: 229 - radius * Math.sin(angle) };
    })).sort((a, b) => a.angle - b.angle);

  function parliament() {
    text('元老院', 24, 32, white, 19);
    text('100 席  /  第一志愿', 334, 32, muted, 13, 'right');
    chamber.forEach(({ x, y }, j) => {
      const i = j < seats[0] ? 0 : j < seats[0] + seats[1] ? 1 : 2;
      dot(x, y, 6.6, colors[i], 4);
      dot(x - 1.6, y - 2, 2, '#ffffff40');
    });
    text('100', 180, 202, white, 25, 'center');
    text('张选票', 180, 226, muted, 12, 'center');
    ids.forEach(i => {
      const y = 265 + i * 36;
      dot(35, y, 5, colors[i]);
      text(orders[i].split('').join('  ›  '), 53, y, white, 16);
      rect(162, y - 4, 109, 8, track);
      rect(162, y - 4, seats[i] * 1.09, 8, colors[i]);
      text(seats[i] + ' 席', 334, y, colors[i], 15, 'right');
    });
  }

  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => 1 - (1 - clamp(t)) ** 3;
  function bars() {
    const { scores, transfer, win } = result;
    const borda = rule === 'borda', unit = borda ? ' 分' : ' 票';
    const row = i => 132 + i * 85;
    const scale = 294 / Math.max(borda ? 130 : 70, ...scores, ...seats);
    const amounts = scores.slice(), particles = [];
    let subtitle = result.message;
    if (transfer) {
      const { from, to, n } = transfer;
      const t = elapsed - 900;
      if (t < 0) subtitle = '首轮无人过半  ·  ' + letters[from] + ' 票数最少';
      amounts[from] = n;
      amounts[to] = seats[to];
      for (let j = 0; j < n; j++) {
        const p = clamp((t - j * 850 / n) / 580);
        if (p > 0) amounts[from]--;
        if (p === 1) amounts[to]++;
        else if (p > 0) {
          const x = (n - j - 0.5) * (1 - p) + (seats[to] + j + 0.5) * p;
          const y = row(from) + (row(to) - row(from)) * p;
          particles.push([390 + scale * x, y - 25 * Math.sin(Math.PI * p), p]);
        }
      }
    }
    text(subtitle, 390, 65, gold, 14);
    ids.forEach(i => {
      const y = row(i), color = colors[i];
      const value = transfer ? amounts[i] : scores[i] * ease(elapsed / 700);
      text('派系 ' + letters[i], 390, y - 28, color, 16);
      if (borda) text(seats[i] + ' × 2 + ' + (scores[i] - 2 * seats[i]), 460, y - 28);
      if (transfer && i === transfer.to && elapsed >= 2330)
        text(seats[i] + ' + ' + transfer.n, 460, y - 28);
      text(Math.round(value) + unit, 684, y - 28, white, 18, 'right');
      rect(390, y - 10, 294, 20, track);
      rect(390, y - 10, value * scale, 20, color);
      if (i === win && value === scores[i]) text('当选', 684, y + 24, gold, 12, 'right');
    });
    for (const [x, y, p] of particles) {
      dot(x, y, 4, p < 0.5 ? colors[transfer.from] : colors[transfer.to], 12);
      dot(x, y, 1.8, white);
    }
  }

  function triangle() {
    const points = ids.map(i => {
      const angle = i * 2 * Math.PI / 3 + elapsed / 5200;
      return [540 + 78 * Math.sin(angle), 149 - 78 * Math.cos(angle)];
    });
    result.duels.forEach(({ a, b, votes, win }, i) => {
      const [x, y] = points[win === b ? b : a], [u, v] = points[win === b ? a : b];
      const color = colors[win] || muted;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(v - y, u - x));
      const end = Math.hypot(u - x, v - y) - 22;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      rect(20, -1.5, end - 20, 3, color);
      if (win !== -1) {
        ctx.beginPath();
        ctx.moveTo(end, 0);
        ctx.lineTo(end - 12, -7);
        ctx.lineTo(end - 12, 7);
        ctx.fill();
        dot(21 + (end - 35) * ((elapsed % 1300) / 1300), 0, 3, white);
      }
      ctx.restore();
      const line = 262 + i * 35;
      const left = win === b ? b : a, right = left === a ? b : a;
      const high = Math.max(votes, 100 - votes);
      text(letters[left] + ' ' + high + ':' + (100 - high) + (win < 0 ? ' 平 ' : ' 胜 ') + letters[right],
        380, line, white, 14);
      const split = 1.83 * (50 + (high - 50) * ease(elapsed / 850));
      rect(507, line - 5, split, 10, colors[left]);
      rect(509 + split, line - 5, 183 - split, 10, colors[right]);
    });
    points.forEach(([x, y], i) => {
      dot(x, y, 18, colors[i], 16);
      text(letters[i], x, y, '#0c1729', 18, 'center');
    });
    text(result.cycle ? '∞' : 'VS', 540, 149, gold, 23, 'center');
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(720 * dpr), h = Math.round(420 * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / 720, 0, 0, h / 420, 0, 0);
    rect(0, 0, 720, 420, '#101c2d', 0);
    rect(360, 20, 1, 327, track);
    parliament();
    text(names[rule], 385, 32, white, 19);
    if (rule === 'cond') triangle();
    else bars();
    rect(18, 363, 684, 42, '#1d3047', 10);
    const summary = rule === 'cond' ? result.message : note.textContent;
    text(winner.textContent + '   ·   ' + summary, 360, 384, gold, 16, 'center');
  }

  function schedule() {
    if (!frame && visible && (rule === 'cond' || elapsed < 2400)) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!visible) return;
    if (last !== null) elapsed += Math.min(80, now - last);
    last = now;
    draw();
    schedule();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = null;
      if (visible) { draw(); schedule(); }
      else { cancelAnimationFrame(frame); frame = 0; }
    }).observe(canvas);
  }
  window.addEventListener('resize', () => { if (visible) draw(); });
  update();
})();
