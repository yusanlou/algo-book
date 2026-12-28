// 179 · 时间相机
BookLab(179, (lab) => {
  const {
    red,
    blue,
    gold,
    white,
    abs,
    floor,
    round,
    seq,
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  let x = 300,
    y = 219,
    arrows = seq(12, (i) => ({
      x: 56 + (i % 4) * 143,
      y: 120 + floor(i / 4) * 96,
      v: 88 + floor(i / 4) * 28,
      frozen: false,
    })),
    hits = 0,
    shots = 0;
  const width = range('相框宽度', 80, 390, 208, 4, ' px'),
    speed = range('流动速度', 40, 220, 100, 10, '%', (v) =>
      arrows.forEach((a, i) => {
        if (!a.frozen) a.v = ((88 + floor(i / 4) * 28) * v) / 100;
      })
    );
  const inFrame = (a) => abs(a.x - x) <= width() / 2 && abs(a.y - y) <= 92;
  function freeze() {
    arrows
      .filter((a) => inFrame(a) && !a.frozen)
      .forEach((a) => {
        a.frozen = true;
        a.saved = a.v;
        a.v = 0;
      });
    shots++;
  }
  act('定格', freeze, 'btn-action');
  act('释放', () =>
    arrows
      .filter((a) => a.frozen)
      .forEach((a) => {
        a.frozen = false;
        a.v = a.saved;
      })
  );
  touch((u, v) => {
    x = u;
    y = v;
  }, true);
  animate((dt) => {
    arrows.forEach((a) => {
      if (a.frozen) return;
      a.x += a.v * dt;
      if (a.x >= 592) {
        hits++;
        a.x = 20;
        a.v = ((88 + round((a.y - 120) / 96) * 28) * speed()) / 100;
      }
    });
  });
  draw(() => {
    head('在飞行中按下快门', '蓝色冻结 · 金色移动');
    for (let i = 0; i < 3; i++) {
      const v = 120 + i * 96;
      line(12, v, 589, v, '#334d64', 1, [4, 5]);
      for (let j = 3; j > 0; j--) disk(601, v, j * 9, j % 2 ? red : white);
    }
    for (const a of arrows) {
      if (a.frozen) {
        rect(a.x - 27, a.y - 16, 54, 32, blue + '36', 5, blue);
        txt(round(a.saved), a.x, a.y + 33, blue, 14);
      }
      arrow(a.x - 18, a.y, a.x + 18, a.y, a.frozen ? blue : gold, 4);
    }
    rect(x - width() / 2, y - 92, width(), 184, '#ffffff0b', 6, white, 2);
    line(x - 10, y, x + 10, y, white);
    line(x, y - 10, x, y + 10, white);
    const n = arrows.filter((a) => a.frozen).length;
    metrics(
      '定格飞箭',
      n + ' / 12',
      '快门 ' + shots + ' 次',
      '已射中靶心',
      hits + ' 支',
      '当前框内 ' + arrows.filter(inFrame).length + ' 支'
    );
    say(
      n
        ? '蓝框下的数字是快门保存的速度。调速只影响正在飞的箭，释放后到下次发射才按新速度走。'
        : '只冻结中心落在框内的飞箭。移动取景框不会移动已定格的箭。'
    );
  });
});
