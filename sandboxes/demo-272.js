// 272 · 群岛之间有路吗
BookLab(272, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    floor,
    round,
    clamp,
    seq,
    rand,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;

  const n = 19,
    N = n * n,
    B = 128;
  let maps,
    limits,
    idx = 0;
  const p = range('开格概率', 0, 100, 57, 1, '%');
  const kind = mode(['四邻通行', '八邻通行'], 0, () => {}, '相邻规则');
  const dirs = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
  ];
  function nearby(i, k, visit) {
    for (let d = 0; d < (k ? 8 : 4); d++) {
      const x = (i % n) + dirs[d][0],
        y = floor(i / n) + dirs[d][1];
      if (x >= 0 && x < n && y >= 0 && y < n) visit(y * n + x);
    }
  }
  // 按随机阈值逐一开格，用并查集找首次接通两岸的概率。
  function first(map, order, k) {
    const parent = new Int32Array(N + 2).fill(-1);
    parent[N] = N;
    parent[N + 1] = N + 1;
    function root(j) {
      while (parent[j] !== j) {
        parent[j] = parent[parent[j]];
        j = parent[j];
      }
      return j;
    }
    for (const i of order) {
      parent[i] = i;
      if (i % n === 0) parent[root(N)] = i;
      if (i % n === n - 1) parent[root(N + 1)] = i;
      nearby(i, k, (j) => {
        if (parent[j] !== -1) parent[root(j)] = i;
      });
      if (root(N) === root(N + 1)) return map[i];
    }
  }
  function batch() {
    maps = seq(B, () => seq(N, () => 1 + floor(100 * rand())));
    limits = [[], []];
    idx = 0;
    maps.forEach((map) => {
      const order = seq(N).sort((a, b) => map[a] - map[b]);
      for (let k = 0; k < 2; k++) limits[k].push(first(map, order, k));
    });
  }
  batch();
  act('再抽一批', batch, 'btn-action');
  act('下一张', () => (idx = (idx + 1) % B));
  touch((x, y) => {
    if (x >= 350 && y >= 90 && y <= 340) p.set(clamp(round((x - 365) * 0.4), 0, 100));
  }, true);
  draw(() => {
    const map = maps[idx],
      q = seq(n, (i) => i * n).filter((i) => map[i] <= p()),
      seen = new Set(q);
    for (const i of q)
      nearby(i, kind(), (j) => {
        if (map[j] <= p() && !seen.has(j)) {
          q.push(j);
          seen.add(j);
        }
      });
    const color = [gold, green],
      rate = (k, x) => limits[k].filter((v) => v <= x).length / B;
    head('从左岸穿到右岸', '第 ' + (idx + 1) + ' / ' + B + ' 张');
    map.forEach((v, i) =>
      rect(
        16 + (i % n) * 16,
        75 + floor(i / n) * 16,
        15,
        15,
        seen.has(i) ? color[kind()] : v <= p() ? '#6292b5' : '#1a354f',
        3
      )
    );
    txt(limits[kind()][idx] <= p() ? '已贯通' : '未贯通', 168, 61, white, 16);
    for (let i = 0; i <= 4; i++) {
      const x = 365 + i * 62.5,
        y = 325 - i * 55;
      line(x, 105, x, 325, '#304562', 1);
      line(365, y, 615, y, '#304562', 1);
      txt(i * 25 + '%', x, 345, muted, 13);
      if (i % 2 === 0) txt(i * 25 + '%', 357, y, muted, 13, 'right');
    }
    txt('四邻', 407, 73, gold, 16);
    txt('八邻', 562, 73, green, 16);
    line(365 + p() * 2.5, 100, 365 + p() * 2.5, 325, white, 1, [4, 4]);
    for (let k = 0; k < 2; k++) {
      path(
        seq(101, (x) => [365 + x * 2.5, 325 - 220 * rate(k, x)]),
        color[k],
        k === kind() ? 4 : 2
      );
      disk(365 + p() * 2.5, 325 - 220 * rate(k, p()), 5, color[k], dark);
    }
    txt('开格概率', 490, 375, muted, 15);
    metrics(
      '四邻贯通率',
      (100 * rate(0, p())).toFixed(1) + '%',
      '只走上下左右',
      '八邻贯通率',
      (100 * rate(1, p())).toFixed(1) + '%',
      '也能斜穿墙角'
    );
    say('每张地图独立抽取。当前有 ' + q.length + ' 格与左岸连通。拖动曲线图也能改变开格概率。');
  });
});
