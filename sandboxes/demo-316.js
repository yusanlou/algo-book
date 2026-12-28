// 316 · 多开一条近路，大家反而更慢？
BookLab(316, (lab) => {
  const {
    head,
    disk,
    line,
    arrow,
    txt,
    pill,
    green,
    blue,
    gold,
    muted,
    white,
    mode,
    range,
    act,
    animate,
    play,
    stop,
    draw,
    metrics,
    say,
    floor,
    sum,
  } = lab;
  let flow,
    delay = 0,
    rounds = 0;
  const open = mode(['关闭捷径', '打开捷径'], 1, reset, '道路'),
    planner = mode(['各自选路', '统一调度'], 0, reset, '决策方式'),
    count = range('出行车辆', 20, 60, 40, 1, ' 辆', reset),
    cost = range('金路固定耗时', 25, 60, 45, 1, ' 分', reset);
  function times([a, b, c]) {
    return [a + c + cost(), b + c + cost(), a + b + 2 * c];
  }
  function total(f) {
    const t = times(f);
    return sum(f.map((v, i) => v * t[i]));
  }
  function optimal() {
    let best = [count(), 0, 0],
      value = total(best);
    for (let a = 0; a <= count(); a++) {
      for (let c = 0; c <= (open() ? count() - a : 0); c++) {
        const m = [a, count() - a - c, c],
          v = total(m);
        if (v < value) {
          best = m;
          value = v;
        }
      }
    }
    return best;
  }
  function next() {
    let best = null,
      gain = 0;
    for (let i = 0; i < 3; i++)
      if (flow[i]) {
        for (let j = 0; j < (open() ? 3 : 2); j++)
          if (i !== j) {
            const m = flow.slice();
            m[i]--;
            m[j]++;
            const saved = times(flow)[i] - times(m)[j];
            if (saved > gain) {
              best = m;
              gain = saved;
            }
          }
      }
    return best;
  }
  function reset() {
    stop();
    rounds = delay = 0;
    const a = floor(count() / 2);
    flow = planner() ? optimal() : [a, count() - a, 0];
    if (!planner() && next()) play();
  }
  function move() {
    const f = next();
    if (f) {
      flow = f;
      rounds++;
    }
    if (!next()) stop();
  }
  act('重新出发', reset, 'btn-action');
  const one = act('一人改道', () => {
    if (!planner()) {
      stop();
      move();
    }
  });
  animate(
    (dt) => {
      delay += dt;
      if (delay >= 0.12) {
        delay = 0;
        move();
      }
    },
    false,
    () => !planner() && !!next(),
    false
  );
  reset();
  draw(() => {
    const [a, b, c] = flow,
      n = count(),
      v = total(flow) / n,
      opt = total(optimal()) / n,
      no = (floor(n / 2) ** 2 + (n - floor(n / 2)) ** 2) / n + cost();
    const A = [63, 195],
      B = [320, 86],
      C = [320, 305],
      D = [577, 195];
    one.disabled = planner() || !next();
    head(
      planner() ? '按总通勤时间分配车辆' : '车辆各走自己的最快路',
      planner() ? '已统一调度' : next() ? '第 ' + rounds + ' 次改道' : '已稳定  ·  无人能单独省时'
    );
    function road(p, q, load, t, color, x, y) {
      line(...p, ...q, color + '50', 8 + load * 0.19);
      arrow(...p, p[0] + 0.68 * (q[0] - p[0]), p[1] + 0.68 * (q[1] - p[1]), color, 3);
      pill(load + ' 辆 · ' + t + ' 分', x, y, color, 141);
    }
    road(A, B, a + c, a + c, blue, 163, 113);
    road(B, D, a, cost(), gold, 477, 113);
    road(A, C, b, cost(), gold, 163, 277);
    road(C, D, b + c, b + c, blue, 477, 277);
    if (open()) road(B, C, c, 0, green, 320, 175);
    else {
      line(...B, ...C, muted, 2, [5, 7]);
      pill('封路', 320, 177, muted, 84);
    }
    [A, B, C, D].forEach(([x, y], i) => {
      disk(x, y, 23, '#17304a', white, 1.5);
      txt(['起', '甲', '乙', '终'][i], x, y, white, 18);
    });
    txt('上路 ' + a + ' 辆        捷径 ' + c + ' 辆        下路 ' + b + ' 辆', 320, 355, white, 17);
    txt('不开捷径时平均 ' + no.toFixed(1) + ' 分钟', 320, 382, muted, 15);
    metrics(
      '当前平均',
      v.toFixed(1) + ' 分',
      '比封路时 ' + (v - no > 0 ? '+' : '') + (v - no).toFixed(1) + ' 分',
      '统一调度最短',
      opt.toFixed(1) + ' 分',
      '同样 ' + n + ' 辆车'
    );
    say(
      planner()
        ? '统一调度要让所有人合起来花的时间最少。'
        : next()
          ? '还有司机换路就能省时，换完后路上的车数也会改变。'
          : v > no
            ? '没人愿意单独绕行，但关掉捷径后反而更快。'
            : '当前没有人单独换路能更快。试试 40 辆车、金路 45 分。'
    );
  });
});
