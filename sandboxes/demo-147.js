// 147 · 拆桥实验
BookLab(147, (lab) => {
  const {
    green,
    red,
    gold,
    dark,
    abs,
    floor,
    seq,
    sum,
    rand,
    rect,
    txt,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    draw,
  } = lab;
  const w = 19,
    h = 10,
    s = 30;
  let tiles,
    strength,
    fall = [],
    lost = 0,
    last;
  const tool = mode(['拆砖', '砌砖']),
    loss = range('每横跨一格的损耗', 5, 40, 20, 5, '', solve);
  function solve() {
    strength = tiles.map(() => -1);
    let q = [];
    tiles.forEach((a, i) => {
      if (a && i >= w * (h - 1)) {
        strength[i] = 100;
        q.push(i);
      }
    });
    for (let k = 0; k < q.length; k++) {
      const i = q[k];
      for (const j of [i - w, i - 1, i + 1]) {
        if (j < 0 || !tiles[j] || abs((i % w) - (j % w)) > 1) continue;
        const value = strength[i] - (j === i - w ? 0 : loss());
        if (value > strength[j]) {
          strength[j] = value;
          q.push(j);
        }
      }
    }
    tiles.forEach((a, i) => {
      if (a && strength[i] < 0) {
        tiles[i] = 0;
        lost++;
        fall.push({ x: i % w, y: floor(i / w), v: 0, dx: rand() * 2 - 1 });
      }
    });
    if (fall.length) play();
  }
  function init() {
    fall = [];
    lost = 0;
    tiles = seq(
      w * h,
      (i) => +(floor(i / w) === 3 || (floor(i / w) > 3 && [2, 9, 16].includes(i % w)))
    );
    solve();
  }
  init();
  act('抽掉中柱', () => {
    tiles[9 + 9 * w] = 0;
    solve();
  });
  act('换木梁', () => {
    loss.set(25);
    init();
  });
  act('换钢梁', () => {
    loss.set(10);
    init();
  });
  touch((x, y, first) => {
    const a = floor((x - 35) / s),
      b = floor((y - 67) / s),
      i = a + b * w;
    if (a < 0 || a >= w || b < 0 || b >= h || (!first && i === last)) return;
    last = i;
    tiles[i] = tool();
    solve();
  }, true);
  animate(
    (dt) => {
      fall = fall.filter((f) => {
        f.v += 24 * dt;
        f.x += f.dx * dt;
        f.y += f.v * dt;
        return f.y < 11.2;
      });
    },
    false,
    () => fall.length > 0
  );
  draw(() => {
    head('桥梁剖面', '方格中的数字是剩余支撑');
    grid(35, 67, w * s, h * s, s);
    tiles.forEach((a, i) => {
      if (!a) return;
      const x = 35 + (i % w) * s,
        y = 67 + floor(i / w) * s,
        v = strength[i];
      rect(x + 1, y + 1, 28, 28, v >= 60 ? green : v >= 25 ? gold : red, 3);
      txt(v, x + 15, y + 16, dark, 14);
    });
    fall.forEach((f) => rect(36 + f.x * s, 68 + f.y * s, 28, 28, red, 4));
    rect(24, 368, 592, 12, '#7a6859', 4);
    metrics(
      '单侧最长悬挑',
      floor(100 / loss()) + ' 格',
      '支撑值为零仍可站住',
      '累计垮塌',
      lost + ' 块',
      '还剩 ' + sum(tiles) + ' 块'
    );
    say(
      '砌砖要从地基或桥面边缘开始。' +
        (lost ? '已掉下的砖不会随材料改变而自动复原。' : '试试抽掉中柱，再调整每格损耗。')
    );
  });
});
