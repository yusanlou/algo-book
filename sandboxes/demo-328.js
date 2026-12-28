// 328 · 同屏交替点选，按组记录成功移动耗时（首击不计）
BookLab(328, (L) => {
  const {
    range,
    act,
    disk,
    txt,
    head,
    rect,
    line,
    muted,
    green,
    white,
    gold,
    blue,
    red,
    round,
    metrics,
    say,
  } = L;
  let times = [],
    err = 0,
    left = true,
    last = 0,
    mark = null,
    previous = null;
  function median() {
    const a = [...times].sort((a, b) => a - b);
    if (!a.length) return '—';
    return round((a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2) + ' ms';
  }
  function errorRate() {
    const attempts = times.length + err;
    return attempts ? ((100 * err) / attempts).toFixed(1) + '%' : '—';
  }
  function clear() {
    if (times.length)
      previous = { m: median(), bad: errorRate(), w: oldW, d: oldD, count: times.length };
    times = [];
    err = last = 0;
    left = true;
    mark = null;
  }
  let oldD = 0,
    oldW = 0;
  const gap = range('圆心距离', 140, 484, 330, 4, ' px', clear);
  const diam = range('目标直径', 24, 120, 72, 4, ' px', clear);
  act('换大小', () => diam.set(diam() >= 72 ? 36 : 92), 'btn-action');
  act('再测一组', clear);
  L.touch((x, y) => {
    if (times.length === 8) clear();
    const target = 320 + ((left ? -1 : 1) * gap()) / 2;
    let now = performance.now();
    if (Math.hypot(x - target, y - 167) > diam() / 2) {
      if (last) err++;
      mark = [x, y];
      return;
    }
    if (last) times.push(now - last);
    oldD = gap();
    oldW = diam();
    last = now;
    mark = null;
    left = !left;
  });
  L.draw(() => {
    const done = times.length === 8,
      lo = 320 - gap() / 2,
      hi = 320 + gap() / 2;
    head(
      done ? '一组完成，再点左圆开始' : last ? '交替点击亮起的圆' : '先点左圆，计时从命中开始',
      times.length + ' / 8 次移动'
    );
    line(lo, 78, hi, 78, muted, 1.5);
    for (const x of [lo, hi]) line(x, 72, x, 84, muted, 2);
    L.pill('D = ' + gap(), 320, 78, blue, 114);
    for (const [x, on] of [
      [lo, done || left],
      [hi, !done && !left],
    ]) {
      const c = on ? green : '#516e89';
      disk(x, 167, diam() / 2, on ? '#2ed49e55' : '#19304a', c, 3);
      disk(x, 167, 4, c);
      if (on) disk(x, 167, diam() / 2 + 8, null, '#75ffda70', 2);
    }
    if (mark) disk(...mark, 6, red);
    times.forEach((ms, i) => {
      let h = Math.min(64, ms * 0.062);
      rect(49 + i * 69, 326 - h, 56, h, i % 2 ? blue : green, 4);
      txt(round(ms), 77 + i * 69, 346, white, 16, 'center', 60);
    });
    line(42, 327, 596, 327, muted, 1);
    if (!times.length) txt('完成一次移动后，显示每次用时（毫秒）', 320, 298, muted, 16);
    txt(
      previous
        ? '上一组 D ' +
            previous.d +
            ' · W ' +
            previous.w +
            '　' +
            previous.count +
            ' 次　中位 ' +
            previous.m +
            '　误触率 ' +
            previous.bad
        : '换距离或大小，再比两组成绩',
      320,
      377,
      muted,
      16
    );
    metrics(
      '用时中位数',
      median(),
      '误触 ' + err + ' 次 · ' + errorRate(),
      '难度指数',
      Math.log2(1 + gap() / diam()).toFixed(2) + ' bit',
      'log₂(1 + D/W)'
    );
    say(
      done
        ? '换一组大小，尽量保持同一种点按姿势。'
        : mark
          ? '红点是刚才落指的位置。点亮圈才算完成一次移动。'
          : '每组八次，点错需要补点，补点时间也算在这次移动里。'
    );
  });
});
