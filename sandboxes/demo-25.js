(() => {
  'use strict';
  const $ = (key) => document.getElementById('v25-' + key);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  let visible = false,
    frame = 0;
  function schedule() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && playing())
      frame = requestAnimationFrame(tick);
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

  let mode = 'dfs',
    w,
    h,
    grid,
    dirs,
    start,
    rooms,
    steps,
    last;
  const rand = (n) => Math.floor(Math.random() * n);
  const pick = (list) => list[rand(list.length)];
  function* maze() {
    const stack = [start],
      frontier = [];
    function visit(i) {
      grid[i] = 1;
      if (mode === 'prim')
        for (const d of dirs)
          if (grid[i + d] === 0 && grid[i + 2 * d] === 0 && inside(i, d))
            frontier.push([i, d]);
    }
    function inside(i, d) {
      const j = i + 2 * d;
      return j > w && j < w * (h - 1) && Math.abs((i % w) - (j % w)) <= 2;
    }
    visit(start);
    while (mode === 'dfs' ? stack.length : frontier.length) {
      let i, d;
      if (mode === 'dfs') {
        i = stack[stack.length - 1];
        d = pick(dirs.filter((d) => inside(i, d) && !grid[i + 2 * d]));
        if (!d) {
          stack.pop();
          continue;
        }
        stack.push(i + 2 * d);
      } else {
        const k = rand(frontier.length);
        [i, d] = frontier[k];
        frontier[k] = frontier[frontier.length - 1];
        frontier.pop();
        if (grid[i + 2 * d]) continue;
      }
      grid[i + d] = 1;
      visit(i + 2 * d);
      yield;
    }
  }
  // 每个子树返回代表房间。先规划连线，再从入口向外逐间开挖。
  function partition(x, y, a, b) {
    if (a >= 16 || b >= 14) {
      const vertical = b < 14 || (a >= 16 && a > b);
      const cut = vertical ? 8 + rand(a - 15) : 7 + rand(b - 13);
      const left = partition(x, y, vertical ? cut : a, vertical ? b : cut);
      const right = vertical
        ? partition(x + cut, y, a - cut, b)
        : partition(x, y + cut, a, b - cut);
      left.children.push(right);
      return left;
    }
    const width = 4 + rand(a - 5),
      height = 3 + rand(b - 4);
    x += 1 + rand(a - width - 1);
    y += 1 + rand(b - height - 1);
    return {
      x,
      y,
      width,
      height,
      cx: x + (width >> 1),
      cy: y + (height >> 1),
      children: [],
    };
  }
  function* dungeon(room, parent) {
    let { x, y, width, height, cx, cy, children } = room;
    for (let j = y; j < y + height; j++)
      grid.fill(1, j * w + x, j * w + x + width);
    if (parent) {
      while (cx !== parent.cx) {
        grid[cy * w + cx] = 1;
        cx += Math.sign(parent.cx - cx);
      }
      while (cy !== parent.cy) {
        grid[cy * w + cx] = 1;
        cy += Math.sign(parent.cy - cy);
      }
    } else start = cy * w + cx;
    rooms++;
    yield;
    for (const child of children) yield* dungeon(child, room);
  }
  function draw() {
    const map = grid.slice();
    const degree = (i) => dirs.reduce((n, d) => n + map[i + d], 0);
    const ends = () =>
      Array.from(map.keys()).filter((i) => map[i] && degree(i) === 1);
    if ($('opt-braid').checked) {
      const dead = ends(),
        count = Math.round(dead.length * 0.15);
      for (let j = 0; j < count; j++) {
        const i = dead[Math.floor(((j + 0.5) * dead.length) / count)];
        const d = dirs.find(
          (d) =>
            !map[i + d] &&
            map[i + 2 * d] &&
            (i + d) % w !== 0 &&
            (i + d) % w !== w - 1,
        );
        if (d && degree(i) === 1) map[i + d] = 1;
      }
    }
    const dist = new Int16Array(map.length).fill(-1),
      queue = [start];
    dist[start] = 0;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      for (const d of dirs)
        if (map[i + d] && dist[i + d] < 0) {
          dist[i + d] = dist[i] + 1;
          queue.push(i + d);
        }
    }
    const boss = queue[queue.length - 1],
      depth = dist[boss],
      size = 420 / h,
      offset = (720 - size * w) / 2;
    const heat = $('opt-heat').checked;
    c.fillStyle = '#091428';
    c.fillRect(0, 0, 720, 420);
    for (const i of queue) {
      const x = offset + (i % w) * size,
        y = Math.floor(i / w) * size;
      c.fillStyle = heat
        ? 'hsl(' + (211 + (153 * dist[i]) / (depth || 1)) + ' 85% 59%)'
        : '#9eddd8';
      c.fillRect(x, y, size, size);
      if (i === start || i === boss) {
        c.fillStyle = i === start ? '#064979' : '#941839';
        c.fillRect(x, y, size, size);
        c.font = 'bold ' + (size - 2) + 'px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#fff';
        c.fillText(i === start ? 'S' : 'B', x + size / 2, y + size / 2 + 1);
      }
    }
    $('metric-depth').textContent = depth + ' 步';
    $('metric-dead').textContent =
      mode === 'bsp' ? rooms + ' 间' : ends().length + ' 个';
  }
  const playing = () => !!steps;
  function tick(now) {
    if (now - last >= (mode === 'bsp' ? 125 : 24)) {
      last = now;
      if (steps.next().done) steps = null;
      draw();
    }
    schedule();
  }
  function reset(instant = false) {
    [w, h] = mode === 'bsp' ? [48, 28] : [35, 21];
    grid = new Uint8Array(w * h);
    dirs = [1, -1, w, -w];
    start = w + 1;
    rooms = last = 0;
    steps = mode === 'bsp' ? dungeon(partition(0, 0, w, h)) : maze();
    do {
      if (steps.next().done) steps = null;
    } while (instant && steps);
    draw();
    schedule();
  }
  const modes = ['dfs', 'prim', 'bsp'];
  for (const key of modes)
    $('algo-' + key).onclick = () => {
      mode = key;
      for (const m of modes)
        $('algo-' + m).classList.toggle('active-good', m === mode);
      reset();
    };
  $('regen').onclick = () => reset();
  $('instant').onclick = () => reset(true);
  $('opt-heat').onchange = $('opt-braid').onchange = draw;
  reset(true);
})();
