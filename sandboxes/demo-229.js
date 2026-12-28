// 229 · 反推发射参数
BookLab(229, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    sqrt,
    min,
    clamp,
    seq,
    rect,
    disk,
    path,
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
  let p,
    history,
    trace,
    start = [-1.35, 1.3];
  const kind = mode(['梯度下降', 'L-BFGS'], 0, init),
    rate = range('初始步长', 0.05, 1.5, 0.65, 0.05);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1],
    add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]);
  const delta = ([a, b], t) => t * (a - 0.75) + t * t * (b + 0.5),
    loss = (q) => delta(q, 0.5) ** 2 + delta(q, 1) ** 2;
  const grad = (q) => [delta(q, 0.5) + 2 * delta(q, 1), 0.5 * delta(q, 0.5) + 2 * delta(q, 1)];
  function init() {
    p = start.slice();
    trace = [p];
    history = [];
  }
  function step() {
    const g = grad(p);
    if (loss(p) < 1e-12) return;
    let d = g.slice();
    const back = history.slice().reverse();
    if (kind()) {
      for (const h of back) {
        h.alpha = dot(h.s, d) / dot(h.y, h.s);
        d = add(d, h.y, -h.alpha);
      }
      const last = back[0];
      if (last) d = d.map((v) => (v * dot(last.s, last.y)) / dot(last.y, last.y));
      for (const h of history) d = add(d, h.s, h.alpha - dot(h.y, d) / dot(h.y, h.s));
    }
    let k = rate();
    while (k > 1e-8 && loss(add(p, d, -k)) > loss(p) - 0.0001 * k * dot(g, d)) k *= 0.5;
    const next = add(p, d, -k),
      s = add(next, p, -1),
      y = add(grad(next), g, -1);
    if (dot(s, y) > 1e-12) {
      history.push({ s, y });
      if (history.length > 5) history.shift();
    }
    p = next;
    trace.push(p);
  }
  init();
  act('走一步', step);
  act('走十步', () => seq(10, step));
  act('回到起点', init);
  touch((x, y) => {
    if (x > 342) return;
    start = [clamp((x - 177) / 75, -2, 2), clamp((213 - y) / 75, -2, 2)];
    init();
  });
  draw(() => {
    head('参数平面 · 左侧点选', '右侧为对应的抛物线');
    for (let i = 0; i < 50; i++)
      for (let j = 0; j < 50; j++) {
        const v = loss([i * 0.08 - 2, 2 - j * 0.08]);
        rect(
          27 + i * 6,
          63 + j * 6,
          6,
          6,
          'hsl(' + (174 + min(50, 70 * sqrt(v))) + ',47%,' + (56 - 39 * min(1, sqrt(v))) + '%)'
        );
      }
    const pt = ([a, b]) => [177 + 75 * a, 213 - 75 * b];
    path(trace.map(pt), gold, 3);
    diamond(...pt([0.75, -0.5]), 10, white);
    disk(...pt(p), 7, red, white);
    const arc = (t, q) => [359 + 246 * t, 309 - 525 * t * (1 - t) - 38 * delta(q, t)];
    const goal = [0.75, -0.5];
    for (const t of [0.5, 1]) disk(...arc(t, goal), 12, null, green, 3);
    path(
      seq(51, (i) => arc(i / 50, goal)),
      green,
      2,
      [5, 6]
    );
    path(
      seq(51, (i) => arc(i / 50, p)),
      gold,
      3
    );
    disk(...arc(1, p), 6, gold);
    txt('推力 A / B', 170, 380, muted, 15);
    txt('金线当前 · 绿线目标', 486, 380, muted, 15);
    metrics(
      '总平方误差',
      loss(p).toFixed(6),
      '更新 ' + (trace.length - 1) + ' 步',
      '推力 A / B',
      p.map((u) => u.toFixed(2)).join(' / '),
      '目标 0.75 / −0.50'
    );
    say(
      loss(p) < 1e-6
        ? '两处高度都对准了。试着从图的另一侧出发。'
        : '金色轨迹记录参数走过的路径，白色菱形标记最低点。'
    );
  });
});
