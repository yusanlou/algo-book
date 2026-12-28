// 317 · 明早该烤多少面包
BookLab(317, (lab) => {
  const {
    head,
    rect,
    line,
    disk,
    txt,
    path,
    bar,
    green,
    gold,
    blue,
    white,
    muted,
    red,
    range,
    act,
    draw,
    metrics,
    say,
    seq,
    sum,
    min,
    max,
    round,
    clamp,
    touch,
  } = lab;
  const stock = range('今天烤多少', 0, 50, 22, 1, ' 个'),
    salvage = range('隔夜回收价', 0, 4, 1, 0.5, ' 元'),
    ds = [8, 17, 28, 43].map((n, i) =>
      range('客流 ' + ['甲', '乙', '丙', '丁'][i], 1, 50, n, 1, ' 人')
    );
  function profit(n, d) {
    return min(n, d) * 8 + max(0, n - d) * salvage() - n * 4;
  }
  const curve = () => seq(51, (n) => sum(ds.map((d) => profit(n, d()))) / 4);
  const X = (n) => 49 + 11 * n;
  act('选最少的最优备货量', () => {
    const c = curve();
    stock.set(c.indexOf(max(...c)));
  });
  touch((x, y) => {
    if (y > 192) stock.set(clamp(round((x - 49) / 11), 0, 50));
  }, true);
  draw(() => {
    const c = curve(),
      n = stock(),
      top = max(...c),
      bot = min(...c),
      a = c.indexOf(top),
      b = c.lastIndexOf(top);
    const Y = (v) => 344 - (122 * (v - bot)) / max(1, top - bot);
    head('面包铺  ·  四种客流等可能', '成本 4 元  /  售价 8 元');
    ds.forEach((d, i) => {
      const x = 21 + i * 152,
        p = profit(n, d());
      rect(x, 63, 141, 119, '#18334d', 10);
      txt(d() + ' 位顾客', x + 70, 85, white, 17);
      bar(x + 13, 105, 115, 8, min(d(), n) / max(d(), n, 1), blue);
      txt(n >= d() ? '剩 ' + (n - d()) + ' 个' : '缺 ' + (d() - n) + ' 个', x + 70, 132, muted, 15);
      txt((p > 0 ? '+' : '') + p + ' 元', x + 70, 160, p >= 0 ? green : red, 18);
    });
    txt('期望利润', 24, 201, muted, 15, 'left');
    txt('拖动竖线选烤制量', 613, 201, muted, 15, 'right');
    line(49, Y(0), 599, Y(0), '#57718a', 1.5, [4, 5]);
    txt('0', 28, Y(0), muted, 14);
    for (let i = 0; i <= 50; i += 10) {
      line(X(i), 221, X(i), 347, '#263d57', 1);
      txt(i + ' 个', X(i), 374, muted, 15);
    }
    path(
      c.map((v, i) => [X(i), Y(v)]),
      green,
      3
    );
    line(X(a), Y(top), X(b), Y(top), gold, 7);
    disk(X(a), Y(top), 6, gold);
    line(X(n), 215, X(n), 349, blue, 2);
    disk(X(n), Y(c[n]), 7, blue, white, 2);
    metrics(
      '平均日利润',
      c[n].toFixed(2) + ' 元',
      '今天烤 ' + n + ' 个',
      '最优备货',
      (a === b ? a : a + '～' + b) + ' 个',
      '预计 ' + top.toFixed(2) + ' 元'
    );
    say(
      top === c[n]
        ? '这一档已经达到最高平均利润。看看哪种客流会让面包剩下最多。'
        : '换到金色位置，平均每天可以多赚 ' + (top - c[n]).toFixed(2) + ' 元。'
    );
  });
});
