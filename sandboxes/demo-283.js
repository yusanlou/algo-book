// 283 · 离连线最远的点
BookLab(283, (lab) => {
  const {
    green,
    red,
    gold,
    muted,
    dark,
    sin,
    cos,
    abs,
    min,
    max,
    round,
    clamp,
    seq,
    dist,
    disk,
    path,
    line,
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

  let pts, ids, worst, drag;
  const tolerance = range('允许偏差', 0, 55, 9, 0.5, ' px', simplify);
  function distanceToSegment(p, a, b) {
    const u = b[0] - a[0],
      v = b[1] - a[1];
    const f = clamp(((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1));
    const q = [a[0] + f * u, a[1] + f * v];
    return { p, q, d: dist(p, q) };
  }
  function simplify() {
    ids = [0];
    worst = { d: 0 };
    if (pts.length < 2) return;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let far = { d: 0 },
        split = -1;
      for (let i = a + 1; i < b; i++) {
        const q = distanceToSegment(pts[i], pts[a], pts[b]);
        if (q.d > far.d) {
          far = q;
          split = i;
        }
      }
      if (far.d > tolerance()) stack.push([split, b], [a, split]);
      else {
        ids.push(b);
        if (far.d > worst.d) worst = far;
      }
    }
  }
  function demo() {
    pts = seq(221, (i) => [
      38 + i * 2.56,
      210 +
        70 * sin(i * 0.061) +
        23 * cos(i * 0.16) +
        4 * sin(i * 2.5) -
        106 * max(0, 1 - abs(i - 109) / 8),
    ]);
    simplify();
  }
  act('示例折线', demo);
  act('容差翻倍', () => tolerance.set(min(55, max(1, tolerance() * 2))));
  act('保留细节', () => tolerance.set(1));
  touch(
    (x, y, down) => {
      const p = [clamp(x, 8, 632), clamp(y, 64, 355)];
      if (down) {
        drag = true;
        pts = [p];
      } else if (drag && pts.length < 1500 && dist(p, pts.at(-1)) >= 1) pts.push(p);
      simplify();
    },
    true,
    () => (drag = false)
  );
  demo();
  draw(() => {
    head('画一条路线，试着减少采样点', pts.length + ' 点 → ' + ids.length + ' 点');
    grid(0, 56, 640, 300, 30, '#1e354f');
    path(pts, muted, 2);
    const slim = ids.map((i) => pts[i]);
    path(slim, green, 3);
    for (const p of slim) disk(...p, ids.length > 80 ? 2 : 4, gold, dark, 1);
    if (worst.d > 0.01) {
      line(...worst.p, ...worst.q, red, 3);
      disk(...worst.p, 7, null, red, 2);
    }
    txt('灰线  原轨迹', 110, 380, muted, 16);
    txt('金点  保留', 315, 380, gold, 16);
    txt('红线  最大偏差', 524, 380, red, 16);
    metrics(
      '简化后点数',
      ids.length + ' 个',
      '省下 ' + round(100 * (1 - ids.length / pts.length)) + '%',
      '最大偏差',
      worst.d.toFixed(2) + ' px',
      '容许 ' + tolerance() + ' px'
    );
    say('先看最尖的转角。容差继续增大时，哪两个点会被一条直线连起来？');
  });
});
