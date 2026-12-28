// 279 · 背包把重心拉向哪边
BookLab(279, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    hypot,
    clamp,
    nearest,
    rect,
    disk,
    poly,
    line,
    txt,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;

  const feet = [
    [138, 123],
    [174, 326],
    [454, 310],
    [483, 114],
  ];
  let up = 1,
    bag = [311, 211],
    drag = false;
  const helper = mode(['显示辅助线', '隐藏辅助线'], 0, () => {}, '提示');
  const weight = range('背包相对体重', 20, 300, 110, 10, '%');
  function switchFoot(i) {
    up = up === i ? -1 : i;
  }
  act('轮换抬脚', () => switchFoot((up + 1) % 4), 'btn-action');
  act('四脚着地', () => (up = -1));
  touch(
    (x, y, down) => {
      if (down) {
        const i = nearest(feet, x, y, 29);
        drag = i < 0 && y > 52;
        if (i >= 0) switchFoot(i);
      }
      if (drag) bag = [clamp(x, 49, 592), clamp(y, 82, 370)];
    },
    true,
    () => (drag = false)
  );
  draw(() => {
    const pts = feet.filter((p, i) => i !== up);
    const c = [
      (31000 + bag[0] * weight()) / (100 + weight()),
      (21600 + bag[1] * weight()) / (100 + weight()),
    ];
    let margin = Infinity,
      closest;
    pts.forEach(([x, y], i) => {
      const [u, v] = pts[(i + 1) % pts.length],
        len = hypot(u - x, v - y);
      const d = ((v - y) * (c[0] - x) - (u - x) * (c[1] - y)) / len;
      if (d < margin) {
        margin = d;
        closest = [i, (i + 1) % pts.length];
      }
    });
    const safe = margin >= 0,
      color = safe ? green : red;
    grid(0, 48, 640, 340, 32, '#193550');
    head('俯视负重试验', helper() ? '先猜，再打开辅助线' : safe ? '重心在支撑区内' : '重心已越界');
    if (!helper()) poly(pts, color + '23', color, 2);
    feet.forEach(([x, y], i) => {
      line(i < 2 ? 232 : 392, 215, x, y, up === i ? '#526076' : '#7296aa', 15);
      disk(x, y, 22, up === i ? dark : '#274660', up === i ? red : blue, 3);
      txt(up === i ? '抬' : i + 1, x, y, up === i ? red : white, 16);
    });
    rect(192, 157, 241, 118, '#658e98', 54, '#b0e1d7', 2);
    rect(400, 175, 71, 81, '#87afbe', 29);
    for (const y of [195, 235]) {
      disk(444, y, 6, dark);
      disk(445, y - 2, 2, white);
    }
    line(310, 216, ...bag, gold, 3, [6, 5]);
    rect(bag[0] - 28, bag[1] - 22, 56, 44, '#9b682d', 8, gold, 2);
    line(bag[0] - 16, bag[1] - 20, bag[0] - 16, bag[1] + 20, gold, 5);
    line(bag[0] + 16, bag[1] - 20, bag[0] + 16, bag[1] + 20, gold, 5);
    if (!helper()) {
      line(...pts[closest[0]], ...pts[closest[1]], color, 4);
      disk(...c, 10, dark, white, 2);
      disk(...c, 5, color);
    }
    txt('点脚掌切换着地状态，拖动金色背包', 320, 383, muted, 15);
    metrics(
      '着地脚掌',
      pts.length + ' 只',
      up < 0 ? '全部着地' : '抬起第 ' + (up + 1) + ' 只脚',
      '最小支撑余量',
      helper() ? '待核对' : margin.toFixed(1) + ' px',
      helper() ? '先猜测倾倒方向' : '到边界直线的有符号距离'
    );
    say(
      helper()
        ? '哪条边最可能成为倾倒的支点？打开辅助线检查。'
        : '白圈是重心投影，粗线是最容易越过的一边。把背包挪向抬起的脚再试。'
    );
  });
});
