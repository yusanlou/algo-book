// 301 · 一笔走遍街区
BookLab(301, (lab) => {
  const {
    head,
    draw,
    act,
    mode,
    touch,
    nearest,
    seq,
    line,
    disk,
    txt,
    metrics,
    say,
    animate,
    play,
    stop,
    green,
    gold,
    white,
    muted,
    red,
    dark,
    blue,
  } = lab;
  const P = [
    [73, 213],
    [191, 94],
    [438, 94],
    [563, 213],
    [438, 328],
    [191, 328],
  ];
  let edges = seq(6, (i) => [i, (i + 1) % 6]).concat([[0, 3]]),
    trail = [],
    pending = [],
    time = 0,
    first = -1,
    note = '';
  const marks = mode(['显示奇点', '隐藏奇点'], 0, undefined, '路口标记');
  const way = mode(['自己走', '增删桥'], 0, clear);
  function clear() {
    stop();
    pending = [];
    trail = [];
    first = -1;
    note = '';
    time = 0;
  }
  function toggle(a, b) {
    if (a !== b) {
      const k = edges.findIndex((e) => e.includes(a) && e.includes(b));
      if (k < 0) edges.push([a, b]);
      else edges.splice(k, 1);
    }
    clear();
  }
  const neighbors = (i) => edges.filter((e) => e.includes(i)).map(([a, b]) => (a === i ? b : a));
  function analyze() {
    const nodes = seq(P.length).filter((i) => neighbors(i).length),
      odd = nodes.filter((i) => neighbors(i).length % 2);
    const seen = new Set();
    function dfs(u) {
      seen.add(u);
      for (const v of neighbors(u)) if (!seen.has(v)) dfs(v);
    }
    if (nodes.length) dfs(nodes[0]);
    return {
      nodes,
      odd,
      connected: seen.size === nodes.length,
      ok: nodes.length > 0 && seen.size === nodes.length && odd.length <= 2,
    };
  }
  const used = (u, v) =>
    trail.some(
      (p, i) => i > 0 && ((p === u && trail[i - 1] === v) || (p === v && trail[i - 1] === u))
    );
  touch((x, y) => {
    const i = nearest(P, x, y, 39);
    if (i < 0) return;
    stop();
    pending = [];
    if (way()) {
      if (first < 0) first = i;
      else toggle(first, i);
      return;
    }
    if (!trail.length) {
      trail.push(i);
      note = '';
      return;
    }
    const u = trail[trail.length - 1];
    if (!neighbors(u).includes(i)) note = '两个路口之间没有街道。';
    else if (used(u, i)) note = '这条街已经走过了。';
    else {
      trail.push(i);
      note = '';
    }
  });
  act('增删 2–5 号桥', () => toggle(1, 4));
  act(
    '自动走',
    () => {
      way.set(0);
      const { odd, nodes, ok } = analyze(),
        s = trail[0] ?? odd[0] ?? nodes[0];
      clear();
      if (!ok) {
        note = '这个街区目前没有一笔解。';
        return;
      }
      if (!nodes.includes(s) || (odd.length && !odd.includes(s))) {
        note = '这个起点走不完。清除路线后从金环出发。';
        trail = [s];
        return;
      }
      const remain = edges.slice(),
        stack = [s],
        out = [];
      while (stack.length) {
        const u = stack[stack.length - 1],
          i = remain.findIndex((e) => e.includes(u));
        if (i < 0) out.push(stack.pop());
        else {
          const [a, b] = remain.splice(i, 1)[0];
          stack.push(u === a ? b : a);
        }
      }
      trail = [out.pop()];
      pending = out;
      play();
    },
    'btn-action'
  );
  act('退一步', () => {
    pending = [];
    stop();
    trail.pop();
    note = '';
    first = -1;
  });
  act('清除路线', clear);
  animate(
    (dt) => {
      time += dt;
      if (time < 0.36) return false;
      time = 0;
      trail.push(pending.pop());
      if (!pending.length) stop();
    },
    false,
    () => pending.length > 0,
    false
  );
  draw(() => {
    const { nodes, odd, ok, connected } = analyze(),
      n = Math.max(0, trail.length - 1),
      last = trail[trail.length - 1];
    head(way() ? '点两个路口增删一条街' : '选择起点，沿街道逐个点', '共 ' + edges.length + ' 条街');
    edges.forEach(([a, b]) => {
      line(...P[a], ...P[b], dark, 17);
      line(...P[a], ...P[b], used(a, b) ? green : '#5a7693', 9);
    });
    for (let i = 1; i < trail.length; i++) {
      const [x, y] = P[trail[i - 1]],
        [a, b] = P[trail[i]];
      lab.arrow(x, y, x + 0.62 * (a - x), y + 0.62 * (b - y), white, 2);
    }
    P.forEach(([x, y], i) => {
      if (!marks() && odd.includes(i)) disk(x, y, 30, null, gold, 3);
      disk(
        x,
        y,
        23,
        i === first ? gold : i === last ? green : nodes.includes(i) ? blue : muted,
        dark,
        2
      );
      txt(i + 1, x, y, dark, 18);
    });
    txt(
      way()
        ? '选中路口  ' + (first < 0 ? '—' : first + 1)
        : trail.length
          ? '路线  ' + trail.map((k) => k + 1).join(' → ')
          : '绿色标出走过的街道',
      320,
      377,
      white,
      16,
      'center',
      600
    );
    metrics(
      '已走街道',
      n + ' / ' + edges.length,
      trail.length ? '当前在 ' + (last + 1) + ' 号' : '尚未起步',
      '奇数度路口',
      marks() ? '已隐藏' : odd.length + ' 个',
      !connected ? '街区不连通' : !nodes.length ? '没有街道' : ok ? '可以一笔走完' : '无法一笔走完'
    );
    say(
      note ||
        (n && n === edges.length
          ? '每条街恰好用了一次。'
          : last !== undefined && neighbors(last).every((i) => used(last, i))
            ? '还剩街道，但这里已经无路可走。'
            : way()
              ? '已有街道会被拆除，空白位置会增加桥。'
              : '街道交叉处没有路口就不能换道。')
    );
  });
});
