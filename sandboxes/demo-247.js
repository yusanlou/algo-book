// 247 · 图形与计算两条队列
BookLab(247, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    min,
    max,
    ceil,
    clamp,
    rect,
    line,
    txt,
    head,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const asyncMode = mode(['顺序执行', '异步计算'], 1),
    dep = mode(['粒子可先算', '粒子等阴影']),
    particle = range('粒子用时', 1, 18, 6, 1, ' ms'),
    shadow = range('阴影用时', 1, 12, 5, 1, ' ms'),
    over = range('并行同步成本', 0, 5, 1, 0.5, ' ms');
  let cursor = 4;
  touch((x) => (cursor = clamp((x - 108) / 486)), true);
  draw(() => {
    const g = shadow() + 6,
      start = asyncMode() ? (dep() ? shadow() : 0) : g,
      end = start + particle(),
      ready = max(g, end),
      sync = asyncMode() ? over() : 0,
      total = ready + sync + 3,
      serial = g + particle() + 3,
      m = max(serial, total),
      unit = 486 / m;
    const x = (t) => 108 + unit * t;
    head('GPU 队列时间线', '横轴为毫秒');
    for (let i = 0; i <= m; i += ceil(m / 9)) {
      line(x(i), 88, x(i), 350, '#2e4861', 1);
      txt(i, x(i), 72, muted, 15);
    }
    function task(y, t, d, title, c) {
      if (!d) return;
      rect(x(t), y, unit * d - 1, 57, c, 6);
      txt(title, x(t + d / 2), y + 29, dark, 16, 'center', max(9, d * unit - 4));
    }
    ['图形', '计算', '同步'].forEach((n, i) => txt(n, 51, 131 + i * 87, muted, 17));
    task(102, 0, shadow(), '阴影', blue);
    task(102, shadow(), 6, '几何', '#9cdbff');
    task(189, start, particle(), '粒子', gold);
    task(276, ready, sync, '等', red);
    task(102, ready + sync, 3, '合成', green);
    line(x(ready), 91, x(ready), 337, green, 2, [5, 6]);
    const at = cursor <= 1 ? cursor * m : cursor;
    line(x(at), 92, x(at), 348, white, 2);
    txt(
      at.toFixed(1) +
        ' ms　' +
        (at < g
          ? '图形绘制中'
          : at < ready + sync
            ? '图形等待'
            : at < total
              ? '正在合成'
              : '已完成') +
        (at >= start && at < end ? ' · 粒子计算中' : ''),
      320,
      372,
      white,
      17
    );
    metrics(
      '总耗时',
      total + ' ms',
      '串行 ' + serial + ' ms',
      '两路重叠',
      max(0, min(g, end) - start) + ' ms',
      '节省 ' + (serial - total) + ' ms'
    );
    say(
      '绿色虚线表示两路都已完成。' +
        (total >= serial ? '重叠时间不足以抵消额外开销。' : '拖动白线可查这一刻哪些任务正在运行。')
    );
  });
});
