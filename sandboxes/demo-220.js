// 220 · 灯光热启动
BookLab(220, (lab) => {
  const {
    green,
    gold,
    abs,
    max,
    round,
    seq,
    rect,
    head,
    grid,
    spark,
    diamond,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const N = 49,
    zeros = () => Array(N).fill(0);
  function step(v, k) {
    return v.map((_, i) => (i === k ? 1 : 0) + 0.47 * ((v[i - 1] || 0) + (v[i + 1] || 0)));
  }
  function solve(k) {
    let a = zeros();
    for (let n = 0; n < 220; n++) a = step(a, k);
    return a;
  }
  const baked = seq(9, (i) => solve(i * 6));
  let arr = zeros(),
    ref,
    loops = 0,
    before = zeros(),
    prev = 18;
  const kind = mode(['从零计算', '沿用上一帧', '查预存表'], 1, () => run(false)),
    pos = range('灯的位置', 0, 48, 21, 1, ' 格', () => run(true)),
    limit = range('最多迭代', 1, 120, 14, 1, ' 次', () => run(false));
  function run(newFrame) {
    if (newFrame) {
      before = arr.slice();
      prev = pos();
    }
    const k = pos();
    ref = solve(k);
    loops = 0;
    if (kind() === 2) {
      arr = baked[round(k / 6)].slice();
      return;
    }
    arr = kind() ? before.slice() : zeros();
    do {
      const next = step(arr, k);
      loops++;
      const diff = max(...next.map((v, i) => abs(v - arr[i])));
      arr = next;
      if (diff < 0.001) break;
    } while (loops < limit());
  }
  before = solve(prev);
  run(false);
  act('向右挪一格', () => pos.set((pos() + 1) % 49));
  act('跳到另一端', () => pos.set(pos() < 24 ? 46 : 2));
  act('再算一帧', () => run(true));
  touch((x) => pos.set(round((x - 32) / 12)), true);
  draw(() => {
    head('走廊里的灯', '绿色参考 · 金色当前值');
    arr.forEach((v, i) => {
      rect(27 + 12 * i, 113, 11, 80, 'hsl(40,80%,' + (12 + v * 21) + '%)', 2);
    });
    diamond(32 + pos() * 12, 88, 16, gold);
    grid(32, 221, 576, 144, 48);
    spark(ref, 32, 221, 576, 144, 0, 3.2, green, 5);
    spark(arr, 32, 221, 576, 144, 0, 3.2, gold, 2.5);
    const error = max(...arr.map((v, i) => abs(v - ref[i])));
    metrics(
      '本次迭代',
      loops + ' 轮',
      kind() === 2 ? '查询表中第 ' + round(pos() / 6) * 6 + ' 格' : '只计待测方法',
      '最大绝对误差',
      error.toFixed(4),
      '参考值迭代 220 轮'
    );
    say(
      kind() === 2
        ? '表中九个灯位相隔六格。灯在两个采样点之间时，亮斑位置会有偏差。'
        : '每轮最大改变量小于 0.001 就提前停止。反复计算同一帧能展示热启动的效果。'
    );
  });
});
