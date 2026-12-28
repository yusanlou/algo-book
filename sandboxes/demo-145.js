// 145 · 水塔与六座阀井
BookLab(145, (lab) => {
  const {
    green,
    red,
    blue,
    white,
    muted,
    dark,
    colors,
    abs,
    min,
    max,
    round,
    mix,
    mod,
    nearest,
    disk,
    path,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    stop,
    draw,
  } = lab;
  const pts = [
      [58, 210],
      [205, 100],
      [205, 320],
      [420, 100],
      [420, 320],
      [580, 210],
    ],
    links = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [1, 2],
      [3, 4],
      [3, 5],
      [4, 5],
    ],
    g = [1, 1, 2, 1, 1, 1, 1, 1],
    valves = links.map(([a, b]) => pts[a].map((x, j) => (x + pts[b][j]) / 2));
  let p = [100, 60, 47, 36, 28, 0],
    steps = 0,
    u = 0,
    err = 100;
  const pressure = range('水塔压力', 20, 150, 100, 5, '', (v) => (p[0] = v)),
    pipe = range('上方横管导通能力', 1, 6, 2, 1, ' 倍', (v) => {
      if (g[2]) g[2] = v;
    });
  function step() {
    const next = p.slice();
    err = 0;
    for (let i = 1; i <= 4; i++) {
      let w = 0,
        s = 0;
      links.forEach(([a, b], j) => {
        if (a === i || b === i) {
          w += g[j];
          s += g[j] * p[a + b - i];
        }
      });
      if (w) next[i] = s / w;
      err = max(err, abs(next[i] - p[i]));
    }
    p = next;
    steps++;
  }
  act('松弛一次', () => {
    stop();
    step();
  });
  act('清空压力', () => {
    stop();
    steps = 0;
    p = [pressure(), 0, 0, 0, 0, 0];
    err = pressure();
  });
  touch((x, y) => {
    let i = nearest(valves, x, y, 37);
    if (i >= 0) {
      g[i] = g[i] ? 0 : i === 2 ? pipe() : 1;
      err = pressure();
    }
  });
  animate(
    (dt) => {
      u += dt;
      if (u > 0.13) {
        step();
        u = 0;
      }
    },
    true,
    null,
    false
  );
  draw((t) => {
    head('高压 → 低压', '红色阀门已关闭');
    links.forEach(([a, b], i) => {
      const f = (p[a] - p[b]) * g[i],
        c = g[i] ? blue : '#4b5265';
      path([pts[a], pts[b]], '#2c415a', 14);
      path([pts[a], pts[b]], c, 2 + g[i]);
      if (abs(f) > 0.01)
        for (let k = 0; k < 3; k++) {
          const d = mod(k / 3 + t * Math.sign(f) * min(1, abs(f) / 54), 1);
          disk(mix(pts[a][0], pts[b][0], d), mix(pts[a][1], pts[b][1], d), 4, white);
        }
      const [x, y] = valves[i];
      disk(x, y, 14, dark, g[i] ? green : red, 2);
      txt(g[i] || '×', x, y, g[i] ? green : red, 17);
    });
    pts.forEach(([x, y], i) => {
      disk(x, y, 29, dark, colors[i % 3], 3);
      txt(round(p[i]), x, y);
      if (!i || i === 5) txt(i ? '出口' : '水塔', x, y + 53, muted);
    });
    const flow = g[6] * p[3] + g[7] * p[4];
    metrics(
      '出口流量',
      flow.toFixed(1),
      '相对单位 / 拍',
      '最大压力变化',
      err.toFixed(3),
      '第 ' + steps + ' 轮'
    );
    say(
      err < 0.001
        ? '各井压力基本稳定。调粗上管或关闭一侧水路，试着让出口流量增加。'
        : '各井在重新分配压力。两端的压差越大，亮点走得越快。'
    );
  });
});
