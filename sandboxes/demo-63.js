(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v63-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const modes = [get('v63-proposer-sect'), get('v63-proposer-disc')];
  const step = get('v63-step'), run = get('v63-run'), shuffle = get('v63-shuffle');
  const metrics = [get('v63-metric-sect'), get('v63-metric-disc')];
  const role = get('v63-metric-srole'), stability = get('v63-metric-stab');
  const log = get('v63-log'), runLabel = run.textContent;
  const names = [
    ['青云剑宗', '天机阁', '烈阳谷', '玄冰宫', '逍遥派'],
    ['凌霄', '苏沐', '楚狂', '夜澜', '洛笙']
  ];
  const ids = [0, 1, 2, 3, 4], sides = [0, 1];
  const initial = [
    [[3,4,1,2,0], [4,0,2,3,1], [0,1,4,2,3], [0,1,2,3,4], [1,2,3,4,0]],
    [[0,1,2,3,4], [2,3,1,4,0], [3,1,4,2,0], [0,2,4,3,1], [0,4,2,1,3]]
  ];
  const rank = (prefs, side, i, j) => prefs[side][i].indexOf(j) + 1;
  const empty = () => sides.map(() => ids.map(() => -1));

  // Record each decision once so single steps and continuous playback agree.
  function solve(prefs, side) {
    const other = 1 - side, queue = ids.slice(), next = ids.map(() => 0);
    const pairs = empty(), events = [];
    while (queue.length) {
      const from = queue.shift(), to = prefs[side][from][next[from]++];
      const old = pairs[other][to];
      const choice = i => rank(prefs, other, to, i);
      const accepted = old < 0 || choice(from) < choice(old);
      const loser = accepted ? old : from;
      if (loser >= 0) {
        queue.push(loser);
        pairs[side][loser] = -1;
      }
      if (accepted) {
        pairs[side][from] = to;
        pairs[other][to] = from;
      }
      events.push({ from, to, old, accepted, loser, pairs: pairs.map(row => row.slice()) });
    }
    const averages = sides.map(s =>
      ids.reduce((sum, i) => sum + rank(prefs, s, i, pairs[s][i]), 0) / ids.length);
    return { events, averages };
  }

  function risks() {
    let count = 0;
    for (const i of ids) for (const j of ids) {
      if (rank(book, 0, i, j) < rank(book, 0, i, pairs[0][i]) &&
          rank(book, 1, j, i) < rank(book, 1, j, pairs[1][j])) count++;
    }
    return count;
  }

  function permutation() {
    const row = ids.slice();
    for (let i = row.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [row[i], row[j]] = [row[j], row[i]];
    }
    return row;
  }

  function deal() {
    for (let trial = 0; trial < 300; trial++) {
      const candidate = sides.map(() => ids.map(permutation));
      const results = sides.map(s => solve(candidate, s));
      if (sides.every(s => Math.round(5 * (results[1 - s].averages[s] - results[s].averages[s])) >= 4 &&
          results[s].events.some(e => e.accepted && e.old >= 0))) return candidate;
    }
    // Relabel the proven example if the random draws were too similar.
    const order = sides.map(permutation);
    return sides.map(s => ids.map(i =>
      initial[s][order[s][i]].map(j => order[1 - s].indexOf(j))));
  }

  const gold = '#ffda79', green = '#53efb4', red = '#ff667e', pale = '#e5efff';
  const accents = ['#86d6ff', '#d4b3ff'];
  const anchor = [251, 469], rowY = i => 67 + i * 68;
  let book = initial, results, side = 0, pairs, rejected, index, event;
  let running = false, visible = true, frame = null, last = null, elapsed = 0;
  const flight = 425, duration = 880;
  const done = () => index === results[side].events.length;

  function report(message) {
    const line = document.createElement('div');
    line.textContent = message;
    log.prepend(line);
    while (log.children.length > 3) log.lastElementChild.remove();
  }

  function update() {
    modes.forEach((button, s) => {
      button.classList.toggle('active-good', s === side);
      button.setAttribute('aria-pressed', String(s === side));
      const ranks = pairs[s].map((j, i) => rank(book, s, i, j)).filter(Boolean);
      const avg = ranks.reduce((a, b) => a + b, 0) / ranks.length;
      metrics[s].textContent = ranks.length ? '第 ' + avg.toFixed(1) + ' 志愿' : '待撮合';
    });
    role.textContent = side ? '门派坐等拜师 · 徒弟主动' : '门派主动发邀 · 徒弟择优';
    stability.textContent = done() ? '已核验 · ' + risks() + ' 对私奔隐患'
      : '暂留 ' + pairs[0].filter(j => j >= 0).length + ' / 5 对 · 待核验';
    step.disabled = !!event;
    run.textContent = running ? 'Ⅱ 暂停撮合' : done() ? '↻ 重演全程' : runLabel;
  }

  function reset(s) {
    side = s;
    results = sides.map(k => solve(book, k));
    pairs = empty();
    rejected = new Set();
    index = elapsed = 0;
    event = null;
    running = false;
    log.textContent = '';
    report('开榜！' + (s ? '徒弟递拜师帖' : '门派发招贤令') + '。金色为暂留，划线为出局。切换主动方可重演同一榜单。');
    update();
    draw();
    schedule();
  }

  function settle() {
    const { from, to, old, accepted, loser } = event;
    pairs = event.pairs;
    index++;
    if (loser >= 0) rejected.add(side ? to + ':' + loser : loser + ':' + to);
    const actor = names[side], target = names[1 - side][to];
    const position = i => rank(book, 1 - side, to, i);
    const intro = '第' + index + '帖 · ' + actor[from] + (side ? '拜师' : '邀') + target + '。';
    if (!accepted) {
      report(intro + target + '婉拒第' + position(from) + '志愿，仍留第' + position(old) + '志愿' + actor[old] + '。');
    } else if (old >= 0) {
      report(intro + target + '改选第' + position(from) + '志愿！第' + position(old) + '志愿' + actor[old] + '失约，回队再试。');
    } else {
      report(intro + target + '暂收第' + position(from) + '志愿，静候下一帖。');
    }
    if (done()) {
      running = false;
      const avg = results[side].averages;
      report('封榜！逐一核对 25 种组合，' + risks() + ' 对私奔隐患。门派平均第 ' + avg[0].toFixed(1) + '，徒弟第 ' + avg[1].toFixed(1) + '。');
    }
    update();
  }

  function box(x, y, w, h, fill, border) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function text(str, x, y, color, size = 12, align = 'center') {
    ctx.font = '600 ' + size + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function line(x, y, u, v, color, width = 2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function card(s, i) {
    const x = s ? 470 : 10, y = rowY(i), mate = pairs[s][i];
    const active = event && i === (s === side ? event.from : event.to);
    box(x, y - 31, 240, 62, active ? '#303042' : '#17253b', active ? gold : '#334862');
    text(names[s][i], x + 8, y - 16, accents[s], 15, 'left');
    const status = mate < 0 ? '待缘' : (done() ? '结契' : '暂留') + ' · ' + names[1 - s][mate];
    text(status, x + 231, y - 16, mate < 0 ? '#9aadc7' : green, 12, 'right');
    book[s][i].forEach((j, k) => {
      const cx = x + 28 + 46 * k;
      const out = rejected.has(s ? j + ':' + i : i + ':' + j);
      const match = j === mate;
      const focus = active && elapsed < flight && j === (s === side ? event.to : event.from);
      box(cx - 21, y - 4, 42, 31, match ? '#523e1c' : '#0d182a',
        match || focus ? gold : out ? '#814251' : '#30435b');
      const color = match ? gold : out ? '#cf8492' : pale;
      text(String(k + 1), cx, y + 4, match ? gold : '#9fb4ce', 10);
      text(names[1 - s][j].slice(0, 2), cx, y + 18, color, 13);
      if (out) line(cx - 16, y + 23, cx + 16, y + 12, red);
    });
  }

  function effect() {
    const { from, to, old, accepted, loser } = event;
    const x = anchor[side], y = rowY(from), u = anchor[1 - side], v = rowY(to);
    if (elapsed < flight) {
      const t = elapsed / flight;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(v - y, u - x));
      const length = Math.hypot(u - x, v - y) * t;
      ctx.shadowBlur = 10;
      ctx.shadowColor = gold;
      line(0, 0, length, 0, gold, 3);
      for (const dy of [-6, 6]) line(length - 11, dy, length, 0, gold, 3);
      ctx.restore();
    } else if (loser >= 0) {
      const t = (elapsed - flight) / (duration - flight);
      const cy = rowY(loser), mx = (x + u) / 2, my = (cy + v) / 2;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      line(x, cy, mx + (x - mx) * t, my + (cy - my) * t, red, 3);
      line(u, v, mx + (u - mx) * t, my + (v - my) * t, red, 3);
      for (let i = 0; i < 14; i++) {
        const a = i * Math.PI / 7, r = 13 + t * (i % 2 ? 42 : 26);
        const dx = Math.cos(a), dy = Math.sin(a);
        line(mx + dx * r, my + dy * r, mx + dx * (r + 8), my + dy * (r + 8), red);
      }
      text(accepted && old >= 0 ? '💔' : '拒', mx, my, red, 22);
      ctx.restore();
    }
  }

  function draw() {
    ctx.fillStyle = '#0b1424';
    ctx.fillRect(0, 0, 720, 420);
    text('五大门派  ·  ' + (side ? '择徒' : '主动招贤'), 130, 18, accents[0], 15);
    text('天才弟子  ·  ' + (side ? '主动拜师' : '择师'), 590, 18, accents[1], 15);
    box(266, 5, 188, 26, done() ? '#103a34' : '#272638', done() ? green : '#625638');
    text(done() ? '✓ ' + risks() + ' 对私奔隐患' : '论剑招徒 · 已递 ' + index + ' 帖',
      360, 18, done() ? green : gold, 14);
    pairs[0].forEach((j, i) => {
      if (j < 0) return;
      line(anchor[0], rowY(i), anchor[1], rowY(j), '#091320', 6);
      line(anchor[0], rowY(i), anchor[1], rowY(j), green, 2.5);
    });
    for (const s of sides) for (const i of ids) card(s, i);
    if (event) effect();
    text('结局平均顺位', 76, 386, pale, 14);
    text('越小越如愿', 76, 405, '#9fb4ce');
    results.forEach(({ averages }, s) => {
      const x = 145 + s * 285;
      box(x, 378, 278, 35, s === side ? '#332e24' : '#142236', s === side ? gold : '#334862');
      text((s ? '徒弟' : '门派') + '主动    门派 ' + averages[0].toFixed(1) +
        '    徒弟 ' + averages[1].toFixed(1), x + 139, 396, s === side ? gold : pale, 14);
    });
  }

  function begin(auto) {
    if (done()) reset(side);
    running = auto;
    event = results[side].events[index];
    elapsed = 0;
    update();
    schedule();
  }

  function tick(now) {
    frame = null;
    const before = elapsed;
    elapsed += last === null ? 0 : Math.min(64, now - last);
    last = now;
    if (before < flight && elapsed >= flight) settle();
    if (elapsed >= duration) {
      event = null;
      if (running) begin(true);
      else update();
    }
    draw();
    schedule();
  }

  function schedule() {
    if (!visible || document.hidden || !event) {
      if (frame !== null) cancelAnimationFrame(frame);
      last = frame = null;
    } else if (frame === null) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw();
  }

  modes.forEach((button, s) => button.addEventListener('click', () => {
    reset(s);
    begin(true);
  }));
  step.addEventListener('click', () => begin(false));
  run.addEventListener('click', () => {
    if (!event || done()) begin(true);
    else {
      running = !running;
      update();
    }
  });
  shuffle.addEventListener('click', () => {
    book = deal();
    reset(side);
  });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  reset(0);
  resize();
})();
