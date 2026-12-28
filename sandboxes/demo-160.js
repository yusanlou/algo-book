// 160 · 取石子对局
BookLab(160, (lab) => {
  const {
    green,
    red,
    gold,
    muted,
    colors,
    abs,
    floor,
    round,
    seq,
    sum,
    rand,
    disk,
    line,
    txt,
    head,
    act,
    mode,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let piles = [3, 5, 7],
    turn = 0,
    hint = null,
    msg = '点一颗石子，取走它和右边所有石子。';
  const xor = () => piles.reduce((a, b) => a ^ b, 0),
    bin = (v) => v.toString(2).padStart(4, '0');
  function best() {
    const x = xor(),
      i = piles.findIndex((z) => (z ^ x) < z);
    if (i >= 0) return [i, piles[i] ^ x];
    const j = piles.findIndex(Boolean);
    return [j, piles[j] - 1];
  }
  const duel = mode(['对战电脑', '双人轮流'], 0, () => {
    if (!duel() && turn && sum(piles)) move(...best());
  });
  function move(i, n) {
    const taken = piles[i] - n;
    if (taken <= 0 || n < 0) return;
    piles[i] = n;
    hint = null;
    msg =
      (turn ? (duel() ? '乙' : '电脑') : '甲') + '从第 ' + (i + 1) + ' 堆取了 ' + taken + ' 颗。';
    if (!sum(piles)) {
      msg += '拿到最后一颗，获胜！';
      return;
    }
    turn = 1 - turn;
    if (!duel() && turn) move(...best());
  }
  act('提示', () => {
    if (sum(piles)) {
      hint = best();
      msg = xor()
        ? '选中金框里的石子，能把异或值归零。'
        : '这是劣势局面，没有能继续保持零的合法走法。金框示范一种选择。';
    }
  });
  act('走一步好棋', () => {
    if (sum(piles)) move(...best());
  });
  act('新局', () => {
    turn = 0;
    hint = null;
    piles = seq(3, () => 1 + floor(rand() * 9));
    msg = '甲先手。';
  });
  touch((x, y) => {
    const i = round((y - 103) / 85),
      n = round((x - 98) / 44);
    if (i >= 0 && i < 3 && abs(y - 103 - i * 85) < 36) move(i, n);
  });
  draw(() => {
    head('取石子 · 普通规则', '每次只取一堆');
    piles.forEach((v, i) => {
      const y = 103 + i * 85;
      txt(i + 1, 36, y, muted);
      line(73, y + 26, 485, y + 26, '#42566c', 2);
      seq(v, (j) => {
        disk(98 + j * 44, y, 17, colors[i]);
        disk(93 + j * 44, y - 5, 5, '#ffffff88');
        if (hint && hint[0] === i && j >= hint[1]) disk(98 + j * 44, y, 21, null, gold, 2);
      });
      txt(bin(v), 562, y, colors[i], 23);
    });
    line(504, 310, 620, 310, muted);
    txt('按位异或', 420, 346, muted);
    txt(bin(xor()), 562, 346, xor() ? green : red, 25);
    metrics(
      sum(piles) ? '轮到' : '赢家',
      turn ? (duel() ? '乙' : '电脑') : '甲',
      '剩下 ' + sum(piles) + ' 颗',
      '异或值',
      xor(),
      sum(piles) ? (xor() ? '存在必胜走法' : '对手可控制局面') : '本局结束'
    );
    say(msg);
  });
});
