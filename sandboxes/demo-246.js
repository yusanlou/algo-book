// 246 · 第一次放招的停顿
BookLab(246, (lab) => {
  const {
    green,
    red,
    white,
    muted,
    dark,
    colors,
    sin,
    cos,
    PI,
    floor,
    clamp,
    seq,
    sum,
    rect,
    poly,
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
  const names = ['火球', '冰盾', '电弧', '风刃', '流星', '水柱'],
    costs = [42, 28, 63, 37, 85, 50];
  let ready, history, total, hits, k, pre;
  const method = mode(['首次编译', '菜单预热'], 1, init),
    amount = range('预热种类', 0, 6, 2, 1, ' 种', init);
  function init() {
    ready = new Set(seq(method() ? amount() : 0));
    history = [];
    hits = total = 0;
    k = -1;
    pre = sum(costs.slice(0, ready.size));
  }
  function use(i) {
    k = i;
    const cached = ready.has(i),
      delay = cached ? 0 : costs[i];
    ready.add(i);
    hits += Number(cached);
    total += delay;
    history.push({ i, delay });
  }
  init();
  act('依次施放', () => seq(6, use));
  act('整套再放一次', () => [4, 0, 1, 4, 5, 2].forEach(use));
  act('清掉缓存', () => {
    init();
    ready.clear();
    pre = 0;
  });
  touch((x, y) => {
    if (y < 216) use(clamp(floor((x - 20) / 100), 0, 5));
  });
  draw(() => {
    head('技能栏 · 点选一招', '亮框为已缓存');
    names.forEach((name, i) => {
      const x = 70 + i * 100,
        c = colors[i];
      rect(x - 43, 75, 86, 128, k === i ? '#3a4352' : dark, 10, ready.has(i) ? c : '#45546b', 3);
      poly(
        seq(2 * (i + 3), (j) => [
          x + sin((j * PI) / (i + 3)) * (j % 2 ? 12 : 25),
          119 + cos((j * PI) / (i + 3)) * (j % 2 ? 12 : 25),
        ]),
        c
      );
      txt(name, x, 157, white, 17);
      txt(costs[i] + ' ms', x, 183, muted, 15);
    });
    txt('最近二十次施放 · 基础 12 ms', 26, 241, muted, 16, 'left');
    if (!history.length) txt('点上方任一招式查看首次使用的耗时', 320, 314, muted);
    history.slice(-20).forEach(({ i, delay }, j) => {
      const x = 31 + j * 29;
      rect(x, 351 - delay, 21, delay + 12, delay ? red : green, 3);
      txt(names[i][0], x + 11, 380, colors[i], 15);
    });
    metrics(
      '菜单等待',
      pre + ' ms',
      '按顺序预热',
      '战斗额外等待',
      total + ' ms',
      '命中 ' + hits + ' / ' + history.length
    );
    say(
      k === -1
        ? '先用亮框内的技能，再试没有亮框的技能。'
        : names[k] +
            (history.at(-1).delay
              ? '第一次使用，额外等待 ' + costs[k] + ' ms。'
              : '已在缓存中，无需重新编译。')
    );
  });
});
