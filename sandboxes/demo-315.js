// 315 · 去金矿还是去蓝矿
BookLab(315, (lab) => {
  const {
    head,
    rect,
    disk,
    txt,
    poly,
    diamond,
    gold,
    blue,
    muted,
    white,
    dark,
    range,
    act,
    touch,
    rand,
    seq,
    draw,
    metrics,
    say,
  } = lab;
  const names = ['金矿', '蓝矿'],
    colors = [gold, blue];
  let choice = -1,
    open = false,
    win = -1,
    team = [],
    history = [],
    score = 0;
  const follow = range('跟随上轮赢家', 0, 20, 8, 1, ' 人');
  function choose(i) {
    if (open) {
      open = false;
      team = [];
    }
    choice = i;
  }
  function reveal() {
    if (open || choice < 0) return;
    team = [choice, ...seq(20, (i) => (i < follow() && win >= 0 ? win : Number(rand() < 0.5)))];
    win = team.filter((j) => j === 0).length < 11 ? 0 : 1;
    const got = win === choice;
    if (got) score++;
    history.push({ win, choice, got, players: team.filter((j) => j === win).length });
    open = true;
  }
  act('暗选金矿', () => choose(0));
  act('暗选蓝矿', () => choose(1));
  const revealButton = act('翻开选择', reveal, 'btn-action');
  touch((x, y) => {
    if (y > 55 && y < 300) choose(x < 320 ? 0 : 1);
  });
  draw(() => {
    revealButton.disabled = open || choice < 0;
    const last = history.at(-1);
    head(
      '第 ' + (history.length + (open ? 0 : 1)) + ' 轮  ·  21 人',
      open
        ? last.players === 0
          ? '无人得分'
          : names[win] + ' 少数得分'
        : win < 0
          ? '首轮自由选择'
          : '上轮人少  ·  ' + names[win]
    );
    for (const j of [0, 1]) {
      const x = 17 + j * 313,
        c = colors[j],
        n = team.filter((v) => v === j).length;
      rect(x, 64, 292, 228, '#112b45', 14, choice === j ? gold : '#33516a', choice === j ? 3 : 1);
      poly(
        [
          [x + 8, 142],
          [x + 78, 90],
          [x + 111, 122],
          [x + 194, 76],
          [x + 284, 142],
        ],
        c + '20'
      );
      diamond(x + 51, 107, 22, c);
      txt(names[j], x + 126, 95, c, 20);
      txt(open ? n + ' 人' : choice === j ? '已选' : '待选', x + 267, 107, white, 19, 'right');
      if (open) {
        for (let i = 0; i < n; i++) {
          const u = x + 32 + 38 * (i % 7),
            v = 169 + 44 * Math.floor(i / 7);
          disk(u, v, 14, c, i === 0 && choice === j ? gold : dark, 3);
          if (i === 0 && choice === j) txt('你', u, v, dark, 15);
          else {
            disk(u - 4, v - 2, 2, dark);
            disk(u + 4, v - 2, 2, dark);
          }
        }
        if (!n) txt('矿区空空', x + 146, 207, muted, 17);
      } else {
        txt('？', x + 146, 198, c, 45);
        txt('其他人尚未亮牌', x + 146, 261, muted, 16);
      }
    }
    txt('最近 12 轮  ·  颜色是少数方，勾号表示你得分', 319, 319, muted, 15);
    for (let i = 0; i < 12; i++) {
      const x = 56 + i * 48,
        h = history.slice(-12)[i];
      disk(x, 362, 16, h ? colors[h.win] : '#233851');
      if (h) txt(h.got ? '✓' : h.players ? '×' : '空', x, 362, dark, 17);
    }
    metrics(
      '个人得分',
      score + ' 分',
      '共翻牌 ' + history.length + ' 轮',
      '少数方人数',
      open ? last.players + ' 人' : '未揭晓',
      open ? names[win] : '每轮同时决定'
    );
    say(
      open
        ? (last.got ? '选对了，得 1 分。' : '这轮没有得分。') + '再选矿区开始下一轮。'
        : choice < 0
          ? '先暗选一座矿区。'
          : '已选' + names[choice] + '，翻开其他人的选择吧。'
    );
  });
});
