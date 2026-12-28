// 218 · 星团的引力
BookLab(218, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    sqrt,
    hypot,
    min,
    max,
    floor,
    clamp,
    seq,
    sum,
    rand,
    dist,
    rect,
    disk,
    arrow,
    head,
    grid,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const pts = seq(275, (i) => [
      37 + (((rand() + rand()) / 2) * 110 + (i % 4) * 104),
      81 + (((rand() + rand()) / 2) * 121 + (i % 3) * 77),
    ]),
    N = 32;
  let x = 555,
    y = 244;
  const view = mode(['星团引力', '区域计数']),
    theta = range('合并阈值 θ', 0, 2, 0.7, 0.1),
    width = range('查询区域边长', 2, 16, 9, 1, ' 格');
  function tree(list, a, b, w) {
    const n = list.length,
      node = {
        a,
        b,
        w,
        n,
        x: sum(list.map((p) => p[0])) / n,
        y: sum(list.map((p) => p[1])) / n,
        list,
      };
    if (n > 1 && w > 0.5) {
      const h = w / 2,
        groups = seq(4, () => []);
      list.forEach((p) => groups[Number(p[0] >= a + h) + 2 * Number(p[1] >= b + h)].push(p));
      node.sub = groups
        .map((g, i) => (g.length ? tree(g, a + (i % 2) * h, b + floor(i / 2) * h, h) : null))
        .filter(Boolean);
    }
    return node;
  }
  const root = tree(pts, 0, 0, 640),
    m = seq(N + 1, () => Array(N + 1).fill(0));
  pts.forEach(([a, b]) => m[floor(b / 20) + 1][floor(a / 20) + 1]++);
  const table = m.map((a) => a.slice());
  for (let j = 1; j <= N; j++)
    for (let i = 1; i <= N; i++)
      table[j][i] += table[j - 1][i] + table[j][i - 1] - table[j - 1][i - 1];
  touch((a, b) => {
    x = a;
    y = max(55, b);
  }, true);
  draw(() => {
    if (view()) grid(0, 60, 640, 340, 20);
    pts.forEach(([a, b]) => disk(a, b, 2.8, white));
    if (!view()) {
      let used = 0,
        merged = 0;
      function force(a, b, n = 1) {
        const dx = a - x,
          dy = b - y,
          k = n / (dx * dx + dy * dy + 64) ** 1.5;
        return [dx * k, dy * k];
      }
      const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
      function query(node) {
        const { a, b, w, n } = node,
          d = hypot(x - node.x, y - node.y);
        if (n > 1 && w < theta() * d && !(x >= a && x <= a + w && y >= b && y <= b + w)) {
          rect(a, b, w, w, '#69c8ff16', 0, blue);
          disk(node.x, node.y, min(8, sqrt(n)), blue);
          merged++;
          used++;
          return force(node.x, node.y, n);
        }
        if (node.sub) return node.sub.map(query).reduce(add);
        used += n;
        return node.list.map((p) => force(...p)).reduce(add);
      }
      const approx = query(root),
        exact = pts.map((p) => force(...p)).reduce(add),
        err = dist(approx, exact) / max(1e-10, hypot(...exact));
      for (const [v, c] of [
        [exact, red],
        [approx, green],
      ]) {
        let val = 68 / max(0.00001, hypot(...v));
        arrow(x, y, x + v[0] * val, y + v[1] * val, c, c === red ? 6 : 3);
      }
      disk(x, y, 9, gold);
      head('四叉树 · 引力方向', '红色精确 · 绿色近似');
      metrics(
        '引力计算',
        used + ' 次',
        '原来 ' + pts.length + ' 次',
        '相对误差',
        (100 * err).toFixed(2) + '%',
        '合并 ' + merged + ' 个星团'
      );
      say('蓝框内的星星被一个质心代替。把阈值拉到 0，可以验证计算能否回到逐颗累加。');
    } else {
      const w = width(),
        a = clamp(floor(x / 20 - w / 2), 0, 32 - w),
        b = clamp(floor(y / 20 - w / 2), 3, 20 - w);
      const v = table[b + w][a + w] - table[b][a + w] - table[b + w][a] + table[b][a];
      const brute = sum(m.slice(b + 1, b + w + 1).map((r) => sum(r.slice(a + 1, a + w + 1))));
      rect(a * 20, b * 20, w * 20, w * 20, '#5ce8ba33', 0, green, 3);
      for (const i of [a, a + w]) for (const j of [b, b + w]) disk(i * 20, j * 20, 7, gold);
      head('区域计数', '金点为四个查询位置');
      metrics(
        '查表计数',
        v + ' 颗',
        '读取 4 个前缀和',
        '逐格计数',
        brute + ' 颗',
        '读取 ' + w * w + ' 格'
      );
      say('右下方的累计数，减掉上边和左边的累计数，再加回重复扣掉的左上角。');
    }
  });
});
