// 299 · 走出这扇门还能回来吗
BookLab(299, (lab) => {
  const {
    seq,
    head,
    mode,
    act,
    touch,
    nearest,
    draw,
    arrow,
    rect,
    line,
    txt,
    disk,
    colors,
    metrics,
    say,
    dist,
    mix,
    green,
    white,
    gold,
    dark,
    muted,
  } = lab;
  const P = [
    [49, 157],
    [152, 87],
    [152, 225],
    [273, 87],
    [273, 225],
    [388, 156],
    [487, 87],
    [587, 157],
    [487, 225],
  ];
  const E = [
    [0, 1],
    [1, 2],
    [2, 0],
    [1, 3],
    [2, 4],
    [3, 4],
    [4, 5],
    [5, 3],
    [5, 6],
    [5, 8],
    [6, 7],
    [7, 8],
    [8, 6],
  ];
  const mid = ([a, b]) => P[a].map((v, i) => mix(v, P[b][i], 0.5));
  let at = 0,
    note = '';
  const walk = mode(['翻转门', '试走'], 0, () => (note = ''));
  act('回到起点', () => {
    at = 0;
    note = '';
    walk.set(1);
  });
  touch((x, y) => {
    if (walk()) {
      const v = nearest(P, x, y, 34);
      if (v < 0) return;
      if (E.some(([a, b]) => a === at && b === v)) {
        at = v;
        note = '';
      } else note = '不能直接走到 ' + (v + 1) + ' 号房，请看白圈附近箭头。';
    } else {
      const k = nearest(E.map(mid), x, y, 28);
      if (k < 0) return;
      E[k].reverse();
      note = '门已翻转，留意同色区域有没有合并或分裂。';
    }
  });
  function groups() {
    const order = [],
      used = new Set(),
      ids = [],
      links = [];
    function visit(u) {
      used.add(u);
      for (const [a, b] of E) if (a === u && !used.has(b)) visit(b);
      order.push(u);
    }
    P.forEach((_, i) => {
      if (!used.has(i)) visit(i);
    });
    let n = 0;
    function assign(u) {
      ids[u] = n;
      for (const [a, b] of E) if (b === u && ids[a] == null) assign(a);
    }
    for (const i of order.reverse())
      if (ids[i] == null) {
        assign(i);
        n++;
      }
    for (const [a, b] of E) {
      const u = ids[a],
        v = ids[b];
      if (u !== v && !links.some(([i, j]) => i === u && j === v)) links.push([u, v]);
    }
    return { ids, n, links };
  }
  draw(() => {
    const { ids, n, links } = groups(),
      c = (i) => [...colors, '#f29dcb'][i],
      can = ids[at] === ids[0] || reachable(at, 0);
    head(walk() ? '点相邻房间向前走' : '点圆钮翻转箭头', '白圈在 ' + (at + 1) + ' 号房');
    for (const e of E) {
      const [a, b] = e,
        [x, y] = P[a],
        [u, v] = P[b],
        f = 23 / dist(P[a], P[b]),
        hot = walk() && a === at;
      arrow(
        mix(x, u, f),
        mix(y, v, f),
        mix(u, x, f),
        mix(v, y, f),
        hot ? white : '#96b5d2',
        hot ? 5 : 3
      );
      if (!walk()) {
        disk(...mid(e), 10, dark, gold, 1.6);
        disk(...mid(e), 3, gold);
      }
    }
    P.forEach(([x, y], i) => {
      disk(x, y, 18, c(ids[i]), dark, 2);
      txt(i + 1, x, y, dark, 17);
      if (i === at) disk(x, y, 23, null, white, 2.5);
    });
    rect(12, 261, 616, 128, '#0a1727', 12);
    txt('缩成 ' + n + ' 组', 28, 281, muted, 15, 'left');
    const dx = 555 / Math.max(1, n - 1),
      X = (i) => (n === 1 ? 320 : 42 + i * dx);
    for (const [a, b] of links) {
      if (b === a + 1) arrow(X(a) + 17, 353, X(b) - 17, 353, white, 2);
      else {
        const y = 325 - (b - a - 2) * 7;
        lab.path(
          [
            [X(a) + 10, 339],
            [X(a) + 23, y],
            [X(b) - 23, y],
          ],
          muted,
          1.5
        );
        arrow(X(b) - 23, y, X(b) - 10, 339, muted, 1.7);
      }
    }
    for (let i = 0; i < n; i++) {
      disk(X(i), 353, 15, c(i));
      txt(ids.filter((id) => id === i).length, X(i), 353, dark, 15);
    }
    txt('数字为组内房间数', 606, 281, muted, 14, 'right');
    metrics(
      '缩点后',
      n + ' 组',
      links.length + ' 条单向连接',
      '回到 1 号房',
      can ? '可以' : '回不去',
      '当前位置 ' + (at + 1) + ' 号房'
    );
    say(
      note ||
        (walk()
          ? can
            ? '白色箭头是下一步能走的门。'
            : '已无法返回起点。试试翻转一扇门。'
          : '先翻转 2 号和 4 号之间的门，再看下图。')
    );
  });
  function reachable(u, v, seen = new Set()) {
    if (u === v) return true;
    if (seen.has(u)) return false;
    seen.add(u);
    return E.some(([a, b]) => a === u && reachable(b, v, seen));
  }
});
