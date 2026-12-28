// 165 · 林间寻果
BookLab(165, (lab) => {
  const {
    green,
    gold,
    white,
    colors,
    min,
    floor,
    round,
    clamp,
    seq,
    rand,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let values = seq(48, () => rand()),
    n = 20;
  const marks = mode(['仅看结果', '标出相邻格']),
    every = range('平均间隔', 2, 12, 6, 1, ' 步');
  act('走一步', () => (n = min(48, n + 1)));
  act('走满一轮', () => (n = 48));
  act('换一条小径', () => {
    values = seq(48, () => rand());
    n = 20;
  });
  touch((x) => (n = clamp(round((x - 32) / 24), 1, 24) + (n > 24 ? 24 : 0)));
  draw(() => {
    const a = values.map((_, i) => (i + 1) % every() === 0),
      b = values.map((v) => v < 1 / every());
    head('寻果记录 · ' + n + ' / 48 步', '每行 24 格');
    [a, b].forEach((row, j) => {
      let y = 91 + j * 157;
      txt(j ? '逐步随机' : '固定间隔', 32, y, colors[j], 20, 'left');
      txt(row.slice(0, n).filter(Boolean).length + ' 枚', 607, y, white, 18, 'right');
      row.forEach((v, i) => {
        let x = 44 + (i % 24) * 24,
          z = y + 37 + floor(i / 24) * 39;
        const near = marks() && i < n && !v && (row[i - 1] || (i + 1 < n && row[i + 1]));
        rect(x - 10, z - 14, 20, 28, i < n ? '#34506b' : '#1b2b40', 5);
        if (i < n && v) {
          disk(x, z + 2, 8, gold);
          line(x, z - 5, x + 4, z - 11, green, 3);
        }
        if (near)
          path(
            [
              [x - 10, z - 14],
              [x + 10, z - 14],
              [x + 10, z + 14],
              [x - 10, z + 14],
              [x - 10, z - 14],
            ],
            gold,
            1.4,
            [4, 4]
          );
      });
    });
    const hit = b.slice(0, n).filter(Boolean).length;
    metrics(
      '固定采集',
      floor(n / every()) + ' 枚',
      '每 ' + every() + ' 步一次',
      '随机采集',
      hit + ' 枚',
      '每步概率 1 / ' + every()
    );
    say(
      '随机路线期望采到 ' +
        (n / every()).toFixed(1) +
        ' 枚，实际采到 ' +
        hit +
        ' 枚。' +
        (marks() ? '虚线只改变标记。' : '两组使用同样的总步数。')
    );
  });
});
