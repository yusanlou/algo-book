// 253 · 移动电梯的惯性
BookLab(253, (lab) => {
  const {
    W,
    green,
    gold,
    white,
    muted,
    min,
    max,
    round,
    clamp,
    seq,
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    bar,
    scene,
    block,
    hero,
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
  let platformY = 298,
    rem = 0,
    dir = -1,
    y = 298,
    vy = 0,
    aboard = true,
    drop = 0,
    boost = 0,
    windowLeft = 0,
    wait = 0,
    peak = 298,
    used = 0;
  const subpixel = mode(['逐帧取整', '保留余数'], 1, () => (rem = 0)),
    lift = mode(['不借力', '继承惯性'], 1),
    speed = range('每帧位移', 0.1, 2.6, 1.4, 0.1, ' px'),
    len = range('惯性保留', 0, 250, 150, 10, ' ms');
  function jump() {
    if (!aboard && y < 355) return;
    used = aboard && lift() && windowLeft > 0 ? boost : 0;
    vy = -338 - used;
    peak = y;
    aboard = false;
    drop = 0;
    play();
  }
  function down() {
    if (aboard) {
      drop = 0.32;
      aboard = false;
      vy = 55;
      play();
    }
  }
  act('起跳', jump, 'btn-action');
  act('向下穿过', down);
  act('回到电梯', () => {
    aboard = true;
    y = platformY;
    vy = drop = 0;
  });
  touch(jump);
  animate((dt) => {
    const old = platformY;
    wait -= dt;
    windowLeft = max(0, windowLeft - dt);
    if (wait <= 0) {
      rem += dir * speed();
      const delta = round(rem);
      rem = subpixel() ? rem - delta : 0;
      platformY = clamp(platformY + delta, 184, 317);
      if (dir < 0 && platformY < old) {
        boost = speed() * 60;
        windowLeft = max(dt, len() / 1000);
      }
      if (platformY === 184 || platformY === 317) {
        dir *= -1;
        wait = 0.38;
        rem = 0;
      }
    }
    if (aboard) {
      y = platformY;
      return;
    }
    const previous = y;
    drop -= dt;
    vy += 940 * dt;
    y += vy * dt;
    peak = min(y, peak);
    if (drop <= 0 && previous <= old && y >= platformY && vy >= 0) {
      aboard = true;
      y = platformY;
      vy = 0;
    }
    if (y >= 355) {
      y = 355;
      vy = 0;
    }
  });
  draw(() => {
    scene();
    block(0, 355, W, 45);
    for (const x of [199, 357]) {
      rect(x, 75, 8, 280, '#7592ac');
      seq(12, (i) => rect(x - 3, 87 + i * 22, 14, 4, '#acc2d6'));
    }
    block(170, platformY, 222, 18, gold);
    hero(281, y);
    arrow(140, platformY, 140, platformY + dir * 36, white, 3);
    rect(424, 91, 190, 216, '#0f223bea', 12);
    txt('余数累加', 519, 119, white, 17);
    line(449, 163, 589, 163, muted, 2);
    line(519, 153, 519, 173, muted);
    disk(519 + rem * 140, 163, 8, green);
    txt(rem.toFixed(2) + ' px', 519, 196, green);
    txt('借力时间', 519, 239, white, 17);
    bar(448, 263, 142, 12, windowLeft / max(0.016, len() / 1000), gold);
    head('电梯 · 单向平台', aboard ? '站在电梯上' : y === 355 ? '站在地面' : '空中');
    metrics(
      '电梯高度',
      355 - platformY + ' px',
      '余数 ' + rem.toFixed(2) + ' px',
      '本次借力',
      round(used) + ' px/s',
      '脚底高度 ' + round(355 - y) + ' px'
    );
    say(
      !subpixel() && speed() < 0.5
        ? '逐帧取整后位移变成零，电梯停在原地。'
        : '上行时起跳会获得额外速度。下穿后等电梯靠近地面，再从下方跳回去。'
    );
  });
});
