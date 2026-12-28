// 142 · 谁能先过道口
BookLab(142, (lab) => {
  const {
    ctx,
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    PI,
    min,
    max,
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    pill,
    act,
    mode,
    range,
    metrics,
    say,
    animate,
    draw,
  } = lab;
  let x, y, count, passed, owner, turn;
  function init() {
    x = 192;
    y = 347;
    count = passed = 0;
    owner = -1;
    turn = 0;
  }
  init();
  const chain = mode(['区间信号', '链式信号'], 0, init),
    busy = mode(['东口堵塞', '疏通东口'], 0),
    speed = range('车速', 60, 190, 105, 5, ' 像素/秒');
  act('重新发车', init);
  animate((dt) => {
    const d = speed() * dt;
    if (owner === -1) {
      if (x >= 222 && (!chain() || busy()) && (turn === 0 || y > 294)) owner = 0;
      else if (y <= 294) owner = 1;
    }
    x = owner === 0 ? min(!busy() ? 337 : 690, x + d) : min(222, x + d);
    y = owner === 1 ? y - d : min(410, y) > 294 ? max(294, y - d) : y;
    if (x >= 444 && owner === 0) {
      owner = -1;
      turn = 1;
      count++;
      x = 30;
    }
    if (y <= 99 && owner === 1) {
      owner = -1;
      turn = 0;
      passed++;
      y = 395;
    }
  });
  draw(() => {
    for (let k = 0; k < 2; k++) {
      ctx.save();
      ctx.translate(320, 215);
      ctx.rotate((k * PI) / 2);
      rect(-340, -30, 680, 60, '#283951');
      for (let i = -320; i <= 320; i += 20) rect(i, -25, 8, 50, '#536176');
      for (const j of [-15, 15]) line(-340, j, 340, j, muted, 4);
      ctx.restore();
    }
    rect(267, 162, 106, 106, owner < 0 ? '#5ce8ba22' : '#ffce7122', 6, owner < 0 ? green : gold);
    function train(x, y, v, c) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(v);
      rect(-42, -18, 84, 36, c, 9, dark, 2);
      rect(16, -13, 16, 26, dark, 4);
      for (let i = -31; i < 12; i += 14) rect(i, -10, 7, 20, '#19325090', 2);
      ctx.restore();
    }
    train(x, 215, 0, blue);
    train(320, y, -PI / 2, gold);
    if (!busy()) train(460, 215, 0, red);
    disk(238, 151, 10, owner === 0 ? green : red, white, 2);
    disk(380, 286, 10, owner === 1 ? green : red, white, 2);
    pill(busy() ? '出口空闲' : '前方有车', 503, 138, busy() ? green : red);
    txt('西站', 42, 160, blue);
    txt('南站', 400, 366, gold);
    arrow(80, 271, 193, 271, blue);
    arrow(253, 378, 253, 303, gold);
    head('道口调度台', '蓝车向东 · 金车向北');
    metrics(
      '南北通过',
      passed + ' 列',
      '共用交叉区',
      '东西通过',
      count + ' 列',
      owner === -1 ? '路口空闲' : owner ? '金车占用' : '蓝车占用'
    );
    say(
      owner === 0 && !busy()
        ? '蓝车进了路口却开不出去，金车只能等。'
        : chain() && !busy()
          ? '蓝车停在停止线外，把交叉区留给金车。'
          : '同一时间只有一列车可以占用交叉区。'
    );
  });
});
