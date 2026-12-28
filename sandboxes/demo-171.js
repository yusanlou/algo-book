// 171 · 举起远处的箱子
BookLab(171, (lab) => {
  const {
    W,
    green,
    blue,
    gold,
    muted,
    mix,
    seq,
    rect,
    disk,
    poly,
    line,
    txt,
    head,
    pill,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const lock = mode(['实物大小固定', '画面大小固定'], 1),
    z = range('放置距离', 2, 12, 5, 0.1, ' 米'),
    size = range('初始宽度', 0.5, 1.8, 1, 0.1, ' 米');
  function crate(x, y, d) {
    rect(x - d / 2, y - d / 2, d, d, '#ae6f37', 4, gold, 3);
    for (const i of [-1, 1])
      line(x - d * 0.4, y - d * 0.4 * i, x + d * 0.4, y + d * 0.4 * i, gold, 3);
  }
  act('推到门前', () => z.set(12));
  act('拉回眼前', () => z.set(2));
  touch((x, y) => z.set((x - 64) / 43), true);
  draw(() => {
    const width = size() * (lock() ? z() / 4 : 1),
      project = (300 * width) / z();
    head('镜头中的箱子', '门距 12 米 · 门宽 2.5 米');
    for (const x of [0, 110, 209, 430, 530, 640]) line(x, 226, mix(x, 320, 0.78), 153, '#344960');
    rect(288.75, 75, 62.5, 140, '#253e55', 2, green, 3);
    disk(340, 153, 3, green);
    crate(320, 147, project);
    pill('成像宽 ' + project.toFixed(0) + ' px', 520, 119, blue, 169);
    rect(0, 242, W, 158, '#142944');
    txt('俯视图', 22, 265, muted, 17, 'left');
    const x = 64 + z() * 43;
    for (let i of [-1, 1]) line(64, 322, 580, 322 + 6.5 * size() * 3 * i, blue, 1.5, [5, 5]);
    poly(
      [
        [42, 308],
        [68, 322],
        [42, 336],
      ],
      blue
    );
    line(586, 305.75, 586, 338.25, green, 7);
    rect(x - 8, 322 - 6.5 * width, 16, width * 13, gold, 4);
    seq(6, (i) => txt((i + 1) * 2 + ' m', 64 + (i + 1) * 86, 379, muted, 14));
    metrics(
      '箱子实际宽度',
      width.toFixed(2) + ' 米',
      '初始距离 4 米',
      '画面宽度',
      project.toFixed(1) + ' px',
      '相机焦距 300 px'
    );
    say(
      z() >= 11.9
        ? width >= 2.5
          ? '已经推到门前，宽度足以挡住门。'
          : '已经推到门前，但箱子太窄。'
        : '金色竖条是俯视图中的箱子。试着把它推到最右边的绿门处。'
    );
  });
});
