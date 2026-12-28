// 306 · 两关都过半，差别在哪儿
BookLab(306, (lab) => {
  const {
    range,
    act,
    touch,
    head,
    seq,
    sum,
    clamp,
    round,
    path,
    disk,
    line,
    rect,
    txt,
    draw,
    exp,
    metrics,
    say,
    green,
    gold,
    muted,
    white,
    dark,
  } = lab;
  const a = [],
    b = [],
    colors = [green, gold],
    names = ['甲', '乙'];
  for (let i = 0; i < 2; i++) {
    b.push(range(names[i] + '关难度', -2, 2, i ? 0.55 : -0.3, 0.05, ''));
    a.push(range(names[i] + '关区分度', 0.2, 4, i ? 2.8 : 0.6, 0.1, ''));
  }
  let ability = 1;
  act('都调到一半', () => b.forEach((f) => f.set(0)), 'btn-action');
  act('选新手', () => (ability = -1.5));
  act('选熟手', () => (ability = 1.5));
  const x = (v) => 74 + (v + 2) * 125,
    y = (v) => 308 - v * 224;
  touch((u) => (ability = clamp(round((u - 74) / 62.5) * 0.5 - 2, -2, 2)), true);
  const prob = (j, v) => 1 / (1 + exp(-a[j]() * (v - b[j]())));
  const pct = (v) => (v * 100).toFixed(1) + '%';
  draw(() => {
    const group = seq(9, (i) => -2 + 0.5 * i),
      overall = names.map((_, i) => sum(group.map((t) => prob(i, t))) / group.length);
    head('沿横轴选择玩家水平', '九组模拟玩家各占 1/9');
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      line(74, y(v), 574, y(v), v === 0.5 ? '#7791a6' : '#2a415b', 1.3, [4, 4]);
      txt(round(v * 100) + '%', 62, y(v), muted, 14, 'right');
    }
    group.forEach((t) => {
      const X = x(t),
        focus = t === ability;
      line(X, 84, X, 308, focus ? white : '#284159', focus ? 1.8 : 1);
      txt(t, X, 326, focus ? white : muted, 14);
    });
    names.forEach((n, i) => {
      const c = colors[i],
        P = (v) => prob(i, v);
      path(
        seq(121, (k) => {
          const v = -2 + k / 30;
          return [x(v), y(P(v))];
        }),
        c,
        3.5,
        i ? [8, 5] : []
      );
      group.forEach((t) => disk(x(t), y(P(t)), t === ability ? 8 - i * 3 : 3.4, c, dark, 1.2));
      txt(
        n + '关  ' + (i ? '虚线' : '实线') + '  ·  总体 ' + pct(overall[i]),
        i ? 458 : 188,
        65,
        c,
        15
      );
    });
    rect(15, 347, 610, 43, '#192e45', 8);
    txt('水平 ' + ability, 89, 368, white, 16);
    names.forEach((n, i) =>
      txt(
        n + '关约过 ' + round(prob(i, ability) * 100) + ' / 100 次',
        i ? 492 : 266,
        368,
        colors[i],
        16
      )
    );
    const gap = (i) => pct(prob(i, 1.5) - prob(i, -1.5));
    metrics(
      '甲关总通过率',
      pct(overall[0]),
      '新熟手差 ' + gap(0).slice(0, -1) + ' 个百分点',
      '乙关总通过率',
      pct(overall[1]),
      '新熟手差 ' + gap(1).slice(0, -1) + ' 个百分点'
    );
    say(
      '新手取水平 −1.5，熟手取 +1.5。' +
        (Math.abs(overall[0] - overall[1]) < 1e-6
          ? '总通过率相同，再比较两组的差距。'
          : '难度决定曲线经过 50% 的位置。')
    );
  });
});
