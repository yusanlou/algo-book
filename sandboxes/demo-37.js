(() => {
  const $ = (key) => document.getElementById('v37-' + key);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'),
    W = 22,
    H = 24,
    N = W * H;
  const index = (x, y) => x + W * y,
    row = (i) => Math.floor(i / W);
  const walls = new Uint8Array(N);
  const free = (x, y) =>
    x >= 0 && x < W && y >= 0 && y < H && !walls[index(x, y)];
  // 两边都允许绕单墙角斜走，禁止从两堵墙之间挤过。
  function step(x, y, a, b) {
    return free(x + a, y + b) && (!a || !b || free(x + a, y) || free(x, y + b));
  }
  let start,
    goal,
    preset = -1,
    tool = 'wall',
    results,
    progress,
    visible = false,
    frame,
    last;
  function jump(x, y, a, b) {
    while (step(x, y, a, b)) {
      x += a;
      y += b;
      const i = index(x, y);
      if (i === goal) return i;
      if (forced(x, y, a, b)) return i;
      if (a && b && (jump(x, y, a, 0) >= 0 || jump(x, y, 0, b) >= 0)) return i;
    }
    return -1;
  }
  function forced(x, y, a, b) {
    if (a && b)
      return (
        (!free(x - a, y) && step(x, y, -a, b)) ||
        (!free(x, y - b) && step(x, y, a, -b))
      );
    for (const s of [-1, 1]) {
      if (!free(x + s * b, y + s * a) && step(x, y, a + s * b, b + s * a))
        return true;
    }
    return false;
  }
  function search(jps) {
    const cost = new Float64Array(N).fill(Infinity),
      parent = [],
      open = [start],
      seen = [start];
    const distance = (i, j) => Math.hypot((i % W) - (j % W), row(i) - row(j));
    const score = (i) => cost[i] + distance(i, goal);
    cost[start] = 0;
    const path = [],
      events = [],
      queued = new Uint16Array(N),
      closed = new Uint16Array(N);
    const stars = new Set();
    while (open.length) {
      let best = 0;
      for (let k = 1; k < open.length; k++)
        if (score(open[k]) < score(open[best])) best = k;
      const [i] = open.splice(best, 1);
      const rays = [];
      events.push({ i, rays });
      closed[i] = events.length;
      if (i === goal) {
        for (let p = i; p !== undefined; p = parent[p]) path.push(p);
        break;
      }
      const x = i % W,
        y = row(i);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          if ((!a && !b) || !step(x, y, a, b)) continue;
          const j = jps ? jump(x, y, a, b) : index(x + a, y + b);
          if (j < 0) continue;
          const next = cost[i] + distance(i, j);
          if (next + 1e-9 >= cost[j]) continue;
          if (!isFinite(cost[j])) {
            open.push(j);
            seen.push(j);
            queued[j] = events.length;
            if (jps && j !== goal && forced(j % W, row(j), a, b)) stars.add(j);
          }
          if (jps) rays.push(j);
          parent[j] = i;
          cost[j] = next;
        }
    }
    // 按直步和斜步分别累计，避免长跳分段导致浮点末位差异。
    let straight = 0,
      diagonal = 0;
    path.reverse();
    for (let k = 1; k < path.length; k++) {
      const i = path[k - 1],
        j = path[k];
      if (i % W === j % W || row(i) === row(j)) straight += distance(i, j);
      else diagonal += Math.abs((i % W) - (j % W));
    }
    return {
      seen,
      path,
      events,
      queued,
      closed,
      stars,
      length: path.length ? straight + diagonal * Math.SQRT2 : Infinity,
    };
  }
  const cyan = '#4ceaf5',
    amber = '#ffb84f',
    gold = '#ffd650';
  const X = (i) => 22 + (i % W) * 15,
    Y = (i) => 50 + row(i) * 15;
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function text(str, x, y, color, size = 13, align = 'left') {
    ctx.textAlign = align;
    ctx.font = 'bold ' + size + 'px system-ui';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function stroke(color, width, blur = 0) {
    ctx.shadowBlur = blur;
    ctx.shadowColor = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  function star(x, y) {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 ? 2.3 : 7;
      ctx.lineTo(
        x + r * Math.cos((k * Math.PI) / 4),
        y + r * Math.sin((k * Math.PI) / 4),
      );
    }
    ctx.closePath();
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 5;
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  function legend() {
    rect(0, 404, 720, 16, '#091425');
    rect(71, 406, 10, 10, cyan);
    text('已访问', 88, 416, '#dbf5ff');
    rect(208, 406, 10, 10, amber);
    text('队列前沿', 225, 416, '#dbf5ff');
    star(366, 411);
    text('强迫邻居跳点', 380, 416, '#dbf5ff');
    rect(554, 409, 24, 4, gold);
    text('最短路径', 586, 416, '#dbf5ff');
  }
  function beam(i, j, t) {
    const x = X(i) + (X(j) - X(i)) * t,
      y = Y(i) + (Y(j) - Y(i)) * t;
    ctx.beginPath();
    ctx.moveTo(X(i), Y(i));
    ctx.lineTo(x, y);
    stroke('#00dfff', 3.5, 9);
    stroke('#dcffff', 1.3);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    stroke(cyan, 2, 8);
    rect(x - 2, y - 2, 4, 4, 'white');
  }
  function route(path, t) {
    if (!path.length || t <= 0) return;
    ctx.beginPath();
    ctx.moveTo(X(start), Y(start));
    let remaining = t * (path.length - 1);
    for (let k = 1; k < path.length && remaining > 0; k++, remaining--) {
      const i = path[k - 1],
        j = path[k],
        f = Math.min(1, remaining);
      ctx.lineTo(X(i) + (X(j) - X(i)) * f, Y(i) + (Y(j) - Y(i)) * f);
    }
    stroke('#492712', 6);
    stroke(gold, 4, 8);
    stroke('#fff5ac', 1.5);
  }
  function panel({ seen, path, events, queued, closed, stars, length }, side) {
    ctx.save();
    ctx.translate(360 * side, 0);
    // 按真实出队顺序回放。给跳跃多留几帧，让长射线看得清。
    const duration = side ? Math.min(0.8, 0.21 + events.length * 0.042) : 0.86;
    const phase = Math.min(1, progress / duration) * events.length;
    const stepNo = Math.floor(phase),
      finished = stepNo === events.length;
    const color = side ? '#52edc2' : '#ff8797';
    rect(10, 4, 340, 400, '#263c55');
    rect(11, 5, 338, 398, '#080f20');
    rect(12, 6, 336, 34, '#14233b');
    rect(12, 6, 4, 34, color);
    text(side ? 'JPS  跳点搜索' : 'A*  逐格搜索', 24, 29, color, 16);
    text(
      !finished
        ? '搜索中…'
        : path.length
          ? length.toFixed(2) + ' 格'
          : '无路可达',
      337,
      29,
      finished ? gold : cyan,
      15,
      'right',
    );
    for (let i = 0; i < N; i++) {
      const x = X(i) - 7,
        y = Y(i) - 7;
      if (walls[i]) {
        rect(x, y, 14, 14, '#394b64');
        rect(x, y, 14, 11, '#667d99');
        rect(x, y, 14, 2, '#a6bbd1');
        rect(x + 2, y + 3, 10, 7, '#758ca6');
      } else rect(x, y, 14, 14, (row(i) + i) % 2 ? '#172940' : '#14253b');
    }
    let count = 0;
    for (const i of seen) {
      if (queued[i] > stepNo) break;
      count++;
      const visited = closed[i] && closed[i] <= stepNo + 1;
      const x = X(i),
        y = Y(i);
      const recent = !finished && stepNo - closed[i] < (side ? 1 : 6);
      rect(
        x - 7,
        y - 7,
        14,
        14,
        visited ? (recent ? '#36dbe7' : '#11697f') : '#975821',
      );
      rect(x - 7, y - 7, 14, 2, visited ? '#21aabc' : amber);
      rect(x - 2, y - 2, 4, 4, visited ? cyan : amber);
    }
    if (side) {
      for (let k = 0; k < stepNo; k++) {
        const { i, rays } = events[k];
        for (const j of rays) {
          ctx.beginPath();
          ctx.moveTo(X(i), Y(i));
          ctx.lineTo(X(j), Y(j));
          stroke('#3bdff885', 1.5);
        }
      }
      if (!finished) {
        const { i, rays } = events[stepNo];
        for (const j of rays) beam(i, j, Math.min(1, (phase - stepNo) * 1.25));
      }
    }
    route(path, (progress - duration) / 0.13);
    for (const i of stars) if (queued[i] <= stepNo) star(X(i), Y(i));
    for (const i of [start, goal]) {
      const tint = i === start ? '#56efad' : '#ff7486';
      ctx.shadowColor = tint;
      ctx.shadowBlur = 6;
      rect(X(i) - 7, Y(i) - 7, 14, 14, tint);
      ctx.shadowBlur = 0;
      text(i === start ? 'S' : 'G', X(i), Y(i) + 5, '#081020', 13, 'center');
    }
    ctx.restore();
    return count;
  }
  function draw() {
    rect(0, 0, 720, 420, '#091425');
    ctx.lineCap = ctx.lineJoin = 'round';
    const counts = results.map(panel);
    legend();
    $('metric-astar').textContent = counts[0] + ' 格';
    $('metric-jps').textContent = counts[1] + ' 格';
    $('metric-alen').textContent =
      progress < 0.86
        ? '搜索中…'
        : results[0].path.length
          ? '路径长度：' + results[0].length.toFixed(2)
          : '无路可达';
    const gain = Math.round(100 * (1 - counts[1] / counts[0]));
    $('metric-gain').textContent =
      progress < 0.86
        ? '正在对比…'
        : (gain < 0 ? '节点增加 ' : '节点减少 ') + Math.abs(gain) + '%';
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (visible && progress < 1)
      frame = requestAnimationFrame((t) => {
        progress = Math.min(
          1,
          progress +
            (Math.max(0, Math.min(60, t - last)) * $('speed').value) / 12000,
        );
        last = t;
        draw();
        schedule();
      });
  }
  function solve(animate = false) {
    cancelAnimationFrame(pending);
    pending = 0;
    results = [search(false), search(true)];
    progress = animate ? 0 : 1;
    last = performance.now();
    draw();
    schedule();
  }
  function change() {
    walls.fill(0);
    preset = (preset + 1) % 3;
    start = index(2, 21);
    goal = index(19, 2);
    for (let x = 0; x < W; x++)
      for (let y = 0; y < H; y++) {
        if (
          preset === 0
            ? (x === 10 && y >= 3 && y <= 21) || (y === 9 && x >= 13 && x <= 19)
            : preset === 1
              ? x % 6 === 5 && (x === 11 ? y > 2 : y < 21)
              : x % 7 >= 3 && x % 7 <= 5 && y % 7 >= 3 && y % 7 <= 5
        )
          walls[index(x, y)] = 1;
      }
    solve();
  }
  const buttons = document.querySelectorAll('[data-v37-tool]');
  buttons.forEach(
    (btn) =>
      (btn.onclick = () => {
        tool = btn.dataset.v37Tool;
        buttons.forEach((b) => b.classList.toggle('active', b === btn));
      }),
  );
  canvas.style.touchAction = 'none';
  let prev;
  function edit(e) {
    const r = canvas.getBoundingClientRect(),
      px = ((e.clientX - r.left) * 720) / r.width;
    const side = Math.floor(px / 360),
      x = Math.floor(((px % 360) - 15) / 15);
    const y = Math.floor((((e.clientY - r.top) * 420) / r.height - 43) / 15);
    if (px < 0 || px >= 720 || x < 0 || x >= W || y < 0 || y >= H) {
      prev = null;
      return;
    }
    if (prev && prev.side === side && prev.x === x && prev.y === y) return;
    if (!prev || prev.side !== side) prev = { x, y, side };
    const n = Math.max(1, Math.abs(x - prev.x), Math.abs(y - prev.y));
    for (let k = 1; k <= n; k++) {
      const i = index(
        Math.round(prev.x + ((x - prev.x) * k) / n),
        Math.round(prev.y + ((y - prev.y) * k) / n),
      );
      if (i === start || i === goal) continue;
      if (tool === 'start' || tool === 'goal') {
        if (k !== n || walls[i]) continue;
        if (tool === 'start') start = i;
        else goal = i;
      } else walls[i] = Number(tool === 'wall');
    }
    prev = { x, y, side };
    if (!pending)
      pending = requestAnimationFrame(() => {
        pending = 0;
        solve();
      });
  }
  let pending = 0;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    prev = null;
    edit(e);
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId) && e.buttons) edit(e);
  };
  $('preset').onclick = change;
  $('run').onclick = () => solve(true);
  $('instant').onclick = () => solve();
  $('speed').oninput = () =>
    ($('val-speed').textContent = $('speed').value + ' 档');
  change();
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.05;
      last = performance.now();
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
