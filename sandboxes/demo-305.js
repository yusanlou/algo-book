// 305 · 唯一的存档点放哪儿
BookLab(305, (lab) => {
  const {
    range,
    mode,
    touch,
    head,
    draw,
    seq,
    sum,
    rect,
    line,
    diamond,
    txt,
    metrics,
    say,
    green,
    muted,
    gold,
    white,
    dark,
    blue,
    red,
    max,
  } = lab;
  const names = ['林间路', '断桥', '山顶'];
  const time = [],
    pass = [];
  for (let i = 0; i < 3; i++) {
    time.push(range(names[i] + '时长', 5, 40, [30, 10, 15][i], 5, ' 秒'));
    pass.push(range(names[i] + '通过率', 20, 100, [90, 50, 65][i], 5, '%'));
  }
  const place = mode(['不存档', '第一段后', '第二段后'], 1, undefined, '存档位置');
  touch((x, y) => {
    if (y > 51 && y < 183) {
      if (Math.abs(x - 225) < 66) place.set(1);
      if (Math.abs(x - 415) < 66) place.set(2);
    }
  });
  const times = () => time.map((t) => t()),
    probs = () => pass.map((p) => p() / 100);
  function cost(cp, T, p) {
    const base = sum(T);
    let expected = 0;
    // 每个存档区间内，过一段所需的总时间等于此前进度加本段时长再除以通过率。
    let part = 0;
    for (let i = 0; i < 3; i++) {
      if (i === cp) {
        expected += part;
        part = 0;
      }
      part = (part + T[i]) / p[i];
    }
    expected += part;
    // 将每个时间点的概率质量分发到下一段或复活点，直到累计过关率达到九成。
    const events = [[1, 0, 0, 0]];
    let complete = 0,
      t = 0;
    for (; ; t++) {
      const batch = events[t];
      if (!batch) continue;
      complete += batch[3];
      if (complete >= 0.9 - 1e-12) break;
      for (let i = 0; i < 3; i++) {
        if (!batch[i]) continue;
        const next = events[t + T[i]] ?? (events[t + T[i]] = [0, 0, 0, 0]);
        next[i + 1] += batch[i] * p[i];
        next[i >= cp ? cp : 0] += batch[i] * (1 - p[i]);
      }
    }
    return { avg: expected - base, q: t - base };
  }
  draw(() => {
    const T = times(),
      p = probs(),
      results = seq(3, (i) => cost(i, T, p)),
      j = place(),
      sel = results[j];
    const peak = max(1, ...results.map((s) => max(s.avg, s.q)));
    head('点菱形移动存档点', '一次通过用时 ' + sum(T) + ' 秒');
    for (let i = 0; i < 3; i++) {
      const x = 35 + 190 * i;
      rect(x + 9, 77, 172, 83, '#1b334c', 10);
      txt(names[i], x + 95, 98, white, 17);
      txt(T[i] + ' 秒  ·  ' + Math.round(p[i] * 100) + '%', x + 95, 126, muted, 15);
      line(x + 22, 148, x + 168, 148, '#385675', 5);
      line(x + 22, 148, x + 22 + 146 * p[i], 148, green, 5);
    }
    for (let i = 1; i < 3; i++) diamond(35 + 190 * i, 119, 16, j === i ? gold : '#566b84');
    txt('平均重跑', 238, 195, green, 16);
    txt('九成以内', 422, 195, gold, 16);
    results.forEach(({ avg, q }, i) => {
      const y = 239 + i * 57;
      if (i === j) rect(13, y - 25, 614, 50, '#213853', 9, '#3d6285');
      txt(['无存档', '第一段后', '第二段后'][i], 30, y, i === j ? gold : muted, 16, 'left');
      line(136, y, 436, y, '#314760', 9);
      if (avg > 0) line(136, y, 136 + (avg / peak) * 300, y, green, 9);
      diamond(136 + (q / peak) * 300, y, 9, gold);
      txt(avg.toFixed(1) + ' 秒', 531, y, green, 15, 'right', 90);
      txt(q + ' 秒', 612, y, gold, 15, 'right', 76);
    });
    metrics(
      '平均重跑',
      sel.avg.toFixed(1) + ' 秒',
      '扣除一次通过用时',
      '九成重跑上限',
      sel.q + ' 秒',
      '至少九成不超过此值'
    );
    say(
      j
        ? '与无存档相比，平均少重跑 ' + max(0, results[0].avg - sel.avg).toFixed(1) + ' 秒。'
        : '失败就从起点重新开始。越靠后的失败，可能浪费越多已走过的路。'
    );
  });
});
