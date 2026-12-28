// 274 · 波头的缺口
BookLab(274, (lab) => {
  const {
    green,
    blue,
    gold,
    min,
    max,
    floor,
    clamp,
    rect,
    txt,
    head,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;

  const nx = 90,
    ny = 45,
    N = nx * ny,
    wallX = 35;
  let a,
    barrier = true,
    turn = 0,
    wait = 0;
  const rest = range('休息时间', 2, 21, 10, 1, ' 拍'),
    speed = range('每秒推进', 3, 30, 13, 1, ' 拍');
  function pulse() {
    a = new Uint8Array(N);
    turn = 0;
    wait = 0;
    for (let y = 0; y < ny; y++)
      for (let x = max(0, 11 - rest()); x < 12; x++) a[y * nx + x] = 12 - x;
  }
  function blocked(x, y) {
    return barrier && x === wallX && y < 23;
  }
  function next() {
    const b = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const x = i % nx,
        y = floor(i / nx);
      if (blocked(x, y)) continue;
      if (a[i]) {
        b[i] = a[i] > rest() ? 0 : a[i] + 1;
        continue;
      }
      for (let v = max(0, y - 1); v <= min(ny - 1, y + 1) && !b[i]; v++)
        for (let u = max(0, x - 1); u <= min(nx - 1, x + 1); u++)
          if (a[v * nx + u] === 1) {
            b[i] = 1;
            break;
          }
    }
    a = b;
    turn++;
    if (!a.some(Boolean)) stop();
  }
  act(
    '发出平波',
    () => {
      barrier = true;
      pulse();
      play();
    },
    'btn-action'
  );
  const toggle = act('撤掉挡板', () => {
    barrier = !barrier;
    if (barrier) for (let j = 0; j < 23; j++) a[j * nx + wallX] = 0;
  });
  act('走一拍', () => {
    stop();
    next();
  });
  act('清空波纹', () => {
    a.fill(0);
    turn = 0;
    stop();
  });
  touch((x, y) => {
    const u = floor((x - 5) / 7),
      v = floor((y - 59) / 7);
    if (u >= 0 && u < nx && v >= 0 && v < ny && !blocked(u, v) && !a[v * nx + u]) {
      a[v * nx + u] = 1;
      play();
    }
  });
  pulse();
  animate(
    (dt) => {
      wait += dt * speed();
      if (wait < 1) return false;
      wait -= 1;
      next();
    },
    false,
    () => a.some(Boolean),
    false
  );
  draw(() => {
    toggle.textContent = barrier ? '撤掉挡板' : '放回挡板';
    head('点暗格发出新脉冲', '第 ' + turn + ' 拍');
    let lit = 0,
      cool = 0;
    for (let i = 0; i < N; i++) {
      const x = i % nx,
        y = floor(i / nx),
        v = a[i];
      if (v === 1) lit++;
      else if (v) cool++;
      rect(
        5 + 7 * x,
        59 + 7 * y,
        6.3,
        6.3,
        blocked(x, y)
          ? gold
          : v === 1
            ? green
            : v
              ? 'rgba(75,148,249,' + clamp(1 - v / (rest() + 3), 0.1, 0.95) + ')'
              : '#162e47'
      );
    }
    txt('金色  挡板', 100, 387, gold, 15);
    txt('薄荷绿  正传波', 305, 387, green, 15);
    txt('蓝色  恢复中', 518, 387, blue, 15);
    metrics(
      '正在点亮',
      lit + ' 格',
      '只传一拍',
      '暂时不能点亮',
      cool + ' 格',
      '休息 ' + rest() + ' 拍'
    );
    say(
      barrier && turn >= 24 && turn < 24 + rest()
        ? '现在撤掉挡板，让下半段的波头向上绕回去。'
        : '波头只能点亮身边的暗格。等下半段刚越过挡板时撤掉挡板，观察断口。'
    );
  });
});
