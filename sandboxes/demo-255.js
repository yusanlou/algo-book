// 255 · 下坡时的脚底
BookLab(255, (lab) => {
  const {
    green,
    blue,
    gold,
    muted,
    hypot,
    min,
    max,
    seq,
    rect,
    disk,
    path,
    poly,
    line,
    txt,
    head,
    scene,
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
  let x, y, vy, on, miss, trace, blocked;
  const snap = mode(['自由重力', '沿坡吸附'], 1, init),
    speed = range('沿途速度', 80, 440, 240, 10, ' px/s'),
    reach = range('向下吸附距离', 0, 12, 7, 1, ' px'),
    stepH = range('矮阶高度', 2, 18, 6, 1, ' px', init);
  const ground = (u) =>
    u < 109
      ? 171
      : u < 310
        ? 171 + (u - 109) * 0.69
        : u < 400
          ? 309.69
          : u < 448
            ? 309.69 - stepH()
            : max(194, 309.69 - stepH() - (u - 448) * 0.68);
  function init() {
    x = 40;
    y = ground(x);
    vy = miss = 0;
    on = true;
    blocked = false;
    trace = [];
  }
  init();
  function jump() {
    if (on) {
      vy = -330;
      on = false;
      blocked = false;
      play();
    }
  }
  act('起跳', jump, 'btn-action');
  act('重跑', () => {
    init();
    play();
  });
  touch(jump);
  animate((dt) => {
    if (x > 611) {
      init();
      return;
    }
    const prev = ground(x),
      slope = (ground(x + 0.1) - prev) / 0.1,
      dx = (speed() * dt) / (snap() ? hypot(1, slope) : 1),
      nx = x + dx,
      d = ground(nx) - prev;
    if (x < 400 && nx >= 400 && y > ground(nx) && (!snap() || stepH() > 8)) {
      blocked = true;
      stop();
      return;
    }
    x = nx;
    vy += 1100 * dt;
    y += vy * dt;
    if ((on && snap() && d <= reach()) || (y >= ground(x) && vy >= 0)) {
      y = ground(x);
      vy = 0;
      on = true;
    } else on = false;
    if (!on && vy >= 0) miss++;
    trace.push([x, y]);
    if (trace.length > 46) trace.shift();
  });
  draw(() => {
    scene();
    const pts = seq(641, (i) => [i, ground(i)]);
    poly([...pts, [640, 400], [0, 400]], '#152c40');
    path(pts, blue, 5);
    path(trace, green, 2);
    line(x, y, x, y + reach(), gold, 4);
    hero(x, y, green, 1.12);
    disk(x, ground(x), 4, gold);
    rect(384, 79, 231, 103, '#11253fee', 9, muted);
    txt('脚底放大', 499, 103, muted, 16);
    rect(413, 121, 172, 11, green, 3);
    rect(413, 132 + min(34, 4 * max(0, ground(x) - y)), 172, 7, gold, 3);
    head('下坡与矮阶', blocked ? '台阶过高' : on ? '接地' : '腾空');
    txt('抬脚上限 8 px', 419, 358, muted, 17);
    metrics(
      '脚下间隙',
      max(0, ground(x) - y).toFixed(1) + ' px',
      '金点为坡面位置',
      '下落离地',
      miss + ' 帧',
      '本轮累计'
    );
    say(
      blocked
        ? '台阶拦住了角色。按起跳翻过它，或者把高度调到 8 px 以内。'
        : on
          ? '当前可以起跳。绿色线和黄色线贴住时脚底没有缝。'
          : '脚还没落地，起跳按键暂时无效。'
    );
  });
});
