// 318 · 金币换一圈，真的会变多吗
BookLab(318, (lab) => {
  const {
    head,
    rect,
    disk,
    line,
    txt,
    arrow,
    pill,
    green,
    gold,
    blue,
    white,
    muted,
    dark,
    range,
    act,
    draw,
    metrics,
    say,
    sum,
    floor,
  } = lab;
  let step = 0;
  function clear() {
    step = 0;
  }
  const rates = [
    range('1 金币换木材', 0.5, 4, 2, 0.05, ' 份', clear),
    range('1 木材换石料', 0.5, 3, 1.5, 0.05, ' 份', clear),
    range('1 石料换金币', 0.1, 1.2, 0.36, 0.01, ' 枚', clear),
  ];
  const fee = range('每步手续费', 0, 15, 2, 0.5, '%', clear);
  const names = ['金币', '木材', '石料'],
    colors = [gold, green, blue];
  const pts = [
      [320, 97],
      [541, 246],
      [99, 246],
    ],
    labels = [
      [478, 147],
      [320, 246],
      [162, 147],
    ];
  function inspect() {
    const edges = rates.map((f, i) => {
      const rate = f() * (1 - fee() / 100);
      return { u: i, v: (i + 1) % 3, rate, w: -Math.log(rate) };
    });
    const distance = [0, Infinity, Infinity],
      prev = [-1, -1, -1];
    let updated = -1;
    for (let pass = 0; pass < 3; pass++) {
      updated = -1;
      for (const e of edges) {
        if (distance[e.v] > distance[e.u] + e.w + 1e-12) {
          distance[e.v] = distance[e.u] + e.w;
          prev[e.v] = e.u;
          updated = e.v;
        }
      }
    }
    const cycle = new Set();
    if (updated >= 0) {
      for (let i = 0; i < 3; i++) updated = prev[updated];
      while (!cycle.has(updated)) {
        cycle.add(updated);
        updated = prev[updated];
      }
    }
    const bal = [100];
    for (const e of edges) bal.push(floor(bal.at(-1) * e.rate + 1e-10));
    return { edges, cycle, bal, w: sum(edges.map((e) => e.w)) };
  }
  act(
    '走一步',
    () => {
      step = step === 3 ? 0 : step + 1;
    },
    'btn-action'
  );
  act('换一圈', () => {
    step = 3;
  });
  act('重新拿 100 枚', clear);
  act('试试微利', () => {
    rates[0].set(2);
    rates[1].set(1.5);
    rates[2].set(0.36);
    fee.set(2.5);
  });
  draw(() => {
    const { edges, cycle, bal, w } = inspect(),
      found = cycle.size > 0;
    head('固定汇率兑换表', found ? '发现负环  ·  账面可获利' : '未发现负环');
    for (const { u, v, rate } of edges) {
      const [a, b] = pts[u],
        [c, d] = pts[v],
        color = cycle.has(u) ? green : muted;
      line(a, b, c, d, color + '4d', 10);
      arrow(a, b, a + 0.83 * (c - a), b + 0.83 * (d - b), color, 3);
      pill('× ' + rate.toFixed(4), ...labels[u], color, 111);
    }
    pts.forEach(([x, y], i) => {
      if (i === step % 3) disk(x, y, 41, null, white, 2);
      disk(x, y, 34, colors[i]);
      txt(names[i], x, y, dark, 17);
    });
    rect(18, 301, 604, 78, '#142d47', 12);
    for (let i = 0; i < 4; i++) {
      const x = 91 + 153 * i;
      txt(names[i % 3], x, 322, colors[i % 3], 15);
      txt(i <= step ? bal[i] : '?', x, 354, i === step ? white : muted, 22);
      if (i < 3) arrow(x + 48, 341, x + 95, 341, i < step ? green : muted, 2);
    }
    metrics(
      '环路权重和',
      w.toFixed(5),
      '理论换回 ' + (100 * Math.exp(-w)).toFixed(3) + ' 枚',
      '实际持有',
      bal[step] + ' ' + names[step % 3],
      '完成 ' + step + ' / 3 步'
    );
    say(
      step < 3
        ? '边上已扣手续费。走到下一站时，余下的小数直接舍去。'
        : bal[3] > 100
          ? '实走一圈多了 ' + (bal[3] - 100) + ' 枚金币。'
          : found
            ? '账面虽有利润，这 100 枚金币却被取整吃掉了差额。'
            : '走完一圈没有获得额外的金币。'
    );
  });
});
