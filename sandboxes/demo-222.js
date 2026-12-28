// 222 · 背包的分支上限
BookLab(222, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    dark,
    colors,
    min,
    seq,
    rect,
    disk,
    line,
    txt,
    head,
    diamond,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const items = [
    [3, 14],
    [6, 26],
    [4, 15],
    [2, 7],
    [7, 22],
    [5, 13],
    [3, 7],
    [4, 8],
  ].sort(([w, v], [a, b]) => b / a - v / w);
  let stack, best, visited, pruned, current;
  const cut = mode(['不剪枝', '上限剪枝'], 1, init),
    cap = range('背包容量', 4, 34, 15, 1, ' kg', init);
  function init() {
    best = { v: 0, w: 0, a: [] };
    stack = [best];
    visited = pruned = 0;
    current = null;
  }
  function step() {
    if (!stack.length) return;
    const node = stack.pop(),
      i = node.a.length;
    visited++;
    if (node.v > best.v) best = node;
    let left = cap() - node.w,
      upper = node.v;
    for (let j = i; j < items.length && left > 0; j++) {
      const [w, v] = items[j];
      upper += v * min(1, left / w);
      left -= w;
    }
    const skip = cut() && upper <= best.v + 1e-9 && i < items.length;
    current = { ...node, upper, skip };
    if (skip) {
      pruned++;
      return;
    }
    if (i === items.length) return;
    const [w, v] = items[i];
    stack.push({ v: node.v, w: node.w, a: [...node.a, 0] });
    if (node.w + w <= cap()) stack.push({ v: node.v + v, w: node.w + w, a: [...node.a, 1] });
  }
  init();
  act('展开一个节点', step);
  act(
    '求最优',
    () => {
      while (stack.length) step();
    },
    'btn-action'
  );
  touch(step);
  draw(() => {
    head('背包 · 每件只能选一次', '数字为价值 / 重量');
    items.forEach(([w, v], i) => {
      const x = 58 + i * 75;
      rect(x - 31, 73, 62, 106, best.a[i] ? '#21584e' : '#233951', 9, best.a[i] ? green : null);
      diamond(x, 99, 15, colors[i]);
      txt(v, x, 132, white, 18);
      txt(w + ' kg', x, 160, muted, 14);
    });
    txt('当前分支', 26, 221, muted, 17, 'left');
    txt('已访问 ' + visited + ' 个节点', 606, 221, muted, 17, 'right');
    seq(8, (i) => {
      const x = 58 + 75 * i,
        a = current?.a[i];
      if (i) line(x - 75, 275, x, 275, '#4e6784');
      disk(x, 275, 24, dark, a === undefined ? muted : a ? green : red, 2);
      txt(a === undefined ? '?' : a ? '取' : '留', x, 275, a ? green : muted);
    });
    txt(
      current
        ? '上限 ' +
            current.upper.toFixed(2) +
            '　' +
            (current.skip ? '整支跳过' : stack.length ? '继续搜索' : '搜索完成')
        : '还没开始，点画面逐个展开分支',
      320,
      351,
      current?.skip ? red : gold,
      19
    );
    metrics(
      '最高价值',
      best.v,
      '已装 ' + best.w + ' / ' + cap() + ' kg',
      '剪掉分支',
      pruned + ' 个',
      '待查 ' + stack.length + ' 个'
    );
    say(
      stack.length
        ? '绿色物品代表目前找到的最好方案。未决定的物品在分支中显示问号。'
        : '全部分支已处理。最优价值 ' + best.v + '，共访问 ' + visited + ' 个节点。'
    );
  });
});
