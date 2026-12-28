// 155 · 谁的回合
BookLab(155, (lab) => {
  const {
    green,
    white,
    muted,
    dark,
    colors,
    seq,
    disk,
    line,
    txt,
    head,
    pill,
    act,
    range,
    metrics,
    say,
    draw,
  } = lab;
  const names = ['雾', '星', '风'],
    at = [0, 1, 2],
    order = [0, 1, 2],
    score = [0, 0, 0],
    history = [];
  const cost = range('重击耗时', 4, 12, 9, 1, ' 格');
  function current() {
    return seq(3).sort((i, j) => at[i] - at[j] || order[i] - order[j])[0];
  }
  function go(n, d) {
    const i = current();
    history.push([i, n]);
    at[i] += n;
    order[i] = history.length + 3;
    score[i] += d;
  }
  act('轻击 · 2 格', () => go(2, 2));
  act('突刺 · 4 格', () => go(4, 5));
  act('蓄力重击', () => go(cost(), 12), 'btn-action');
  draw(() => {
    const i = current(),
      lo = at[i];
    head('公共时间轨', '同格时先到先动');
    seq(13, (k) => {
      const x = 112 + k * 39;
      line(x, 98, x, 270, k ? '#35516a' : green, k ? 1 : 3);
      txt(lo + k, x, 78, k ? muted : green, 16);
    });
    names.forEach((name, j) => {
      let x = 112 + (at[j] - lo) * 39,
        y = 123 + j * 59,
        c = colors[j];
      txt(name, 35, y, c, 22);
      txt(score[j], 76, y, white, 16);
      line(112, y, 580, y, muted, 1.5);
      disk(x, y, 20, c);
      txt(name, x, y, dark, 17);
    });
    txt('行动记录', 25, 306, muted, 16, 'left');
    history
      .slice(-8)
      .forEach(([k, d], idx) => pill(names[k] + ' +' + d, 58 + idx * 75, 352, colors[k], 68));
    if (!history.length) txt('选一招，在这里回看行动顺序', 320, 352, muted);
    metrics('轮到', names[i], '时刻 ' + lo, '重击后', lo + cost() + ' 格', '伤害 12');
    say(
      names[i] +
        ' 现在出手。如果选重击，其余 ' +
        at.filter((a, j) => i !== j && a <= lo + cost()).length +
        ' 位都会在你下次出手前行动。左边姓名旁是累计伤害。'
    );
  });
});
