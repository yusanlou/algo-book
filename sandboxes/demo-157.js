// 157 · 灯塔失窃案
BookLab(157, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    dark,
    colors,
    floor,
    clamp,
    seq,
    rand,
    rect,
    disk,
    txt,
    head,
    hero,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const names = ['阿川', '小贝', '北星', '明月'],
    labels = ['门禁', '值班簿', '鞋印'],
    rows = [
      [0, 1, 0, 1],
      [0, 0, 1, 1],
      [0, 1, 1, 0],
    ],
    words = [
      ['西门', '东门'],
      ['白班', '夜班'],
      ['短靴', '长靴'],
    ];
  let key = 2,
    reveal = [],
    answer = -1;
  function check(i) {
    if (!reveal.includes(i)) reveal.push(i);
    answer = -1;
  }
  act('查门禁', () => check(0));
  act('查值班簿', () => check(1));
  act('查鞋印', () => check(2));
  act('换一案', () => {
    key = (key + 1 + floor(rand() * 3)) % 4;
    reveal = [];
    answer = -1;
  });
  touch((x, y) => {
    if (x >= 139) answer = clamp(floor((x - 139) / 119), 0, 3);
    else if (y > 171) check(clamp(floor((y - 175) / 58), 0, 2));
  });
  draw(() => {
    const viable = (i) => reveal.every((j) => rows[j][i] === rows[j][key]),
      left = seq(4).filter(viable);
    head('谁拿走了灯塔钥匙？', '点头像指认');
    seq(4, (i) => {
      const x = 198 + i * 119;
      disk(x, 101, 37, dark, answer === i ? gold : viable(i) ? green : muted, 3);
      hero(x, 123, viable(i) ? colors[i] : muted);
      txt(names[i], x, 155, viable(i) ? white : muted);
    });
    rows.forEach((row, j) => {
      const y = 208 + j * 58,
        seen = reveal.includes(j);
      txt(labels[j], 67, y - 10, muted, 15);
      txt(seen ? words[j][row[key]] : '待查', 67, y + 12, seen ? gold : white, 17);
      row.forEach((v, i) => {
        const ok = v === row[key],
          c = seen ? (ok ? green : red) : muted;
        rect(148 + i * 119, y - 23, 101, 46, c + '1a', 8, c);
        txt(words[j][v] + (seen ? (ok ? ' ✓' : ' ×') : ''), 198 + i * 119, y, c, 17);
      });
    });
    txt(left.map((i) => names[i]).join('　·　') + ' 仍有可能', 320, 375, green, 17);
    metrics(
      '候选人',
      left.length + ' 人',
      '共四名嫌疑人',
      '已查线索',
      reveal.length + ' / 3',
      answer === -1 ? '尚未指认' : '指认 ' + names[answer]
    );
    say(
      answer !== -1
        ? answer === key
          ? '找对了，钥匙在' +
            names[key] +
            '手里。' +
            (left.length > 1 ? '目前线索还不能排除其他人。' : '证据也能唯一确定身份。')
          : '这次猜错了。继续找线索，看看哪些条件互相冲突。'
        : left.length === 1
          ? '只有一人满足所有条件，点头像指认。'
          : '表格列出了每个人的特征。调查后，红叉表示与证据不符。'
    );
  });
});
