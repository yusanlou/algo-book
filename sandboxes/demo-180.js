// 180 · 星图观测台
BookLab(180, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    sin,
    cos,
    PI,
    hypot,
    seq,
    mod,
    poly,
    head,
    pill,
    grid,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const eyeX = range('相机左右', -100, 100, -54, 1),
    eyeY = range('相机高低', -70, 70, 34, 1),
    amount = range('纵深差', 1, 9, 6, 1, ' 米');
  const star = seq(10, (i) => {
    const r = i % 2 ? 62 : 143;
    return [r * sin((i * PI) / 5), -r * cos((i * PI) / 5)];
  });
  act('黄金视角', () => {
    eyeX.set(14);
    eyeY.set(-9);
  });
  act('侧看', () => {
    eyeX.set(-70);
    eyeY.set(22);
  });
  touch((x, y) => {
    eyeX.set((x - 320) / 3);
    eyeY.set((y - 220) / 2.3);
  }, true);
  draw(() => {
    const a = eyeX() - 14,
      b = eyeY() + 9,
      z = (i) => 3 + (mod(i * 7, 10) * amount()) / 9,
      delta = 5 * hypot(a, b) * (1 / 3 - 1 / (3 + amount()));
    grid(0, 55, 640, 335, 36, '#263e58');
    for (const i of seq(10).sort((i, j) => z(j) - z(i))) {
      const ox = 320 - (a * 5) / z(i),
        oy = 225 - (b * 5) / z(i),
        c = delta < 4 ? gold : i % 2 ? blue : green;
      const points = [[0, 0], star[i], star[(i + 1) % 10]].map(([x, y]) => [ox + x, oy + y]);
      poly(points, c + (i % 2 ? 'ae' : 'e0'), white, 1.6);
    }
    head('十片星章', '最近 3 米 · 最远 ' + (amount() + 3) + ' 米');
    if (delta < 4) pill('拼合成功', 94, 357, green, 130);
    metrics(
      '最大错位',
      delta.toFixed(1) + ' px',
      '小于 4 px 即通过',
      '观察点',
      '(' + eyeX() + ', ' + eyeY() + ')',
      '十块三角片'
    );
    say(
      delta < 4
        ? '所有三角片已经对齐。改变纵深差，看看黄金视角会不会改变。'
        : '相机往' +
            (a > 0 ? '左' : '右') +
            (b > 0 ? '上' : '下') +
            '方移。越接近正确位置，中心的缝隙越小。'
    );
  });
});
