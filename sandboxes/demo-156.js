// 156 · 骰子工坊
BookLab(156, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    floor,
    clamp,
    seq,
    rand,
    nearest,
    rect,
    disk,
    txt,
    head,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let dice = [2, 6, 4],
    k = 0,
    slots = [0, 0, 0],
    tools = 2,
    msg = '先选骰子，再选工作台。每轮可以改面两次。';
  const good = [(v) => v === 1, (v) => v % 2 === 0, (v) => v >= 5],
    titles = ['一点 · 点灯', '偶数 · 供水', '五点以上 · 锻造'];
  function action(i) {
    if (k < 0 || slots[i] || !good[i](dice[k])) {
      msg = slots[i] ? '这座工作台已经开工。' : '点数不符合要求，换一颗或试试改面。';
      return;
    }
    slots[i] = dice.splice(k, 1)[0];
    k = dice.length ? 0 : -1;
    msg = slots.every(Boolean) ? '三座工坊全部开工！' : '放置成功，已用的骰子留在工坊里。';
  }
  act('翻到背面', () => {
    if (k < 0 || !tools) {
      msg = '没有可用的骰子或改面机会了。';
      return;
    }
    dice[k] = 7 - dice[k];
    tools--;
    msg = '翻面后变成 ' + dice[k] + ' 点。';
  });
  act('平分偶数', () => {
    if (k < 0 || !tools || dice[k] % 2) {
      msg = '平分需要一颗偶数骰和一次改面机会。';
      return;
    }
    dice[k] /= 2;
    dice.push(dice[k]);
    tools--;
    msg = '两颗各 ' + dice[k] + ' 点，可以分别放置。';
  });
  act('再掷一轮', () => {
    dice = seq(3, () => 1 + floor(rand() * 6));
    k = 0;
    slots.fill(0);
    tools = 2;
    msg = '新一轮开始。试着让三座工坊都开工。';
  });
  const pos = (i) => 320 + (i - (dice.length - 1) / 2) * 106;
  touch((x, y) => {
    if (y < 215) {
      const j = nearest(
        dice.map((_, i) => [pos(i), 134]),
        x,
        y,
        65
      );
      if (j >= 0) k = j;
    } else action(clamp(floor((x - 23) / 200), 0, 2));
  });
  function die(x, y, v, c) {
    rect(x - 38, y - 38, 76, 76, c, 13);
    for (const j of [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][
      v - 1
    ])
      disk(x + ((j % 3) - 1) * 21, y + (floor(j / 3) - 1) * 21, 6, dark);
  }
  draw(() => {
    head('骰子工坊', '金色为选中骰子');
    dice.forEach((v, i) => die(pos(i), 131, v, i === k ? gold : white));
    if (!dice.length) txt('已分配完毕', 320, 135);
    slots.forEach((v, i) => {
      const x = 120 + 200 * i,
        ok = k >= 0 && good[i](dice[k]);
      rect(x - 89, 218, 178, 155, '#20344b', 14, v ? green : ok ? gold : muted, 2);
      txt(titles[i], x, 247, v ? green : ok ? gold : muted, 17);
      if (v) die(x, 312, v, green);
      else txt(ok ? '可放置' : '等待', x, 314, ok ? gold : muted, 20);
    });
    metrics(
      '开工数量',
      slots.filter(Boolean).length + ' / 3',
      '每台限放一次',
      '改面机会',
      tools + ' 次',
      '翻面或拆分共用'
    );
    say(msg);
  });
});
