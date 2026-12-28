// 241 · 一块瓦片的往返
BookLab(241, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    floor,
    ceil,
    clamp,
    seq,
    rect,
    arrow,
    txt,
    head,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let focus = 18;
  const merge = mode(['逐道写回', '片上合并', '中途跨块采样'], 1),
    passes = range('绘制工序', 2, 6, 4, 1, ' 道'),
    scale = range('屏幕短边', 540, 1440, 1080, 90, ' px'),
    side = mode(['16 像素瓦片', '32 像素瓦片'], 1);
  touch((x, y) => {
    if (x < 345) focus = clamp(floor((y - 100) / 33), 0, 4) * 9 + clamp(floor((x - 22) / 33), 0, 8);
  });
  draw(() => {
    const stages = passes(),
      groups = merge() === 0 ? stages : merge() === 1 ? 1 : 2,
      count = groups * 2 - 1,
      w = (scale() * 16) / 9,
      b = (w * scale() * 4) / 1e6,
      s = side() ? 32 : 16;
    head('瓦片内的工序', '金框追踪一块瓦片');
    seq(45, (i) => {
      const x = 22 + (i % 9) * 33,
        y = 100 + floor(i / 9) * 33;
      rect(
        x,
        y,
        31,
        31,
        i === focus
          ? gold
          : 'hsl(' + (190 + (i % 9) * 3) + ',43%,' + (22 + floor(i / 9) * 6) + '%)',
        3
      );
      if (i === focus) txt(i + 1, x + 15, y + 16, dark, 15);
    });
    txt('屏幕分区示意', 170, 80, muted, 16);
    txt(w + ' × ' + scale() + ' 像素', 170, 289, white, 17);
    rect(363, 69, 149, 293, '#1d3f49', 9, green);
    rect(545, 69, 74, 293, '#473448', 9, red);
    txt('片上', 438, 94, green);
    txt('内存', 581, 94, red);
    seq(stages, (i) => {
      const y = 127 + i * 40,
        v = i === stages - 1 || !merge() || (merge() === 2 && i === floor(stages / 2) - 1);
      rect(382, y - 13, 112, 27, blue, 5);
      txt('工序 ' + (i + 1), 438, y, dark, 16);
      if (v) {
        arrow(495, y, 571, y, red);
        if (i < stages - 1) arrow(571, y + 9, 495, y + 34, red, 2);
      } else arrow(438, y + 13, 438, y + 26, green, 2);
    });
    txt('外部读写 ' + count + ' 次', 171, 344, gold, 18);
    metrics(
      '每帧外部传输',
      (b * count).toFixed(1) + ' MB',
      '逐道写回 ' + (b * (2 * stages - 1)).toFixed(1) + ' MB',
      '实际分块数',
      ceil(w / s) * ceil(scale() / s),
      '单块 ' + (s * s * 4) / 1024 + ' KiB'
    );
    say(
      '第 ' +
        (focus + 1) +
        ' 号示意瓦片要写回 ' +
        groups +
        ' 次、读回 ' +
        (groups - 1) +
        ' 次。' +
        (merge() === 2 ? '跨块取样使合并过程断开一次。' : '末尾只写出最终颜色。')
    );
  });
});
