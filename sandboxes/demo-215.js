// 215 · 精灵批次装车
BookLab(215, (lab) => {
  const {
    muted,
    colors,
    tau,
    sin,
    cos,
    floor,
    seq,
    rand,
    rect,
    poly,
    line,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  const method = mode(['独立贴图', '图集合批', '间接提交'], 1),
    materials = range('混合材质数', 1, 4, 2, 1, ' 种'),
    capacity = range('每批最多', 3, 60, 16, 1, ' 个');
  let items = seq(60, (i) => ({ texture: floor(rand() * 6), mat: floor(i / 7) }));
  act('打乱顺序', () => {
    for (let i = 59; i > 0; i--) {
      let j = floor(rand() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  });
  act('按材质排列', () => items.sort((a, b) => (a.mat % materials()) - (b.mat % materials())));
  draw(() => {
    head('60 个图标 · 从左到右', '图标代表贴图 · 底边代表材质');
    let batches = [],
      calls = 0,
      prev = -1;
    items.forEach(({ texture, mat }, i) => {
      const m = mat % materials(),
        key = m * 10 + (method() ? 0 : texture),
        last = batches.at(-1);
      if (!last || last.key !== key || last.n >= capacity()) {
        batches.push({ key, m, n: 1, index: i });
        if (method() !== 2 || m !== prev) calls++;
      } else last.n++;
      prev = m;
      const x = 55 + (i % 12) * 48,
        y = 88 + floor(i / 12) * 43;
      rect(x - 20, y - 18, 40, 37, '#213850', 4);
      poly(
        seq(texture + 3, (j) => [
          x + 13 * sin((j * tau) / (texture + 3)),
          y - 13 * cos((j * tau) / (texture + 3)),
        ]),
        colors[texture]
      );
      line(x - 17, y + 17, x + 17, y + 17, colors[m], 4);
    });
    txt('批次分界', 33, 309, muted, 16, 'left');
    txt('顺序保持不变', 607, 309, muted, 15, 'right');
    batches.forEach((b) => rect(32 + 9.6 * b.index, 338, 9.6 * b.n - 2, 30, colors[b.m], 3));
    metrics(
      '绘制批次',
      batches.length,
      '贴图 ' + (method() ? 1 : 6) + ' 张',
      '提交次数',
      calls,
      '合计 60 个图标'
    );
    say(
      method() === 2
        ? '同材质相邻批次可放在一次间接提交中，批次本身仍然存在。'
        : '尝试把材质数调到 1。每一处不同贴图、不同材质或容量上限都可能拆分批次。'
    );
  });
});
