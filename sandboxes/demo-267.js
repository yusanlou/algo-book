// 267 · 墙角攻防
BookLab(267, (lab) => {
  const {
    W,
    green,
    red,
    gold,
    muted,
    sin,
    PI,
    max,
    clamp,
    mix,
    seq,
    rect,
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
    draw,
  } = lab;
  let player = 142,
    enemy = 411,
    charge = 0,
    hits = 0,
    gap = 0,
    escape = 0,
    from = 0,
    to = 0,
    warn = 0,
    fire = 0,
    side = -1,
    cool = 0,
    damage = 0,
    action = '巡逻';
  const enabled = mode(['不干预', '主动脱困'], 1, () => {
      charge = hits = fire = warn = cool = escape = 0;
      action = '巡逻';
    }),
    time = range('允许玩家贴墙', 0.5, 5, 2, 0.25, ' 秒'),
    maxHits = range('守卫受击阈值', 2, 6, 3, 1, ' 次');
  function shove() {
    if (escape > 0) return;
    const d = player < enemy ? 1 : -1;
    enemy = clamp(enemy + d * 61, 62, 578);
    if (enemy < 95 || enemy > 545) {
      hits++;
      gap = 1.65;
    } else hits = 0;
    if (enabled() && !cool && hits >= maxHits()) {
      from = enemy;
      to = player < 320 ? 445 : 194;
      escape = 0.82;
      hits = 0;
      cool = 2.2;
      action = '翻身脱困';
    }
    play();
  }
  act('贴左墙', () => {
    player = 62;
    play();
  });
  act('回到中央', () => (player = 300));
  act('击退守卫', shove, 'btn-action');
  touch((x) => (player = clamp(x, 41, 599)), true);
  animate((dt) => {
    cool = max(0, cool - dt);
    gap = max(0, gap - dt);
    if (!gap) hits = 0;
    if (escape > 0) {
      escape = max(0, escape - dt);
      enemy = mix(from, to, 1 - escape / 0.82);
      if (!escape) action = '重新站位';
      return;
    }
    if (warn > 0) {
      warn = max(0, warn - dt);
      if (!warn) {
        fire = 1.7;
        action = '封锁角落';
      }
      return;
    }
    if (fire > 0) {
      fire = max(0, fire - dt);
      if (fire === 0) {
        action = '巡逻';
        cool = 1.5;
      }
      if (fire > 1.68 && (side === 0 ? player < 151 : player > 489)) damage++;
      return;
    }
    const now = player < 111 ? 0 : player > 529 ? 1 : -1;
    if (now !== side) {
      side = now;
      charge = 0;
    }
    charge = side < 0 || cool ? 0 : charge + dt;
    if (enabled() && charge >= time()) {
      warn = 0.86;
      charge = 0;
      action = '封墙预警';
    }
  });
  draw((t) => {
    scene();
    block(0, 323, W, 77);
    for (const x of [0, 617]) block(x, 99, 23, 225, muted);
    for (const x of [24, 529]) rect(x, 119, 87, 204, '#ffce7119');
    if (warn || fire) {
      const x = side ? 489 : 22;
      rect(x, 294, 129, 29, red + '88', 4, red);
      if (fire) seq(7, (i) => diamond(x + 10 + i * 18, 295 + 9 * sin(t * 9 + i), 22, red));
    }
    hero(player, 323, green, 1.22, player < enemy ? 1 : -1);
    titan(enemy, 323 - 135 * sin((PI * escape) / 0.82), escape ? gold : red, 1.2);
    head('墙角攻防 · ' + action, warn ? '离开红色区域' : '累计中招 ' + damage + ' 次');
    txt('贴墙时间', 73, 366, muted, 16);
    bar(128, 360, 165, 12, charge / time(), gold);
    txt('墙边受击', 384, 366, muted, 16);
    bar(442, 360, 160, 12, hits / maxHits(), red);
    metrics(
      '玩家贴墙',
      charge.toFixed(1) + ' 秒',
      '触发阈值 ' + time() + ' 秒',
      '守卫墙边受击',
      hits + ' 次',
      '需要 ' + maxHits() + ' 次'
    );
    say(
      !enabled()
        ? '当前只记录行为，守卫不会脱困。'
        : warn
          ? '还有 ' + warn.toFixed(1) + ' 秒封墙，赶紧离开红色区域。'
          : escape
            ? '守卫纵身越过攻击范围，暂时不能被击退。'
            : '停在角落会触发短暂封锁，尽量在预警结束前离开。'
    );
  });
});
