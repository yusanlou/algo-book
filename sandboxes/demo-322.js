// 322 · 同样开局，八座镇子走向何方
BookLab(322, (lab) => {
  const {
    head,
    range,
    act,
    draw,
    animate,
    stop,
    metrics,
    say,
    seq,
    rand,
    rect,
    txt,
    line,
    sum,
    blue,
    gold,
    white,
    muted,
    min,
    max,
    floor,
  } = lab;
  let t = 10,
    at = -1,
    color = 0;
  const draws = seq(8, () => seq(400, () => rand())),
    pct = (v) => (100 * v).toFixed(1) + '%';
  const progress = range('摸球次数', 0, 400, 10, 1, ' 次', (n) => {
    stop();
    t = n;
  });
  function add(which) {
    stop();
    at = progress();
    color = which;
  }
  act('各添一颗金球', () => add(1), 'btn-action');
  act('各添一颗蓝球', () => add(0));
  act('撤销干预', () => {
    at = -1;
  });
  act('换一批城镇', () => {
    stop();
    for (const r of draws) for (let i = 0; i < 400; i++) r[i] = rand();
  });
  animate(
    (dt) => {
      if (t >= 400) t = 0;
      t = min(400, t + dt * (t < 24 ? 5 : 50));
      progress.set(floor(t), false);
      if (t >= 400) stop();
    },
    false,
    null,
    false
  );
  function run(u, change) {
    let g = 1,
      n = 2;
    for (let i = 0; i <= progress(); i++) {
      if (change && i === at) {
        g += color;
        n++;
      }
      if (i === progress()) break;
      if (u[i] < g / n) g++;
      n++;
    }
    return g / n;
  }
  draw(() => {
    const original = draws.map((u) => run(u, false)),
      values = draws.map((u) => run(u, true));
    head(
      '每镇一金一蓝起步',
      at < 0 ? '尚未干预' : '第 ' + at + ' 次后加一颗' + (color ? '金' : '蓝') + '球'
    );
    txt('镇子', 48, 75, muted, 15);
    txt('金球占比', 161, 75, gold, 15);
    txt('白线为未干预', 328, 75, white, 15);
    txt('蓝球占比', 459, 75, blue, 15);
    txt('金球', 576, 75, gold, 15);
    for (let i = 0; i < 8; i++) {
      const y = 108 + i * 36,
        v = values[i],
        x = 90 + 420 * original[i];
      txt('镇 ' + (i + 1), 47, y, muted, 16);
      rect(90, y - 10, 420, 20, blue, 7);
      rect(90, y - 10, 420 * v, 20, gold, 6);
      line(x, y - 13, x, y + 13, '#0d2136', 5);
      line(x, y - 13, x, y + 13, white, 2);
      txt(pct(v), 577, y, gold, 16);
    }
    const mean = sum(values) / 8,
      diff = mean - sum(original) / 8;
    metrics(
      '八镇平均金球',
      pct(mean),
      '比未干预 ' + (diff > 0 ? '+' : '') + (100 * diff).toFixed(1) + ' 个百分点',
      '最高和最低',
      (100 * (max(...values) - min(...values))).toFixed(1) + ' 个百分点',
      '金球占比之差'
    );
    say(
      at < 0
        ? '比较各镇的金球比例。现在给所有镇添同一种球，看看白线和分界线会离多远。'
        : at > progress()
          ? '还没走到干预时刻。'
          : '白线和金色末端之差，就是添一颗球给每座镇子带来的变化。'
    );
  });
});
