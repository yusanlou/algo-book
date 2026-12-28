// 158 · 兵器平衡台
BookLab(158, (lab) => {
  const {
    green,
    red,
    white,
    muted,
    dark,
    ceil,
    round,
    seq,
    rand,
    nearest,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const pts = [
      [2, 9],
      [4, 7],
      [5, 4],
      [6, 6],
      [8, 3],
      [9, 2],
      [3, 3],
    ],
    names = ['盾', '锤', '刀', '枪', '弓', '矛', '斧'];
  let k = 2;
  const atk = range('攻击', 1, 10, 5, 1, '', (v) => (pts[k][0] = v)),
    def = range('防御', 1, 10, 4, 1, '', (v) => (pts[k][1] = v));
  const pos = (p) => [62 + 52 * p[0], 349 - p[1] * 26],
    dom = (i) =>
      pts.findIndex(
        ([x, y]) => x >= pts[i][0] && y >= pts[i][1] && (x > pts[i][0] || y > pts[i][1])
      );
  function select(i) {
    k = i;
    atk.set(pts[i][0]);
    def.set(pts[i][1]);
  }
  act('下一把', () => select((k + 1) % pts.length));
  act('随机重配', () => {
    pts.forEach((p) => {
      p[0] = ceil(rand() * 10) || 1;
      p[1] = ceil(rand() * 10) || 1;
    });
    select(k);
  });
  touch((x, y, first) => {
    if (first) {
      const j = nearest(pts.map(pos), x, y, 32);
      if (j >= 0) {
        select(j);
        return;
      }
    }
    atk.set(round((x - 62) / 52));
    def.set(round((349 - y) / 26));
  }, true);
  draw(() => {
    const front = seq(pts.length)
        .filter((i) => dom(i) < 0)
        .sort((a, b) => pts[a][0] - pts[b][0]),
      j = dom(k);
    head('同价武器 · 攻防取舍', '绿线上的点各有所长');
    seq(11, (i) => {
      line(62, 349 - i * 26, 582, 349 - i * 26, '#32475d', 1);
      line(62 + i * 52, 89, 62 + i * 52, 349, '#32475d', 1);
      if (i % 2 === 0) {
        txt(i, 62 + i * 52, 370, muted, 14);
        txt(i, 41, 349 - i * 26, muted, 14);
      }
    });
    txt('防御', 64, 66, white, 15);
    txt('攻击', 608, 370, white, 15);
    const [x, y] = pos(pts[k]);
    rect(x, 89, 582 - x, y - 89, '#ffce7112');
    path(
      front.map((i) => pos(pts[i])),
      green,
      4
    );
    if (j >= 0) path([pos(pts[k]), pos(pts[j])], red, 3, [7, 5]);
    for (const i of [...seq(pts.length).filter((i) => i !== k), k]) {
      const [x, y] = pos(pts[i]);
      disk(x, y, 17, dom(i) < 0 ? green : red, i === k ? white : dark, i === k ? 4 : 2);
      txt(names[i], x, y, dark, 16);
    }
    metrics(
      '当前武器',
      names[k],
      pts[k].join(' 攻 / ') + ' 防',
      '前沿武器',
      front.length + ' 把',
      '共 ' + pts.length + ' 把'
    );
    say(
      j < 0
        ? '没有别的武器能在攻防都不吃亏的同时还胜过它一项。'
        : '红虚线指向「' + names[j] + '」。它的攻防都不比「' + names[k] + '」低，至少一项更高。'
    );
  });
});
