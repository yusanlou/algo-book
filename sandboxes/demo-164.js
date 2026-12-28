// 164 · 同步收获还是错峰
BookLab(164, (lab) => {
  const {
    gold,
    white,
    muted,
    dark,
    colors,
    min,
    max,
    floor,
    seq,
    sum,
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
  let t = 0;
  const stagger = mode(['同步完工', '交错完工'], 1, () => (t = 0)),
    len = range('基础周期', 3, 10, 5, 1, ' 回合');
  act('下一回合', () => t++, 'btn-action');
  act('推进五回合', () => (t += 5));
  act('退一回合', () => (t = max(0, t - 1)));
  touch((x) => (t = max(0, t + (x < 320 ? -1 : 1))));
  draw(() => {
    const periods = seq(3, (i) => len() + i * stagger());
    head('第 ' + t + ' 回合', '金框为即将完工');
    periods.forEach((p, i) => {
      const y = 102 + 69 * i,
        r = t % p;
      txt(['建房', '种菜', '造船'][i], 56, y, colors[i], 20);
      rect(104, y - 25, 382, 50, '#223852', 9, p - r === 1 ? gold : null, 2);
      seq(p, (k) =>
        rect(112 + (366 * k) / p, y - 15, 366 / p - 4, 30, k < r ? colors[i] : dark, 4)
      );
      txt(!r && t ? '刚完工' : r + ' / ' + p, 558, y, white);
    });
    txt('接下来十二回合', 23, 292, muted, 16, 'left');
    seq(12, (j) => {
      let x = 45 + j * 50;
      txt(t + 1 + j, x, 323, muted, 14);
      periods.forEach((p, i) => {
        if ((t + 1 + j) % p === 0) disk(x, 346 + i * 17, 7, colors[i]);
      });
    });
    metrics(
      '累计完工',
      sum(periods.map((p) => floor(t / p))) + ' 次',
      '本轮 ' + periods.filter((p) => t && t % p === 0).length + ' 次',
      '再走一轮',
      periods.filter((p) => (t + 1) % p === 0).length + ' 项',
      '会完成的任务'
    );
    say(
      '下方按颜色标出接下来的完工日。最近一次完工还要 ' +
        min(...periods.map((p) => p - (t % p))) +
        ' 回合。'
    );
  });
});
