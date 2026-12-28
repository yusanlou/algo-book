// 268 · 不在半空变身
BookLab(268, (lab) => {
  const {
    W,
    green,
    red,
    blue,
    gold,
    white,
    muted,
    tau,
    sin,
    cos,
    PI,
    min,
    max,
    mix,
    seq,
    disk,
    line,
    txt,
    head,
    bar,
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
  let hp, phase, x, y, t, from, to, pending, state, blocked, dir, log;
  const lock = mode(['立刻切换', '落地后切换'], 1, init),
    damage = range('重击伤害', 10, 100, 80, 5, ' 点');
  const gates = [65, 30, 0],
    label = ['巡跃', '快速连跳', '狂暴突进'];
  function init() {
    hp = 100;
    phase = 0;
    x = 96;
    y = 318;
    t = 0;
    from = 96;
    to = 532;
    state = '出招';
    pending = false;
    blocked = 0;
    dir = 1;
    log = '等待命中。';
    play();
  }
  function hurt(d) {
    if (hp <= 0) return;
    if (pending || state === '回中' || state === '变身') {
      blocked += d;
      log = '转场中挡住 ' + d + ' 点伤害。';
      return;
    }
    if (lock() && phase < 2 && hp - d <= gates[phase]) {
      blocked += gates[phase] - (hp - d);
      hp = gates[phase];
      pending = true;
      log = '锁在 ' + hp + ' 点，等待这次跳跃结束。';
    } else {
      hp = max(0, hp - d);
      if (!hp) {
        state = '战斗结束';
        pending = false;
        y = 318;
        stop();
        log = '最后阶段不再锁血。';
        return;
      }
      const old = phase;
      phase = hp <= 30 ? 2 : hp <= 65 ? 1 : 0;
      log = old !== phase ? '立即切换，在原地改变动作速度。' : '扣除 ' + d + ' 点。';
    }
    play();
  }
  act('轻击 −10', () => hurt(10));
  act('重击', () => hurt(damage()), 'btn-action');
  act('重新开战', init);
  animate(
    (dt) => {
      if (!hp) {
        stop();
        return;
      }
      t += dt;
      if (state === '出招') {
        const a = min(1, (t * 1.2 ** phase) / 1.7);
        x = mix(from, to, a);
        y = 318 - 135 * sin(a * PI);
        if (a === 1) {
          t = 0;
          from = x;
          if (pending) {
            state = '回中';
            to = 320;
            log = '已经落地，带着护盾回到中央。';
          } else {
            dir = -dir;
            to = dir > 0 ? 532 : 96;
          }
        }
      } else if (state === '回中') {
        const a = min(1, t / 0.6);
        x = mix(from, 320, a * a * (3 - 2 * a));
        if (a === 1) {
          state = '变身';
          t = 0;
          log = '站稳后切换招式。';
        }
      } else if (t >= 0.9) {
        phase++;
        pending = false;
        state = '出招';
        from = 320;
        to = dir > 0 ? 532 : 96;
        t = 0;
        log = '阶段 ' + (phase + 1) + ' 开始，恢复伤害判定。';
      }
    },
    true,
    () => hp > 0
  );
  init();
  touch(() => hurt(damage()));
  draw(() => {
    scene();
    block(0, 318, W, 82);
    hero(52, 318, green, 1);
    const c = [blue, gold, red][phase];
    bar(53, 78, 534, 20, hp / 100, c);
    for (const g of [30, 65]) {
      line(53 + 5.34 * g, 71, 53 + 5.34 * g, 107, white, 3);
      txt(g + '%', 53 + 5.34 * g, 123, white, 15);
    }
    if (pending) disk(x, y - 40, 65, '#ffce7120', gold, 3);
    if (state === '变身')
      seq(12, (i) =>
        diamond(
          x + sin((i * tau) / 12) * (69 + t * 51),
          y - 52 + cos((i * tau) / 12) * (69 + t * 51),
          8,
          gold
        )
      );
    titan(x, y, hp ? c : muted, hp ? 1.18 : 0.68);
    head(
      '阶段 ' + (phase + 1) + ' · ' + label[phase],
      pending && state === '出招' ? '锁血 · 等待落地' : state
    );
    txt('出招　→　落地　→　回中　→　变身', 320, 364, white, 18);
    metrics(
      '剩余生命',
      hp + ' / 100',
      '累计挡下 ' + blocked + ' 点',
      '节奏倍率',
      (1.2 ** phase).toFixed(2) + ' 倍',
      '下一阶段线 ' + gates[phase] + '%'
    );
    say(log);
  });
});
