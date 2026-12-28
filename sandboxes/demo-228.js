// 228 · 粒子群寻找山峰
BookLab(228, (lab) => {
  const {
    ctx,
    gold,
    white,
    dark,
    tau,
    sin,
    cos,
    sqrt,
    hypot,
    max,
    round,
    atan2,
    exp,
    clamp,
    seq,
    sum,
    rand,
    disk,
    line,
    head,
    diamond,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    stop,
    draw,
  } = lab;
  const score = ([x, y]) =>
    sum(
      [
        [155, 158, 75, 87, 68],
        [470, 259, 103, 83, 47],
        [361, 101, 53, 62, 34],
      ].map(
        ([u, v, a, w, h]) => a * exp(-(((x - u) / w) ** 2) - ((y - v + 0.32 * (x - u)) / h) ** 2)
      )
    );
  // 山峰不随迭代变化，底图只绘制一次。
  const terrain = document.createElement('canvas');
  terrain.width = 640;
  terrain.height = 346;
  const surface = terrain.getContext('2d');
  for (let x = 0; x < 640; x += 6)
    for (let y = 0; y < 346; y += 6) {
      const z = score([x + 3, y + 57]);
      surface.fillStyle = 'hsl(' + (213 - z * 1.48) + ',56%,' + (14 + 0.43 * z) + '%)';
      surface.fillRect(x, y, 6, 6);
    }
  const add = (a, b) => a.map((x, i) => x + b[i]),
    mul = (a, s) => a.map((x) => x * s),
    sub = (a, b) => add(a, mul(b, -1)),
    bound = ([x, y]) => [clamp(x, 10, 630), clamp(y, 58, 390)];
  let start = [306, 211],
    all,
    best,
    gen,
    mean,
    C,
    pc,
    ps,
    sigma,
    counter = 0;
  const type = mode(['粒子群 PSO', '协方差 CMA-ES'], 0, init),
    spread = range('初始探索半径', 18, 140, 94, 2, ' px', init);
  const gaussian = () => sqrt(-2 * Math.log(max(1e-9, rand()))) * cos(tau * rand());
  const weights = seq(6, (i) => Math.log(6.5 / (i + 1))),
    w = weights.map((a) => a / sum(weights)),
    mu = 1 / sum(w.map((v) => v * v));
  function init() {
    stop();
    counter = 0;
    gen = 0;
    mean = start.slice();
    sigma = spread();
    C = [1, 0, 1];
    pc = [0, 0];
    ps = [0, 0];
    best = null;
    all = seq(20, () => {
      const p = bound(add(start, mul([gaussian(), gaussian()], sigma)));
      return { p, v: [0, 0], record: p };
    });
    best = all.map((o) => o.p).sort((a, b) => score(b) - score(a))[0];
    if (type()) estimate();
  }
  function eigen() {
    const [a, b, c] = C,
      angle = 0.5 * atan2(2 * b, a - c),
      r = hypot(a - c, 2 * b);
    return [angle, sqrt(max(1e-8, (a + c + r) / 2)), sqrt(max(1e-8, (a + c - r) / 2))];
  }
  function transform([x, y], inv = false) {
    const [a, u, v] = eigen(),
      A = (x * cos(a) + y * sin(a)) * (inv ? 1 / u : u),
      B = (y * cos(a) - x * sin(a)) * (inv ? 1 / v : v);
    return [A * cos(a) - B * sin(a), A * sin(a) + B * cos(a)];
  }
  function estimate() {
    const elite = all
        .map((o) => o.p)
        .sort((a, b) => score(b) - score(a))
        .slice(0, 6),
      old = mean;
    mean = elite.map((p, i) => mul(p, w[i])).reduce(add);
    const shift = mul(sub(mean, old), 1 / sigma),
      cs = 0.43,
      cc = 0.53,
      c1 = 0.12,
      cm = 0.25;
    ps = add(mul(ps, 1 - cs), mul(transform(shift, true), sqrt(cs * (2 - cs) * mu)));
    const norm = hypot(...ps),
      h = norm / sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < 2.65 ? 1 : 0;
    pc = add(mul(pc, 1 - cc), mul(shift, h * sqrt(cc * (2 - cc) * mu)));
    const outer = ([x, y]) => [x * x, x * y, y * y],
      cov = elite.map((p, i) => mul(outer(mul(sub(p, old), 1 / sigma)), w[i])).reduce(add);
    C = add(
      mul(C, 1 - c1 - cm + (1 - h) * c1 * cc * (2 - cc)),
      add(mul(outer(pc), c1), mul(cov, cm))
    );
    sigma = clamp(sigma * exp((cs / 1.6) * (norm / 1.253 - 1)), 0.5, 200);
  }
  function step() {
    gen++;
    for (let o of all) {
      if (type()) o.p = bound(add(mean, mul(transform([gaussian(), gaussian()]), sigma)));
      else {
        o.v = o.v.map((v, i) =>
          clamp(
            0.69 * v + 1.48 * rand() * (o.record[i] - o.p[i]) + 1.48 * rand() * (best[i] - o.p[i]),
            -88,
            88
          )
        );
        o.p = bound(add(o.p, o.v));
        if (score(o.p) > score(o.record)) o.record = o.p;
      }
      if (score(o.p) > score(best)) best = o.p;
    }
    if (type()) estimate();
  }
  init();
  act('推进一代', () => {
    stop();
    counter = 0;
    step();
  });
  act('推进十代', () => {
    stop();
    counter = 0;
    seq(10, step);
  });
  touch((x, y) => {
    start = bound([x, y]);
    init();
  });
  animate(
    (dt) => {
      counter += dt;
      if (counter < 0.26) return false;
      counter -= 0.26;
      step();
      if (gen >= 150) stop();
    },
    false,
    () => gen < 150,
    false
  );
  draw(() => {
    ctx.drawImage(terrain, 0, 54);
    if (type()) {
      const [a, u, v] = eigen();
      ctx.beginPath();
      ctx.ellipse(...mean, sigma * u, sigma * v, a, 0, tau);
      ctx.strokeStyle = white;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    all.forEach((o) => {
      if (!type()) line(...o.p, ...o.record, '#dbe9ff55');
      disk(...o.p, 4.3, white, dark);
    });
    diamond(...best, 12, gold);
    head('第 ' + gen + ' 代 · 每代 20 次试验', '越亮表示得分越高');
    metrics(
      '当前最高',
      score(best).toFixed(2),
      '位置 ' + best.map(round).join(', '),
      '评估次数',
      (gen + 1) * 20,
      type() ? '前六名参与更新' : '保留个人最好位置'
    );
    say(
      type()
        ? '白色椭圆随优胜样本的分布调整。收得太快，可能就出不了局部山头。'
        : '细线连着粒子与自己的历史最好位置。改变出发点，比较最后靠近哪个山头。'
    );
  });
});
