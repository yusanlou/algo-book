// 159 · 邻国涂色
BookLab(159, (lab) => {
  const {
    red,
    white,
    dark,
    colors,
    tau,
    sin,
    cos,
    seq,
    nearest,
    disk,
    path,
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
  const pts = [
      [320, 218],
      ...seq(5, (i) => [320 + 218 * sin((i * tau) / 5), 223 - 137 * cos((i * tau) / 5)]),
    ],
    edges = seq(5, (i) => [0, i + 1]).concat(seq(5, (i) => [i + 1, ((i + 1) % 5) + 1]));
  let a = [0, 1, 2, 1, 2, 1],
    msg = '';
  const ring = mode(['闭合外圈', '断开一边'], 0, () => (msg = '')),
    limit = range('可用颜色', 2, 4, 4, 1, ' 种', (v) => {
      a = a.map((x) => x % v);
      msg = '';
    }),
    brush = mode(['点按轮换', '绿', '金', '蓝', '红'], 0, () => (msg = ''));
  const links = () => edges.slice(0, 10 - ring()),
    conflicts = () => links().filter(([x, y]) => a[x] === a[y]);
  function solve(i = 0) {
    if (i === 6) return true;
    for (let c = 0; c < limit(); c++) {
      if (
        links().some(
          ([x, y]) => (x === i && y < i && a[y] === c) || (y === i && x < i && a[x] === c)
        )
      )
        continue;
      a[i] = c;
      if (solve(i + 1)) return true;
    }
    return false;
  }
  act(
    '自动求解',
    () => {
      const backup = a.slice();
      if (!solve()) {
        a = backup;
        msg = '已试完所有分支，这些颜色不够用。';
      } else msg = '找到了一组互不冲突的配色。';
    },
    'btn-action'
  );
  touch((x, y) => {
    const i = nearest(pts, x, y, 55);
    if (i < 0) return;
    if (brush() > limit()) {
      msg = '这支画笔不在可用颜色中。';
      return;
    }
    a[i] = brush() ? brush() - 1 : (a[i] + 1) % limit();
    msg = '';
  });
  draw(() => {
    head('六国地图', '红色虚线表示相邻同色');
    links().forEach(([i, j]) => {
      const bad = a[i] === a[j];
      path([pts[i], pts[j]], bad ? red : '#65829b', bad ? 5 : 3, bad ? [9, 6] : []);
    });
    pts.forEach(([x, y], i) => {
      disk(x, y, 32, colors[a[i]], white, 2);
      txt(i || '中', x, y, dark, 22);
    });
    const n = conflicts().length;
    metrics(
      '冲突边',
      n + ' 条',
      '共 ' + links().length + ' 条边',
      '已用颜色',
      new Set(a).size + ' 种',
      '上限 ' + limit() + ' 种'
    );
    say(
      msg || (n ? '先把红线两端涂成不同颜色，再检查邻国。' : '所有邻国都已分开。试试减少可用颜色。')
    );
  });
});
