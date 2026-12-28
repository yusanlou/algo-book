// 182 · 会缩水的血条桥
BookLab(182, (lab) => {
  const {
    red,
    gold,
    white,
    min,
    max,
    round,
    clamp,
    rect,
    line,
    txt,
    head,
    diamond,
    scene,
    block,
    hero,
    act,
    mode,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let hp = 100,
    bx = 153,
    by = 110,
    x = 81,
    y = 300,
    vy = 0,
    run = false,
    msg = '先把红条拖到脚下，与两岸的高度对齐。';
  const live = mode(['普通界面', '实体血条'], 1),
    length = () => hp * 3.8;
  act(
    '试着过桥',
    () => {
      x = 81;
      y = 300;
      vy = -215;
      run = true;
      play();
      msg = '正在跑向对岸。';
    },
    'btn-action'
  );
  act('受伤 −25', () => (hp = max(0, hp - 25)));
  act('治疗 +25', () => (hp = min(100, hp + 25)));
  act('放到缺口', () => {
    bx = 138;
    by = 300;
  });
  touch((u, v) => {
    bx = clamp(u - 190, 8, 252);
    by = clamp(v, 69, 365);
  }, true);
  animate(
    (dt) => {
      if (!run) {
        stop();
        return;
      }
      const prev = y;
      x += 146 * dt;
      vy += 690 * dt;
      y += vy * dt;
      for (const [a, b, z] of [
        [0, 154, 300],
        [466, 640, 300],
        ...(live() && hp ? [[bx, bx + length(), by]] : []),
      ]) {
        if (x >= a && x <= b && vy >= 0 && prev <= z && y >= z) {
          y = z;
          vy = 0;
        }
      }
      if (y > 431 || x >= 565) {
        msg =
          y > 431
            ? '掉下去了。检查血条高度、长度和实体开关。'
            : '走到右岸了！再试试跑到一半时扣血。';
        run = false;
        stop();
      }
    },
    false,
    () => run
  );
  draw(() => {
    scene();
    block(0, 300, 154, 110);
    block(466, 300, 174, 110);
    diamond(566, 258, 16, gold);
    rect(bx, by, 380, 26, '#21334c', 5, white);
    if (hp) rect(bx, by, length(), 26, red, 5);
    txt('HP  ' + hp + ' / 100', bx + 190, by + 13, white, 16);
    hero(x, y);
    head('拖动血条搭桥', '缺口宽 312 px');
    line(154, 342, 466, 342, gold, 1.5, [5, 5]);
    metrics(
      '可站长度',
      live() ? round(length()) + ' px' : '0 px',
      '剩余生命 ' + hp,
      '右端距离',
      round(466 - bx - length()) + ' px',
      '负值代表已经搭上'
    );
    say(msg);
  });
});
