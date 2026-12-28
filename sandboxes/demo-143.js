// 143 · 双车道试车场
BookLab(143, (lab) => {
  const {
    W,
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    max,
    round,
    clamp,
    seq,
    sum,
    mod,
    nearest,
    rect,
    line,
    txt,
    head,
    bar,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  const len = 600;
  let cars = seq(16, (i) => ({
      x: 75 * (i % 8) + (i >= 8 ? 36 : 0),
      l: i < 8 ? 0 : 1,
      v: i === 4 ? 28 : 72,
      slow: i === 4,
    })),
    changes = 0,
    cursor = 0;
  const allow = mode(['只跟车', '允许超车'], 1),
    limit = range('慢车限速', 15, 80, 28, 1, ' 像素/秒'),
    polite = range('礼让程度', 0, 1, 0.3, 0.1),
    gap = range('跟车时间', 0.3, 1.6, 0.7, 0.1, ' 秒');
  function front(a, l = a.l, ignore = null, dir = 1) {
    let best = null,
      d = len;
    for (const b of cars)
      if (a !== b && b !== ignore && b.l === l) {
        const k = mod((b.x - a.x) * dir, len);
        if (k < d) {
          best = b;
          d = k;
        }
      }
    return best;
  }
  function accel(a, b) {
    if (!a) return 0;
    const s = b ? max(1, mod(b.x - a.x, len) - 26) : len,
      v = a.v;
    const wish = 6 + max(0, v * gap() + (b ? (v * (v - b.v)) / 125 : 0));
    return 52 * (1 - (v / (a.slow ? limit() : 104)) ** 4 - (wish / s) ** 2);
  }
  animate((dt) => {
    const a = cars[cursor++ % cars.length],
      l = 1 - a.l,
      b = front(a, l),
      r = front(a, l, null, -1),
      q = front(a, a.l, null, -1),
      p = front(a);
    if (
      allow() &&
      !a.slow &&
      (!r || accel(r, a) > -55) &&
      (!b || mod(b.x - a.x, len) > 34) &&
      (!r || mod(a.x - r.x, len) > 34) &&
      accel(a, b) -
        accel(a, p) +
        polite() * (accel(r, a) - accel(r, b) + accel(q, p) - accel(q, a)) >
        15
    ) {
      a.l = l;
      changes++;
    }
    const vs = cars.map((c) => max(0, c.v + clamp(accel(c, front(c)), -230, 55) * dt));
    cars.forEach((c, i) => {
      c.v = vs[i];
      c.x = mod(c.x + c.v * dt, len);
    });
  });
  touch((x, y) => {
    const i = nearest(
      cars.map((c) => [20 + c.x, 154 + c.l * 70]),
      x,
      y
    );
    cars.forEach((c, j) => (c.slow = i === j));
  });
  draw(() => {
    head('环路 · 向右行驶', '金色为限速车');
    rect(0, 112, W, 155, '#25384c');
    line(0, 189, W, 189, muted, 2, [18, 16]);
    line(0, 113, W, 113, white);
    line(0, 265, W, 265, white);
    cars.forEach((c, i) => {
      let x = 20 + c.x,
        y = 154 + c.l * 70;
      rect(x - 13, y - 11, 26, 22, c.slow ? gold : blue, 5);
      rect(x, y - 8, 7, 16, dark, 2);
      bar(
        24 + i * 37,
        342 - c.v * 0.42,
        24,
        c.v * 0.42 + 1,
        1,
        c.slow ? gold : c.v < 32 ? red : green
      );
    });
    txt('16 辆车的实时速度', 320, 372, muted);
    metrics(
      '平均车速',
      round(sum(cars.map((c) => c.v)) / 16),
      '像素 / 秒',
      '累计换道',
      changes + ' 次',
      '低速车 ' + cars.filter((c) => c.v < 32).length + ' 辆'
    );
    say(
      allow()
        ? '只有加速收益足够、后车无需急刹时才换道。金车保持原车道。'
        : '禁止换道，低速车前方即使很空，后车也只能跟着它。'
    );
  });
});
