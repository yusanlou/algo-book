// 308 · 十人一队，还是两队五人
BookLab(308, (lab) => {
  const {
    range,
    mode,
    act,
    draw,
    animate,
    play,
    stop,
    head,
    rect,
    txt,
    disk,
    line,
    path,
    green,
    red,
    floor,
    gold,
    muted,
    white,
    min,
    round,
    metrics,
    say,
  } = lab;
  let t = 0,
    data = [],
    base = [];
  function simulate(split, narrow) {
    let a = split ? 5 : 10,
      b = 9,
      reserve = split ? 5 : 0;
    const cap = narrow ? 2 : 10;
    const record = () => ({ a, b, reserve });
    const out = [record()];
    // 双方按同一个时刻的兵力开火，步长 1/200 秒。
    for (let i = 1; i <= 6000; i++) {
      const dt = 0.005;
      const hitA = min(a, b === 0 ? 0 : dt * 0.2 * min(cap, b));
      const hitB = min(b, a === 0 ? 0 : dt * 0.2 * force() * min(cap, a));
      a -= hitA;
      b -= hitB;
      if (a === 0 && reserve) {
        a = reserve;
        reserve = 0;
      }
      if (i % 10 === 0) out.push(record());
    }
    return out;
  }
  function calculate() {
    stop();
    data = simulate(split(), lane());
    base = simulate(false, false);
  }
  const split = mode(['十人齐上', '分批上场'], 0, calculate, '出兵方式'),
    lane = mode(['开阔地', '双人窄门'], 0, calculate, '地形'),
    force = range('绿方单人火力', 0.6, 1.4, 1, 0.05, ' 倍', calculate),
    clock = range('战斗时间', 0, 30, 6, 0.05, ' 秒', (x) => {
      stop();
      t = x;
    });
  t = clock();
  calculate();
  act(
    '推演',
    () => {
      t = 0;
      clock.set(0, false);
      play();
    },
    'btn-action'
  );
  animate((dt) => {
    t = min(30, t + dt * 3);
    clock.set(t, false);
    if (t >= 30) stop();
  }, false);
  draw(() => {
    const i = round(20 * t),
      p = data[i],
      a = p.a + p.reserve;
    head(
      '绿方 10 人  ·  红方 9 人',
      !p.b ? '绿方守住' : !p.a ? '红方守住' : '交战 ' + t.toFixed(1) + ' 秒'
    );
    rect(17, 60, 606, 132, '#132d45', 13);
    if (lane()) for (const y of [60, 150]) rect(307, y, 26, 42, '#52627d', 3);
    for (const j of [0, 1]) {
      const n = j ? p.b : p.a,
        c = j ? red : green,
        k = j ? -1 : 1;
      for (let h = 0; h < (j ? 9 : 10); h++) {
        const row = h % 2,
          col = floor(h / 2);
        const x = 320 - k * (78 + 43 * col),
          y = row ? 153 : 99;
        const waiting = h >= 5 && p.reserve > 0;
        if (h < n && p.a && p.b && h < (lane() ? 2 : 10)) {
          line(x, y, 320, y + (y < 110 ? 16 : -16) + ((h % 5) - 2) * 5, c + '66', 2);
        }
        disk(x, y, 13, waiting ? '#132d45' : h < n ? c : '#2a4158', waiting ? gold : '#20354b', 2);
        if (h < n) disk(x + 3 * k, y - 2, 4, '#172d43');
      }
    }
    txt('兵力随时间变化', 25, 218, white, 16, 'left');
    txt('点线为开阔地齐上', 615, 218, muted, 16, 'right');
    const x = (k) => 41 + (566 * k) / 600,
      y = (v) => 365 - v * 12;
    [0, 5, 10].forEach((n) => {
      line(41, y(n), 607, y(n), '#30485f', 1);
      txt(n, 24, y(n), muted, 14);
    });
    for (let j = 0; j <= 30; j += 5) txt(j + 's', x(j * 20), 383, muted, 14);
    for (const j of [0, 1]) {
      const c = j ? red : green,
        val = (q) => (j ? q.b : q.a + q.reserve);
      path(
        base.map((q, k) => [x(k), y(val(q))]),
        c + '90',
        2,
        [3, 6]
      );
      path(
        data.slice(0, i + 1).map((q, k) => [x(k), y(val(q))]),
        c,
        3
      );
      disk(x(i), y(val(p)), 5, c, white);
    }
    line(x(i), 238, x(i), 365, gold, 1.4, [5, 5]);
    metrics(
      '绿方剩余',
      a.toFixed(2) + ' 人',
      p.reserve ? '含 5 名援军' : '全部在场',
      '红方剩余',
      p.b.toFixed(2) + ' 人',
      '同时开火上限 ' + (lane() ? 2 : 9) + ' 人'
    );
    const end = data.at(-1);
    say(
      '30 秒时，绿方剩 ' +
        (end.a + end.reserve).toFixed(2) +
        ' 人，红方剩 ' +
        end.b.toFixed(2) +
        ' 人。' +
        (lane()
          ? '窄门限制齐射，多出的人只能等。'
          : split()
            ? '分批入场时，第二队不能提前帮忙。'
            : '开阔地里，绿方火力倍率乘绿方人数平方，再减红方人数平方，近似不变。')
    );
  });
});
