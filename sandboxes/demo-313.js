// 313 · 谁一走，整团人都会散
BookLab(313, (lab) => {
  const {
    head,
    range,
    act,
    touch,
    animate,
    play,
    stop,
    draw,
    metrics,
    say,
    seq,
    nearest,
    rect,
    disk,
    line,
    txt,
    green,
    red,
    blue,
    gold,
    dark,
    muted,
    tau,
    sin,
    cos,
  } = lab;
  const points = seq(16, (i) =>
    [i < 8 ? 163 : 477, 212].map((v, j) => v + 111 * (j ? -cos((tau * i) / 8) : sin((tau * i) / 8)))
  );
  const edges = [];
  for (let i = 0; i < 16; i++) {
    const other = (k) => (i < 8 ? 0 : 8) + ((i + k) % 8);
    edges.push([i, other(1)]);
    if (i >= 8) edges.push([i, other(2)]);
    else if (i % 2 === 0) edges.push([i, other(3)]);
  }
  let removed = 0,
    alive,
    turn,
    elapsed;
  const k = range('至少留下几位邻居', 1, 4, 3, 1, ' 人', reset);
  function reset() {
    stop();
    elapsed = turn = 0;
    alive = seq(16, (i) => i !== removed);
  }
  function status() {
    const counts = seq(16, () => 0);
    for (const [i, j] of edges)
      if (alive[i] && alive[j]) {
        counts[i]++;
        counts[j]++;
      }
    return { counts, drop: counts.map((n, i) => alive[i] && n < k()) };
  }
  function next() {
    const { drop } = status();
    if (drop.some(Boolean)) {
      alive = alive.map((a, i) => a && !drop[i]);
      turn++;
    }
    if (!status().drop.some(Boolean)) stop();
  }
  reset();
  touch((x, y) => {
    const j = nearest(points, x, y, 36);
    if (j >= 0) {
      removed = j;
      reset();
    }
  });
  const single = act(
    '剥离一轮',
    () => {
      stop();
      next();
    },
    'btn-action'
  );
  act('重新推演', () => {
    reset();
    if (status().drop.some(Boolean)) play();
  });
  act('无人先离开', () => {
    removed = -1;
    reset();
  });
  animate(
    (dt) => {
      elapsed += dt;
      if (elapsed >= 0.75) {
        elapsed = 0;
        next();
      }
    },
    false,
    () => status().drop.some(Boolean),
    false
  );
  draw(() => {
    const { counts, drop } = status(),
      n = drop.filter(Boolean).length;
    single.disabled = !n;
    head(
      '邻居至少 ' + k() + ' 人  ·  第 ' + turn + ' 轮',
      n ? '下一轮离开 ' + n + ' 人' : '已稳定'
    );
    for (let i = 0; i < 2; i++) {
      rect(11 + i * 314, 61, 304, 321, '#132a43', 15);
      txt(
        i ? '乙团  ·  原来各有 4 位邻居' : '甲团  ·  原来各有 3 位邻居',
        163 + i * 314,
        360,
        i ? blue : green,
        16
      );
    }
    for (const [i, j] of edges) {
      const active = alive[i] && alive[j];
      line(
        ...points[i],
        ...points[j],
        active ? '#5786a3' : '#344560',
        active ? 2.4 : 1,
        active ? [] : [4, 5]
      );
    }
    points.forEach(([x, y], i) => {
      disk(
        x,
        y,
        21,
        alive[i] ? (drop[i] ? red : i < 8 ? green : blue) : dark,
        removed === i ? gold : null,
        3
      );
      txt(alive[i] ? counts[i] : '×', x, y, alive[i] ? dark : removed === i ? gold : muted, 20);
    });
    metrics(
      '甲团剩余',
      alive.slice(0, 8).filter(Boolean).length + ' 人',
      '原有 8 人',
      '乙团剩余',
      alive.slice(8).filter(Boolean).length + ' 人',
      '原有 8 人'
    );
    say(
      n
        ? '红点的邻居不够了。等他们一走，还会有谁跌到门槛以下？'
        : '剩下的成员都达标。点另一团的人，让他先离开试试。'
    );
  });
});
