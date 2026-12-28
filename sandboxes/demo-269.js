// 269 · 双子轮攻排练
BookLab(269, (lab) => {
  const {
    W,
    green,
    red,
    gold,
    white,
    colors,
    round,
    clamp,
    seq,
    sum,
    mod,
    rect,
    line,
    arrow,
    txt,
    head,
    pill,
    scene,
    block,
    hero,
    titan,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let time = 0,
    x = 320;
  const conductor = mode(['自由出手', '错峰轮攻'], 1),
    interval = range('交接空档', 0.15, 1, 0.45, 0.05, ' 秒'),
    windowSize = range('合击中央留白', 60, 190, 120, 5, ' px');
  const loop = 6;
  function schedule() {
    const b = 1.44 + interval();
    return conductor()
      ? [
          [0.8, 1.44, 0],
          [b, b + 0.65, 1],
          [3.15, 3.78, 0],
          [4.75, 5.54, 2],
        ]
      : [
          [0.8, 1.55, 0],
          [1.16, 1.87, 1],
          [2.9, 3.81, 0],
          [3.27, 4.02, 1],
          [4.76, 5.58, 0],
          [5.01, 5.82, 1],
        ];
  }
  function active(t) {
    return schedule()
      .filter(([a, b]) => t >= a && t < b)
      .map((p) => p[2]);
  }
  function zones(t) {
    const v = active(t);
    return v
      .map((k) => (k === 0 ? [0, 430] : k === 1 ? [215, 640] : null))
      .filter(Boolean)
      .concat(
        v.includes(2)
          ? [
              [0, 320 - windowSize() / 2],
              [320 + windowSize() / 2, 640],
            ]
          : []
      );
  }
  act('站到中央', () => (x = 320));
  act('看合击时刻', () => {
    time = 5.23;
    stop();
  });
  act('从头播放', () => {
    time = 0;
    play();
  });
  touch((u, v) => {
    if (v > 292) {
      time = clamp((u - 82) / 518) * loop;
      stop();
    } else x = clamp(u, 32, 608);
  }, true);
  animate((dt) => (time = mod(time + dt, loop)));
  draw(() => {
    const parts = active(time),
      areas = zones(time),
      risk = areas.some(([a, b]) => x + 13 > a && x - 13 < b),
      both = parts.includes(2);
    scene();
    block(0, 275, W, 125);
    head(
      '第 ' + time.toFixed(2) + ' 秒 / 6 秒',
      both ? '交叉合击' : parts.length > 1 ? '两路重叠' : parts.length ? '单人进攻' : '调整站位'
    );
    for (const [a, b] of areas) rect(a, 232, b - a, 43, '#ff78896b', 4, red);
    if (both) rect(320 - windowSize() / 2, 171, windowSize(), 104, '#5ce8ba30', 6, green, 2);
    for (let i = 0; i < 2; i++) {
      const v = parts.includes(i) || both,
        u = i ? 555 : 85;
      titan(u, 275 - (v ? 0 : 36), colors[i + 1], 1.35);
      if (!v) block(u - 54, 238, 108, 18, colors[i + 1]);
      if (v)
        arrow(
          u,
          218,
          both ? 320 + ((i ? 1 : -1) * windowSize()) / 2 : i ? 215 : 430,
          243,
          colors[i + 1],
          6
        );
    }
    hero(x, 275, risk ? red : green, 1.1);
    if (both) pill('安全区', 320, 138, green);
    for (let i = 0; i < 2; i++) {
      const y = 314 + i * 40;
      txt(i ? '乙' : '甲', 45, y + 9, colors[i + 1]);
      rect(82, y, 518, 19, '#283d57', 4);
      schedule().forEach(([a, b, k]) => {
        if (i === k || k === 2)
          rect(82 + (a / 6) * 518, y, ((b - a) / 6) * 518, 19, k === 2 ? gold : colors[i + 1], 4);
      });
    }
    line(82 + (time / 6) * 518, 301, 82 + (time / 6) * 518, 387, white, 3);
    const danger =
      sum(
        seq(600, (j) => {
          const p = active(j / 100);
          return Number(p.includes(0) && p.includes(1));
        })
      ) / 100;
    metrics(
      '普通招式重叠',
      danger.toFixed(2) + ' 秒',
      '不含特意安排的合击',
      '当前位置',
      risk ? '在攻击内' : '安全',
      '横坐标 ' + round(x)
    );
    say(
      both
        ? '金色时间段是双人合击。中央留出 ' + windowSize() + ' 像素，角色宽 26 像素。'
        : '上方可拖动角色，下方可拖动时间线。红色范围接触到角色就算命中。'
    );
  });
});
