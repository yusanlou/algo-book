// 149 · 一辆车补三家店
BookLab(149, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    abs,
    min,
    max,
    mix,
    seq,
    dist,
    nearest,
    rect,
    disk,
    path,
    txt,
    head,
    bar,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  const home = [92, 213],
    stores = [
      [304, 110],
      [535, 205],
      [372, 325],
    ],
    names = ['面包店', '钟表铺', '花房'];
  let stock, target, trip, turn, miss, delivered, tick;
  const strategy = mode(['固定巡回', '缺货叫车'], 1, init),
    low = range('目标库存', 4, 14, 9, 1, ' 件'),
    size = range('每车装货', 2, 10, 6, 1, ' 件');
  function init() {
    stock = [6, 1, 8];
    target = -1;
    trip = turn = miss = delivered = tick = 0;
  }
  init();
  function score(i) {
    return max(0, low() - stock[i]) / dist(home, stores[i]);
  }
  function order(i, n) {
    miss += max(0, n - stock[i]);
    stock[i] = max(0, stock[i] - n);
  }
  act('三家同时下单', () => stock.forEach((_, i) => order(i, 4)));
  touch((x, y) => order(nearest(stores, x, y), 4));
  animate((dt) => {
    tick += dt;
    if (tick >= 1.5) {
      tick -= 1.5;
      stock.forEach((_, i) => order(i, 1));
    }
    if (target < 0) {
      const best = seq(3).sort((i, j) => score(j) - score(i))[0];
      target = strategy() ? (score(best) > 0 ? best : -1) : turn++ % 3;
      trip = 0;
    }
    if (target < 0) return;
    const prev = trip;
    trip += (dt * 320) / dist(home, stores[target]);
    if (prev < 1 && trip >= 1) {
      const n = min(size(), 16 - stock[target]);
      stock[target] += n;
      delivered += n;
    }
    if (trip >= 2) target = -1;
  });
  draw(() => {
    head('仓库派车', '每 1.5 秒各消耗 1 件');
    stores.forEach((p, i) => {
      path([home, p], target === i ? gold : '#53718d', 3, [7, 5]);
      let [x, y] = p,
        c = stock[i] ? (stock[i] < low() ? gold : green) : red;
      rect(x - 84, y - 48, 168, 96, '#1e334c', 10, c);
      txt(names[i] + '　' + stock[i] + ' 件', x, y - 25, c, 18);
      bar(x - 69, y - 4, 138, 10, stock[i] / 16, c);
      txt('紧急度 ' + (100 * score(i)).toFixed(2), x, y + 26, muted, 16);
    });
    rect(35, 176, 114, 74, dark, 9, blue, 2);
    txt('仓库', 92, 213, blue, 22);
    if (target >= 0) {
      let [x, y] = home.map((a, k) => mix(a, stores[target][k], 1 - abs(trip - 1)));
      rect(x - 14, y - 9, 28, 18, gold, 4, dark, 2);
      for (let j of [-8, 8]) disk(x + j, y + 10, 4, dark, white);
    }
    metrics(
      '已送到',
      delivered + ' 件',
      target < 0 ? '等待派单' : trip >= 1 ? '返程中' : '前往' + names[target],
      '未满足订单',
      miss + ' 件',
      '货架容量 16 件'
    );
    say(
      strategy()
        ? '紧急度按每百像素路程能补多少缺口计算。三家都达标时，车会停在仓库。'
        : '固定按面包店、钟表铺、花房的顺序送货，不看库存。'
    );
  });
});
