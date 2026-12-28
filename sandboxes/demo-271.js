// 271 · 哪一边先稳定
BookLab(271, (lab) => {
  const {
    red,
    blue,
    gold,
    purple,
    white,
    dark,
    floor,
    seq,
    sum,
    rect,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;

  const n = 9,
    count = n * n;
  let seed = seq(count, (i) => (i === 40 || (i * 13 + floor(i / n) * 2) % 7 < 5 ? 3 : 2)),
    pair,
    original,
    added = -1,
    wait = 0;
  function restart() {
    pair = [0, 1].map(() => ({ a: seed.slice(), turns: 0, lost: 0, hot: -1 }));
    original = sum(seed);
  }
  restart();
  const speed = range('每秒分沙次数', 3, 60, 20, 1, ' 次');
  function active() {
    return pair.some((b) => b.a.some((v) => v >= 4));
  }
  function add(i) {
    if (active()) return;
    seed = pair[0].a.slice();
    seed[i]++;
    added = i;
    restart();
    wait = 0;
    if (active()) play();
  }
  function step() {
    pair.forEach((b, k) => {
      // 同一格有可能同时收到多粒沙，四粒以上都要检查。
      let j = -1;
      for (let h = k ? count - 1 : 0; h >= 0 && h < count; h += k ? -1 : 1)
        if (b.a[h] >= 4) {
          j = h;
          break;
        }
      if (j < 0) {
        b.hot = -1;
        return;
      }
      b.a[j] -= 4;
      b.hot = j;
      b.turns++;
      for (const d of [1, -1, n, -n]) {
        if (
          j + d < 0 ||
          j + d >= count ||
          (d === 1 && j % n === n - 1) ||
          (d === -1 && j % n === 0)
        )
          b.lost++;
        else b.a[j + d]++;
      }
    });
    if (!active()) stop();
  }
  act('中央添沙', () => add(40), 'btn-action');
  act('各分一次', () => {
    stop();
    step();
  });
  act('一口气结算', () => {
    while (active()) step();
  });
  act('再看这次连锁', () => {
    restart();
    if (active()) play();
  });
  touch((x, y) => {
    const a = floor((x - (x < 320 ? 21 : 341)) / 31),
      b = floor((y - 73) / 31);
    if (a >= 0 && a < n && b >= 0 && b < n) add(b * n + a);
  });
  animate(
    (dt) => {
      wait += dt * speed();
      if (wait < 1) return false;
      wait -= 1;
      step();
    },
    false,
    active,
    false
  );
  draw(() => {
    const delta = pair[0].a.filter((v, i) => v !== pair[1].a[i]).length;
    head('一粒沙，两种分法', active() ? '连锁中，先等两边都停下' : '点任一格，同步添沙');
    pair.forEach((b, k) => {
      const x0 = 21 + 320 * k;
      txt(k ? '从右下角找满格' : '从左上角找满格', x0 + 139, 60, k ? purple : blue, 15);
      b.a.forEach((v, i) => {
        const x = x0 + (i % n) * 31,
          y = 73 + floor(i / n) * 31;
        rect(
          x,
          y,
          29,
          29,
          ['#18334c', '#286283', '#44beaf', gold][v] || red,
          5,
          b.hot === i ? white : i === added ? purple : null,
          2.5
        );
        if (v) txt(v, x + 14.5, y + 15, v === 1 ? white : dark, 16);
      });
      txt('分沙 ' + b.turns + ' 次   ·   流失 ' + b.lost + ' 粒', x0 + 139, 374, white, 16);
    });
    metrics(
      '分布差异',
      delta + ' 格',
      active() ? '中途位置可不同' : '已稳定',
      '左盘沙量',
      sum(pair[0].a) + ' 粒',
      '起始 ' + original + ' 粒'
    );
    say(
      added < 0
        ? '试试中央的金格。每个红格把四粒沙分别送给上、下、左、右。'
        : active()
          ? '两边都在找满四粒的格子，只是查找顺序相反。'
          : pair[0].turns
            ? '两边终局逐格相同。重复分沙同一格也计入次数。'
            : '刚才那格还没满四粒。再添一粒试试。'
    );
  });
});
