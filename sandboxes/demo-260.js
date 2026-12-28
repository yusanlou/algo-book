// 260 · 房间记忆与重生
BookLab(260, (lab) => {
  const {
    ctx,
    green,
    red,
    blue,
    gold,
    purple,
    white,
    muted,
    dark,
    sin,
    PI,
    abs,
    max,
    round,
    clamp,
    seq,
    rect,
    disk,
    path,
    poly,
    line,
    txt,
    head,
    diamond,
    scene,
    block,
    hero,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    draw,
  } = lab;
  const make = (i) => ({ x: 85, brick: true, open: false, phase: i * 1.9 }),
    rooms = [make(0), make(1)],
    saves = rooms.map((r) => ({ ...r }));
  let room = 0,
    r = rooms[0],
    goal = r.x,
    shade = 1,
    fade = 0,
    lives = 0,
    msg = '走近墙上的裂缝，看看后面藏了什么。';
  const duration = range('遮罩持续', 150, 900, 300, 50, ' ms');
  function save() {
    if (fade) return;
    saves[room] = { ...r };
    msg = '已记录本房的位置、门、砖块和浮台。';
  }
  function die() {
    if (fade) return;
    fade = duration() / 1000;
    lives++;
    msg = '正在用本房的记录恢复。';
    play();
  }
  act('去暗道', () => {
    goal = 423;
    play();
  });
  act('拆砖', () => {
    if (!fade) r.brick = false;
  });
  act('扳开关', () => {
    if (!fade) r.open = !r.open;
  });
  act('保存此刻', save);
  act('触发重生', die, 'btn-action');
  act('切换房间', () => {
    if (fade) return;
    room = 1 - room;
    r = rooms[room];
    goal = r.x;
    shade = 1;
    msg = '房间已切换。返回时原房间仍保留离开时的变化。';
  });
  touch((x, y) => {
    if (fade) return;
    if (y <= 200 && x < 296) r.brick = false;
    else {
      goal = clamp(x, 37, 580);
      play();
    }
  });
  animate((dt) => {
    if (fade > 0) {
      const old = fade;
      fade = max(0, fade - dt);
      if (old > duration() / 2000 && fade <= duration() / 2000) {
        Object.assign(r, saves[room]);
        goal = r.x;
      }
      if (fade <= 0) {
        Object.assign(r, saves[room]);
        goal = r.x;
        msg = '已回到保存位置。门、砖和浮台同时还原。';
      }
      return;
    }
    r.phase += dt * 1.5;
    r.x += clamp(goal - r.x, -220 * dt, 220 * dt);
    shade += ((abs(r.x - 424) < 80 ? 0.1 : 1) - shade) * dt * 8;
  });
  draw(() => {
    scene();
    block(0, 326, 640, 74, room ? purple : green);
    rect(546, 198, 63, 128, r.open ? '#101b2c' : '#a36f45', 7, gold, 3);
    disk(578, 242, 6, r.open ? green : red);
    block(110 + 65 * sin(r.phase), 230, 101, 16, gold);
    if (r.brick) seq(3, (i) => block(154 + i * 42, 144, 40, 45, red));
    diamond(424, 255, 27, gold);
    ctx.save();
    ctx.globalAlpha = shade;
    block(348, 132, 152, 194, room ? purple : blue);
    path(
      [
        [414, 135],
        [444, 184],
        [405, 218],
        [444, 258],
        [426, 307],
      ],
      muted,
      4
    );
    ctx.restore();
    const sx = saves[room].x;
    line(sx, 326, sx, 260, gold, 3);
    poly(
      [
        [sx, 259],
        [sx + 39, 270],
        [sx, 282],
      ],
      gold
    );
    hero(r.x, 326);
    head('房间 ' + (room ? '乙' : '甲'), '金旗是重生点');
    txt(
      '砖块 ' +
        (r.brick ? '完好' : '已碎') +
        '　门 ' +
        (r.open ? '开启' : '关闭') +
        '　暗道 ' +
        (shade < 0.5 ? '已显露' : '隐藏'),
      320,
      365,
      white,
      17
    );
    if (fade) {
      ctx.save();
      ctx.globalAlpha = clamp(sin((PI * fade * 1000) / duration()));
      rect(0, 0, 640, 400, dark);
      ctx.restore();
    }
    metrics(
      '重生次数',
      lives + ' 次',
      '本房旗帜 ' + round(sx) + ' px',
      '剩余遮罩',
      round(fade * 1000) + ' ms',
      '网页没有重载'
    );
    say(msg);
  });
});
