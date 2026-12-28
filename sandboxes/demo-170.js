// 170 · 一关的最后十秒
BookLab(170, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    max,
    floor,
    round,
    clamp,
    sum,
    rand,
    rect,
    line,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let a = [3, 4, 4, 8, 5, 3, 6, 9, 5, 2];
  const end = range('计入收尾的片段', 1, 4, 1, 1, ' 段');
  act('高潮放最后', () => {
    a.push(...a.splice(a.indexOf(max(...a)), 1));
  });
  act('倒放', () => a.reverse());
  act('随机节奏', () => (a = a.map(() => 1 + floor(rand() * 10))));
  touch((x, y) => {
    const i = clamp(floor((x - 40) / 56), 0, 9);
    a[i] = clamp(round((338 - y) / 25), 0, 10);
  }, true);
  draw(() => {
    const peak = max(...a),
      last = sum(a.slice(-end())) / end(),
      avg = sum(a) / a.length,
      guess = (peak + last) / 2;
    head('每段 10 秒', '金色是峰值 · 绿框是收尾');
    a.forEach((s, i) => {
      const x = 47 + i * 56;
      rect(x, 338 - 25 * s, 42, 25 * s + 1, s === peak ? gold : blue, 6);
      txt(s, x + 21, 321 - 25 * s, white, 18);
      txt((i + 1) * 10, x + 21, 365, muted, 15);
    });
    rect(42 + (10 - end()) * 56, 61, end() * 56 - 5, 285, null, 8, green, 3);
    line(26, 338 - 25 * avg, 611, 338 - 25 * avg, white, 2, [5, 6]);
    line(26, 338 - 25 * guess, 611, 338 - 25 * guess, green, 2);
    metrics(
      '全程平均',
      avg.toFixed(1) + ' 分',
      '白色虚线',
      '峰终估值',
      guess.toFixed(1) + ' 分',
      '绿色实线'
    );
    say(
      '最高 ' +
        peak +
        ' 分，收尾平均 ' +
        last.toFixed(1) +
        ' 分。两者各占一半。这个数字只用于比较编排方式。'
    );
  });
});
