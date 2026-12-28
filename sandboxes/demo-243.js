// 243 · 叶片外的空白
BookLab(243, (lab) => {
  const {
    ctx,
    green,
    blue,
    gold,
    white,
    muted,
    abs,
    min,
    rect,
    poly,
    txt,
    head,
    bar,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  const shape = mode(['矩形', '透明丢弃', '紧贴轮廓'], 2),
    radius = range('叶片半宽', 2, 13, 6, 1, ' 格'),
    layers = range('重叠层数', 1, 50, 12, 1, ' 层');
  draw(() => {
    head('32 × 32 贴图', '绿色有颜色 · 暗金色透明采样');
    let samples = 0,
      opaque = 0;
    const r = radius();
    for (let j = 0; j < 32; j++)
      for (let i = 0; i < 32; i++) {
        const x = i - 15.5,
          y = j - 15.5,
          a = (x + y) * 0.5,
          b = (x - y) * 0.5;
        const leaf = abs(b) < r * (1 - (a / 15) ** 2) && abs(a) < 15,
          inside = abs(a) <= 15 && abs(b) <= min(r, 2 * r * (1 - abs(a) / 15)),
          test = shape() !== 2 || inside;
        samples += +test;
        opaque += +leaf;
        rect(
          20 + i * 10,
          65 + j * 10,
          9.3,
          9.3,
          leaf ? (abs(b) < 1 ? gold : green) : test ? '#674d34' : '#203550',
          1
        );
      }
    const to = ([a, b]) => [180 + 10 * (a + b), 225 + 10 * (a - b)];
    ctx.save();
    ctx.beginPath();
    ctx.rect(20, 65, 320, 320);
    ctx.clip();
    if (shape() === 2)
      poly(
        [
          [-15, 0],
          [-7.5, -r],
          [7.5, -r],
          [15, 0],
          [7.5, r],
          [-7.5, r],
        ].map(to),
        null,
        white,
        2
      );
    else rect(20, 65, 320, 320, null, 0, white, 2);
    ctx.restore();
    const writes = shape() === 0 ? samples : opaque;
    [
      ['几何覆盖', samples, blue],
      ['透明采样', samples - opaque, gold],
      ['有色像素', opaque, green],
    ].forEach(([s, n, c], i) => {
      let y = 112 + i * 81;
      txt(s, 366, y, muted, 17, 'left');
      txt(n, 610, y, c, 19, 'right');
      bar(366, y + 21, 245, 15, n / 1024, c);
    });
    metrics(
      '总采样',
      samples * layers() + ' 次',
      '每层 ' + samples + ' 次',
      '总写入',
      writes * layers() + ' 次',
      shape() ? '只计算有色像素' : '包含透明混合'
    );
    say(
      shape() === 2
        ? '紧贴轮廓比满矩形少采样 ' + (1024 - samples) * layers() + ' 次，代价是需要更多顶点。'
        : shape()
          ? '丢弃发生在读取透明度之后，采样数没变。'
          : '矩形模式把透明部分也计作混合写入。'
    );
  });
});
