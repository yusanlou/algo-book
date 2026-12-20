(() => {
  'use strict';
  const $ = (k) => document.getElementById('v22-' + k),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  let frame = 0,
    visible = false,
    last = null;
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && playing())
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    advance(Math.min(80, now - (last ?? now)));
    last = now;
    if (playing()) frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);

  const tiles = [];
  function variants(kind, edges, weight) {
    const seen = new Set();
    while (!seen.has(edges)) {
      seen.add(edges);
      tiles.push({ kind, edges, weight });
      edges = edges.slice(-1) + edges.slice(0, 3);
    }
  }
  variants('sea', 'SSSS', 9);
  variants('beach', 'SGGG', 2);
  variants('grass', 'GGGG', 8);
  // 成对的林地共用 F 边。每次重置时整体旋转图块，保留 16 个候选。
  tiles.push(
    { kind: 'forest', edges: 'FGGG', weight: 5 },
    { kind: 'forest', edges: 'GGFG', weight: 5 },
  );
  variants('road', 'RGRG', 4);
  variants('road', 'RRGG', 2);
  tiles.push({ kind: 'road', edges: 'RRRG', weight: 3 });
  variants('road', 'RRRR', 1);
  const all = tiles.map((_, i) => i);
  const neighbors = Array.from({ length: 160 }, (_, i) => [
    i - 16,
    i % 16 === 15 ? -1 : i + 1,
    i + 16,
    i % 16 ? i - 1 : -1,
  ]);
  let grid,
    history,
    prop,
    backs,
    running = false,
    elapsed = 0,
    pick = 'auto';
  function reset() {
    const turn = Math.floor(Math.random() * 4);
    for (const tile of tiles)
      tile.edges = tile.edges.slice(turn) + tile.edges.slice(0, turn);
    grid = Array(160).fill(all);
    history = [];
    prop = backs = elapsed = 0;
  }
  function propagate(start) {
    const queue = [start];
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      for (let d = 0; d < 4; d++) {
        const j = neighbors[i][d];
        if (j < 0 || j >= 160) continue;
        const allowed = new Set(grid[i].map((t) => tiles[t].edges[d]));
        const next = grid[j].filter((t) =>
          allowed.has(tiles[t].edges[(d + 2) % 4]),
        );
        if (!next.length) return false;
        if (next.length < grid[j].length) {
          prop++;
          grid[j] = next;
          queue.push(j);
        }
      }
    }
    return true;
  }
  // 每次只替换候选数组，浅拷贝即可恢复上一步。
  function choose(i, options) {
    while (options.length) {
      let n = Math.random() * options.reduce((s, t) => s + tiles[t].weight, 0);
      const t = options.find((t) => (n -= tiles[t].weight) < 0) ?? options[0];
      options = options.filter((v) => v !== t);
      const before = grid.slice();
      grid[i] = [t];
      if (propagate(i)) {
        history.push({ i, before, options });
        return true;
      }
      grid = before;
      backs++;
    }
    return false;
  }
  function step() {
    let best = Infinity,
      index = -1,
      ties = 0;
    grid.forEach((a, i) => {
      if (a.length <= 1 || a.length > best) return;
      if (a.length < best) {
        best = a.length;
        ties = 0;
      }
      if (Math.random() * ++ties < 1) index = i;
    });
    if (index < 0) return false;
    if (choose(index, grid[index])) return true;
    while (history.length) {
      const old = history.pop();
      grid = old.before;
      backs++;
      if (choose(old.i, old.options)) return true;
    }
    return false;
  }
  function force(i) {
    const choices = () =>
      grid[i].filter((t) => pick === 'auto' || tiles[t].kind === pick);
    while (!choose(i, choices()) && history.length) {
      grid = history.pop().before;
      backs++;
    }
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function tree(x, y) {
    rect('#568342', x - 6, y - 2, 14, 3);
    rect('#754935', x - 1, y - 6, 3, 7);
    for (let i = 0; i < 3; i++) {
      const w = 7 - 1.4 * i;
      c.fillStyle = ['#145844', '#207654', '#39995b'][i];
      c.beginPath();
      c.moveTo(x - w, y - 3 - i * 4);
      c.lineTo(x, y - 14 - i * 4);
      c.lineTo(x + w, y - 3 - i * 4);
      c.fill();
    }
  }
  function tile({ kind, edges }) {
    rect(kind === 'sea' ? '#1979a2' : '#a1c96d', 0, 0, 45, 42);
    if (kind === 'sea') {
      for (const [x, y] of [
        [5, 9],
        [25, 22],
        [9, 34],
      ]) {
        rect('#50bdd0', x, y, 11, 2);
        rect('#8bdadd', x + 4, y - 2, 5, 2);
      }
      return;
    }
    for (let a = 0; a < 7; a++)
      rect(a % 2 ? '#c3df81' : '#80b660', 3 + a * 6, 4 + ((a * 17) % 33), 3, 2);
    if (kind === 'forest') {
      tree(13, 26);
      tree(31, 24);
      tree(24, 39);
    }
    if (kind === 'grass') {
      rect('#fff4bd', 12, 12, 4, 4);
      rect('#ffd354', 17, 17, 3, 3);
    }
    c.translate(22.5, 21);
    for (let d = 0; d < 4; d++) {
      c.save();
      c.rotate((d * Math.PI) / 2);
      const length = d % 2 ? 22.5 : 21,
        width = d % 2 ? 42 : 45;
      if (edges[d] === 'S') {
        for (const [color, h] of [
          ['#f7da91', 17],
          ['#fff5cd', 12],
          ['#59cbd0', 10],
          ['#1979a2', 5],
        ]) {
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(-width / 2, -length);
          c.lineTo(width / 2, -length);
          c.bezierCurveTo(
            width * 0.38,
            -length + h * 1.6,
            -width * 0.35,
            -length + h,
            -width / 2,
            -length,
          );
          c.fill();
        }
      }
      if (edges[d] === 'F') tree(0, -length + 19);
      c.restore();
    }
    if (kind !== 'road') return;
    const dirs = [...edges].flatMap((e, d) =>
      e === 'R'
        ? [
            [
              [0, -21],
              [22.5, 0],
              [0, 21],
              [-22.5, 0],
            ][d],
          ]
        : [],
    );
    c.beginPath();
    if (dirs.length === 2) {
      c.moveTo(...dirs[0]);
      c.quadraticCurveTo(0, 0, ...dirs[1]);
    } else
      for (const p of dirs) {
        c.moveTo(0, 0);
        c.lineTo(...p);
      }
    for (const [color, w] of [
      ['#e6d6aa', 16],
      ['#495462', 12],
      ['#ffe494', 1.5],
    ]) {
      c.lineWidth = w;
      c.strokeStyle = color;
      if (w < 2) c.setLineDash([5, 4]);
      c.stroke();
    }
  }
  function draw() {
    let done = 0;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 14px monospace';
    grid.forEach((a, i) => {
      c.save();
      c.translate((i % 16) * 45, Math.floor(i / 16) * 42);
      if (a.length === 1) {
        done++;
        tile(tiles[a[0]]);
      } else {
        rect('#26374a', 0, 0, 45, 42);
        rect(a.length < all.length ? '#405971' : '#344459', 1, 1, 43, 40);
        if ($('opt-entropy').checked) {
          c.fillStyle = a.length < all.length ? '#9eefe6' : '#b4c2d3';
          c.fillText(a.length, 22.5, 21);
        }
      }
      c.restore();
    });
    $('metric-done').textContent = done + ' / 160';
    $('metric-prop').textContent = prop + ' / ' + backs;
    if (done === 160 && running) run(false);
  }
  function playing() {
    return running;
  }
  function run(value) {
    running = value;
    $('run').textContent = value ? '⏸ 暂停坍缩' : '▶ 自动逐步坍缩';
    schedule();
  }
  function advance(dt) {
    elapsed += dt;
    const interval = 1000 / +$('speed').value;
    if (elapsed < interval) return;
    while (elapsed >= interval) {
      elapsed -= interval;
      if (!step()) break;
    }
    draw();
  }
  $('run').onclick = () => {
    if (grid.every((a) => a.length === 1)) {
      reset();
      draw();
    }
    run(!running);
  };
  $('step').onclick = () => {
    run(false);
    step();
    draw();
  };
  $('instant').onclick = () => {
    run(false);
    if (grid.every((a) => a.length === 1)) reset();
    while (step()) {}
    draw();
  };
  $('reset').onclick = () => {
    run(false);
    reset();
    draw();
  };
  $('speed').oninput = () => {
    $('val-speed').textContent = $('speed').value + ' 格/秒';
  };
  $('opt-entropy').onchange = draw;
  const buttons = document.querySelectorAll('[data-v22-pick]');
  for (const b of buttons)
    b.onclick = () => {
      pick = b.dataset.v22Pick;
      for (const btn of buttons) btn.classList.toggle('active', btn === b);
    };
  canvas.style.cursor = 'pointer';
  canvas.onclick = (e) => {
    const r = canvas.getBoundingClientRect(),
      i =
        Math.floor(((e.clientX - r.left) * 16) / r.width) +
        16 * Math.floor(((e.clientY - r.top) * 10) / r.height);
    if (grid[i]?.length > 1) {
      force(i);
      draw();
    }
  };
  reset();
  draw();
})();
