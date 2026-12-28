// 310 · 只亮灯，小狗会期待开饭吗
BookLab(310, (lab) => {
  const {
    head,
    range,
    mode,
    act,
    draw,
    metrics,
    say,
    rect,
    bar,
    disk,
    poly,
    txt,
    path,
    green,
    white,
    gold,
    muted,
    blue,
    dark,
    min,
    round,
  } = lab;
  const pre = range('第一组先听铃', 0, 24, 12, 1, ' 次'),
    both = range('两组铃灯同开', 0, 24, 6, 1, ' 次'),
    rate = range('每次学习比例', 5, 50, 20, 5, '%'),
    test = mode(['铃灯一起测试', '只亮灯测试'], 1);
  const repeat = act('再练一次', () => both.set(min(24, both() + 1)));
  act('从零练习', () => {
    pre.set(0);
    both.set(0);
  });
  function train(n) {
    let bell = 0,
      light = 0;
    for (let i = 0; i < n; i++) bell += (rate() / 100) * (1 - bell);
    const start = bell;
    for (let i = 0; i < both(); i++) {
      const change = (rate() / 100) * (1 - bell - light);
      bell += change;
      light += change;
    }
    return { bell, light, start, answer: test() ? light : light + bell };
  }
  function puppy(x, y, v, c) {
    for (const s of [-1, 1]) {
      poly(
        [
          [x + s * 27, y - 10],
          [x + s * 42, y - 43 - v * 25],
          [x + s * 7, y - 32],
        ],
        c,
        c,
        4
      );
    }
    disk(x, y, 37, c);
    disk(x, y + 11, 21, '#ffefd4');
    for (const s of [-1, 1]) disk(x + 14 * s, y - 6, 4 + v * 3, dark);
    disk(x, y + 6, 5, dark);
    path(
      [
        [x - 10, y + 16],
        [x, y + 18 + v * 6],
        [x + 10, y + 16],
      ],
      dark,
      2.7
    );
    if (v > 0.2) rect(x - 4, y + 21, 8, 5 + v * 10, '#ef7973', 4);
  }
  draw(() => {
    head('铃声与灯光', test() ? '只亮灯  ·  不喂食' : '铃灯同开  ·  不喂食');
    repeat.disabled = both() >= 24;
    const groups = [train(pre()), train(0)];
    groups.forEach((v, i) => {
      const x = 19 + i * 310;
      rect(x, 62, 292, 309, '#142d47', 16, '#31516c', 1);
      txt(
        i ? '乙  ·  从头铃灯同开' : '甲  ·  先听铃 ' + pre() + ' 次',
        x + 146,
        88,
        i ? blue : green,
        17
      );
      puppy(x + 79, 172, v.answer, i ? '#c5dded' : '#e5b17d');
      disk(x + 176, 143, 20, '#ffce7124');
      disk(x + 176, 143, 10, gold);
      rect(x + 170, 156, 12, 5, gold, 2);
      if (!test()) {
        disk(x + 227, 146, 4, green);
        poly(
          [
            [x + 217, 149],
            [x + 222, 132],
            [x + 232, 132],
            [x + 237, 149],
          ],
          green
        );
      }
      txt('期待 ' + round(v.answer * 100) + '%', x + 204, 192, white, 19);
      for (const [j, label, key, c] of [
        [0, '铃声', 'bell', green],
        [1, '灯光', 'light', gold],
      ]) {
        const y = 243 + 43 * j;
        txt(label, x + 39, y, c, 15);
        bar(x + 67, y - 6, 143, 12, v[key], c);
        txt(v[key].toFixed(3), x + 251, y, c, 15);
      }
      txt('开始合练前已学会 ' + round(v.start * 100) + '%', x + 146, 339, muted, 15);
    });
    metrics(
      '甲组期待',
      round(groups[0].answer * 100) + '%',
      '先练铃声再合练',
      '乙组期待',
      round(groups[1].answer * 100) + '%',
      '只合练 ' + both() + ' 次'
    );
    say(
      !both()
        ? '还没有同时见过铃声和灯光。'
        : !pre()
          ? '两组训练完全相同，灯光分到的预期也相同。'
          : '甲组第一次合练时只剩 ' + (1 - groups[0].start).toFixed(3) + ' 的预期误差可供学习。'
    );
  });
});
