// 321 · 路上只留三张照片
BookLab(321, (lab) => {
  const {
    head,
    range,
    act,
    animate,
    stop,
    draw,
    metrics,
    say,
    rect,
    bar,
    line,
    disk,
    txt,
    hero,
    colors,
    green,
    blue,
    gold,
    white,
    muted,
    dark,
    seq,
    rand,
    min,
    max,
    floor,
  } = lab;
  let album = [],
    n = 0,
    delay = 0,
    toss = 0,
    counts = null,
    used = 0;
  const speed = range('每秒路过', 1, 10, 3, 1, ' 人');
  function accept(store, i, u) {
    const j = i <= 3 ? i : 1 + floor(u * i);
    if (j <= 3) store[j - 1] = i;
    return j;
  }
  function next() {
    if (n < 60) {
      toss = accept(album, ++n, rand());
      counts = null;
    }
    if (n >= 60) stop();
  }
  for (let i = 0; i < 5; i++) next();
  function sample() {
    stop();
    counts = seq(n, () => 0);
    used = n;
    for (let trial = 0; trial < 1000; trial++) {
      const a = [];
      for (let i = 1; i <= n; i++) accept(a, i, rand());
      for (const k of a) counts[k - 1]++;
    }
  }
  const single = act(
    '下一位',
    () => {
      stop();
      next();
    },
    'btn-action'
  );
  act('按当前人数回放千次', sample);
  act('新旅程', () => {
    stop();
    n = delay = 0;
    counts = null;
    album = [];
    next();
  });
  animate(
    (dt) => {
      delay += dt;
      if (delay >= 1 / speed()) {
        delay -= 1 / speed();
        next();
      }
    },
    false,
    () => n < 60,
    false
  );
  draw(() => {
    single.disabled = n >= 60;
    const p = min(1, 3 / n);
    head(
      '第 ' + n + ' 位路人',
      '本轮抽到 ' + toss + (toss <= 3 ? '  ·  放入第 ' + toss + ' 格' : '  ·  相册不变')
    );
    for (let i = 0; i < 3; i++) {
      const x = 122 + i * 198,
        k = album[i];
      rect(x - 88, 64, 176, 150, '#172f48', 12, toss === i + 1 ? gold : '#3a5672', 2);
      if (k) {
        disk(x, 121, 44, colors[k % 8] + '35');
        hero(x, 154, colors[k % 8], 1.52, k % 2 ? 1 : -1);
        txt('路人 ' + k, x, 186, white, 18);
      } else txt('空位', x, 137, muted, 17);
      disk(x - 67, 86, 13, dark);
      txt(i + 1, x - 67, 86, muted, 15);
    }
    txt('刚到的路人入选概率', 29, 242, muted, 16, 'left');
    txt((100 * p).toFixed(1) + '%', 606, 242, gold, 17, 'right');
    bar(220, 236, 304, 12, p, gold);
    if (counts) {
      const w = 568 / n,
        ymax = max(p * 1.25, ...counts.map((v) => v / 1000));
      counts.forEach((v, i) => {
        const h = (v / 1000 / ymax) * 80;
        rect(36 + i * w, 365 - h, max(2, w - 2), h, i === 0 ? green : i === n - 1 ? gold : blue, 2);
      });
      line(35, 365 - (80 * p) / ymax, 605, 365 - (80 * p) / ymax, white, 1.5, [5, 5]);
      txt('第 1 人', 33, 383, green, 14, 'left');
      txt('理论值为白线', 320, 383, muted, 14);
      txt('第 ' + used + ' 人', 608, 383, gold, 14, 'right');
    } else {
      rect(31, 274, 578, 103, '#142943', 12);
      txt('随时停下来，用当前人数回放千次', 320, 309, white, 18);
      txt('看看早早入册的照片，最后还有多大机会留下', 320, 344, muted, 15);
    }
    metrics(
      '第一人入选率',
      counts ? (counts[0] / 10).toFixed(1) + '%' : '待回放',
      '理论 ' + (100 * p).toFixed(1) + '%',
      '最后一人入选率',
      counts ? (counts.at(-1) / 10).toFixed(1) + '%' : '待回放',
      '当前共 ' + n + ' 人'
    );
    say(
      counts
        ? '样本会有波动。再回放一千次，看看两端是否总是同一端占优。'
        : n === 60
          ? '演示在第 60 人停止，可以回放或开一段新旅程。'
          : '当前相册只记三张照片，不必预先知道后面还有多少人。'
    );
  });
});
