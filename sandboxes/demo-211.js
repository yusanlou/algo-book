// 211 · 镜头周围的居民
BookLab(211, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    tau,
    sin,
    cos,
    hypot,
    floor,
    round,
    seq,
    rand,
    disk,
    poly,
    line,
    head,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  let cx = 278,
    cy = 222;
  const people = seq(132, (i) => ({
    x: 33 + (i % 15) * 41 + rand() * 9,
    y: 75 + floor(i / 15) * 36 + rand() * 6,
    a: rand() * tau,
  }));
  const geometry = mode(['统一模型', '远处简化'], 1),
    logic = mode(['每帧更新', '远处降频'], 1),
    r = range('高精度半径', 45, 170, 94, 1, ' px');
  const tier = (p) => {
    const d = hypot(p.x - cx, p.y - cy);
    return d < r() ? 0 : d < r() * 1.9 ? 1 : 2;
  };
  let frame = 0;
  animate((dt, t) => {
    frame++;
    people.forEach((p, i) => {
      if (frame % (logic() ? [1, 4, 20][tier(p)] : 1) === 0) p.a = sin(0.7 * t + i * 0.72) + t * 2;
    });
  });
  touch((x, y) => {
    cx = x;
    cy = y;
  }, true);
  draw(() => {
    disk(cx, cy, r() * 1.9, '#69c8ff0a', '#537492', 2);
    disk(cx, cy, r(), '#69c8ff12', blue, 2);
    let verts = 0,
      ops = 0,
      counts = [0, 0, 0];
    people.forEach((p) => {
      const d = tier(p),
        n = geometry() ? [12, 6, 3][d] : 12,
        c = [green, gold, muted][d];
      verts += n;
      ops += logic() ? [60, 15, 3][d] : 60;
      counts[d]++;
      poly(
        seq(n, (i) => [p.x + 11 * cos(p.a + (i * tau) / n), p.y + 11 * sin(p.a + (i * tau) / n)]),
        c + '55',
        c,
        1.6
      );
      line(p.x, p.y, p.x + 10 * cos(p.a), p.y + 10 * sin(p.a), c, 2);
    });
    disk(cx, cy, 5, blue, white);
    head('近 / 中 / 远　' + counts.join(' / '), '共 132 位居民');
    metrics(
      '每帧轮廓顶点',
      verts,
      '全精度 ' + people.length * 12,
      '每秒更新次数',
      ops,
      '全速 ' + people.length * 60
    );
    say(
      '轮廓顶点减少 ' +
        round(100 * (1 - verts / (people.length * 12))) +
        '%，动作更新减少 ' +
        round(100 * (1 - ops / (people.length * 60))) +
        '%。按当前镜头位置折算。'
    );
  });
});
