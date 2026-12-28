// 294 · 护罩要开多大
BookLab(294, (lab) => {
  const {
    range,
    act,
    touch,
    nearest,
    dist,
    clamp,
    disk,
    head,
    txt,
    line,
    metrics,
    say,
    ctx,
    draw,
    abs,
    green,
    red,
    blue,
    white,
    gold,
    dark,
  } = lab;
  const pts = [
    [189, 127],
    [239, 285],
    [293, 189],
    [354, 318],
    [452, 161],
    [365, 211],
    [322, 251],
  ];
  let drag = -1;
  const cap = range('护罩半径', 45, 260, 135, 1, ' px');
  act('一人掉队', () => {
    pts[4] = [587, 145];
  });
  act('队员靠拢', () =>
    pts.forEach((p) => {
      p[0] = 320 + 0.75 * (p[0] - 320);
      p[1] = 224 + 0.75 * (p[1] - 224);
    })
  );
  touch((x, y, down) => {
    if (down) drag = nearest(pts, x, y, 42);
    if (drag !== -1) pts[drag] = [clamp(x, 18, 622), clamp(y, 66, 378)];
  }, true);
  function enclose() {
    let best = { r: Infinity };
    function test(o, ids) {
      const r = dist(o, pts[ids[0]]);
      if (r < best.r && pts.every((p) => dist(p, o) <= r + 1e-7)) best = { o, r, ids };
    }
    // 人数很少时可以穷举直径和三点外接圆。
    pts.forEach(([x, y], i) => {
      test([x, y], [i]);
      for (let j = 0; j < i; j++) {
        const a = pts[j][0] - x,
          b = pts[j][1] - y;
        test([x + a / 2, y + b / 2], [i, j]);
        for (let k = 0; k < j; k++) {
          const c = pts[k][0] - x,
            d = pts[k][1] - y,
            t = 2 * (a * d - b * c);
          if (abs(t) < 1e-8) continue;
          const u = a * a + b * b,
            v = c * c + d * d;
          test([x + (u * d - v * b) / t, y + (a * v - c * u) / t], [i, j, k]);
        }
      }
    });
    return best;
  }
  draw(() => {
    const { o, r, ids } = enclose(),
      [x, y] = o;
    const safe = (p) => dist(o, p) <= cap() + 1e-7,
      n = pts.filter(safe).length;
    lab.grid(0, 48, 640, 352, 32, '#1c344b');
    disk(x, y, r, '#8acaeb0b', white, 2);
    ctx.setLineDash([7, 5]);
    disk(x, y, cap(), '#2796d532', blue, 2.5);
    ctx.setLineDash([]);
    ids.forEach((i) => line(x, y, ...pts[i], gold, 1.3, [5, 5]));
    line(x - 7, y, x + 7, y, white, 2);
    line(x, y - 7, x, y + 7, white, 2);
    pts.forEach((p, i) => {
      if (ids.includes(i)) disk(...p, 16, null, gold, 2);
      disk(...p, 12, safe(p) ? green : red, dark);
      txt(i + 1, ...p, dark, 15);
    });
    head('拖动数字队员', '白圈求最小  ·  蓝圈看上限');
    metrics(
      '最小半径',
      r.toFixed(1) + ' px',
      ids.length + ' 人定圆',
      '同心护罩内',
      n + ' / ' + pts.length + ' 人',
      n === pts.length ? '已覆盖全队' : '仍有队员在外'
    );
    say(
      n === pts.length
        ? '现在能罩住全队。移动没有金环的队员，看圆心何时才会挪动。'
        : '全员原地不动时，护罩半径至少要调到 ' + Math.ceil(r - 1e-7) + ' 像素。'
    );
  });
});
