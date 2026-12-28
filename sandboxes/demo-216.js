// 216 · 小地图与显存
BookLab(216, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    dark,
    min,
    max,
    floor,
    round,
    clamp,
    seq,
    mod,
    rect,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let x = 2,
    y = 2,
    cache = [],
    hits = 0,
    miss = 0,
    old = [],
    last = '';
  const cap = range('缓存上限', 4, 24, 12, 1, ' 块', (v) => {
      cache.length = min(cache.length, v);
      last = '';
    }),
    side = mode(['2 × 2 视野', '3 × 3 视野'], 0, () => visit(x, y));
  function visit(a, b, again = false) {
    const d = 2 + side();
    x = clamp(a, 0, 10 - d);
    y = clamp(b, 0, 7 - d);
    const key = [x, y, d].join();
    if (last === key && !again) return;
    last = key;
    old = [];
    for (let j = y; j < y + d; j++)
      for (let i = x; i < x + d; i++) {
        const id = i + 10 * j,
          idx = cache.indexOf(id);
        if (idx >= 0) {
          hits++;
          cache.splice(idx, 1);
        } else miss++;
        cache.unshift(id);
        if (cache.length > cap()) old.push(cache.pop());
      }
  }
  visit(x, y);
  act('再看一遍', () => visit(x, y, true));
  act('往右走', () => visit(mod(x + 1, 9 - side()), y));
  act('清空缓存', () => {
    cache = [];
    hits = miss = 0;
    last = '';
    old = [];
  });
  touch((a, b) => {
    if (a < 417) visit(floor((a - 22) / 38), floor((b - 92) / 38));
  }, true);
  draw(() => {
    head('地图页 · LRU 缓存', '左边是地图，右边是缓存');
    seq(70, (i) => {
      const u = 24 + (i % 10) * 38,
        v = 91 + floor(i / 10) * 38;
      rect(
        u,
        v,
        35,
        35,
        cache.includes(i) ? '#18705b' : old.includes(i) ? '#853849' : '#283f58',
        5
      );
      txt(i, u + 17, v + 18, white, 15);
    });
    rect(22 + x * 38, 89 + y * 38, (side() + 2) * 38 + 1, (side() + 2) * 38 + 1, null, 5, gold, 3);
    txt('最近访问', 518, 72, green, 17);
    seq(cap(), (i) => {
      const u = 438 + (i % 4) * 45,
        v = 96 + floor(i / 4) * 42;
      rect(u, v, 40, 36, cache[i] === undefined ? dark : '#195347', 5, muted);
      txt(cache[i] ?? '·', u + 20, v + 18, white, 16);
    });
    txt('淘汰 ' + (old.join(' ') || '—'), 524, 375, red, 15, 'center', 203);
    metrics(
      '缓存命中率',
      round((100 * hits) / max(1, hits + miss)) + '%',
      '命中 ' + hits + ' 次',
      '读取地块',
      miss + ' 次',
      '占用 ' + cache.length + ' / ' + cap()
    );
    say(
      cap() < (side() + 2) ** 2
        ? '视野大于容量，即使不动也可能反复读取。'
        : '绿格留在缓存中，红格是上次刚淘汰的页面。缓存按从新到旧排列。'
    );
  });
});
