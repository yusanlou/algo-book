// 214 · 帧预算排班
BookLab(214, (lab) => {
  const {
    green,
    red,
    gold,
    muted,
    colors,
    min,
    max,
    floor,
    ceil,
    round,
    seq,
    sum,
    rect,
    line,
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
  let tasks = [],
    frames = [],
    done = 0;
  const split = mode(['一帧做完', '按预算分片'], 1, init),
    budget = range('每帧可用预算', 0.5, 10, 3, 0.5, ' ms'),
    batch = range('每批请求数量', 10, 120, 60, 10, ' 个');
  function add() {
    tasks.push(...seq(batch(), (i) => 1 + (i % 5)));
  }
  function init() {
    tasks = [];
    frames = [];
    done = 0;
    add();
  }
  init();
  function step() {
    let k = split() ? round(4 * budget()) : Infinity,
      used = 0;
    while (k && tasks.length) {
      const d = min(tasks[0], k);
      tasks[0] -= d;
      k -= d;
      used += d;
      if (!tasks[0]) {
        tasks.shift();
        done++;
      }
    }
    frames.push(12 + used * 0.25);
  }
  act('推进一帧', step);
  act('加入一波', add);
  act(
    '处理完队列',
    () => {
      while (tasks.length) step();
    },
    'btn-action'
  );
  touch(step);
  draw(() => {
    head('寻路队列', '每帧固定开销 12 ms');
    let work = sum(tasks);
    seq(min(408, work), (i) =>
      rect(29 + (i % 51) * 11, 72 + floor(i / 51) * 12, 9, 9, colors[i % 5], 2)
    );
    if (!work) txt('本批已完成', 320, 116, green, 24);
    if (work > 408) txt('另有 ' + (work - 408) + ' 格', 574, 180, gold, 14);
    const list = frames.slice(-36),
      m = max(24, ...list),
      ty = 359 - (157 * 16.67) / m;
    line(22, 359, 619, 359, muted);
    line(22, ty, 619, ty, red, 2, [5, 5]);
    list.forEach((v, i) => {
      let h = (v / m) * 157;
      rect(28 + i * 16, 359 - h, 12, h, v > 16.67 ? red : green, 2);
    });
    if (!list.length) {
      const next = 12 + (split() ? min(work * 0.25, budget()) : work * 0.25);
      txt(
        '推进一帧后，预计用时 ' + next.toFixed(2) + ' ms',
        320,
        305,
        next > 16.67 ? red : green,
        19
      );
    }
    txt('耗时 / 帧　·　红线 16.67 ms', 25, 383, muted, 16, 'left');
    metrics(
      '已完成',
      done + ' 个',
      '等候 ' + tasks.length + ' 个',
      '最高单帧',
      max(0, ...frames).toFixed(2) + ' ms',
      frames.length + ' 帧'
    );
    say(
      '剩余 ' +
        (work * 0.25).toFixed(2) +
        ' ms 工作。' +
        (work
          ? '按当前设置还需 ' + (split() ? ceil(work / (budget() * 4)) : 1) + ' 帧。'
          : '试试切换调度方式，重复处理同一批请求。')
    );
  });
});
