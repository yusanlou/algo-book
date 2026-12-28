// 327 · 两片光栅的相位相加，差频决定宽纹
BookLab(327, (L) => {
  const {
    PI,
    cos,
    sin,
    sqrt,
    round,
    range,
    head,
    txt,
    line,
    rect,
    disk,
    ctx,
    seq,
    act,
    mode,
    touch,
    green,
    blue,
    white,
    gold,
    muted,
    metrics,
    say,
  } = L;
  const layers = mode(['底网', '上网', '叠放'], 2, () => {}, '显示光栅');
  const tilt = range('上网角度', -16, 16, 5, 0.25, '°'),
    pitch = range('上网间距', 8, 16, 12, 0.1, ' px'),
    offset = range('平移上网', -12, 12, 3, 0.1, ' px');
  let gx = 438,
    gy = 147;
  act('换个锁孔', () => {
    gx = 100 + L.rand() * 435;
    gy = 83 + L.rand() * 209;
    layers.set(2);
  });
  act('几乎对齐', () => {
    layers.set(2);
    pitch.set(12);
    tilt.set(1.5);
    offset.set(0);
  });
  touch((x, y) => {
    tilt.set((x - 320) / 20);
    offset.set((y - 204) / 13);
  }, true);
  function grating(a, s, h) {
    ctx.save();
    ctx.translate(320, 200);
    ctx.rotate(a);
    ctx.beginPath();
    for (let i = -55; i <= 55; i++) ctx.rect(i * s + h - s * 0.245, -412, s * 0.49, 824);
    ctx.fillStyle = '#0a1a2d';
    ctx.fill();
    ctx.restore();
  }
  L.draw(() => {
    let a = (tilt() * PI) / 180,
      p = pitch(),
      dx = cos(a) / p - 1 / 12,
      dy = sin(a) / p,
      k = Math.hypot(dx, dy);
    let phase = dx * (gx - 320) + dy * (gy - 200) - offset() / p;
    let error = Math.abs(phase - round(phase)),
      good = layers() === 2 && k > 1e-6 && error < 0.055;
    head('把一条亮带移到金色锁孔', good ? '锁孔对准了！' : '横拖旋转 · 竖拖平移');
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 61, 604, 278);
    ctx.clip();
    rect(18, 61, 604, 278, '#c2eaf1');
    if (layers() !== 1) grating(0, 12, 0);
    if (layers() !== 0) grating(a, p, offset());
    ctx.restore();
    disk(gx, gy, 22, null, '#061020', 7);
    disk(gx, gy, 22, null, good ? green : gold, 4);
    disk(gx, gy, 4, gold, L.dark);
    txt('相位偏差', 70, 371, muted, 16);
    L.bar(124, 366, 335, 10, 2 * error, good ? green : gold);
    txt(good ? '已对齐' : '越短越接近', 550, 371, good ? green : white, 16);
    metrics(
      '宽纹间距',
      k > 1e-6 ? round(1 / k) + ' px' : '无宽纹',
      '两组空间频率之差',
      '锁孔偏差',
      (error * 100).toFixed(1) + '%',
      '相对一个周期'
    );
    say(
      layers() !== 2
        ? '单独观察一片细网，再切回叠放。'
        : k < 1e-6
          ? '两网完全平行且同间距，没有明暗交替的宽带。'
          : good
            ? '两片网在锁孔附近的开口重叠。轻移上网，宽带能走多远？'
            : '间距相同，夹角越小，宽带越宽。改变平移量，把两层的缝对在一起。'
    );
  });
});
