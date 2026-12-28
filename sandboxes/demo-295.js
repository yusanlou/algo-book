// 295 · 穿过三道门
BookLab(295, (lab) => {
  const {
    touch,
    range,
    act,
    head,
    rect,
    path,
    txt,
    disk,
    line,
    draw,
    dist,
    sum,
    nearest,
    clamp,
    metrics,
    say,
    blue,
    gold,
    green,
    white,
    muted,
    abs,
  } = lab;
  const start = [48, 221],
    end = [592, 221],
    doors = [
      [176, 151],
      [320, 268],
      [464, 138],
    ];
  const width = range('门洞高度', 66, 160, 116, 2, ' px'),
    radius = range('角色半径', 0, 29, 9, 1, ' px');
  let drag = -1;
  act('三门对齐', () => doors.forEach((p) => (p[1] = 221)));
  act('错开中门', () => (doors[1][1] = doors[1][1] < 221 ? 300 : 139));
  touch((x, y, down) => {
    if (down) drag = doors.findIndex((p) => abs(p[0] - x) < 54);
    if (drag >= 0) doors[drag][1] = clamp(y, 134, 306);
  }, true);
  function funnel() {
    const portals = [...doors, end],
      path = [start],
      half = width() / 2 - radius();
    let i = 0;
    // 门洞全都竖直，用斜率表示从拐点出发还能穿过各扇门的视线范围。
    while (i < portals.length) {
      const [x, y] = path[path.length - 1];
      let low = -Infinity,
        high = Infinity,
        top,
        bottom;
      for (let j = i; j < portals.length; j++) {
        const [u, v] = portals[j],
          r = j === 3 ? 0 : half,
          a = (v - r - y) / (u - x),
          b = (v + r - y) / (u - x);
        if (a > high + 1e-9 || b < low - 1e-9) {
          const [p, index] = a > high ? bottom : top;
          path.push(p);
          i = index + 1;
          break;
        }
        if (a > low) {
          low = a;
          top = [[u, v - r], j];
        }
        if (b < high) {
          high = b;
          bottom = [[u, v + r], j];
        }
        if (j === 3) {
          path.push(end);
          i = 4;
        }
      }
    }
    return path;
  }
  const len = (ps) => sum(ps.slice(1).map((p, i) => dist(p, ps[i])));
  draw(() => {
    const raw = [start, ...doors, end],
      best = funnel(),
      a = len(raw),
      b = len(best);
    lab.grid(0, 48, 640, 352, 32, '#1f374e');
    for (const [x, y] of doors) {
      const r = width() / 2;
      for (const [u, v] of [
        [48, y - r],
        [y + r, 400],
      ]) {
        rect(x - 10, u, 20, v - u, '#49627b', 3);
        rect(x - 8, u + 1, 4, Math.max(0, v - u - 2), '#7f9ab4', 2);
      }
      for (const j of [-1, 1]) {
        rect(x - 16, y + j * r - 3, 32, 6, gold, 2);
        line(x, y + j * r, x, y + j * (r - radius()), '#ff8b70', 5);
      }
      line(x, y - r + radius(), x, y + r - radius(), gold, 2);
      disk(x, y, 6, gold);
    }
    path(raw, white, 2, [6, 6]);
    path(best, green, 4);
    best.forEach((p, i) => {
      disk(...p, 6, green, white);
      if (i && i < best.length - 1) disk(...p, radius(), green + '25', green, 1.5);
    });
    txt('起点', 48, 191, muted, 15);
    txt('出口', 592, 191, muted, 15);
    head('上下拖动任意一道门', '白虚线走中心  ·  绿线收紧');
    metrics(
      '门中心路线',
      a.toFixed(1) + ' px',
      '固定经过三个中心',
      '漏斗路线',
      b.toFixed(1) + ' px',
      best.length - 2 + ' 个拐点'
    );
    say(
      best.length === 2
        ? '已有一条直线穿过全部门洞，无需拐弯。'
        : '紧贴可行边界比逐个走到门中央少走 ' + (a - b).toFixed(1) + ' 像素。'
    );
  });
});
