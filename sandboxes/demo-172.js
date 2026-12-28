// 172 · 照片里的桥
BookLab(172, (lab) => {
  const {
    blue,
    gold,
    white,
    abs,
    floor,
    seq,
    rect,
    path,
    poly,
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
  const cols = 17,
    rows = 9,
    side = 30,
    ox = 20,
    oy = 69;
  let map,
    changed = 0,
    msg,
    trail;
  function init() {
    map = seq(cols * rows, (i) => (i % cols < 6 || i % cols > 10 ? 1 : 0));
    changed = 0;
    msg = '把白色取景框移到两岸之间。';
    trail = [];
  }
  init();
  const center = range('桥心横坐标', 2, 14, 7, 1, ' 格'),
    depth = range('照片所在排', 2, 6, 4, 1, ' 排'),
    span = range('照片横向半宽', 1, 5, 2, 1, ' 格');
  const inside = (x, y) =>
    abs(y - depth()) <= 1 &&
    abs(x - center()) <= ((span() + 0.49) * (rows - y + 3)) / (rows - depth() + 3);
  function flood() {
    let q = [68],
      prev = new Map([[68, -1]]);
    trail = [];
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      for (let j of [i + 1, i - 1, i + cols, i - cols])
        if (abs((j % cols) - (i % cols)) <= 1 && map[j] && !prev.has(j)) {
          prev.set(j, i);
          q.push(j);
        }
    }
    if (prev.has(84)) for (let i = 84; i >= 0; i = prev.get(i)) trail.push(i);
  }
  function paste() {
    changed = 0;
    map = map.map((v, i) => {
      const x = i % cols,
        y = floor(i / cols);
      if (!inside(x, y)) return v;
      const b = y === depth() ? 2 : 0;
      if (b !== v) changed++;
      return b;
    });
    flood();
    msg = trail.length
      ? '两岸已连通，金线是从左岸到右岸的一条路线。'
      : '还有缺口。让照片覆盖河道中间五格，再贴一次。';
  }
  act('贴入照片', paste, 'btn-action');
  act('撤掉所有照片', init);
  touch((x, y) => {
    center.set(floor((x - ox) / side));
    depth.set(floor((y - oy) / side));
  }, true);
  draw(() => {
    head('方块世界 · 俯视', '虚线框为裁切面');
    const cx = ox + (center() + 0.5) * side;
    map.forEach((v, i) => {
      let x = ox + (i % cols) * side,
        y = oy + floor(i / cols) * side;
      rect(x, y, 29, 29, [blue + '40', '#3d7968', '#b27c42'][v], 3);
      if (v === 2) line(x + 4, y + 6, x + 25, y + 6, gold);
      if (inside(i % cols, floor(i / cols))) rect(x, y, 29, 29, '#ffffff28', 2, white);
    });
    for (let k of [-1, 1])
      line(
        cx,
        388,
        cx + (k * (span() + 0.49) * side * 12) / (rows - depth() + 3),
        83,
        white,
        1.5,
        [6, 6]
      );
    poly(
      [
        [cx - 12, 388],
        [cx, 367],
        [cx + 12, 388],
      ],
      white
    );
    txt('照片', 583, 105, white, 17);
    rect(542, 136, 84, 70, '#25415c', 5, white);
    seq(5, (i) => rect(548 + i * 15, 160, 13, 18, gold, 2));
    if (trail.length)
      path(
        trail.map((i) => [ox + ((i % cols) + 0.5) * side, oy + (floor(i / cols) + 0.5) * side]),
        gold,
        4
      );
    metrics(
      '上次改动',
      changed + ' 格',
      '桥和空白一起写入',
      '过河路线',
      trail.length ? '已连通' : '未连通',
      trail.length ? trail.length - 1 + ' 步' : '从第 4 排出发'
    );
    say(msg);
  });
});
