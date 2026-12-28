// 314 · 公共池翻倍后，谁拿得最多
BookLab(314, (lab) => {
  const {
    head,
    rect,
    disk,
    txt,
    arrow,
    green,
    gold,
    blue,
    dark,
    white,
    muted,
    range,
    act,
    touch,
    draw,
    metrics,
    say,
    sum,
    round,
    clamp,
  } = lab;
  const names = ['你', '伙伴甲', '伙伴乙', '伙伴丙'],
    stake = names.map((n, i) => range(n + '的投入', 0, 10, [3, 5, 7, 8][i], 1, ' 币')),
    mult = range('公共池倍率', 0.5, 5, 2, 0.1, ' 倍');
  act('自己不投', () => stake[0].set(0));
  act('大家都出满', () => stake.forEach((f) => f.set(10)));
  act('大家都不投', () => stake.forEach((f) => f.set(0)));
  touch((x, y) => {
    if (x > 297) return;
    const i = round((y - 163) / 57);
    if (i >= 0 && i < 4) stake[i].set(clamp(round((x - 87) / 19), 0, 10));
  }, true);
  const fmt = (n) => String(+n.toFixed(3));
  draw(() => {
    const a = stake.map((f) => f()),
      pool = sum(a),
      shared = (pool * mult()) / 4,
      totals = a.map((v) => 10 - v + shared),
      scale = 211 / Math.max(20, ...totals);
    head('每人 10 枚币', '绿  ·  自留     金  ·  分红');
    rect(18, 60, 604, 61, '#142f48', 13);
    txt('投入 ' + pool, 93, 91, blue, 19);
    arrow(150, 91, 204, 91, muted, 2);
    txt('× ' + mult(), 177, 76, muted, 14);
    txt('公共池 ' + fmt(pool * mult()), 304, 91, gold, 19);
    arrow(394, 91, 448, 91, muted, 2);
    txt('÷ 4', 421, 76, muted, 14);
    txt('每人 ' + fmt(shared), 535, 91, gold, 18);
    a.forEach((v, i) => {
      const y = 163 + i * 57;
      if (!i) rect(16, y - 24, 608, 48, '#204560', 9);
      txt(names[i], 50, y, white, 16);
      for (let j = 0; j < 10; j++) {
        const x = 106 + 19 * j;
        disk(x, y, 8, j < v ? blue : green, dark);
        disk(x, y, 4, null, dark + '80', 1);
      }
      const w = (10 - v) * scale;
      rect(312, y - 10, 211, 20, '#253952', 5);
      if (w > 0) rect(312, y - 10, w, 20, green, 3);
      if (shared > 0) rect(312 + w, y - 10, shared * scale, 20, gold, 3);
      txt(fmt(totals[i]), 609, y, white, 17, 'right');
    });
    txt('左侧拖动硬币出资   ·   蓝色为投入', 319, 378, muted, 15);
    metrics(
      '自己所得',
      fmt(totals[0]) + ' 币',
      '其中留在手里 ' + (10 - a[0]) + ' 币',
      '全队总额',
      fmt(sum(totals)) + ' 币',
      '起始共 40 币'
    );
    const delta = mult() / 4 - 1;
    say(
      '其他人不变，每多投一币，自己' +
        (delta === 0
          ? '所得不变'
          : delta > 0
            ? '多得 ' + fmt(delta) + ' 币'
            : '少得 ' + fmt(-delta) + ' 币') +
        '，全队净变化 ' +
        fmt(mult() - 1) +
        ' 币。'
    );
  });
});
