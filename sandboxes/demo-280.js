// 280 · 给白球一道弧线
BookLab(280, (lab) => {
  const {
    red,
    gold,
    white,
    dark,
    tau,
    sin,
    cos,
    hypot,
    min,
    round,
    clamp,
    dist,
    rect,
    disk,
    path,
    line,
    arrow,
    head,
    act,
    range,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;

  let ball, track, result, flying, time, closest;
  const spin = range('自旋方向与转速', -16, 16, 0, 0.5, ' 转/秒', reset);
  const target = [564, 112],
    speed = 235;
  function reset() {
    stop();
    flying = false;
    ball = [62, 287];
    time = 0;
    result = '准备发球';
    track = [ball];
    closest = dist(ball, target);
  }
  function kick() {
    reset();
    flying = true;
    result = '飞行中';
    play();
  }
  act('直球', () => {
    spin.set(0);
    kick();
  });
  act('发球', kick, 'btn-action');
  act('反转自旋', () => {
    spin.set(-spin());
    kick();
  });
  reset();
  animate(
    (dt) => {
      // 速度方向的转速和自旋成正比。中点积分保持速率不变。
      const angle = -(time + dt / 2) * spin() * 0.029;
      ball = [ball[0] + dt * speed * cos(angle), ball[1] + dt * speed * sin(angle)];
      track.push(ball);
      time += dt;
      const [x, y] = ball,
        d = dist(ball, target);
      closest = min(d, closest);
      if (d <= 26) result = '击中靶心';
      else if (hypot(x - clamp(x, 302, 336), y - clamp(y, 263, 367)) <= 9) result = '撞墙';
      else if (x < 9 || x > 631 || y < 57 || y > 391 || time > 4) result = '偏离球场';
      else return;
      flying = false;
      stop();
    },
    false,
    () => flying
  );
  draw(() => {
    for (let i = 0; i < 10; i++) rect(i * 64, 48, 64, 352, i % 2 ? '#183e41' : '#15373c');
    rect(20, 65, 600, 318, null, 5, '#639888', 1.5);
    line(320, 65, 320, 383, '#639888', 1.5);
    disk(320, 224, 67, null, '#639888');
    line(62, 287, 600, 287, '#baeadd66', 1.5, [5, 6]);
    rect(302, 263, 34, 104, '#954457', 5, red, 2);
    for (let y = 270; y < 355; y += 19) line(309, y + 12, 329, y, red, 4);
    disk(...target, 27, '#264557', gold, 2);
    disk(...target, 17, red, white, 2);
    disk(...target, 6, white);
    path(track, gold, 3);
    if (!time) arrow(78, 287, 174, 287, white, 3);
    disk(...ball, 9, white, dark);
    const a = time * spin() * tau;
    line(
      ball[0] - 6 * cos(a),
      ball[1] - 6 * sin(a),
      ball[0] + 6 * cos(a),
      ball[1] + 6 * sin(a),
      dark,
      3
    );
    head('固定发球速度 235 px/s', result);
    metrics(
      '自旋',
      spin() + ' 转/秒',
      spin() > 0 ? '向上弯' : spin() < 0 ? '向下弯' : '直线',
      '最近靶距',
      round(closest) + ' px',
      '进入 26 px 即命中'
    );
    say(
      result === '撞墙'
        ? '把转速往正方向调高，让球先往上绕。'
        : '球的侧向力始终垂直于前进方向。换个旋向，保持同样的发球速度再试。'
    );
  });
});
