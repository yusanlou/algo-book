// 242 · 精度放大镜
BookLab(242, (lab) => {
  const {
    blue,
    gold,
    white,
    abs,
    max,
    floor,
    clamp,
    seq,
    rect,
    disk,
    line,
    txt,
    head,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  const modeFP = mode(['全 32 位', '全部半精度', '坐标保留 32 位'], 1),
    base = range('世界坐标', 0, 32000, 8192, 256),
    step = range('采样点间距', 0.125, 4, 0.5, 0.125, ' 米'),
    boost = range('颜色误差放大', 100, 4000, 1600, 100, ' 倍');
  function half(v) {
    if (!v) return v;
    const sign = Math.sign(v),
      x = abs(v),
      gap = 2 ** max(-24, floor(Math.log2(x)) - 10),
      a = x / gap,
      q = floor(a),
      f = a - q;
    return sign * (q + Number(f > 0.5 || (f === 0.5 && q % 2))) * gap;
  }
  draw(() => {
    const pos = modeFP() === 1 ? half : Math.fround,
      shade = modeFP() ? half : Math.fround;
    const pts = seq(21, (i) => pos(base() + step() * i) - pos(base())),
      errors = pts.map((x, i) => abs(x - i * step()));
    head('微小位移', '蓝色为理想位置，金色为取整后');
    const dx = 535 / max(20 * step(), ...pts);
    seq(21, (i) => {
      const x = 50 + i * step() * dx,
        u = 50 + pts[i] * dx;
      line(x, 99, u, 188, '#657b93', 1.5);
      disk(x, 99, 5, blue);
      disk(u, 188, 6, gold);
    });
    txt('颜色渐变', 36, 236, white, 17, 'left');
    txt('放大后的绝对误差', 36, 317, white, 17, 'left');
    let err = 0;
    seq(280, (i) => {
      const f = (i + 0.17) / 280,
        d = shade(f),
        e = abs(f - d);
      err = max(e, err);
      rect(38 + 2 * i, 257, 2, 36, 'hsl(202,80%,' + (15 + 70 * d) + '%)');
      rect(38 + 2 * i, 338, 2, 32, 'hsl(354,87%,' + (8 + 53 * clamp(e * boost())) + '%)');
    });
    const bits = [192, 96, 128][modeFP()];
    metrics(
      '可区分位置',
      new Set(pts).size + ' / 21',
      '最大偏差 ' + max(...errors).toFixed(3) + ' 米',
      '六个标量',
      bits + ' 位',
      '2 坐标 + 4 颜色'
    );
    say(
      '颜色最大误差 ' +
        err.toFixed(6) +
        '。' +
        (new Set(pts).size < 21
          ? '有多个点落在了同一位置。保留坐标精度可以把它们分开。'
          : '所有位置仍能区分，试试换精度或把坐标拉远。')
    );
  });
});
