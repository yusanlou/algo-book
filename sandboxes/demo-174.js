// 174 · 画框里的月亮
BookLab(174, (lab) => {
  const {
    ctx,
    green,
    gold,
    white,
    tau,
    sin,
    cos,
    floor,
    round,
    clamp,
    seq,
    mod,
    rand,
    dist,
    rect,
    disk,
    path,
    poly,
    head,
    diamond,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let x = 178,
    y = 158,
    moon = [444, 169],
    caught = false;
  const zoom = range('窗框大小', 0.6, 1.35, 1, 0.05, ' 倍', () => (caught = false)),
    hole = () => [x + 24 * zoom(), y - 10 * zoom()],
    error = () => dist(hole(), moon);
  function aligned() {
    return error() <= 46 * zoom() - 17;
  }
  act('接住月光', () => (caught = aligned()), 'btn-action');
  act('换一根树枝', () => {
    moon = [180 + rand() * 290, 151 + rand() * 118];
    caught = false;
  });
  touch((u, v) => {
    x = clamp(u, 78, 564);
    y = clamp(v, 100, 358);
    caught = false;
  }, true);
  draw(() => {
    head('两层画纸', '底层树影 · 上层雕花窗');
    seq(4, (i) => {
      let a = (i % 2) * 306 + 18,
        b = 62 + floor(i / 2) * 159;
      rect(a, b, 294, 148, ['#25425b', '#355273', '#183753', '#2a4c61'][i], 8, '#9db5ce', 2);
      seq(13, (j) => disk(a + 15 + mod(j * 87, 257), b + 12 + mod(j * j * 39, 112), 1.4, white));
    });
    const [mx, my] = moon;
    path(
      [
        [611, 361],
        [565, 300],
        [mx + 94, my + 65],
        [mx, my + 25],
      ],
      '#112233',
      15
    );
    for (let i = 0; i < 5; i++) {
      const dx = mx + 34 * i;
      poly(
        [
          [dx, my + 34 + i * 16],
          [dx + 31, my + 19 + i * 16],
          [dx + 24, my + 45 + i * 16],
        ],
        green
      );
    }
    disk(mx, my, 32, '#ffce7130');
    disk(mx, my, 17, gold);
    const [hx, hy] = hole(),
      r = 46 * zoom();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(zoom(), zoom());
    ctx.beginPath();
    ctx.rect(-104, -76, 208, 152);
    ctx.moveTo(70, -10);
    ctx.arc(24, -10, 46, 0, tau);
    ctx.fillStyle = '#eac493ef';
    ctx.fill('evenodd');
    rect(-104, -76, 208, 152, null, 4, '#fff2d1', 5);
    rect(-90, -62, 180, 124, null, 3, '#895438', 2);
    for (let j = 0; j < 3; j++) diamond(-58, -33 + j * 32, 11, '#a96847');
    ctx.restore();
    disk(hx, hy, r, null, aligned() ? green : '#fce3b7', 5);
    if (caught)
      seq(18, (i) =>
        diamond(mx + 70 * cos((i * tau) / 18), my + 70 * sin((i * tau) / 18), 6, gold)
      );
    metrics(
      '圆心距离',
      round(error()) + ' px',
      '容许 ' + round(r - 17) + ' px',
      '月亮',
      caught ? '已接住' : aligned() ? '已对齐' : '在窗外',
      '半径 17 px'
    );
    say(
      caught
        ? '月亮整颗落入窗内，两层图案拼成了夜景。'
        : aligned()
          ? '正好套住了，按下接住月光。'
          : '向' +
            (hx < mx ? '右' : '左') +
            '移，向' +
            (hy < my ? '下' : '上') +
            '移，让月亮完全落进窗洞。'
    );
  });
});
