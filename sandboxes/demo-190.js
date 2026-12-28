// 190 · 旁白的两扇门
BookLab(190, (lab) => {
  const {
    W,
    green,
    red,
    gold,
    purple,
    white,
    dark,
    colors,
    seq,
    rect,
    disk,
    txt,
    head,
    diamond,
    scene,
    block,
    hero,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let rebellion = 0,
    step = 0,
    ending = '',
    lineText = '请从左门离开，右边还没修好。',
    seen = new Set();
  function start() {
    step = rebellion = 0;
    ending = '';
    lineText = '请从左门离开，右边还没修好。';
  }
  function end(s, t) {
    ending = s;
    seen.add(s);
    lineText = t;
  }
  function choose(i) {
    if (ending) return;
    if (rebellion >= 3) {
      if (i === 2) end('接管', '旁白下班了。换你来讲下一段故事。');
      else end('出走', '你从布景背后走了出去，外面正在下雪。');
      return;
    }
    step++;
    if (i !== 0) rebellion++;
    if (rebellion === 3) lineText = '门都是我画的。这是控制室，千万别按红钮。';
    else if (step >= 4) end('回家', '灯亮了。欢迎回家，今天就讲到这里。');
    else if (i === 0)
      lineText = rebellion ? '这回你走对了。下一间也请走左门。' : '很好。再穿过左门就近一些了。';
    else
      lineText =
        rebellion === 1
          ? '咦，你从哪儿发现那条路的？请走左门。'
          : '等等！你又没听我的。左门，就这一次。';
  }
  act('左门', () => choose(0));
  act('右门', () => choose(1));
  act('按红钮', () => choose(2));
  act('重讲故事', start);
  touch((x, y) => {
    if (y > 140) choose(x < 254 ? 0 : x > 386 ? 1 : 2);
  });
  draw(() => {
    scene();
    rect(0, 48, W, 352, rebellion >= 3 ? '#291533c9' : '#19243a55');
    block(0, 337, 640, 63);
    head(
      ending ? '结局 · ' + ending : rebellion >= 3 ? '控制室' : '第 ' + (step + 1) + ' 间',
      '旁白手记'
    );
    rect(22, 66, 596, 67, white, 12);
    txt(lineText, 320, 100, dark, 19, 'center', 568);
    for (let i = 0; i < 2; i++) {
      const x = 158 + 324 * i,
        c = rebellion >= 3 ? purple : colors[i];
      rect(x - 69, 160, 138, 177, dark, 11, c, 5);
      if (!ending) {
        rect(x - 54, 176, 108, 161, c + '55', 4);
        disk(x + 32, 269, 7, gold);
        txt(i ? '右' : '左', x, 218, white, 25);
      } else diamond(x, 250, 31, c);
    }
    rect(300, 242, 40, 95, '#43516a', 4);
    disk(320, 234, 27, red, white, 3);
    hero(257, 337, green, 1.25);
    if (rebellion >= 3) seq(8, (i) => rect(113 + i * 54, 360, 35, 9, colors[i], 3));
    metrics(
      '反抗次数',
      rebellion + ' / 3',
      '本轮行动 ' + step + ' 次',
      '已见结局',
      seen.size + ' / 3',
      [...seen].join(' · ') || '尚未到达'
    );
    say(
      ending
        ? '点「重讲故事」再走另一条路，已见结局会保留。'
        : rebellion >= 3
          ? '旁白换了场景。开门或者按红钮会走向不同结局。'
          : '走左门四次会回家。走右门和按红钮都算一次反抗。'
    );
  });
});
