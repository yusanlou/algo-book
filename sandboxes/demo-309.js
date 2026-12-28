// 309 · 下一秒，敌人会追谁
BookLab(309, (lab) => {
  const {
    head,
    rect,
    hero,
    titan,
    txt,
    arrow,
    path,
    line,
    disk,
    green,
    blue,
    gold,
    white,
    muted,
    range,
    act,
    animate,
    play,
    stop,
    draw,
    metrics,
    say,
    touch,
    round,
    max,
    clamp,
  } = lab;
  const end = 24;
  let time = 6;
  const offense = range('前排攻击至', 0, 18, 4, 1, ' 秒'),
    heal = range('每秒治疗威胁', 3, 30, 14, 1, ' 点'),
    decay = range('每秒衰减', 0, 40, 10, 1, '%'),
    margin = range('换人需多出', 0, 80, 20, 5, '%');
  function timeline() {
    let a = 45,
      b = 0,
      target = 0;
    const history = [{ a, b, target }];
    for (let s = 1; s <= end; s++) {
      a = a * (1 - decay() / 100) + (s <= offense() ? 21 : 0);
      b = b * (1 - decay() / 100) + heal();
      const before = target,
        ratio = 1 + margin() / 100;
      if (!target && b > a * ratio) target = 1;
      else if (target && a > b * ratio) target = 0;
      history.push({ a, b, target, switched: target !== before });
    }
    return history;
  }
  const X = (s) => 41 + (560 * s) / end;
  touch((x, y) => {
    if (y > 202) {
      stop();
      time = clamp(round(((x - 41) * end) / 560), 0, end);
    }
  }, true);
  act(
    '从头播放',
    () => {
      time = 0;
      play();
    },
    'btn-action'
  );
  act('前排立即停手', () => {
    offense.set(0);
    time = 0;
    play();
  });
  animate((dt) => {
    time += 2.7 * dt;
    if (time >= end) {
      time = end;
      stop();
    }
  }, false);
  draw(() => {
    const h = timeline(),
      i = Math.floor(time),
      p = h[i],
      k = h.findIndex((q) => q.switched),
      top = max(...h.map((q) => max(q.a, q.b))),
      Y = (n) => 349 - (117 * n) / top,
      c = p.target ? blue : green;
    head('仇恨表  ·  第 ' + i + ' 秒', p.target ? '目标  治疗者' : '目标  前排');
    rect(17, 61, 606, 131, '#132e48', 14);
    hero(108, 146, green, 1.36);
    hero(532, 146, blue, 1.31, -1);
    titan(320, 153, undefined, 1.05, p.target ? 1 : -1);
    arrow(p.target ? 362 : 278, 119, p.target ? 499 : 141, 119, c, 4);
    txt(i <= offense() && offense() ? '前排  ·  攻击' : '前排  ·  停手', 107, 172, green, 16);
    txt('后排  ·  治疗', 532, 172, blue, 16);
    txt('威胁值', 41, 213, muted, 15, 'left');
    txt('拖动图表查看时刻', 601, 213, muted, 15, 'right');
    for (let j = 0; j <= end; j += 4) {
      line(X(j), 233, X(j), 349, '#28445b', 1);
      txt(j + 's', X(j), 372, muted, 15);
    }
    h.forEach((q, j) => {
      if (q.switched) line(X(j), 228, X(j), 350, gold, 2, [4, 4]);
    });
    for (const [key, color] of [
      ['a', green],
      ['b', blue],
    ]) {
      path(
        h.map((q, j) => [X(j), Y(q[key])]),
        color,
        3
      );
      disk(X(i), Y(p[key]), 6, color, white, 2);
    }
    line(X(i), 228, X(i), 350, white, 1.4);
    metrics(
      '前排威胁',
      p.a.toFixed(1),
      i <= offense() && offense() ? '每秒增加 21' : '只剩衰减',
      '治疗者威胁',
      p.b.toFixed(1),
      (p.target ? '前排' : '后排') +
        '需超 ' +
        ((p.target ? p.b : p.a) * (1 + margin() / 100)).toFixed(1)
    );
    say(
      k < 0
        ? '24 秒内没有换人。试着降低门槛或提高治疗量。'
        : '首次换人在第 ' + k + ' 秒。威胁刚刚追平时，敌人仍会盯着原来的目标。'
    );
  });
});
