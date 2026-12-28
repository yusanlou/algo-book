// 187 · 动词实验室
BookLab(187, (lab) => {
  const {
    green,
    red,
    white,
    muted,
    dark,
    colors,
    floor,
    clamp,
    seq,
    rand,
    rect,
    txt,
    head,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const columns = [
      ['敲击', '连接', '喂食', '铺设'],
      ['铁锤', '香蕉', '铜线', '木板'],
      ['木箱', '电路', '小猴', '水沟'],
    ],
    tags = [
      ['坚硬', '导电'],
      ['可吃', '柔软'],
      ['柔软', '导电'],
      ['坚硬', '可跨越'],
    ],
    required = ['坚硬', '导电', '可吃', '可跨越'],
    outcomes = ['箱盖裂开，找到一盏灯。', '小灯亮了。', '小猴送你一枚果核。', '水沟上多了一座桥。'];
  let choice = [1, 0, 1],
    msg = '选好三个词，再试一试。',
    ok = null,
    found = new Set();
  function run() {
    const [a, b, c] = choice;
    ok = a === c && tags[b].includes(required[a]);
    if (ok) found.add(a);
    msg = ok
      ? outcomes[a]
      : a !== c
        ? '这个目标不接受「' + columns[0][a] + '」动作。'
        : '需要「' +
          required[a] +
          '」属性。' +
          columns[1][b] +
          '只有「' +
          tags[b].join('、') +
          '」。';
  }
  act('试一试', run, 'btn-action');
  act('随机组合', () => {
    choice = seq(3, () => floor(rand() * 4));
    run();
  });
  touch((x, y) => {
    if (y > 323) {
      run();
      return;
    }
    if (y < 92) return;
    const c = clamp(floor((x - 18) / 203), 0, 2);
    choice[c] = clamp(floor((y - 94) / 55), 0, 3);
    ok = null;
    msg = '点击试一试，检查这条指令。';
  });
  draw(() => {
    head('港口工坊', '动词 + 物品 + 目标');
    columns.forEach((list, j) => {
      const x = 118 + j * 203;
      txt(['动作', '物品', '目标'][j], x, 73, muted, 17);
      list.forEach((s, i) => {
        let v = choice[j] === i;
        rect(x - 90, 95 + i * 55, 180, 47, v ? colors[j] : dark, 9, colors[j]);
        txt(s, x, 119 + i * 55, v ? dark : white, 21);
      });
    });
    rect(28, 328, 584, 52, ok === null ? '#34455c' : ok ? green : red, 9);
    txt(
      '用' +
        columns[1][choice[1]] +
        columns[0][choice[0]] +
        columns[2][choice[2]] +
        '　→　' +
        (ok === null ? '试一试' : ok ? '成功' : '条件不符'),
      320,
      355,
      ok === null ? white : dark,
      20
    );
    metrics(
      '道具属性',
      tags[choice[1]].join('、'),
      columns[1][choice[1]],
      '已解目标',
      found.size + ' / 4',
      '目标与动作也要匹配'
    );
    say(msg);
  });
});
