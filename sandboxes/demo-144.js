// 144 · 解开配送路线
BookLab(144, (lab) => {
  const {
    gold,
    white,
    dark,
    colors,
    round,
    clamp,
    seq,
    sum,
    rand,
    dist,
    nearest,
    disk,
    path,
    txt,
    head,
    grid,
    act,
    mode,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let pts = [
      [315, 216],
      [98, 86],
      [490, 331],
      [555, 112],
      [145, 291],
      [240, 101],
      [396, 311],
      [80, 206],
      [547, 230],
      [255, 348],
      [424, 84],
    ],
    routes,
    base,
    held,
    steps;
  const fleet = mode(['一辆车', '两辆车'], 0, init);
  function length(r) {
    return sum(r.slice(1).map((b, i) => dist(pts[r[i]], pts[b])));
  }
  function cost() {
    return sum(routes.map(length));
  }
  function init() {
    routes = seq(fleet() + 1, (k) => [
      0,
      ...seq(10, (i) => i + 1).filter((i) => !fleet() || Number(pts[i][0] > pts[0][0]) === k),
      0,
    ]);
    base = cost();
    steps = 0;
  }
  init();
  function best() {
    let gain = 0.001,
      move = null;
    routes.forEach((r, k) => {
      for (let i = 1; i < r.length - 2; i++)
        for (let j = i + 1; j < r.length - 1; j++) {
          const nr = [...r.slice(0, i), ...r.slice(i, j + 1).reverse(), ...r.slice(j + 1)],
            g = length(r) - length(nr);
          if (g > gain) {
            gain = g;
            move = { k, nr, g, i, j };
          }
        }
    });
    return move;
  }
  function next() {
    const b = best();
    if (!b) return false;
    routes[b.k] = b.nr;
    steps++;
    return true;
  }
  act('优化一步', next, 'btn-action');
  act('优化到底', () => {
    while (next()) {}
  });
  act('换一批站点', () => {
    const sites = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      let p;
      for (let j = 0; j < 64; j++) {
        p = [43 + rand() * 554, 82 + rand() * 275];
        if (nearest(sites, ...p, 56) === -1) break;
      }
      sites.push(p);
    }
    pts = sites;
    init();
  });
  touch((x, y, first) => {
    if (first) held = nearest(pts, x, y, 37);
    if (held >= 0) {
      pts[held] = [clamp(x, 24, 616), clamp(y, 71, 370)];
      init();
    }
  }, true);
  draw(() => {
    grid();
    head('配送单 · ' + steps + ' 次改接', '虚线为下一步');
    routes.forEach((r, k) =>
      path(
        r.map((i) => pts[i]),
        colors[k],
        3
      )
    );
    const b = best();
    if (b) for (const i of [b.i - 1, b.j]) path([pts[b.nr[i]], pts[b.nr[i + 1]]], white, 3, [6, 6]);
    pts.forEach(([x, y], i) => {
      disk(x, y, i ? 15 : 20, i ? dark : gold, i ? white : gold, 2);
      txt(i || '仓', x, y, i ? white : dark, 16);
    });
    metrics(
      '当前总里程',
      round(cost()) + ' 米',
      '原路 ' + round(base) + ' 米',
      '已缩短',
      ((1 - cost() / base) * 100 || 0).toFixed(1) + '%',
      routes.map((r) => r.length - 2 + ' 单').join(' / ')
    );
    say(
      b
        ? '把虚线两端接上，下一步可再省 ' + b.g.toFixed(1) + ' 米。'
        : '每条线路都试过了，单次反转已经不能再缩短路程。'
    );
  });
});
