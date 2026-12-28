// 278 · 材料也有记忆
BookLab(278, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    dark,
    min,
    max,
    round,
    clamp,
    seq,
    rect,
    path,
    poly,
    line,
    arrow,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;

  let lastDepth = 0,
    plastic = [[], []];
  const yieldRight = range('右侧屈服点', 5, 65, 40, 1, ' px', fresh);
  const depth = range('压入深度', 0, 82, 0, 1, ' px', press);
  const goal = range('目标凹痕', 5, 55, 22, 1, ' px');
  const curve = (x) => (x * x) / 82;
  function fresh() {
    lastDepth = 0;
    depth.set(0, false);
    plastic = [seq(235, () => 0), seq(235, () => 0)];
  }
  function press() {
    lastDepth = max(lastDepth, depth());
    plastic.forEach((a, k) => {
      for (let j = 0; j < a.length; j++)
        a[j] = max(a[j], depth() - curve(j - 117) - (k ? yieldRight() : 20));
    });
  }
  fresh();
  act('再压 10 px', () => depth.set(min(82, depth() + 10)), 'btn-action');
  act('松开冲头', () => depth.set(0));
  act('换新材料', fresh);
  touch((x, y) => {
    if (y > 115 && y < 310) depth.set(clamp(round(y - 200), 0, 82));
  }, true);
  draw(() => {
    head('相同冲头，不同屈服点', '压得最深 ' + lastDepth + ' px');
    plastic.forEach((a, k) => {
      const x = 166 + k * 308,
        c = k ? blue : gold;
      const top = a.map((d, j) => [x + j - 117, 200 + max(d, depth() - curve(j - 117))]);
      const y = 200 + depth() - (depth() ? 0 : 33);
      rect(x - 33, 49, 66, y - 84, '#647f96', 4);
      poly(
        [[x - 66, y - 60], [x + 66, y - 60], ...seq(133, (j) => [x + 66 - j, y - curve(j - 66)])],
        '#b9cfde',
        white,
        1
      );
      rect(x - 67, y - 66, 134, 15, '#60839c', 5);
      txt((k ? '右' : '左') + '  ' + (k ? yieldRight() : 20) + ' px', x, y - 29, dark, 16);
      poly([...top, [x + 117, 334], [x - 117, 334]], k ? '#205780' : '#875630');
      for (let j = 5; j < 230; j += 8) line(top[j][0], top[j][1] + 3, top[j][0], 330, c + '54', 2);
      path(top, c, 3);
      line(x - 136, 200, x + 136, 200, white, 1, [4, 5]);
      line(x - 131, 200 + goal(), x + 131, 200 + goal(), green, 2, [6, 5]);
      if (a[117] > 0) arrow(x + 70, 200, x + 70, 200 + a[117], white, 2);
      txt('永久凹痕 ' + a[117] + ' px', x, 368, c, 18);
    });
    metrics(
      '左侧松手后',
      plastic[0][117] + ' px',
      '屈服点固定 20 px',
      '右侧松手后',
      plastic[1][117] + ' px',
      '目标 ' + goal() + ' px'
    );
    say(
      depth()
        ? '拖动冲头下压，再松开。绿色虚线是目标深度，白色虚线是原表面。'
        : plastic[1][117] === goal()
          ? '右侧凹痕刚好到达目标。'
          : '调右侧屈服点会换上两块新材料。已留下的凹痕不会因小力重压而消失。'
    );
  });
});
