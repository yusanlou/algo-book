// 292 · 挖开哪一格最能泄洪
BookLab(292, (lab) => {
  const {
    seq,
    mode,
    range,
    act,
    draw,
    touch,
    rect,
    txt,
    head,
    line,
    metrics,
    say,
    abs,
    floor,
    min,
    max,
    sum,
    green,
    blue,
    gold,
    muted,
    white,
  } = lab;
  const n = 11,
    X = 23,
    Y = 64,
    S = 29;
  let focus = 5 * n + 9,
    base;
  const H = seq(n * n, (k) => {
    const x = k % n,
      y = floor(k / n),
      d = max(abs(x - 5), abs(y - 5));
    return d === 5 ? 0 : d === 4 ? (k === n + 4 ? 5 : 7) : d === 3 ? 3 : 1 + ((7 * x + 5 * y) % 2);
  });
  const tool = mode(['挖低', '筑坝']),
    height = range('改成多高', 0, 9, 2, 1, ' 层');
  const dirs = [-1, 1, -n, n];
  function flood() {
    const level = Array(n * n).fill(null),
      queue = [];
    for (let i = 0; i < n * n; i++)
      if (i % n === 0 || i % n === n - 1 || i < n || i >= n * (n - 1)) {
        queue.push(i);
        level[i] = H[i];
      }
    // 小图用排序数组实现优先队列。先从最低的已知出口向内填。
    while (queue.length) {
      queue.sort((a, b) => level[b] - level[a]);
      const k = queue.pop();
      for (const d of dirs) {
        const j = k + d;
        if (j < 0 || j >= n * n || abs((j % n) - (k % n)) > 1 || level[j] !== null) continue;
        level[j] = max(H[j], level[k]);
        queue.push(j);
      }
    }
    return level;
  }
  function volume(L) {
    return sum(L.map((l, k) => l - H[k]));
  }
  base = volume(flood());
  act('记下水量', () => (base = volume(flood())));
  act('开一道缺口', () => {
    focus = 5 * n + 9;
    H[focus] = 2;
  });
  touch((x, y) => {
    const a = floor((x - X) / S),
      b = floor((y - Y) / S);
    if (a < 0 || a >= n || b < 0 || b >= n) return;
    focus = a + b * n;
    H[focus] = tool() ? max(H[focus], height()) : min(H[focus], height());
  }, true);
  draw(() => {
    const L = flood(),
      row = floor(focus / n),
      V = volume(L),
      delta = V - base;
    head('点格子修改地面高度', '金框所在的第 ' + (row + 1) + ' 行');
    H.forEach((v, k) => {
      const x = X + (k % n) * S,
        y = Y + floor(k / n) * S,
        d = L[k] - v;
      rect(
        x + 1,
        y + 1,
        S - 2,
        S - 2,
        d ? 'hsl(204 65% ' + (58 - 4 * d) + '%)' : 'hsl(37 28% ' + (19 + v * 3) + '%)',
        4
      );
      txt(v, x + S / 2, y + S / 2, white, 14);
      if (k === focus) rect(x, y, S, S, null, 4, gold, 3);
    });
    line(345, Y + row * S + 14, 357, Y + row * S + 14, gold, 2);
    txt('蓄满后的剖面', 495, 91, gold, 18);
    for (let i = 0; i <= 9; i += 3) {
      line(373, 303 - 20 * i, 614, 303 - 20 * i, '#334863', 1);
      txt(i, 363, 303 - 20 * i, muted, 12);
    }
    for (let i = 0; i < n; i++) {
      const k = row * n + i,
        x = 375 + i * 22,
        y = 303 - H[k] * 20;
      rect(x, y, 20, H[k] * 20, '#8f795d', 2);
      if (H[k] < L[k]) {
        rect(x, 303 - L[k] * 20, 20, (L[k] - H[k]) * 20, '#266da5');
        line(x, 303 - L[k] * 20, x + 19, 303 - L[k] * 20, blue, 2);
      }
      if (k === focus) lab.diamond(x + 10, 316, 6, gold);
    }
    txt('地面 ' + H[focus] + ' 层  ·  积水 ' + (L[focus] - H[focus]) + ' 层', 493, 348, white, 16);
    txt('对照水量  ' + base + ' 格', 493, 375, muted, 15);
    metrics(
      '蓄水上限',
      V + ' 格',
      delta === 0 ? '与基准相同' : (delta < 0 ? '减少 ' : '增加 ') + abs(delta) + ' 格',
      '谷心水位',
      L[60] + ' 层',
      '谷心地面 ' + H[60] + ' 层'
    );
    say(
      delta < 0
        ? '水从能通向外界的最低缺口排走。这次少蓄了 ' + -delta + ' 格。'
        : '看谷心的水位。单独挖深谷底和挖开坝顶有什么不同？'
    );
  });
});
