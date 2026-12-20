(() => {
  'use strict';
  const $ = id => document.getElementById('v52-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const evolve = $('evolve'), play = $('play'), slider = $('boxes');
  const rounds = 120, duration = 2450, stepMs = 265;
  const cells = Array.from({ length: 36 }, (_, i) => i);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const neighbors = cells.map(i => [
    i % 6 ? i - 1 : -1, i % 6 < 5 ? i + 1 : -1,
    i >= 6 ? i - 6 : -1, i < 30 ? i + 6 : -1
  ]);

  // Each cell takes six bits. Sort interchangeable crates and pad unused slots with 63.
  function pack(a, b = 63, c = 63) {
    if (a > b) [a, b] = [b, a];
    if (b > c) [b, c] = [c, b];
    if (a > b) [a, b] = [b, a];
    return a | b << 6 | c << 12;
  }
  const limit = 6000;
  const queue = new Uint32Array(limit), parent = new Int16Array(limit);
  function solve({ walls, targets, player, boxes }) {
    const open = i => i >= 0 && !walls.has(i);
    // Trace pushes backwards, ignoring other crates. Unmarked cells include
    // all non-goal corners and any wall strips that cannot lead to a goal.
    const viable = new Set(targets);
    for (const goal of viable) {
      for (let d = 0; d < 4; d++) {
        const from = neighbors[goal][d];
        if (open(from) && open(neighbors[from][d])) viable.add(from);
      }
    }
    if (boxes.some(i => !viable.has(i))) return null;
    const goalKey = pack(...targets);
    queue[0] = pack(...boxes) << 6 | player;
    parent[0] = -1;
    const seen = new Set([queue[0]]);
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const state = queue[head], p = state & 63, key = state >>> 6;
      if (key === goalKey) {
        const path = [];
        for (let i = head; i >= 0; i = parent[i]) {
          const s = queue[i];
          path.push({ player: s & 63, boxes: [s >> 6 & 63, s >> 12 & 63, s >> 18].slice(0, boxes.length) });
        }
        return path.reverse();
      }
      const a = key & 63, b = key >> 6 & 63, c = key >> 12;
      for (let d = 0; d < 4; d++) {
        const next = neighbors[p][d];
        if (!open(next)) continue;
        let moved = key;
        if (next === a || next === b || next === c) {
          const dest = neighbors[next][d];
          if (!viable.has(dest) || dest === a || dest === b || dest === c) continue;
          moved = pack(next === a ? dest : a, next === b ? dest : b, next === c ? dest : c);
        }
        const child = moved << 6 | next;
        if (seen.has(child) || tail === limit) continue;
        seen.add(child);
        parent[tail] = head;
        queue[tail++] = child;
      }
    }
    return null; // Unsolved within budget. Never score a partial path.
  }

  function evaluate(board) {
    const path = solve(board);
    return path && path.length > 1 ? { board, path, score: path.length - 1 } : null;
  }

  function starter(count) {
    const turns = pick([0, 1, 2, 3]), mirror = Math.random() < 0.5;
    function transform(i) {
      let x = i % 6, y = Math.floor(i / 6);
      if (mirror) x = 5 - x;
      for (let k = 0; k < turns; k++) [x, y] = [5 - y, x];
      return 6 * y + x;
    }
    // Preserve a short route while scattering walls around it.
    const player = count === 1 ? 12 : 14;
    const boxes = count === 1 ? [13] : [8, 15, 20].slice(0, count);
    const targets = count === 1 ? [16] : [2, 16, 26].slice(0, count);
    const route = new Set([player, ...boxes, ...targets, 14, 15]);
    const free = cells.filter(i => !route.has(i));
    const walls = new Set();
    const total = pick([5, 6, 7, 8]);
    while (walls.size < total) walls.add(transform(free.splice(Math.floor(Math.random() * free.length), 1)[0]));
    return evaluate({ walls, player: transform(player), boxes: boxes.map(transform), targets: targets.map(transform) });
  }

  function mutate(board) {
    const walls = new Set(board.walls);
    const boxes = board.boxes.slice(), targets = board.targets.slice();
    let player = board.player;
    const empty = cells.filter(i => i !== player && !boxes.includes(i) && !targets.includes(i));
    const floor = empty.filter(i => !walls.has(i));
    const kind = pick(['wall', 'wall', 'box', 'target', 'player']);
    if (kind === 'wall' || !floor.length) {
      if (walls.size && (walls.size >= 13 || Math.random() < 0.45)) walls.delete(pick([...walls]));
      else walls.add(pick(floor));
    } else if (kind === 'player') {
      player = pick(floor);
    } else {
      const list = kind === 'box' ? boxes : targets;
      const index = Math.floor(Math.random() * list.length);
      const nearby = neighbors[list[index]].filter(i => floor.includes(i));
      list[index] = pick(nearby.length && Math.random() < 0.55 ? nearby : floor);
    }
    return { walls, boxes, targets, player };
  }

  let current, best, history, temp, iter, mode, elapsed, step, particles;
  function anneal() {
    const candidate = evaluate(mutate(current.board));
    if (candidate) {
      const delta = candidate.score - current.score;
      if (delta >= 0 || Math.random() < Math.exp(delta / temp)) current = candidate;
      if (current.score > best.score) best = current;
    }
    temp *= 0.97;
    iter++;
    history.push([current.score, best.score]);
  }

  const green = '#50f5b0', amber = '#ffb651', gold = '#ffe26c';
  const white = '#e7f1ff', muted = '#9db1ca', cyan = '#65dcff';
  const X = i => 49 + i % 6 * 58, Y = i => 69 + Math.floor(i / 6) * 58;
  function rect(x, y, w, h, r, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(x, y, u, v, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function label(str, x, y, color, size = 13, align = 'left', weight = 600) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * canvas.width / 720;
  }
  function tile(i, wall) {
    const x = X(i), y = Y(i);
    if (wall) {
      rect(x - 28, y - 28, 56, 56, 7, '#263446');
      rect(x - 28, y - 28, 56, 50, 7, '#8295ae');
      rect(x - 25, y - 24, 50, 46, 5, '#52667f');
      rect(x - 23, y - 22, 46, 41, 4, '#5f728b');
      line(x - 17, y - 18, x - 6, y - 18, '#8799ae', 2);
      line(x + 9, y + 14, x + 18, y + 14, '#4c5f76', 2);
    } else {
      rect(x - 28, y - 28, 56, 56, 5, (i + Math.floor(i / 6)) % 2 ? '#202f44' : '#243449');
      line(x - 21, y - 26, x + 21, y - 26, '#314258');
    }
  }
  function target(i) {
    const x = X(i), y = Y(i);
    glow('#ffb229', 13);
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5, r = j % 2 ? 9 : 20;
      ctx.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.shadowBlur = 0;
    line(x, y - 13, x - 3, y - 5, '#fff6cd', 2);
  }
  function crate(x, y, done) {
    const rim = done ? '#74ffd1' : '#ffce87';
    if (done) glow(green, 14);
    rect(x - 23, y - 22, 46, 47, 6, done ? '#076453' : '#713c23');
    ctx.shadowBlur = 0;
    rect(x - 22, y - 23, 44, 43, 5, rim);
    rect(x - 18, y - 19, 36, 35, 2, done ? '#0d966e' : '#ae5d2a');
    for (let j = -10; j <= 10; j += 10) line(x + j, y - 18, x + j, y + 15, '#14141d47', 2);
    for (const s of [-1, 1]) {
      line(x - 16, y - 1 - s * 16, x + 16, y - 1 + s * 16, done ? '#37d7a0' : '#e79b4f', 6);
    }
    if (done) {
      line(x - 11, y, x - 4, y + 7, white, 4);
      line(x - 4, y + 7, x + 11, y - 10, white, 4);
    }
  }
  function robot(x, y, direction) {
    rect(x - 19, y + 14, 38, 9, 5, '#081426');
    for (const s of [-1, 1]) rect(x + s * 10 - 5, y + 10, 10, 10, 4, '#71aee6');
    line(x, y - 15, x, y - 22, white, 3);
    rect(x - 4, y - 26, 8, 8, 4, '#ff7582');
    rect(x - 24, y - 6, 48, 15, 6, '#54bcec');
    rect(x - 20, y - 16, 40, 32, 10, white);
    rect(x - 16, y - 11, 32, 22, 8, '#0a2037');
    glow(cyan, 5);
    for (const s of [-1, 1]) rect(x + s * 7 - 2 + direction * 2, y - 6, 4, 8, 2, cyan);
    ctx.shadowBlur = 0;
    rect(x - 3, y + 5, 6, 2, 1, cyan);
  }

  function chart() {
    rect(392, 40, 312, 348, 14, '#162338');
    label('模拟退火 · 最短步数', 408, 65, white, 16);
    label(iter + ' / 120', 688, 65, muted, 13, 'right');
    for (const [x, color, title, score] of [[408, amber, '当前', current.score], [545, green, '最佳', best.score]]) {
      line(x, 100, x + 16, 100, color, 3);
      label(title + '  ' + score + ' 步', x + 24, 100, color, 14);
    }
    const top = Math.max(12, Math.ceil(best.score / 4) * 4);
    const px = i => 437 + i * 2, py = n => 284 - 154 * n / top;
    for (let j = 0; j <= 4; j++) {
      const n = top * j / 4, y = py(n);
      line(437, y, 677, y, '#324158');
      label(n, 426, y, muted, 12, 'right');
      label(j * 30, px(j * 30), 302, muted, 12, 'center');
    }
    for (const k of [1, 0]) {
      const color = k ? green : amber;
      ctx.beginPath();
      history.forEach((pair, i) => {
        if (k && i) ctx.lineTo(px(i), py(history[i - 1][k]));
        ctx.lineTo(px(i), py(pair[k]));
      });
      if (k) glow(green, 7);
      ctx.strokeStyle = color;
      ctx.lineWidth = k ? 4 : 1.8;
      ctx.stroke();
      const r = k ? 5 : 3;
      rect(px(iter) - r, py(history[iter][k]) - r, 2 * r, 2 * r, r, color);
      ctx.shadowBlur = 0;
    }
    line(408, 322, 688, 322, '#30415a');
    label('退火温度', 409, 343, muted);
    label('T = ' + temp.toFixed(2), 687, 343, amber, 14, 'right');
    rect(409, 361, 278, 9, 5, '#0a1425');
    const heat = ctx.createLinearGradient(409, 0, 687, 0);
    heat.addColorStop(0, cyan);
    heat.addColorStop(0.55, gold);
    heat.addColorStop(1, '#ff7953');
    rect(409, 361, 278 * temp, 9, 5, heat);
  }

  function burst(i, count, color) {
    for (let j = 0; j < count; j++) {
      const angle = Math.random() * Math.PI * 2, speed = 35 + Math.random() * 85;
      particles.push({ x: X(i), y: Y(i), vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40, life: 0.45 + Math.random() * 0.45, color });
    }
  }

  function draw() {
    const scale = canvas.width / 720;
    ctx.setTransform(scale, 0, 0, canvas.height / 420, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = '#0e1829';
    ctx.fillRect(0, 0, 720, 420);
    const run = mode === 'dig' ? current : best;
    const { walls, targets } = run.board;
    const replay = mode === 'play' || mode === 'won';
    label(replay ? 'BFS 最短路径' : '迷你推箱子  /  6 × 6', 20, 21, white, 15);
    const title = { idle: '草稿关', dig: '挖关中', ready: '最佳关卡', won: '全部到位！', play: '回放中' };
    rect(232, 8, 136, 26, 13, '#1c3546');
    label(replay ? step + ' / ' + best.score + ' 步' : title[mode] + ' · ' + run.score + ' 步',
      300, 21, mode === 'dig' ? amber : green, 13, 'center');
    rect(16, 36, 356, 356, 10, '#09111e');
    cells.forEach(i => tile(i, walls.has(i)));
    targets.forEach(target);
    const from = run.path[step], to = run.path[step + 1] || from;
    const t = mode === 'play' ? Math.min(1, (elapsed / stepMs - step) * 1.22) : 0;
    const u = t * t * (3 - 2 * t);
    const mix = (f, a, b) => f(a) + (f(b) - f(a)) * u;
    for (const i of from.boxes) {
      const j = to.boxes.includes(i) ? i : to.boxes.find(n => !from.boxes.includes(n));
      crate(mix(X, i, j), mix(Y, i, j), targets.includes(u < 0.5 ? i : j));
    }
    const a = from.player, b = to.player;
    robot(mix(X, a, b), mix(Y, a, b) - 3 * Math.sin(t * Math.PI), Math.sign(X(b) - X(a)));
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life * 3);
      const r = 5 * p.life;
      line(p.x - r, p.y, p.x + r, p.y, p.color, 2);
      line(p.x, p.y - r, p.x, p.y + r, p.color, 2);
    }
    ctx.globalAlpha = 1;
    label(mode === 'won' ? '全部到位！' : '★  目标格', 21, 405, gold, 13);
    label('已到位  ' + from.boxes.filter(i => targets.includes(i)).length + ' / ' + targets.length, 366, 405, green, 13, 'right');
    chart();
  }

  function metrics() {
    $('metric-steps').textContent = best.score + ' 步';
    $('metric-temp').textContent = 'T = ' + temp.toFixed(2);
    $('metric-iter').textContent = '已评估 ' + iter + ' 个候选关';
    $('metric-status').textContent = ({
      idle: 'BFS 校验：100% 可解', dig: '挖关中 · 当前 ' + current.score + ' 步',
      ready: '挖关完成 · BFS 已验证', play: '最短解回放 · 第 ' + step + ' 步', won: '全部到位 · 最短解通关'
    })[mode];
    evolve.disabled = play.disabled = mode === 'dig' || mode === 'play';
  }

  let frame = null, last = null, visible = !('IntersectionObserver' in window);
  function schedule() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = last = null;
    if (visible && !document.hidden && (mode === 'dig' || mode === 'play' || particles.length)) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = null;
    const dt = last === null ? 0 : Math.min(80, now - last);
    last = now;
    elapsed += dt;
    for (const p of particles) {
      p.life -= dt / 1000;
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.vy += 0.12 * dt;
    }
    particles = particles.filter(p => p.life > 0);
    if (mode === 'dig') {
      const due = Math.min(rounds, iter + 4, Math.floor(elapsed * rounds / duration));
      while (iter < due) anneal();
      if (iter === rounds) mode = 'ready';
      metrics();
    } else if (mode === 'play' && elapsed >= (step + 1) * stepMs) {
      const before = best.path[step], after = best.path[++step];
      const pushed = after.boxes.find(i => !before.boxes.includes(i));
      if (pushed !== undefined) burst(pushed, 14, gold);
      if (step === best.score) {
        mode = 'won';
        for (const i of after.boxes) burst(i, 36, green);
        burst(after.player, 28, gold);
      }
      metrics();
    }
    draw();
    if (mode === 'play' || mode === 'dig' || particles.length) frame = requestAnimationFrame(tick);
  }
  function start(next) {
    mode = next;
    elapsed = step = 0;
    particles = [];
    if (mode !== 'play') {
      current = best;
      temp = 1;
      iter = 0;
      history = [[best.score, best.score]];
    }
    metrics();
    draw();
    schedule();
  }
  function reset() {
    $('val-boxes').textContent = slider.value + ' 个';
    best = starter(Number(slider.value));
    start('idle');
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    draw();
  }
  evolve.addEventListener('click', () => start('dig'));
  play.addEventListener('click', () => start('play'));
  $('reset').addEventListener('click', reset);
  slider.addEventListener('input', reset);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      schedule();
    }).observe(canvas);
  }
  reset();
  resize();
})();
