// 324 · 分组都赢，合起来却输？
BookLab(324, (lab) => {
  const {
    head,
    range,
    act,
    draw,
    metrics,
    say,
    rect,
    line,
    txt,
    bar,
    green,
    blue,
    gold,
    white,
    muted,
    round,
    clamp,
    touch,
  } = lab;
  const a = range('甲遇到弱敌', 0, 100, 20, 1, '%'),
    b = range('乙遇到弱敌', 0, 100, 80, 1, '%');
  function unify() {
    const m = round((a() + b()) / 2);
    a.set(m);
    b.set(m);
  }
  act('统一遭遇比例', unify, 'btn-action');
  act('看总榜反转', () => {
    a.set(20);
    b.set(80);
  });
  act('对调比例', () => {
    const m = a();
    a.set(b());
    b.set(m);
  });
  touch((x, y) => {
    if (y > 293) {
      (y < 344 ? a : b).set(clamp(round((x - 133) / 3.82), 0, 100));
    }
  }, true);
  draw(() => {
    const x = 30 + 0.6 * a(),
      y = 20 + 0.6 * b(),
      z = x - y;
    head(
      '两把武器各打 1,000 场',
      x < y ? '总榜反转  ·  乙领先' : x > y ? '总榜  ·  甲领先' : '总榜平手'
    );
    const rows = [
      [90, 80],
      [30, 20],
      [x, y],
    ];
    rows.forEach((values, i) => {
      const v = 88 + i * 75;
      if (i === 2) rect(15, v - 37, 610, 74, '#1c3b55', 10);
      txt(['弱敌', '强敌', '总榜'][i], 58, v, white, 18);
      values.forEach((p, j) => {
        const h = v - 14 + j * 28,
          c = j ? gold : green;
        txt(j ? '乙' : '甲', 110, h, c, 16);
        bar(133, h - 7, 382, 14, p / 100, c);
        txt(p.toFixed(1) + '%', 600, h, c, 17, 'right');
      });
    });
    txt('蓝色为弱敌占比  ·  拖动下方两条', 320, 296, muted, 15);
    for (const [j, k] of [
      [0, a()],
      [1, b()],
    ]) {
      const v = 325 + j * 38;
      txt(j ? '乙' : '甲', 110, v, j ? gold : green, 16);
      bar(133, v - 7, 382, 14, k / 100, blue, '#784759');
      line(133 + k * 3.82, v - 10, 133 + k * 3.82, v + 10, white, 2);
      txt(k + '%', 598, v, blue, 16, 'right');
    }
    metrics(
      '甲总胜率',
      x.toFixed(1) + '%',
      '弱敌 ' + a() * 10 + ' 场  ·  强敌 ' + (100 - a()) * 10 + ' 场',
      '乙总胜率',
      y.toFixed(1) + '%',
      '弱敌 ' + b() * 10 + ' 场  ·  强敌 ' + (100 - b()) * 10 + ' 场'
    );
    say(
      x < y
        ? '甲在两组都多赢 10 个百分点，但乙遇到的弱敌更多，合计领先 ' +
            (-z).toFixed(1) +
            ' 个百分点。'
        : a() === b()
          ? '两把武器面对相同的敌人构成，甲总胜率也高出 10 个百分点。'
          : '让乙遇到更多弱敌，试着让总榜反转。'
    );
  });
});
