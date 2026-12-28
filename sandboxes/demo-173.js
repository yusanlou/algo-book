// 173 · 错位的石桥
BookLab(173, (lab) => {
  const {
    W,
    green,
    red,
    blue,
    gold,
    purple,
    white,
    muted,
    dark,
    sin,
    cos,
    PI,
    abs,
    sqrt,
    round,
    atan2,
    rect,
    line,
    arrow,
    head,
    pill,
    diamond,
    scene,
    block,
    hero,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const angle = range('镜头旋转', -40, 69, 0, 1, '°', () => (msg = '')),
    tol = range('对齐容差', 2, 25, 9, 1, ' px', () => (msg = ''));
  let end = false,
    msg = '';
  const project = (x, z) =>
    320 + 45 * (x * cos((angle() * PI) / 180) - z * sin((angle() * PI) / 180));
  const diff = () => abs(project(1, 2) - project(-1, -2));
  act('过桥', () => {
    if (diff() <= tol()) {
      end = !end;
      msg = '临时连接生效，人物已经到达另一岸。';
    } else msg = '两个端点还没有接上。';
  });
  act('对准端点', () => {
    angle.set(round((atan2(2, 4) * 180) / PI));
    msg = '';
  });
  touch((x) => {
    angle.set(-40 + (109 * x) / W);
    msg = '';
  }, true);
  draw(() => {
    scene();
    head('正交投影', '实体间距不随视角改变');
    const a = project(-1, -2),
      b = project(1, 2);
    for (const [x, y, k] of [
      [a, 0, -1],
      [b, 0, 1],
    ]) {
      for (let i = 1; i < 6; i++) {
        let p = x + k * (30 * i + 5);
        rect(p - 11, 240 + 7 * (i - 1), 22, 200, '#1d3147');
        block(p - 16, 217 + 9 * (i - 1), 32, 34, k < 0 ? blue : purple);
      }
      block(x + (k < 0 ? -37 : 0), 217, 37, 31, k < 0 ? blue : purple);
      diamond(x, 199, 11, gold);
    }
    hero(end ? b + 42 : a - 42, 217, green, 1.12, end ? -1 : 1);
    rect(470, 59, 152, 107, dark, 8, muted);
    line(485, 84, 530, 84, blue, 6);
    line(562, 140, 607, 140, purple, 6);
    line(530, 84, 562, 140, gold, 2, [4, 4]);
    const h = (angle() * PI) / 180;
    arrow(545, 112, 545 + 39 * sin(h), 112 + 39 * cos(h), white);
    line(a, 180, b, 180, diff() <= tol() ? green : red, 3);
    pill(
      diff() <= tol() ? '桥已接通' : '差 ' + round(diff()) + ' px',
      320,
      340,
      diff() <= tol() ? green : gold,
      150
    );
    metrics(
      '屏幕误差',
      diff().toFixed(1) + ' px',
      '容差 ' + tol() + ' px',
      '实际间距',
      sqrt(20).toFixed(2) + ' 米',
      end ? '在右岸' : '在左岸'
    );
    say(
      msg || (diff() <= tol() ? '标记重合了，试试过桥。' : '把镜头往正角度转，观察两端如何靠近。')
    );
  });
});
