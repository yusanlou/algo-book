// 266 · 读招与格挡
BookLab(266, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    sin,
    cos,
    abs,
    min,
    round,
    clamp,
    rect,
    disk,
    line,
    head,
    pill,
    diamond,
    scene,
    block,
    hero,
    titan,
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
  let t = 0,
    active = false,
    pressed = null,
    result = '',
    duration = 0.66,
    success = 0,
    completed = 0,
    locked = false;
  const kind = mode(['快刀', '慢刀', '交替出刀'], 0, reset),
    warning = range('刀尖提前亮起', 120, 400, 220, 10, ' ms'),
    width = range('格挡容差', 40, 210, 110, 10, ' ms'),
    pace = mode(['正常速度', '半速练习']);
  function reset() {
    t = 0;
    active = false;
    pressed = null;
    result = '';
    duration = 0.66 + (kind() === 1 || (kind() === 2 && completed % 2) ? 0.36 : 0);
    locked = false;
    stop();
  }
  function start() {
    reset();
    active = true;
    play();
  }
  function guard() {
    if (!active) {
      start();
      return;
    }
    if (pressed !== null) return;
    if (locked) {
      pressed = t;
      result = '按得太晚了。下一次试着在刀尖刚亮时开始准备。';
      return;
    }
    pressed = t;
    result = '已按下，等待判定。';
  }
  act('准备出招', start, 'btn-action');
  act('格挡', guard);
  touch(guard);
  animate(
    (dt) => {
      if (!active) {
        stop();
        return;
      }
      t += dt * (pace() ? 0.5 : 1);
      if (!locked && t > duration + width() / 1000) {
        locked = true;
        completed++;
        if (pressed !== null && abs(pressed - duration) <= width() / 1000) {
          success++;
          result = '格挡成功！';
        } else result = pressed === null ? '错过格挡。' : '按得太早。';
      }
      if (t > duration + 0.55) {
        active = false;
        stop();
      }
    },
    false,
    () => active
  );
  draw(() => {
    scene();
    block(0, 310, 640, 90);
    const now = active || locked ? t : 0,
      ready = clamp(now / 0.42),
      slash = clamp((now - duration) / 0.07),
      shine = active && t >= duration - warning() / 1000 && t < duration + 0.07;
    const a = -2.23 + (1 - (1 - ready) ** 3) * 1.34 - slash * 2.45;
    const x = 399,
      y = 214,
      u = x + 177 * cos(a),
      v = y + 145 * sin(a);
    hero(185, 310, green, 1.8);
    titan(446, 310, red, 1.88);
    if (pressed !== null && now - pressed < 0.26) {
      disk(210, 267, 50, '#69c8ff44', blue, 4);
      line(227, 230, 227, 302, white, 5);
    }
    line(x, y, u, v, '#13223a', 14);
    line(x, y, u, v, shine ? gold : white, 8);
    disk(x, y, 12, gold, dark, 2);
    if (shine) {
      disk(u, v, 30, '#ffce7133');
      diamond(u, v, 20, gold);
    }
    if (locked && result.includes('成功')) pill('格挡成功', 175, 141, green, 136);
    const map = (t) => 61 + min(1, t / 1.44) * 518;
    line(61, 352, 579, 352, muted, 3);
    rect(
      map(duration - width() / 1000),
      343,
      map(duration + width() / 1000) - map(duration - width() / 1000),
      18,
      green,
      3
    );
    line(map(duration), 334, map(duration), 369, gold, 3);
    disk(map(now), 352, 7, white);
    if (pressed !== null) diamond(map(pressed), 352, 11, blue);
    head(
      '读招练习 · ' + (duration > 0.8 ? '慢刀' : '快刀'),
      !active ? result || '点击画面开始' : shine ? '刀尖亮起' : slash ? '挥刀中' : '蓄力中'
    );
    metrics(
      '成功格挡',
      success + ' / ' + completed,
      '出手 ' + round(duration * 1000) + ' ms',
      '本次时差',
      pressed === null ? '未按下' : round((pressed - duration) * 1000) + ' ms',
      '负数代表按早了'
    );
    say(result || '白点是当前时间，绿条为可格挡区，金线是命中时刻。每次出招只认第一次格挡。');
  });
});
