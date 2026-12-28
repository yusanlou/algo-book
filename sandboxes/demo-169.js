// 169 · 直走还是绕圈
BookLab(169, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    dark,
    sin,
    cos,
    PI,
    abs,
    hypot,
    min,
    max,
    ceil,
    round,
    seq,
    mod,
    rect,
    disk,
    path,
    line,
    arrow,
    head,
    grid,
    hero,
    act,
    range,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let walked = 32;
  const turn = range('每米转角', -12, 12, 5, 0.5, '°'),
    speed = range('演示速度', 1, 15, 6, 1, ' 米/秒');
  act('走直线', () => turn.set(0));
  act('走一整圈', () => {
    if (!turn()) turn.set(6);
    walked = 360 / abs(turn());
    stop();
  });
  act('回到起点', () => {
    walked = 0;
    play();
  });
  animate((dt) => (walked = mod(walked + dt * speed(), 760)));
  draw(() => {
    const k = (turn() * PI) / 180,
      N = max(1, ceil(walked / 0.5));
    const pts = seq(N + 1, (i) => {
      const d = (i * walked) / N;
      return k ? [(1 - cos(k * d)) / k, -sin(k * d) / k] : [0, -d];
    });
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]),
      scale = 256 / max(10, max(...xs) - min(...xs), max(...ys) - min(...ys));
    const arr = pts.map(([x, y]) => [
      163 + (x - (min(...xs) + max(...xs)) / 2) * scale,
      213 + (y - (min(...ys) + max(...ys)) / 2) * scale,
    ]);
    head('实际轨迹 · 俯视', '虚拟画面 · 直行');
    grid(12, 64, 304, 304, 19);
    path(arr, green, 4);
    let [x, y] = arr.at(-1);
    disk(...arr[0], 7, gold);
    arrow(x, y, x + 22 * sin(k * walked), y - 22 * cos(k * walked), white, 4);
    rect(330, 62, 296, 308, '#1f3754', 8);
    for (const [a, b] of [
      [345, 450],
      [612, 506],
    ])
      line(a, 370, b, 149, blue, 4);
    for (let i = 0; i < 10; i++) {
      const v = mod(i + walked / 4, 10) / 10;
      line(450 - 105 * v * v, 149 + 221 * v * v, 506 + 106 * v * v, 149 + 221 * v * v, muted, 2);
    }
    rect(450, 104, 56, 45, dark, 4, gold, 2);
    hero(478, 327, green, 1.2);
    metrics(
      '累计路程',
      walked.toFixed(1) + ' 米',
      '方向改变 ' + round(walked * turn()) + '°',
      '离起点',
      hypot(...pts.at(-1)).toFixed(1) + ' 米',
      k ? '半径 ' + abs(1 / k).toFixed(1) + ' 米' : '直线前进'
    );
    say(
      '金点是起点，白箭头是当前朝向。' +
        (k ? '左图已经转弯，右图的门却始终在前面。' : '没有转角时，走过的距离等于离起点的距离。')
    );
  });
});
