// 323 · 又能打又能扛的装备有多少
BookLab(323, (lab) => {
  const {
    head,
    range,
    act,
    draw,
    metrics,
    say,
    seq,
    rand,
    rect,
    line,
    disk,
    txt,
    green,
    blue,
    gold,
    grid,
    sin,
    cos,
    tau,
    sqrt,
    clamp,
    floor,
    sum,
  } = lab;
  const N = 2000;
  const rho = range('攻防相关系数', -1, 1, 0.7, 0.05, '');
  let sample;
  function roll() {
    sample = seq(N, () => {
      const r = sqrt(-2 * Math.log(1 - rand())),
        t = tau * rand();
      return [r * cos(t), r * sin(t)];
    });
  }
  roll();
  act('正相关', () => rho.set(0.85));
  act('独立', () => rho.set(0));
  act('负相关', () => rho.set(-0.85));
  act('换一批装备', roll);
  const threshold = (a) => a.slice().sort((a, b) => b - a)[N / 10 - 1];
  const norm = (z) => clamp((z + 3.5) / 7);
  draw(() => {
    const r = rho(),
      t = sqrt(1 - r * r),
      A = sample.map((p) => p[0]),
      B = sample.map(([a, z]) => a * r + z * t);
    const ax = threshold(A),
      by = threshold(B);
    const X = (z) => 58 + 285 * norm(z),
      Y = (z) => 354 - 285 * norm(z);
    head('同一批 2,000 件装备', '虚线划出各项前 10%');
    rect(58, 69, 285, 285, '#0c1c30', 4);
    grid(58, 69, 285, 285, 47.5);
    rect(X(ax), 69, 343 - X(ax), Y(by) - 69, '#ffce7128');
    let hit = 0;
    for (let i = 0; i < N; i++) {
      if (A[i] >= ax && B[i] >= by) {
        hit++;
        continue;
      }
      disk(X(A[i]), Y(B[i]), 1.55, '#71cfff80');
    }
    for (let i = 0; i < N; i++) if (A[i] >= ax && B[i] >= by) disk(X(A[i]), Y(B[i]), 2, gold);
    line(X(ax), 69, X(ax), 354, gold, 1.4, [5, 4]);
    line(58, Y(by), 343, Y(by), gold, 1.4, [5, 4]);
    txt('防', 28, 190, green, 17);
    txt('御', 28, 212, green, 17);
    txt('攻击  →', 202, 378, blue, 16);
    for (const [j, v, name, c] of [
      [0, A, '攻击', blue],
      [1, B, '防御', green],
    ]) {
      const bins = seq(24, () => 0),
        y = 201 + j * 160;
      for (const z of v) bins[clamp(floor(norm(z) * 24), 0, 23)]++;
      rect(368, y - 135, 249, 149, '#142d46', 11);
      txt(name + '  均值 ' + (50 + (10 * sum(v)) / N).toFixed(2), 492, y - 112, c, 16);
      bins.forEach((n, i) => {
        const h = (87 * n) / 300;
        rect(383 + i * 9.2, y - h, 7.8, h, c, 1);
      });
      line(382, y, 604, y, '#45647c', 1);
    }
    metrics(
      '攻防均进前 10%',
      hit + ' 件',
      '占 ' + ((hit * 100) / N).toFixed(2) + '%',
      '独立时理论均值',
      N * 0.01 + ' 件',
      '每项各选 ' + N / 10 + ' 件'
    );
    say(
      r === 1
        ? '两项排序完全相同。'
        : r === -1
          ? '两项排序完全相反，不会同时入选。'
          : '两项的理论分布不变。正相关越强，高攻击和高防御就越容易出现在同一件装备上。'
    );
  });
});
