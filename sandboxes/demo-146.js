// 146 · 货舱装箱台
BookLab(146, (lab) => {
  const {
    green,
    white,
    muted,
    dark,
    colors,
    max,
    floor,
    round,
    seq,
    sum,
    rand,
    rect,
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
  let goods = [
      [3, 2],
      [2, 4],
      [4, 2],
      [2, 2],
      [5, 2],
      [1, 5],
      [4, 1],
      [3, 3],
      [2, 3],
      [2, 1],
      [3, 2],
      [1, 2],
      [1, 3],
      [2, 1],
    ],
    boxes,
    heights,
    queue,
    cursor,
    miss;
  const order = mode(['按原顺序', '大件优先'], 0, init),
    rotate = mode(['固定朝向', '允许旋转'], 0, init);
  function init() {
    boxes = [];
    heights = Array(12).fill(0);
    queue = goods.map((a) => a.slice());
    cursor = miss = 0;
    if (order()) queue.sort(([w, h], [u, v]) => u * v - w * h);
    for (let j = 0; j < 4; j++) pack();
  }
  function pack() {
    if (cursor >= queue.length) return;
    const [a, b] = queue[cursor++];
    let best = null;
    for (const [w, h] of rotate()
      ? [
          [a, b],
          [b, a],
        ]
      : [[a, b]])
      for (let i = 0; i <= 12 - w; i++) {
        const cols = heights.slice(i, i + w),
          y = max(...cols),
          score = 100 * (y + h) + w * y - sum(cols);
        if (y + h <= 8 && (!best || score < best.score))
          best = { x: i, y, w, h, score, k: cursor - 1 };
      }
    if (best) {
      const { x, y, w, h } = best;
      heights.fill(y + h, x, x + w);
      boxes.push(best);
    } else miss++;
  }
  init();
  act('装一件', pack, 'btn-action');
  act('全部装入', () => {
    while (cursor < queue.length) pack();
  });
  act('换批货', () => {
    goods = seq(16, () => [1 + floor(rand() * 4), 1 + floor(rand() * 3)]);
    init();
  });
  touch(pack);
  draw(() => {
    head('12 × 8 格货舱', '点击舱内也能装货');
    grid(26, 77, 432, 288, 36);
    boxes.forEach(({ x, y, w, h, k }) => {
      let a = 26 + x * 36,
        b = 365 - 36 * (y + h),
        c = colors[k % 8];
      rect(a + 2, b + 2, w * 36 - 4, h * 36 - 4, c + 'bb', 5, c);
      txt(k + 1, a + w * 18, b + h * 18, dark, 18);
    });
    path(
      heights.flatMap((h, i) => [
        [26 + i * 36, 365 - 36 * h],
        [62 + i * 36, 365 - 36 * h],
      ]),
      green,
      4
    );
    txt('接下来', 546, 91, muted);
    queue.slice(cursor, cursor + 3).forEach(([w, h], i) => {
      rect(546 - w * 6, 147 + i * 88 - h * 6, w * 12, h * 12, colors[(i + cursor) % 8], 4);
      txt(w + ' × ' + h, 546, 191 + i * 88, white, 16);
    });
    const area = sum(boxes.map((b) => b.w * b.h));
    metrics(
      '空间利用率',
      round((area / 96) * 100) + '%',
      area + ' / 96 格',
      '装入件数',
      boxes.length + ' 件',
      '跳过 ' + miss + ' 件'
    );
    say(
      '绿色轮廓下有 ' +
        (sum(heights) - area) +
        ' 格空洞。' +
        (cursor === queue.length
          ? '这批装完了，切换摆放规则再试。'
          : '下一件是 ' + queue[cursor].join(' × ') + ' 的货箱。')
    );
  });
});
