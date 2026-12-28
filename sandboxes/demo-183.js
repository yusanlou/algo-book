// 183 · 桌面接力
BookLab(183, (lab) => {
  const {
    ctx,
    green,
    blue,
    gold,
    white,
    dark,
    PI,
    abs,
    round,
    clamp,
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    draw,
  } = lab;
  let bx = 388,
    by = 96,
    ball = 33,
    score = 0,
    miss = 0,
    tested = false;
  const guide = mode(['仅窗口内可见', '显示桌面轨迹']),
    slope = range('发射倾角', -12, 12, 8, 1, '°'),
    speed = range('球速', 45, 340, 130, 5, ' px/s');
  const height = (x) => 204 + (x - 65) * Math.tan((slope() * PI) / 180);
  act('重新发射', () => {
    ball = 33;
    tested = false;
    play();
  });
  act('对齐圆环', () => (by = clamp(height(bx + 103) - 86, 55, 220)));
  touch((x, y) => {
    bx = clamp(x - 103, 255, 423);
    by = clamp(y - 86, 55, 220);
  }, true);
  animate((dt) => {
    ball += speed() * dt;
    if (ball >= bx + 103 && !tested) {
      tested = true;
      if (abs(height(ball) - (by + 86)) < 22) score++;
      else miss++;
    }
    if (ball > 660) {
      ball = 25;
      tested = false;
    }
  });
  draw(() => {
    grid();
    head('虚拟桌面 · 共用坐标', '拖动接收窗');
    if (guide()) {
      line(34, height(34), 631, height(631), gold, 2, [6, 5]);
      disk(ball, height(ball), 9, gold);
    }
    function win(x, y, title, c) {
      rect(x, y, 206, 168, dark, 9, c, 2);
      rect(x, y, 206, 31, c, 7);
      txt(title, x + 12, y + 16, dark, 16, 'left');
      disk(x + 188, y + 16, 5, dark);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y + 31, 206, 136);
      ctx.clip();
      if (guide()) line(x, height(x), x + 206, height(x + 206), gold, 2, [5, 5]);
      if (x === bx) disk(bx + 103, by + 86, 26, null, green, 5);
      else arrow(51, 204, 99, height(99), blue, 5);
      disk(ball, height(ball), 10, gold, white, 2);
      ctx.restore();
    }
    win(21, 112, 'A · 发射窗', blue);
    win(bx, by, 'B · 接收窗', green);
    metrics(
      '成功接住',
      score + ' 次',
      '错过 ' + miss + ' 次',
      '球在 B 窗的位置',
      round(ball - bx) + ', ' + round(height(ball) - by),
      '局部目标 103, 86'
    );
    say(
      '桌面坐标为 (' +
        round(ball) +
        ', ' +
        round(height(ball)) +
        ')。' +
        (abs(height(bx + 103) - by - 86) < 22
          ? '圆环在飞行路线上。'
          : '接收窗还要往' + (height(bx + 103) > by + 86 ? '下' : '上') + '移。')
    );
  });
});
