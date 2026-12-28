// 265 · 连击与反击
BookLab(265, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    tau,
    sin,
    cos,
    max,
    round,
    seq,
    disk,
    path,
    line,
    txt,
    head,
    pill,
    bar,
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
  let poise, chain, state, remaining, gap, flash, msg, executions, counters, queue, clock, stun;
  const decay = mode(['固定硬直', '硬直衰减'], 1, init),
    limit = range('连续受击阈值', 3, 7, 4, 1, ' 下', init);
  function init() {
    stop();
    poise = 100;
    chain = remaining = gap = flash = executions = counters = queue = clock = stun = 0;
    state = '防守';
    msg = '试着在 0.8 秒内接上下一击。';
  }
  function hit(power) {
    if (state === '霸体反击') {
      msg = '金色霸体中，普通攻击无法打断。';
      return;
    }
    if (state === '破防') {
      msg = '已破防，现在可以处决。';
      return;
    }
    flash = 0.16;
    poise = max(0, poise - power);
    chain++;
    gap = 0.8;
    play();
    if (!poise) {
      state = '破防';
      remaining = 2.4;
      msg = '韧性归零。趁守卫跪地，点处决。';
      return;
    }
    stun = decay() ? 0.38 * 0.72 ** (chain - 1) : 0.38;
    if (decay() && chain >= limit()) {
      state = '霸体反击';
      remaining = 1.25;
      counters++;
      msg = '连击太密，守卫强制反击。等金光散去再出手。';
    } else {
      state = '硬直';
      remaining = stun;
      msg = '第 ' + chain + ' 下，硬直 ' + round(stun * 1000) + ' 毫秒。';
    }
  }
  init();
  act('轻击', () => hit(12));
  act('重击', () => hit(34));
  act('弹反', () => hit(46));
  act('连打四下', () => {
    queue = 3;
    clock = 0;
    hit(12);
    play();
  });
  act('处决', () => {
    if (state !== '破防') {
      msg = '先打空韧性条。';
      return;
    }
    executions++;
    state = '防守';
    poise = 100;
    chain = 0;
    remaining = 0;
    msg = '处决成功，开始下一轮。';
  });
  touch(() => hit(12));
  animate(
    (dt) => {
      flash = max(0, flash - dt);
      gap = max(0, gap - dt);
      if (!gap) chain = 0;
      if (remaining > 0) {
        remaining = max(0, remaining - dt);
        if (!remaining) {
          if (state === '破防' || state === '霸体反击') {
            poise = 100;
            chain = 0;
            msg = '守卫已经恢复。';
          }
          state = '防守';
        }
      }
      if (queue > 0) {
        clock += dt;
        if (clock >= 0.24) {
          queue--;
          clock = 0;
          hit(12);
        }
      }
      if (!gap && !remaining && !queue && !flash) stop();
    },
    false,
    () => !!(gap || remaining || queue || flash)
  );
  draw((t) => {
    const armor = state === '霸体反击',
      down = state === '破防',
      c = armor ? gold : down ? green : red;
    scene();
    block(0, 325, 640, 78);
    head('韧性训练 · ' + state, '轻击 12 · 重击 34 · 弹反 46');
    bar(96, 84, 448, 18, poise / 100, c);
    txt('韧性 ' + poise + ' / 100', 320, 126, white, 18);
    hero(172, 325, green, 1.5);
    const x = 410 + (flash ? sin(85 * t) * 7 : 0);
    if (armor) {
      disk(x, 251, 94, gold + '28', gold, 3);
      path(
        seq(32, (i) => [x - 215 * cos(i * 0.047), 313 - 120 * sin(i * 0.047)]),
        gold,
        9
      );
    }
    titan(x, 325, c, down ? 1 : 1.95);
    if (flash)
      seq(10, (i) =>
        line(334, 264, 334 + 46 * cos((tau * i) / 10), 264 + 46 * sin((tau * i) / 10), gold, 3)
      );
    if (down) pill('可以处决', 410, 185, green, 122);
    txt('破防处决 ' + executions + ' 次　·　霸体反击 ' + counters + ' 次', 320, 365, muted, 17);
    metrics(
      '连续命中',
      chain + ' 下',
      '上次硬直 ' + round(stun * 1000) + ' ms',
      '当前状态',
      state,
      '剩余 ' + remaining.toFixed(2) + ' 秒'
    );
    say(msg);
  });
});
