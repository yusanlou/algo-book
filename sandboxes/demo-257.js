// 257 · 这一步跳得过去吗
BookLab(257, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    sqrt,
    min,
    max,
    round,
    clamp,
    seq,
    disk,
    path,
    poly,
    line,
    head,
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
  let gx = 424,
    gy = 230,
    time = 0,
    run = false,
    result = '',
    actor = [125, 304];
  const speed = range('最大横向速度', 180, 570, 456, 6, ' px/s', reset),
    height = range('跳高', 65, 196, 145, 1, ' px', reset),
    fall = range('下落重力倍率', 1, 2.6, 1.6, 0.1, ' 倍', reset);
  const T = 0.47,
    X = 125,
    Y = 304;
  function reset() {
    time = 0;
    run = false;
    result = '';
    actor = [X, Y];
    stop();
  }
  const arc = (t) => Y - height() + height() * (t / T - 1) ** 2 * (t < T ? 1 : fall());
  function calculate() {
    const dy = gy - Y + height(),
      valid = dy >= 0,
      t = T * (1 + sqrt(max(0, dy) / (height() * fall()))),
      span = t * speed(),
      ratio = (gx - X) / span;
    return { valid: valid && ratio <= 1, t, span, ratio, high: !valid };
  }
  function jump() {
    reset();
    run = true;
    play();
  }
  act('按预测试跳', jump, 'btn-action');
  act('刚好够到', () => {
    gy = Y;
    gx = min(562, X + calculate().span);
    if (gx === 562) {
      gy = Y - height() + height() * fall() * max(0, (gx - X) / (speed() * T) - 1) ** 2;
    }
    reset();
  });
  touch((x, y) => {
    gx = clamp(x, 170, 559);
    gy = clamp(y, 86, 357);
    reset();
  }, true);
  animate(
    (dt) => {
      if (!run) {
        stop();
        return;
      }
      const q = calculate();
      time += dt * 0.68;
      const v = q.valid ? min(speed(), (gx + 24 - X) / q.t) : speed();
      actor = [X + time * v, arc(time)];
      if (q.valid && time >= q.t) {
        actor = [X + q.t * v, gy];
        result = '落地成功';
        run = false;
        stop();
      } else if (actor[1] > 405 || actor[0] > 657) {
        result = '没有落脚点';
        run = false;
        stop();
      }
    },
    false,
    () => run
  );
  draw(() => {
    scene();
    const q = calculate(),
      end = T * (1 + sqrt((383 - Y + height()) / (height() * fall())));
    const curve = (f) => seq(101, (i) => [X + (f * speed() * end * i) / 100, arc((end * i) / 100)]);
    poly(
      [[X, Y - height()], ...curve(1).filter((p) => p[0] >= X + speed() * T), [X, 383]],
      '#ffce713a'
    );
    poly(
      [[X, Y - height()], ...curve(0.85).filter((p) => p[0] >= X + 0.85 * speed() * T), [X, 383]],
      '#1ab98f55'
    );
    path(curve(1), gold, 3);
    path(curve(0.85), green, 2, [6, 5]);
    block(0, Y, X, 105);
    block(gx, gy, 116, 90, q.valid ? green : red);
    disk(gx, gy, 8, q.valid ? green : red, white, 2);
    hero(...actor);
    head('拖动目标台左端', result || (q.high ? '目标太高' : q.valid ? '可达' : '距离太远'));
    line(X, gy, min(638, X + q.span), gy, white, 1.5, [4, 5]);
    metrics(
      '平台间隙',
      round(gx - X) + ' px',
      q.high ? '超出最高点' : '最大 ' + round(q.span) + ' px',
      '所需速度',
      q.high ? '无法到达' : (q.ratio * 100).toFixed(1) + '%',
      q.high ? '先降低平台' : q.valid ? (q.ratio >= 0.85 ? '接近极限' : '余量充足') : '超出上限'
    );
    say(
      result ||
        (q.high
          ? '最高点比这块平台低。'
          : q.valid
            ? '试跳会用足够的速度落到台内，最多不超过速度上限。'
            : '满速仍差 ' + (gx - X - q.span).toFixed(1) + ' 像素。')
    );
  });
});
