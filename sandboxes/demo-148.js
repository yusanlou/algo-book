// 148 · 山谷架线
BookLab(148, (lab) => {
  const {
    min,
    W,
    green,
    red,
    gold,
    white,
    muted,
    dark,
    round,
    clamp,
    seq,
    sum,
    dist,
    nearest,
    rect,
    disk,
    path,
    line,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let pts = [
      [80, 120],
      [560, 80],
    ],
    held = 0;
  const snap = mode(['自由拖动', '吸附网格'], 1, (v) => {
      if (v) pts = pts.map(([x, y]) => [round(x / 40) * 40, round(y / 40) * 40]);
    }),
    a = range('绷紧程度 a', 140, 850, 330, 10);
  act('两端等高', () => {
    pts[1][1] = pts[0][1];
  });
  touch((x, y, first) => {
    if (first) held = nearest(pts, x, y);
    const f = (z) => (snap() ? round(z / 40) * 40 : z);
    pts[held] = [
      clamp(f(x), held ? pts[0][0] + 80 : 40, held ? 600 : pts[1][0] - 80),
      clamp(f(y), 80, 280),
    ];
  }, true);
  draw(() => {
    const [[x0, y0], [x1, y1]] = pts,
      d = x1 - x0,
      b = a(),
      u = d / (2 * b),
      xc = (x0 + x1) / 2 - b * Math.asinh((y0 - y1) / (2 * b * Math.sinh(u)));
    const curve = (x) => y0 + b * (Math.cosh((x0 - xc) / b) - Math.cosh((x - xc) / b));
    const samples = seq(81, (i) => {
        const x = x0 + (i * d) / 80;
        return [x, curve(x)];
      }),
      low = clamp(xc, x0, x1),
      bottom = curve(low),
      len = sum(samples.slice(1).map((p, i) => dist(p, samples[i])));
    grid(0, 80, W, 280, 40);
    head('悬链线 · 侧视图', '网格间距 40');
    rect(0, 356, W, 44, '#233b4e');
    for (const [x, y] of pts) {
      rect(x - 6, y, 12, 362 - y, '#7188a0');
      rect(x - 20, y, 40, 8, muted, 3);
    }
    path(pts, white, 1.5, [6, 5]);
    path(
      samples.map(([x, y]) => [x, min(356, y)]),
      green,
      4
    );
    for (const [x, y] of pts) disk(x, y, 12, gold, dark, 2);
    disk(low, min(bottom, 356), 6, red);
    line(low, min(356, bottom), low, 356, red, 2, [4, 4]);
    metrics(
      '线缆长度',
      len.toFixed(1),
      '直线 ' + dist(...pts).toFixed(1),
      '最低净空',
      round(356 - bottom) + ' 像素',
      '最低点横坐标 ' + round(low)
    );
    say(
      bottom >= 356
        ? '线缆已经碰到地面，画面在地面处截断。抬高挂点或把线绷紧。'
        : '红点是最低点。拉开挂点时，留意净空如何变化。'
    );
  });
});
