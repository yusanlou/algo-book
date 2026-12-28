// 227 · 一天只能试一锅
BookLab(227, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    muted,
    dark,
    sin,
    cos,
    sqrt,
    max,
    round,
    exp,
    clamp,
    seq,
    sum,
    disk,
    path,
    poly,
    line,
    txt,
    head,
    grid,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let samples = [5, 48, 90],
    reveal = false;
  const explore = range('探索权重', 0, 4, 1.7, 0.1),
    length = range('相似配方的影响距离', 3, 30, 12, 1, ' 格');
  const f = (x) =>
    21 +
    51 * exp(-((x - 26) ** 2) / 116) +
    70 * exp(-((x - 73) ** 2) / 42) +
    7 * cos(x * 0.4) +
    6 * sin(x * 0.18);
  function fit() {
    const n = samples.length,
      k = (x, y) => exp(-0.5 * ((x - y) / length()) ** 2),
      L = seq(n, () => Array(n).fill(0));
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) {
        let u = k(samples[i], samples[j]) + (i === j ? 0.0001 : 0);
        for (let h = 0; h < j; h++) u -= L[i][h] * L[j][h];
        L[i][j] = i === j ? sqrt(max(u, 1e-10)) : u / L[j][j];
      }
    function triangular(v) {
      const a = [];
      for (let i = 0; i < n; i++) {
        let y = v[i];
        for (let j = 0; j < i; j++) y -= L[i][j] * a[j];
        a.push(y / L[i][i]);
      }
      return a;
    }
    const y = triangular(samples.map((x) => f(x) - 40));
    return seq(101, (x) => {
      const a = triangular(samples.map((t) => k(x, t))),
        mu = 40 + sum(a.map((v, i) => v * y[i])),
        sd = 30 * sqrt(max(0, 1 - sum(a.map((v) => v * v))));
      return { x, mu, sd, score: mu + explore() * sd };
    });
  }
  function next(data) {
    return data.filter((p) => !samples.includes(p.x)).sort((a, b) => b.score - a.score)[0];
  }
  act(
    '试推荐点',
    () => {
      const p = next(fit());
      if (p) samples.push(p.x);
    },
    'btn-action'
  );
  act('显示或隐藏真值', () => (reveal = !reveal));
  act('只留初始三锅', () => (samples = [5, 48, 90]));
  touch((x) => {
    const p = clamp(round((x - 45) / 5.6), 0, 100);
    if (!samples.includes(p)) samples.push(p);
  });
  draw(() => {
    const data = fit(),
      q = next(data),
      pt = (x, v) => [45 + x * 5.6, 344 - clamp(v, 0, 100) * 2.58];
    head('一维配方实验', '蓝线为预测 · 金点为实测');
    grid(45, 86, 560, 258, 56);
    poly(
      [
        ...data.map((p) => pt(p.x, p.mu + p.sd)),
        ...data
          .slice()
          .reverse()
          .map((p) => pt(p.x, p.mu - p.sd)),
      ],
      '#69c8ff35'
    );
    path(
      data.map((p) => pt(p.x, p.mu)),
      blue,
      3
    );
    if (reveal)
      path(
        data.map((p) => pt(p.x, f(p.x))),
        green,
        3,
        [5, 5]
      );
    samples.forEach((x) => disk(...pt(x, f(x)), 6, gold, dark, 1.5));
    if (q) {
      line(...pt(q.x, 0), ...pt(q.x, 100), red, 2, [4, 5]);
      txt(q.x, pt(q.x, 0)[0], 69, red);
    }
    seq(6, (i) => txt(i * 20, 45 + i * 112, 366, muted, 16));
    const best = samples.slice().sort((a, b) => f(b) - f(a))[0];
    metrics(
      '最好得分',
      f(best).toFixed(1),
      '配方 ' + best + ' · 共 ' + samples.length + ' 锅',
      '下一锅',
      q?.x ?? '已试完',
      q ? '预测 ' + q.mu.toFixed(1) + ' ± ' + q.sd.toFixed(1) : '101 种配方'
    );
    say(
      '红线是下一次推荐的位置。' +
        (reveal ? '绿虚线揭开了真实得分，推荐计算依旧只看实测点。' : '蓝带越宽，预测越不确定。')
    );
  });
});
