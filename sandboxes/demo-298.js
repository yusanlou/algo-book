// 298 · 一间房能堵死几条路
BookLab(298, (lab) => {
  const {
    draw,
    head,
    mode,
    act,
    touch,
    nearest,
    seq,
    line,
    disk,
    txt,
    metrics,
    say,
    min,
    colors,
    red,
    gold,
    green,
    muted,
    white,
    blue,
    dark,
  } = lab;
  const P = [
    [55, 205],
    [145, 97],
    [172, 277],
    [269, 186],
    [302, 333],
    [389, 246],
    [461, 134],
    [570, 91],
    [576, 277],
  ];
  const edges = [
    [0, 1],
    [1, 2],
    [2, 0],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 3],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 6],
  ];
  const count = edges.length;
  let closed = -1,
    from = -1,
    note = '';
  function clear() {
    closed = from = -1;
    note = '';
  }
  const tool = mode(['挖捷径', '封一间房'], 0, clear);
  act('撤回捷径', () => {
    if (edges.length > count) edges.pop();
    clear();
  });
  act('全部复通', clear);
  touch((x, y) => {
    const k = nearest(P, x, y, 37);
    if (k < 0) return;
    if (tool()) closed = closed === k ? -1 : k;
    else if (from < 0) {
      from = k;
      note = '再点另一间房。';
    } else {
      if (from === k) note = '取消选择。';
      else if (edges.some((e) => e.includes(from) && e.includes(k))) note = '这里已经有通道了。';
      else {
        edges.push([from, k]);
        note = '捷径已挖通，对比哪些红环和金线消失了。';
      }
      from = -1;
    }
  });
  function analyze(skip) {
    const ids = [],
      low = [],
      group = [],
      cuts = new Set(),
      bridges = new Set();
    let time = 0,
      num = 0;
    function visit(u, parentEdge) {
      ids[u] = low[u] = ++time;
      group[u] = num;
      let children = 0;
      edges.forEach(([a, b], k) => {
        const v = u === a ? b : u === b ? a : -1;
        if (v < 0 || v === skip || k === parentEdge) return;
        if (!ids[v]) {
          children++;
          visit(v, k);
          low[u] = min(low[u], low[v]);
          if (parentEdge !== -1 && low[v] >= ids[u]) cuts.add(u);
          if (low[v] > ids[u]) bridges.add(k);
        } else low[u] = min(low[u], ids[v]);
      });
      if (parentEdge === -1 && children > 1) cuts.add(u);
    }
    P.forEach((_, i) => {
      if (i !== skip && !ids[i]) {
        visit(i, -1);
        num++;
      }
    });
    return { cuts, bridges, num, group };
  }
  draw(() => {
    const main = analyze(-1),
      now = analyze(closed);
    head(tool() ? '点一间房暂时封锁' : '依次点两个房间', '红环是割点  ·  金线是桥');
    edges.forEach(([a, b], i) => {
      const cut = a === closed || b === closed,
        c = cut ? '#34475b' : main.bridges.has(i) ? gold : i >= count ? green : '#67839e';
      line(...P[a], ...P[b], dark, 13);
      line(...P[a], ...P[b], c, cut ? 2 : 6, cut ? [6, 6] : []);
    });
    P.forEach(([x, y], i) => {
      const c =
        closed === i ? '#4b5b71' : i === from ? gold : closed < 0 ? blue : colors[now.group[i] % 8];
      if (main.cuts.has(i)) disk(x, y, 28, dark, red, 3);
      disk(x, y, 20, c, dark, 2);
      txt(i + 1, x, y, dark, 18);
      if (i === closed) line(x - 19, y - 19, x + 19, y + 19, red, 5);
    });
    txt(
      closed < 0
        ? '金线断开后，两头不能互相绕回。'
        : '封锁 ' + (closed + 1) + ' 号房前后，区域从 ' + main.num + ' 变为 ' + now.num + '。',
      320,
      379,
      white,
      16
    );
    metrics(
      '封锁前的割点',
      main.cuts.size + ' 间',
      main.bridges.size + ' 条桥',
      '当前连通区域',
      now.num + ' 块',
      closed < 0 ? '房间均开放' : closed + 1 + ' 号房封锁'
    );
    say(
      closed >= 0
        ? now.num > main.num
          ? '这间房是割点，封锁后分裂出新区域。'
          : '仍有别的走法，封锁没有增加分区数。'
        : note || '先看 3 号房和 6 号房，再试着挖通 2 号与 8 号。'
    );
  });
});
