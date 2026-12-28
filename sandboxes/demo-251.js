// 251 · 按多久，跳多高
BookLab(251, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    abs,
    min,
    floor,
    round,
    path,
    line,
    txt,
    head,
    grid,
    diamond,
    scene,
    block,
    hero,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let time = 0,
    attempt = false,
    cut = Infinity,
    flown = false;
  const height = range('目标高度', 2, 5, 4, 0.25, ' 格', init),
    rise = range('上升时间', 0.25, 0.65, 0.4, 0.05, ' 秒', init),
    fall = range('下落重力倍率', 1, 3, 1.9, 0.1, ' 倍', init),
    hang = range('顶点减重时长', 0, 160, 80, 10, ' ms', init);
  function init() {
    time = 0;
    cut = Infinity;
    attempt = false;
    flown = false;
    stop();
  }
  function jump(short = false) {
    init();
    attempt = true;
    cut = short ? 0.085 : Infinity;
    play();
  }
  act('完整起跳', () => jump(), 'btn-action');
  act('短按', () => jump(true));
  touch(
    () => jump(),
    false,
    () => {
      if (attempt) cut = time;
    }
  );
  function simulate(plain = false) {
    const g = (2 * height()) / rise() ** 2,
      dt = 1 / 240;
    let v = (2 * height()) / rise(),
      y = 0,
      t = 0,
      x = 0,
      slow = 0,
      cropped = false;
    const path = [[0, 0, 0]];
    while (t < 2) {
      if (!plain && !cropped && t >= cut && v > 0) {
        v *= 0.45;
        cropped = true;
      }
      const hovering = !plain && abs(v) < (g * hang()) / 4000 && slow < hang() / 1000;
      const a = g * (plain ? 1 : hovering ? 0.5 : v <= 1e-9 ? fall() : 1);
      if (hovering) slow += dt;
      const prev = y;
      y += v * dt - (a * dt * dt) / 2;
      v -= a * dt;
      x += 8.6 * dt * (hovering ? 1.09 : 1);
      t += dt;
      if (y <= 0) {
        const f = y / (y - prev);
        path.push([x - 8.6 * dt * f, 0, t - dt * f]);
        break;
      }
      path.push([x, y, t]);
    }
    return path;
  }
  animate((dt) => {
    if (!attempt) {
      attempt = true;
      time = 0;
      flown = false;
      cut = Infinity;
    }
    time += dt * 0.65;
    const end = simulate().at(-1)[2];
    if (time >= end) {
      time = end;
      attempt = false;
      flown = true;
      stop();
    }
  }, false);
  draw(() => {
    scene();
    grid(29, 90, 584, 240, 40, '#f3f9ff18');
    block(0, 330, 640, 70);
    const pts = simulate(),
      normal = simulate(true),
      end = pts.at(-1),
      peak = pts.reduce((p, q) => (p[1] > q[1] ? p : q));
    const project = (p) => [62 + 45 * p[0], 330 - p[1] * 40];
    path(normal.map(project), white, 2, [5, 6]);
    path(pts.map(project), green, 3);
    const point = flown ? end : pts[min(pts.length - 1, floor(time * 240))];
    const [x, y] = project(point);
    diamond(...project(peak), 10, gold);
    line(x, y, x, 330, '#ffce7188', 1.5, [4, 5]);
    hero(x, y, green, 1.06);
    for (let i = 0; i < 6; i++) txt(i, 22, 330 - 40 * i, muted, 14);
    txt(
      '起跳速度 ' +
        ((2 * height()) / rise()).toFixed(1) +
        ' 格/秒　·　上升重力 ' +
        ((2 * height()) / rise() ** 2).toFixed(1) +
        ' 格/秒²',
      320,
      367,
      white,
      16
    );
    head(attempt ? '腾空中' : flown ? '已经着地' : '按住画面起跳', '绿色实际 · 白色匀重力');
    metrics(
      '实际跳高',
      peak[1].toFixed(2) + ' 格',
      '顶点 ' + round(peak[2] * 1000) + ' ms',
      '水平距离',
      end[0].toFixed(2) + ' 格',
      '滞空 ' + round(end[2] * 1000) + ' ms'
    );
    say(
      cut < peak[2]
        ? '这次在 ' + round(cut * 1000) + ' ms 松手，上升速度缩为 45%。'
        : '试试刚离开地面就松手。演示以 0.65 倍速播放，读数按游戏时间计算。'
    );
  });
});
