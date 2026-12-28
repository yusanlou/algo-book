// 245 · 一帧用完的内存
BookLab(245, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    sin,
    cos,
    max,
    floor,
    round,
    seq,
    rect,
    disk,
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
  let frames, objects, collections, history, live, spill, peak, pool;
  const arena = mode(['逐个新建', '帧内复用'], 1, init),
    size = range('每帧临时对象', 8, 180, 64, 4, ' 个', init),
    cap = range('预留容量', 32, 192, 96, 16, ' 个', init);
  function step() {
    frames++;
    live = max(1, round(size() * (0.8 + 0.28 * sin(frames * 0.8) + 0.12 * cos(frames * 0.5))));
    let offset = 0;
    if (arena())
      while (offset < live && offset < cap()) {
        pool[offset] = frames;
        offset++;
      }
    spill = live - offset;
    objects += spill;
    peak = max(peak, live);
    const event = objects >= 400;
    if (event) {
      collections += floor(objects / 400);
      objects %= 400;
    }
    history.push({ live, spill, event });
    history = history.slice(-42);
  }
  function init() {
    frames = objects = collections = peak = 0;
    history = [];
    pool = new Uint16Array(cap());
    seq(12, step);
  }
  init();
  act('推进一帧', step);
  act('模拟 60 帧', () => seq(60, step));
  touch(step);
  draw(() => {
    head('帧内临时存储', '第 ' + frames + ' 帧');
    const capacity = arena() ? cap() : 192;
    seq(capacity, (i) =>
      rect(
        30 + (i % 32) * 18,
        84 + floor(i / 32) * 18,
        15.5,
        15.5,
        i < live ? (arena() ? green : gold) : '#2d435a',
        3
      )
    );
    txt(
      arena()
        ? '已复用 ' + (live - spill) + ' 格，另申请 ' + spill + ' 格'
        : '本帧新建 ' + spill + ' 个临时对象',
      31,
      221,
      white,
      17,
      'left'
    );
    txt('最近 42 帧　绿色复用 · 金色新建 · 红点回收', 31, 263, muted, 16, 'left');
    history.forEach(({ live, spill, event }, i) => {
      const x = 30 + i * 14;
      rect(x, 370 - live * 0.4, 11, live * 0.4, green, 2);
      if (spill) rect(x, 370 - spill * 0.4, 11, spill * 0.4, gold, 2);
      if (event) disk(x + 5, 370 - live * 0.4 - 7, 4, red);
    });
    metrics(
      '模拟回收',
      collections + ' 次',
      '每累计 400 个新对象',
      '峰值需求',
      peak + ' 个',
      '本帧 ' + live + ' 个'
    );
    say(
      arena()
        ? spill
          ? '容量不足。超出的临时对象仍会积累回收压力。'
          : '预留空间够用。本帧结束只需归零写入位置。'
        : '这里红点表示累计分配量跨过了设定阈值，不表示浏览器真的停顿。'
    );
  });
});
