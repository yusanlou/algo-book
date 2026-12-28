// 264 · 弹雨中留一条路
BookLab(264, (lab) => {
  const {
    green,
    red,
    gold,
    dark,
    abs,
    min,
    max,
    floor,
    round,
    clamp,
    seq,
    rect,
    path,
    poly,
    head,
    hero,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  const cols = 13,
    rows = 9,
    cell = (a, b) => [53 + 44.5 * a, 348 - 31 * b];
  let fieldGrid,
    route,
    planned,
    player,
    turn,
    auto,
    timer,
    msg,
    seed = 1;
  const protect = mode(['任意落石', '预留生路'], 1, build),
    stride = range('每拍最多移动', 1, 3, 1, 1, ' 格', build),
    density = range('落石密度', 20, 100, 77, 1, '%', build),
    visible = mode(['显示提示', '隐藏提示']);
  function verify() {
    let tracks = new Map([[6, [6]]]);
    for (let t = 1; t <= rows; t++) {
      const next = new Map();
      for (const [a, p] of tracks)
        for (let b = max(0, a - stride()); b <= min(cols - 1, a + stride()); b++)
          if (!fieldGrid[t][b] && !next.has(b)) next.set(b, [...p, b]);
      tracks = next;
    }
    return tracks.size
      ? [...tracks.values()].sort((a, b) => abs(a.at(-1) - 6) - abs(b.at(-1) - 6))[0]
      : null;
  }
  function restart() {
    player = 6;
    turn = timer = 0;
    auto = false;
    msg = '从旅人上面一排开始。点空格，每次向前推进一拍。';
    stop();
  }
  function build() {
    let s = seed * 17311;
    const next = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    planned = [6];
    for (let t = 1; t <= rows; t++)
      planned.push(
        clamp(planned[t - 1] + floor(next() * (2 * stride() + 1)) - stride(), 1, cols - 2)
      );
    fieldGrid = seq(rows + 1, (t) =>
      seq(cols, (i) => {
        const selected = next() < density() / 100;
        return t > 0 && selected && (!protect() || abs(i - planned[t]) > 1);
      })
    );
    route = verify();
    restart();
  }
  build();
  function move(i) {
    if (turn === rows) {
      msg = '已经抵达终点，点从头走再试。';
      return;
    }
    if (abs(i - player) > stride()) {
      msg = '脚程不够，这一拍最多横移 ' + stride() + ' 格。';
      return;
    }
    if (fieldGrid[turn + 1][i]) {
      msg = '这一格有落石，换一格再走。';
      return;
    }
    player = i;
    turn++;
    msg =
      turn === rows
        ? '安全穿过九排落石，抵达终点！'
        : '通过第 ' + turn + ' 排。亮框中的格子下一拍能到。';
    if (turn === rows) {
      auto = false;
      stop();
    }
  }
  act('换一批落石', () => {
    seed++;
    build();
  });
  act(
    '演示生路',
    () => {
      restart();
      if (!route) {
        msg = '这一批没有通路。改为预留生路，或降低密度。';
        return;
      }
      auto = true;
      play();
    },
    'btn-action'
  );
  act('从头走', restart);
  touch((x, y) => {
    auto = false;
    stop();
    move(clamp(round((x - 53) / 44.5), 0, 12));
  });
  animate(
    (dt) => {
      if (!auto) {
        stop();
        return;
      }
      timer += dt;
      if (timer > 0.42) {
        timer = 0;
        move(route[turn + 1]);
      }
    },
    false,
    () => auto
  );
  draw(() => {
    head('落石 · 从下向上走', route ? '验证通过' : '没有通路');
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < cols; i++) {
        const [x, y] = cell(i, j),
          stone = fieldGrid[j][i],
          next = turn + 1 === j && abs(player - i) <= stride() && !stone;
        rect(
          x - 20,
          y - 13,
          40,
          26,
          stone ? '#663048' : next ? '#22594e' : dark,
          5,
          next ? green : '#31465f',
          next ? 2 : 1
        );
        if (stone)
          poly(
            [
              [x - 8, y - 8],
              [x + 8, y - 8],
              [x, y + 8],
            ],
            red
          );
      }
    if (!visible() && route)
      path(
        route.map((i, t) => cell(i, t)),
        gold,
        3,
        [5, 5]
      );
    const [x, y] = cell(player, turn);
    hero(x, y + 11, green, 0.75);
    metrics(
      '已经通过',
      turn + ' / ' + rows + ' 排',
      '每拍可横移 ' + stride() + ' 格',
      '路线验证',
      route ? '可通关' : '无解',
      '落石 ' + fieldGrid.flat().filter(Boolean).length + ' 块'
    );
    say(
      msg + (turn < rows && !auto && route && !visible() ? '金色虚线是一条经过验证的路线。' : '')
    );
  });
});
