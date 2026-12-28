// 288 · 让翻越落在墙上
BookLab(288, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    dark,
    sqrt,
    hypot,
    min,
    max,
    round,
    clamp,
    mix,
    seq,
    dist,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    diamond,
    scene,
    block,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;

  let wall = 373,
    playing = false;
  const method = mode(['原动作', '落点修正'], 1, reset, '根运动');
  const progress = range('动作进度', 0, 100, 38, 1, '%', () => {
    stop();
    playing = false;
  });
  const frames = [
    // 时间、根节点位置、前手和两脚相对根节点的坐标、躯干前倾量
    [0, 78, 281, 29, -19, 20, 43, -18, 43, 3],
    [0.14, 126, 281, -7, -15, -13, 43, 17, 42, 7],
    [0.25, 174, 262, 34, -30, 13, 41, -30, 30, 10],
    [0.38, 231, 213, 49, 12, -19, 34, -36, 12, 17],
    [0.5, 282, 164, 7, 56, 40, 31, -31, 38, 13],
    [0.63, 345, 188, -38, 15, 34, 31, -25, 29, 2],
    [0.78, 414, 278, 31, -6, 20, 46, -19, 34, 11],
    [0.89, 464, 280, 5, -27, -24, 42, 21, 41, 6],
    [1, 509, 281, -8, -13, 21, 43, -17, 43, 3],
  ];
  const handTime = 0.38,
    landTime = 0.78;
  function pose(t, warp = method()) {
    let j = 1;
    while (j < frames.length - 1 && t > frames[j][0]) j++;
    const a = frames[j - 1],
      b = frames[j],
      u = clamp((t - a[0]) / (b[0] - a[0]));
    const p = a.map((x, k) => mix(x, b[k], u));
    // 在接触前完成修正，接触之后保留整体位移。
    const s = clamp((t - 0.08) / (handTime - 0.08));
    if (warp) p[1] += (wall - 280) * s * s * (3 - 2 * s);
    const [, x, y, dx, dy, soleX, soleY, otherX, otherY, tilt] = p;
    return {
      hip: [x, y],
      shoulder: [x + tilt, y - 35],
      hand: [x + dx, y + dy],
      foot: [x + soleX, y + soleY],
      back: [x + otherX, y + otherY],
    };
  }
  function reset() {
    stop();
    playing = false;
    progress.set(38, false);
  }
  act(
    '翻越',
    () => {
      progress.set(0, false);
      playing = true;
      play();
    },
    'btn-action'
  );
  act('检查扶墙', reset);
  act('检查落脚', () => {
    reset();
    progress.set(78, false);
  });
  touch((x, y) => {
    if (y < 75) return;
    wall = clamp(round(x), 237, 385);
    reset();
  }, true);
  let acc = 0;
  animate(
    (dt) => {
      acc += dt * 47;
      if (acc < 1) return false;
      acc -= 1;
      progress.set(min(100, progress() + 1), false);
      if (progress() === 100) {
        playing = false;
        stop();
      }
    },
    false,
    () => playing,
    false
  );
  draw(() => {
    scene();
    head('左右拖动矮墙', '墙移动 ' + (wall - 280) + ' px');
    block(0, 324, 640, 76, blue);
    block(wall - 9, 225, 60, 99, gold);
    for (let i = 0; i < 4; i++) line(wall - 3, 244 + i * 18, wall + 44, 244 + i * 18, '#385475', 3);
    const handGoal = [wall, 225],
      landGoal = [wall + 154, 324];
    const t = progress() / 100,
      { hip, shoulder, hand, foot, back } = pose(t);
    const handAt = pose(handTime).hand,
      footAt = pose(landTime).foot;
    path(
      seq(101, (i) => pose(i / 100, 0).hip),
      '#e0f0ff92',
      2,
      [4, 5]
    );
    path(
      seq(101, (i) => pose(i / 100).hip),
      green,
      2.5
    );
    for (const [a, b] of [
      [handGoal, handAt],
      [landGoal, footAt],
    ]) {
      line(...a, ...b, red, 3, [4, 5]);
      disk(...b, 6, null, white, 2);
      diamond(...a, 10, gold);
    }
    function limb(p, q, side, c, width) {
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        d = hypot(dx, dy) || 1;
      const h = side * sqrt(max(0, (width === 10 ? 26 : 29) ** 2 - d * d * 0.25));
      const center = [(p[0] + q[0]) / 2 + (h * dy) / d, (p[1] + q[1]) / 2 - (h * dx) / d];
      path([p, center, q], c, width);
      disk(...center, width * 0.5, c);
    }
    limb(hip, back, 1, '#5882ae', 12);
    limb(hip, foot, 1, blue, 12);
    line(...hip, ...shoulder, '#25a786', 21);
    line(...back, back[0] + 10, back[1], dark, 6);
    line(...foot, foot[0] + 11, foot[1], white, 6);
    const [x, y] = shoulder;
    disk(x + 2, y - 15, 14, green, dark);
    rect(x, y - 20, 16, 9, dark, 4);
    disk(x + 11, y - 16, 2, white);
    limb(shoulder, hand, -1, green, 10);
    disk(...hand, 6, '#f7ca8c', dark);
    const velocity =
      dist(pose(min(1, t + 0.001)).hip, pose(max(0, t - 0.001)).hip) /
      (((min(1, t + 0.001) - max(0, t - 0.001)) * 100) / 47);
    txt('金点  目标位置', 102, 367, gold, 16);
    txt('当前速度 ' + round(velocity) + ' px/s', 320, 367, white, 16);
    txt('绿色  身体路线', 535, 367, green, 16);
    metrics(
      '扶墙偏差',
      round(dist(handGoal, handAt)) + ' px',
      '进度 38%',
      '落脚偏差',
      round(dist(landGoal, footAt)) + ' px',
      '进度 78%'
    );
    say('先在原动作下把墙拖远，再打开修正。金点和白圈对齐时，留意身体是否突然加速。');
  });
});
