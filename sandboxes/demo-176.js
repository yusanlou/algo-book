// 176 · 四面旋塔
BookLab(176, (lab) => {
  const {
    W,
    green,
    red,
    blue,
    gold,
    white,
    sin,
    cos,
    PI,
    abs,
    clamp,
    mod,
    path,
    txt,
    head,
    diamond,
    scene,
    block,
    hero,
    act,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  const pts = [
    [-4, 0, -4],
    [1, 1, -2],
    [-2, 2, 0],
    [4, 3, 2],
    [1, 4, 4],
  ];
  let face = 0,
    k = 0,
    angle = 0;
  function turn(n) {
    face += n;
    play();
  }
  const pos = (i, a = (face * PI) / 2) => [
    320 + 54 * (pts[i][0] * cos(a) + pts[i][2] * sin(a)),
    330 - 53 * pts[i][1],
  ];
  const can = (i) => abs(pos(i)[0] - pos(i - 1)[0]) <= 119;
  act('转 90°', () => turn(1), 'btn-action');
  act('反向旋转', () => turn(-1));
  act('走到断层', () => {
    while (k < 4 && can(k + 1)) k++;
  });
  act('回到起点', () => (k = 0));
  animate(
    (dt) => {
      const dest = (face * PI) / 2;
      angle += clamp(dest - angle, -4 * dt, 4 * dt);
      if (abs(dest - angle) < 0.001) {
        angle = dest;
        stop();
      }
    },
    false,
    () => abs((face * PI) / 2 - angle) > 0.001
  );
  touch((x) => turn(x < W / 2 ? -1 : 1));
  draw(() => {
    scene();
    head('正交旋塔 · ' + ['正面', '右侧', '背面', '左侧'][mod(face, 4)], '每块石台宽 108');
    let broken = 0;
    for (let i = 1; i < 5; i++) {
      const a = pos(i - 1, angle),
        b = pos(i, angle);
      if (!can(i)) broken++;
      path([a, b], can(i) ? green : red, 3, [5, 6]);
    }
    pts.forEach((p, i) => {
      const [x, y] = pos(i, angle);
      block(x - 54, y, 108, 28, i === k ? gold : blue);
      txt(i + 1, x, y + 17, white, 15);
    });
    hero(...pos(k, angle), green, 0.95);
    if (k !== 4) {
      let [x, y] = pos(4, angle);
      diamond(x, y - 23, 15, gold);
    }
    metrics(
      '当前台阶',
      k + 1 + ' / 5',
      '保持原来的落脚点',
      '断层数量',
      broken + ' 处',
      '可跨越净空 11 px'
    );
    say(
      k === 4
        ? '登顶了。试着再转一面，角色仍然站在第五块石台上。'
        : broken
          ? '红线两端的横向距离太远。试试从侧面看。'
          : '绿线首尾相连，可以一路走到终点。'
    );
  });
});
