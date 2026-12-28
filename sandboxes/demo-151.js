// 151 · 两堆宝石
BookLab(151, (lab) => {
  const {
    blue,
    gold,
    white,
    muted,
    colors,
    abs,
    min,
    floor,
    seq,
    sum,
    rand,
    nearest,
    rect,
    txt,
    head,
    diamond,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let mine = [8, 6, 4, 7, 3, 5, 2, 5],
    theirs = [3, 8, 6, 2, 7, 1, 9, 4],
    mask = 15,
    chosen = -1;
  const side = (i) => (mask >> i) & 1;
  function score(values, k) {
    return sum(values.map((v, i) => (side(i) === k ? v : 0)));
  }
  function cut(m) {
    mask = m;
    chosen = -1;
  }
  act(
    '请对方先挑',
    () => {
      chosen = Number(score(theirs, 1) > score(theirs, 0));
    },
    'btn-action'
  );
  act('帮我均分', () => {
    let best = -1,
      n = 0;
    for (let i = 1; i < 255; i++) {
      mask = i;
      const q =
        min(score(mine, 0), score(mine, 1)) * 100 + abs(score(theirs, 0) - score(theirs, 1));
      if (q > best) {
        n = i;
        best = q;
      }
    }
    cut(n);
  });
  act('换估值', () => {
    mine = seq(8, () => 1 + floor(rand() * 9));
    theirs = seq(8, () => 1 + floor(rand() * 9));
    cut(15);
  });
  const point = (i) => [68 + i * 72, 141 + side(i) * 158];
  touch((x, y) => {
    const i = nearest(seq(8, point), x, y, 48);
    if (i >= 0) cut(mask ^ (1 << i));
  });
  draw(() => {
    head('切分者 · 你', '上方数字为你，下方为对方');
    for (let k = 0; k < 2; k++) {
      const y = 63 + k * 158,
        c = k ? gold : blue;
      rect(16, y, 608, 147, '#1c3049', 13, c);
      txt(
        (k ? '乙堆' : '甲堆') + (chosen === -1 ? '' : chosen === k ? ' · 对方拿走' : ' · 留给你'),
        35,
        y + 21,
        c,
        18,
        'left'
      );
      txt(
        '你估 ' + score(mine, k) + '　对方估 ' + score(theirs, k),
        600,
        y + 21,
        white,
        17,
        'right'
      );
    }
    seq(8, (i) => {
      const [x, y] = point(i);
      diamond(x, y + 5, 20, colors[i]);
      txt(mine[i], x, y - 28, white, 19);
      txt(theirs[i], x, y + 39, muted, 18);
    });
    const guaranteed = min(score(mine, 0), score(mine, 1));
    metrics(
      '你的保底',
      guaranteed + ' 分',
      '总值 ' + sum(mine) + ' 分',
      '对方会选',
      score(theirs, 1) > score(theirs, 0) ? '乙堆' : '甲堆',
      '同分先取甲堆'
    );
    say(
      chosen < 0
        ? '目标是让两堆在你眼里尽量等值。点击宝石可反复移动。'
        : '你拿到 ' +
            score(mine, 1 - chosen) +
            ' / ' +
            sum(mine) +
            ' 分，对方拿到 ' +
            score(theirs, chosen) +
            ' / ' +
            sum(theirs) +
            ' 分。' +
            (score(mine, 1 - chosen) * 2 >= sum(mine)
              ? '双方都拿到了至少一半。'
              : '再试试换一件宝物。')
    );
  });
});
