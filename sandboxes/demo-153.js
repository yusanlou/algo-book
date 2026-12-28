// 153 · 追赶赛道
BookLab(153, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    colors,
    abs,
    min,
    max,
    seq,
    disk,
    line,
    txt,
    head,
    bar,
    spark,
    hero,
    act,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  let a, b, hist, tick;
  function init() {
    a = 22;
    b = 6;
    hist = [a - b];
    tick = 0;
  }
  init();
  const enabled = mode(['固定步速', '追赶奖励'], 1),
    gain = range('追赶系数', 0, 1.5, 0.35, 0.05),
    cap = range('每回合奖励上限', 1, 24, 8, 1, ' 步');
  function step() {
    const bonus = enabled() ? min(cap(), abs(a - b) * gain()) : 0;
    const lead = a > b;
    a += 6 + (lead ? 0 : bonus);
    b += 5 + (lead ? bonus : 0);
    hist.push(a - b);
    tick++;
  }
  act('跑一轮', step);
  act('跑十轮', () => seq(10, step), 'btn-action');
  act('领跑冲刺', () => {
    if (a > b) a += 12;
    else b += 12;
    hist[hist.length - 1] = a - b;
  });
  draw(() => {
    head('无限赛道', '第 ' + tick + ' 轮');
    const scale = 510 / max(45, a, b);
    [a, b].forEach((d, i) => {
      const y = 116 + i * 75;
      txt(i ? '乙' : '甲', 37, y, colors[i]);
      bar(65, y - 3, 520, 8, (d * scale) / 520, colors[i]);
      hero(65 + d * scale, y, colors[i], 0.84);
      txt(d.toFixed(1), 610, y, white, 15);
    });
    const tail = hist.slice(-36),
      m = max(16, ...tail.map(abs));
    line(66, 301, 604, 301, muted, 1, [5, 5]);
    txt('甲先', 35, 257, green, 16);
    txt('乙先', 35, 345, gold, 16);
    spark(tail, 66, 237, 538, 128, -m, m, blue);
    disk(tail.length === 1 ? 66 : 604, 301 - (64 * (a - b)) / m, 6, white);
    txt('距离差 · 最近 36 轮', 320, 382, muted, 15);
    metrics(
      '当前差距',
      abs(a - b).toFixed(1) + ' 步',
      a === b ? '并排' : (a > b ? '甲' : '乙') + ' 领先',
      '下轮追赶奖励',
      (enabled() ? min(cap(), abs(a - b) * gain()) : 0).toFixed(1) + ' 步',
      '甲每轮 6 步，乙 5 步'
    );
    say(
      !enabled()
        ? '两人每轮都按固定步速前进，甲的优势会继续放大。'
        : gain() > 1
          ? '奖励可能比差距还大，注意两人是否反复交换位置。'
          : '当乙的额外步数接近 1 时，两人的距离会逐渐稳定。'
    );
  });
});
