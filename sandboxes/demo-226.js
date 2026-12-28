// 226 · 哪道工序拖了工期
BookLab(226, (lab) => {
  const {
    blue,
    gold,
    white,
    muted,
    dark,
    min,
    max,
    floor,
    ceil,
    clamp,
    seq,
    rect,
    line,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let tasks = ['备料', '运木材', '锻造', '船体', '桅杆', '装配'],
    deps = [[], [0], [0], [1], [1, 2], [3, 4]],
    days = [2, 3, 6, 4, 3, 2],
    pickId = 1;
  const span = range('选中工序用时', 1, 10, 3, 1, ' 天', (v) => (days[pickId] = v));
  function select(i) {
    pickId = i;
    span.set(days[i]);
  }
  act('下一道工序', () => select((pickId + 1) % 6));
  act('缩短一天', () => span.set(max(1, days[pickId] - 1)), 'btn-action');
  act('延后两天', () => span.set(min(10, days[pickId] + 2)));
  touch((x, y) => select(clamp(floor((y - 67) / 47), 0, 5)));
  draw(() => {
    const early = [],
      late = [];
    tasks.forEach((_, i) => early.push(max(0, ...deps[i].map((j) => early[j] + days[j]))));
    const total = early[5] + days[5];
    for (let i = 5; i >= 0; i--)
      late[i] =
        min(
          total,
          ...seq(6)
            .filter((j) => deps[j].includes(i))
            .map((j) => late[j])
        ) - days[i];
    const scale = 478 / total;
    head('造船计划 · ' + total + ' 天', '虚线代表可延后的时间');
    tasks.forEach((name, i) => {
      const x = 117 + early[i] * scale,
        y = 86 + i * 47,
        v = late[i] - early[i],
        c = v ? blue : gold;
      if (i === pickId) rect(12, y - 22, 615, 44, '#36516a', 8);
      txt(name, 30, y, white, 17, 'left');
      line(117, y, 595, y, '#516579', 1);
      rect(x, y - 13, days[i] * scale, 26, c, 4);
      txt(days[i], x + (days[i] * scale) / 2, y, dark, 15);
      if (v) line(x + days[i] * scale, y, 117 + (late[i] + days[i]) * scale, y, c, 3, [5, 4]);
    });
    for (let i = 0; i <= total; i += ceil(total / 12)) txt(i, 117 + i * scale, 363, muted, 14);
    metrics(
      '总工期',
      total + ' 天',
      '关键工序 ' + early.filter((e, i) => e === late[i]).length + ' 道',
      tasks[pickId] + '可延后',
      late[pickId] - early[pickId] + ' 天',
      '最早第 ' + (early[pickId] + 1) + ' 天开工'
    );
    say(
      tasks[pickId] +
        '要等' +
        (deps[pickId].map((j) => tasks[j]).join('、') || '开工信号') +
        '。' +
        (late[pickId] === early[pickId]
          ? '这道工序没有余量，延长一天就会推迟下水。'
          : '只要还在虚线范围内，就不会拖慢后续任务。')
    );
  });
});
