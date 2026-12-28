// 319 · 同样平均七点，哪个更容易击杀
BookLab(319, (lab) => {
  const {
    head,
    range,
    act,
    touch,
    rect,
    line,
    disk,
    txt,
    gold,
    blue,
    red,
    white,
    muted,
    dark,
    seq,
    sum,
    round,
    floor,
    clamp,
    rand,
    draw,
    metrics,
    say,
  } = lab;
  const face = seq(6, () => 1 / 6),
    dice = seq(11, () => 0);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) dice[i + j] += face[i] * face[j];
  let pair = [3, 4];
  const hp = range('目标生命', 2, 13, 9, 1, ' 点');
  const pct = (p) => (p * 100).toFixed(1) + '%';
  const X = (i) => 55 + i * 49;
  touch((x, y) => {
    if (y < 220) {
      hp.set(clamp(round((x - 55) / 49) + 2, 2, 13));
      return;
    }
    const a = floor((x - 86) / 29) + 1,
      b = floor((y - 238) / 25) + 1;
    if (a > 0 && a <= 6 && b > 0 && b <= 6) pair = [a, b];
  }, true);
  act('掷一次双骰', () => {
    pair = seq(2, () => 1 + floor(rand() * 6));
  });
  act('血量切到 7', () => hp.set(7));
  draw(() => {
    const h = hp(),
      k = sum(pair),
      u = (13 - h) / 11,
      d = sum(dice.slice(h - 2));
    head('均值都为 7', '蓝  ·  均匀抽取    金  ·  两颗骰子');
    rect(X(h - 2), 58, 594 - X(h - 2), 125, '#5ce8ba12');
    for (let i = 0; i < 11; i++) {
      const x = X(i) + 24;
      rect(x - 17, 183 - 700 / 11, 15, 700 / 11, i + 2 >= h ? blue : '#355d7e', 3);
      rect(x + 2, 183 - 700 * dice[i], 15, 700 * dice[i], i + 2 >= h ? gold : '#806643', 3);
      txt(i + 2, x, 201, i + 2 === k ? gold : muted, 16);
    }
    line(X(h - 2), 63, X(h - 2), 209, red, 3);
    disk(X(h - 2), 63, 6, red);
    for (let i = 1; i <= 6; i++) {
      txt(i, 71, 225.5 + i * 25, muted, 14);
      txt(i, 71.5 + i * 29, 226, muted, 14);
      for (let j = 1; j <= 6; j++) {
        const x = 71.5 + i * 29,
          y = 225.5 + j * 25,
          hit = pair[0] === i && pair[1] === j;
        rect(x - 13, y - 11, 26, 22, i + j === k ? gold : '#213c56', 4, hit ? white : null, 2);
        txt(i + j, x, y, i + j === k ? dark : muted, 14);
      }
    }
    txt('两骰点数 ' + pair.join(' + ') + ' = ' + k, 446, 251, white, 19);
    txt(round(36 * dice[k - 2]) + ' 种组合 / 36 种', 446, 292, gold, 19);
    txt('恰好 ' + k + ' 点的概率 ' + pct(dice[k - 2]), 446, 328, gold, 16);
    txt('均匀抽取则为 ' + pct(1 / 11), 446, 362, blue, 16);
    metrics(
      '均匀抽取击杀率',
      pct(u),
      13 - h + ' / 11 种结果',
      '双骰击杀率',
      pct(d),
      round(d * 36) + ' / 36 种组合'
    );
    say(
      '红线右侧都能击杀。' +
        (Math.abs(u - d) < 1e-8
          ? '两种攻击在这个血量下相同。'
          : d > u
            ? '双骰在这个血量下更可靠。'
            : '要靠高点数击杀时，均匀抽取更占优势。')
    );
  });
});
