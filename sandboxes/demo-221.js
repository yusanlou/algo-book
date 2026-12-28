// 221 · 工坊的利润角点
BookLab(221, (lab) => {
  const {
    ctx,
    green,
    blue,
    gold,
    purple,
    white,
    muted,
    min,
    seq,
    rect,
    disk,
    path,
    poly,
    txt,
    head,
    pill,
    grid,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let table, basic, route;
  const iron = range('铁矿上限', 4, 18, 12, 1, ' 份', init),
    power = range('电力上限', 4, 18, 15, 1, ' 份', init),
    price = range('甲货单件利润', 1, 12, 5, 1, ' 元', init);
  function init() {
    table = [
      [2, 1, 1, 0, iron()],
      [1, 2, 0, 1, power()],
      [-price(), -4, 0, 0, 0],
    ];
    basic = [2, 3];
    route = [[0, 0]];
  }
  function enter() {
    return table[2].slice(0, 4).findIndex((v) => v < -1e-8);
  }
  function step() {
    const c = enter();
    if (c < 0) return;
    const rows = [0, 1]
      .filter((i) => table[i][c] > 1e-8)
      .sort((i, j) => table[i][4] / table[i][c] - table[j][4] / table[j][c]);
    const r = rows[0],
      pivot = table[r][c];
    table[r] = table[r].map((v) => v / pivot);
    for (const i of [0, 1, 2])
      if (i !== r) table[i] = table[i].map((v, j) => v - table[i][c] * table[r][j]);
    basic[r] = c;
    route.push([0, 1].map((i) => (basic.includes(i) ? table[basic.indexOf(i)][4] : 0)));
  }
  init();
  act('沿边走一步', step);
  act(
    '求最优',
    () => {
      while (enter() >= 0) step();
    },
    'btn-action'
  );
  act('回原点', init);
  touch(step);
  draw(() => {
    const I = iron(),
      E = power(),
      u = (2 * I - E) / 3,
      v = (2 * E - I) / 3;
    const point = ([x, y]) => [64 + 31 * x, 351 - 31 * y],
      verts = [[0, 0], [min(I / 2, E), 0], ...(u > 0 && v > 0 ? [[u, v]] : []), [0, min(I, E / 2)]];
    head('甲货 × ' + price() + ' 元　乙货 × 4 元', '绿色区域内可生产');
    grid(64, 72, 279, 279, 31);
    poly(verts.map(point), '#5ce8ba30', green, 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(64, 72, 279, 279);
    ctx.clip();
    path(
      [
        [0, I],
        [I / 2, 0],
      ].map(point),
      blue,
      3
    );
    path(
      [
        [0, E / 2],
        [E, 0],
      ].map(point),
      purple,
      3
    );
    const profit = table[2][4];
    path(
      [
        [0, profit / 4],
        [profit / price(), 0],
      ].map(point),
      gold,
      2,
      [5, 5]
    );
    ctx.restore();
    path(route.map(point), gold, 5);
    route.forEach((p) => disk(...point(p), 6, gold));
    txt('乙', 40, 78, white);
    txt('甲', 357, 368, white);
    seq(4, (i) => {
      txt(i * 3, 64 + i * 93, 373, muted, 14);
      if (i) txt(i * 3, 42, 351 - i * 93, muted, 14);
    });
    const [x, y] = route.at(-1);
    txt('铁矿　2甲 + 乙 ≤ ' + I, 481, 121, blue, 19);
    txt('电力　甲 + 2乙 ≤ ' + E, 481, 166, purple, 19);
    txt('剩铁 ' + (I - 2 * x - y).toFixed(2) + ' 份', 481, 229, muted);
    txt('剩电 ' + (E - x - 2 * y).toFixed(2) + ' 份', 481, 266, muted);
    pill(enter() < 0 ? '最优点' : '还可提高', 481, 325, gold, 142);
    metrics(
      '当前利润',
      profit.toFixed(2) + ' 元',
      '走了 ' + (route.length - 1) + ' 步',
      '甲 / 乙',
      x.toFixed(1) + ' / ' + y.toFixed(1),
      '单位为件'
    );
    say(
      enter() < 0
        ? '没有能继续增加利润的移动方向。改变单价，最优配比可能落在轴上。'
        : '蓝线是铁矿约束，紫线是电力约束。点画面会沿一条边向利润更高的点移动。'
    );
  });
});
