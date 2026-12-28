// 223 · 记住走过的城镇
BookLab(223, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    round,
    clamp,
    seq,
    dist,
    nearest,
    disk,
    path,
    txt,
    head,
    grid,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let pts = [
      [313, 226],
      [97, 104],
      [269, 90],
      [476, 141],
      [506, 315],
      [305, 339],
      [128, 267],
      [411, 94],
      [175, 188],
    ],
    layer,
    front,
    visited,
    held;
  const n = range('港口外的城镇', 3, 8, 6, 1, ' 座', init);
  function init() {
    front = [{ mask: 0, last: 0, len: 0, path: [0] }];
    layer = 0;
    visited = 1;
  }
  function step() {
    if (layer >= n()) return;
    const next = new Map();
    for (const p of front)
      for (let i = 1; i <= n(); i++) {
        const b = 1 << (i - 1);
        if (p.mask & b) continue;
        const mask = p.mask | b,
          key = mask * 10 + i,
          len = p.len + dist(pts[p.last], pts[i]);
        if (!next.has(key) || next.get(key).len > len)
          next.set(key, { mask, last: i, len, path: [...p.path, i] });
      }
    front = [...next.values()];
    visited += front.length;
    layer++;
  }
  init();
  act('多走一站', step);
  act(
    '算完整圈',
    () => {
      while (layer < n()) step();
    },
    'btn-action'
  );
  act('清空表格', init);
  touch((x, y, first) => {
    if (first) held = nearest(pts.slice(0, n() + 1), x, y, 36);
    if (held >= 0) {
      pts[held] = [clamp(x, 24, 562), clamp(y, 78, 335)];
      init();
    }
  }, true);
  draw(() => {
    const cost = (p) => p.len + (layer === n() ? dist(pts[0], pts[p.last]) : 0),
      b = front.reduce((a, b) => (cost(a) < cost(b) ? a : b));
    head(
      '已访问 ' + layer + ' / ' + n() + ' 座',
      '二进制 ' + b.mask.toString(2).padStart(n(), '0')
    );
    grid(0, 48, 640, 300, 40, '#203855');
    path(
      [...b.path, ...(layer === n() ? [0] : [])].map((i) => pts[i]),
      green,
      4
    );
    pts.slice(0, n() + 1).forEach(([x, y], i) => {
      disk(x, y, 17, !i ? gold : b.path.includes(i) ? green : dark, white, 2);
      txt(i || '港', x, y, i && !b.path.includes(i) ? white : dark, 16);
    });
    txt('当前最短　' + b.path.join(' → ') + (layer === n() ? ' → 0' : ''), 319, 375, muted, 17);
    metrics(
      layer === n() ? '最短闭环' : '本层最短',
      round(cost(b)) + ' 米',
      '本层 ' + front.length + ' 种状态',
      '累计保存',
      visited + ' 项',
      '全排列 ' + seq(n(), (i) => i + 1).reduce((a, b) => a * b) + ' 条'
    );
    say(
      layer === n()
        ? '最后一段回港距离也算进去了。拖动站点会清空旧表。'
        : '每走一站，就把从上一层能到达的新状态合并。编号相同、走过的站相同，只留更短的那条。'
    );
  });
});
