// 303 · 哪座灯塔看似最划算
BookLab(303, (lab) => {
  const {
    range,
    touch,
    act,
    draw,
    head,
    seq,
    nearest,
    disk,
    rect,
    txt,
    dist,
    clamp,
    metrics,
    say,
    colors,
    white,
    muted,
    gold,
    red,
    dark,
    green,
  } = lab;
  const pts = [
    [50, 184],
    [50, 270],
    [140, 184],
    [140, 270],
    [184, 222],
    [246, 222],
    [290, 184],
    [290, 270],
    [380, 184],
    [380, 270],
  ];
  const towers = [
    [215, 226],
    [123, 229],
    [307, 229],
    [60, 113],
    [370, 333],
  ];
  const name = (i) => 'ABCDE'[i];
  let drag = -1,
    step = 5;
  const r = range('照明半径', 55, 152, 90, 1, ' px', () => (step = 5));
  touch((x, y, down) => {
    if (down) drag = nearest(towers, x, y, 37);
    if (drag >= 0) {
      towers[drag] = [clamp(x, 30, 406), clamp(y, 76, 368)];
      step = 5;
    }
  }, true);
  const full = (1 << pts.length) - 1;
  function bits(v) {
    let n = 0;
    while (v) {
      n++;
      v &= v - 1;
    }
    return n;
  }
  function solve() {
    const masks = towers.map((p) =>
      pts.reduce((m, q, j) => m | (dist(p, q) <= r() ? 1 << j : 0), 0)
    );
    let lit = 0,
      steps = [],
      opt = null;
    while (lit !== full) {
      const gain = masks.map((m) => bits(m & ~lit)),
        top = Math.max(...gain),
        i = gain.indexOf(top);
      if (!top) break;
      lit |= masks[i];
      steps.push({ i, g: top, lit });
    }
    for (let subset = 1; subset < 1 << towers.length; subset++) {
      if (opt && bits(subset) >= opt.length) continue;
      const ids = seq(towers.length).filter((i) => subset & (1 << i));
      if (ids.reduce((m, i) => m | masks[i], 0) === full) opt = ids;
    }
    return { steps, opt };
  }
  act(
    '贪心走一步',
    () => {
      if (exact() || step >= solve().steps.length) step = 0;
      exact.set(0);
      step++;
    },
    'btn-action'
  );
  act('从头看', () => {
    exact.set(0);
    step = 0;
  });
  act('算到最后', () => {
    exact.set(0);
    step = 5;
  });
  const exact = lab.mode(['贪心照明', '最少用塔']);
  draw(() => {
    const { steps, opt } = solve(),
      k = Math.min(step, steps.length),
      ids = exact() && opt ? opt : steps.slice(0, k).map((s) => s.i);
    const lit = exact() && opt ? full : k ? steps[k - 1].lit : 0;
    head('拖动字母改变候选位置', exact() && opt ? '穷举方案' : '贪心第 ' + k + ' 步');
    lab.ctx.save();
    lab.ctx.beginPath();
    lab.ctx.rect(10, 59, 418, 328);
    lab.ctx.clip();
    lab.grid(10, 59, 418, 328, 22, '#20384f');
    ids.forEach((i) => disk(...towers[i], r(), colors[i] + '21', colors[i], 1.8));
    lab.ctx.restore();
    pts.forEach((p, i) => {
      disk(...p, 7, lit & (1 << i) ? green : white, dark, 2);
      disk(...p, 2, dark);
    });
    towers.forEach(([x, y], i) => {
      disk(x, y, 15, ids.includes(i) ? colors[i] : dark, colors[i], 2);
      txt(name(i), x, y, ids.includes(i) ? dark : colors[i], 16);
    });
    rect(438, 60, 191, 326, '#101f34', 12, '#314963');
    txt('贪心顺序', 533, 88, white, 17);
    steps.forEach(({ i, g }, j) => {
      const y = 125 + j * 31;
      txt(j + 1 + '.   ' + name(i), 461, y, j < k ? colors[i] : muted, 16, 'left');
      txt('新增 ' + g + ' 户', 606, y, j < k ? white : muted, 15, 'right');
    });
    lab.line(455, 276, 611, 276, '#384f67');
    txt('穷举最优', 533, 303, gold, 17);
    txt(
      opt ? opt.map(name).join(' + ') : '有住户照不到',
      533,
      348,
      opt ? green : red,
      18,
      'center',
      171
    );
    metrics(
      '图中照亮',
      bits(lit) + ' / 10 户',
      ids.length + ' 座塔',
      '最少需要',
      opt ? opt.length + ' 座' : '无法覆盖',
      opt ? '贪心用 ' + steps.length + ' 座' : '增大半径试试'
    );
    say(
      !opt
        ? '还有住户在所有候选塔的范围之外。'
        : steps.length > opt.length
          ? '贪心多用 ' +
            (steps.length - opt.length) +
            ' 座。先抢中间住户，会把两边的难题留到最后。'
          : '贪心这次也能达到最少塔数。同分时先选字母靠前的位置。'
    );
  });
});
