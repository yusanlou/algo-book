// 230 · 拆掉一段再修路
BookLab(230, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    dark,
    min,
    max,
    floor,
    round,
    seq,
    sum,
    rand,
    dist,
    disk,
    path,
    txt,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let cities, route, best, tabu, steps, weights, msg, removed;
  const method = mode(['相邻贪心', '禁忌搜索', '拆除重建'], 0, () => {
      msg = '已切换方法，保留当前路线。';
      tabu = [];
    }),
    tenure = range('禁忌期限', 1, 12, 5, 1, ' 轮'),
    portion = range('拆除站数', 2, 8, 4, 1, ' 站');
  const edge = (a, b) => dist(cities[a], cities[b]),
    cost = (r) => sum(r.map((v, i) => edge(v, r[(i + 1) % r.length])));
  function init() {
    cities = seq(18, (i) => [
      65 + 102 * (i % 6) + rand() * 28,
      86 + floor(i / 6) * 114 + rand() * 30,
    ]);
    route = [0];
    let left = seq(17, (i) => i + 1);
    while (left.length) {
      left.sort((a, b) => edge(route.at(-1), a) - edge(route.at(-1), b));
      route.push(left.shift());
    }
    best = route.slice();
    tabu = [];
    steps = 0;
    weights = [1, 1];
    removed = [];
    msg = '从最近邻路线开始。';
  }
  function step() {
    ++steps;
    removed = [];
    if (method() === 2) {
      const type = rand() * sum(weights) < weights[0] ? 0 : 1,
        r = route.slice();
      while (removed.length < portion()) {
        let j = 1 + floor(rand() * (r.length - 1));
        if (type) {
          const saving = (i) =>
            edge(r[i - 1], r[i]) +
            edge(r[i], r[(i + 1) % r.length]) -
            edge(r[i - 1], r[(i + 1) % r.length]);
          j = seq(r.length - 1, (i) => i + 1).sort((a, b) => saving(b) - saving(a))[0];
        }
        removed.push(r.splice(j, 1)[0]);
      }
      for (const v of removed) {
        const extra = (i) =>
          edge(r[i], v) + edge(v, r[(i + 1) % r.length]) - edge(r[i], r[(i + 1) % r.length]);
        const j = seq(r.length).sort((a, b) => extra(a) - extra(b))[0];
        r.splice(j + 1, 0, v);
      }
      weights[type] = 0.85 * weights[type] + (cost(r) < cost(best) - 0.01 ? 1.5 : 0.15);
      route = r;
      msg = (type ? '先拆绕远最多的站。' : '随机抽取一组站。') + '金圈标出重新插入的站点。';
    } else {
      const moves = [];
      for (let i = 1; i < route.length - 1; i++) {
        const r = route.slice(),
          key = min(r[i], r[i + 1]) * 100 + max(r[i], r[i + 1]);
        [r[i], r[i + 1]] = [r[i + 1], r[i]];
        if (method() && tabu.includes(key) && cost(r) >= cost(best)) continue;
        moves.push({ r, key, c: cost(r) });
      }
      const next = moves.sort((a, b) => a.c - b.c)[0];
      if (!next || (!method() && next.c >= cost(route) - 1e-6)) {
        msg = '相邻交换已无改进，换个搜索方法。';
        return;
      }
      route = next.r;
      tabu.push(next.key);
      tabu = tabu.slice(-tenure());
      msg = method() ? '刚换过的两站暂时不能换回，除非能刷新历史纪录。' : '只接受缩短路线的交换。';
    }
    if (cost(route) < cost(best)) best = route.slice();
  }
  init();
  act('试一轮', step);
  act('试二十轮', () => seq(20, step), 'btn-action');
  act('换地图', init);
  touch(step);
  draw(() => {
    head('第 ' + steps + ' 轮', '绿色当前 · 白虚线历史最短');
    grid();
    path(
      [...best, best[0]].map((i) => cities[i]),
      white,
      2,
      [6, 4]
    );
    path(
      [...route, 0].map((i) => cities[i]),
      green,
      3
    );
    cities.forEach(([x, y], i) => {
      disk(x, y, 13, dark, removed.includes(i) ? gold : blue, removed.includes(i) ? 4 : 2);
      txt(i || '仓', x, y, white, 14);
    });
    metrics(
      '当前路线',
      round(cost(route)) + ' 米',
      method() === 2
        ? '两种拆法权重 ' + weights.map((x) => x.toFixed(1)).join(' / ')
        : '禁忌记录 ' + (method() ? tabu.length : 0),
      '历史最短',
      round(cost(best)) + ' 米',
      '共 18 个站点'
    );
    say(msg);
  });
});
