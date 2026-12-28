// 166 · 难度调节台
BookLab(166, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    muted,
    abs,
    min,
    max,
    round,
    exp,
    clamp,
    seq,
    line,
    txt,
    head,
    grid,
    spark,
    act,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  let skill = 50,
    difficulty = 42,
    integral = 0,
    prev = 0,
    data = [],
    p = 0.3;
  const pid = mode(['固定难度', '比例调节', 'PID 调节'], 2, () => (integral = prev = 0)),
    target = range('目标失败率', 10, 60, 30, 5, '%'),
    kp = range('比例增益', 5, 110, 24, 1),
    limit = range('单局调整上限', 1, 35, 9, 1, ' 级');
  function step() {
    p = 1 / (1 + exp((skill - difficulty) / 10));
    const e = target() / 100 - p;
    data.push([skill, difficulty, p]);
    integral = clamp(integral + e, -1.2, 1.2);
    const delta = pid() ? kp() * e + (pid() === 2 ? 3 * integral + 4 * (e - prev) : 0) : 0;
    prev = e;
    difficulty = clamp(difficulty + clamp(delta, -limit(), limit()), 0, 100);
  }
  seq(6, step);
  act('突然熟练', () => {
    skill = min(95, skill + 24);
    step();
  });
  act('模拟疲劳', () => {
    skill = max(10, skill - 28);
    step();
  });
  act('下一局', step);
  act('推演十局', () => seq(10, step), 'btn-action');
  draw(() => {
    head('第 ' + data.length + ' 局', '蓝色水平 · 金色难度');
    const d = data.slice(-42);
    grid(30, 72, 580, 174, 58);
    spark(
      d.map((x) => x[0]),
      30,
      72,
      580,
      174,
      0,
      100,
      blue
    );
    spark(
      d.map((x) => x[1]),
      30,
      72,
      580,
      174,
      0,
      100,
      gold
    );
    txt('估计失败率', 30, 273, muted, 16, 'left');
    txt('目标 ' + target() + '%', 605, 273, green, 16, 'right');
    line(30, 377 - 0.87 * target(), 610, 377 - 0.87 * target(), green, 2, [6, 5]);
    spark(
      d.map((x) => x[2]),
      30,
      290,
      580,
      87,
      0,
      1,
      red
    );
    metrics(
      '下一局难度',
      difficulty.toFixed(1),
      '操作水平 ' + skill,
      '上局失败率估计',
      round(p * 100) + '%',
      '相差 ' + abs(target() - p * 100).toFixed(1) + ' 个百分点'
    );
    say(
      !pid()
        ? '难度不变，玩家水平的变化会直接反映在失败率上。'
        : '红线过高时下一局通常会放缓。过大的增益会让红线反复穿过目标线。'
    );
  });
});
