// 150 · 蜂巢战棋
BookLab(150, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    colors,
    tau,
    sin,
    cos,
    abs,
    sqrt,
    seq,
    sum,
    nearest,
    disk,
    path,
    poly,
    txt,
    head,
    pill,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const cells = [],
    R = 24;
  for (let a = -4; a <= 4; a++)
    for (let b = -4; b <= 4; b++) if (abs(a + b) <= 4) cells.push([a, b, -a - b]);
  const pts = cells.map(([q, r]) => [242 + sqrt(3) * (q + r * 0.5) * R, 221 + 1.5 * r * R]);
  let start = cells.findIndex(([q, r]) => q === -2 && !r),
    goal = cells.findIndex(([q, r]) => q === 2 && r === 1);
  const steps = range('本回合步数', 0, 8, 3, 1, ' 步'),
    view = mode(['显示距离', '显示坐标']);
  const distance = (i, j) => sum(cells[i].map((x, k) => abs(x - cells[j][k]))) / 2;
  act('从这里出发', () => {
    start = goal;
  });
  act('交换起终点', () => {
    [goal, start] = [start, goal];
  });
  touch((x, y) => {
    let i = nearest(pts, x, y, 27);
    if (i >= 0) goal = i;
  }, true);
  draw(() => {
    const d = distance(start, goal),
      route = [start];
    while (route.at(-1) !== goal) {
      let j = route.at(-1);
      route.push(
        cells.findIndex((_, i) => distance(i, j) === 1 && distance(i, goal) < distance(j, goal))
      );
    }
    head('立方坐标 · 六角地图', '绿色范围内本回合可达');
    pts.forEach(([x, y], i) => {
      const r = distance(start, i);
      poly(
        seq(6, (k) => [x + 22.8 * sin((k * tau) / 6), y + 22.8 * cos((k * tau) / 6)]),
        r <= steps() ? '#164c51' : '#203652',
        i === goal ? gold : '#4c7183',
        i === goal ? 3 : 1
      );
    });
    path(
      route.map((i) => pts[i]),
      gold,
      5
    );
    pts.forEach(([x, y], i) => {
      const mark = i === start ? '起' : i === goal ? '终' : '';
      if (mark) disk(x, y, 17, mark === '起' ? green : gold);
      txt(
        mark || (view() ? cells[i].slice(0, 2).join(',') : distance(i, start)),
        x,
        y,
        mark ? dark : white,
        view() && !mark ? 12 : 16
      );
    });
    for (let i = 0; i < 3; i++) {
      txt('qrs'[i] + '　' + cells[goal][i], 536, 111 + i * 47, colors[i], 24);
    }
    txt('q + r + s = 0', 536, 262, muted);
    pill(
      d <= steps() ? '可以抵达' : '还差 ' + (d - steps()) + ' 步',
      536,
      321,
      d <= steps() ? green : gold,
      140
    );
    metrics(
      '最短步数',
      d + ' 步',
      '起点 ' + cells[start].join(', '),
      '范围内格数',
      cells.filter((_, i) => distance(i, start) <= steps()).length + ' 格',
      '含起点'
    );
    say(
      '终点 (' +
        cells[goal].join(', ') +
        ')。' +
        (view()
          ? '格内只列出 q 和 r，第三个数由前两个推算。'
          : '格子上的数字是离起点的步数，金线给出一条最短路。')
    );
  });
});
