// 335 · 把同一个点击投到历史场景和收到消息时的场景
BookLab(335, (L) => {
  const {
    white,
    gold,
    green,
    red,
    muted,
    blue,
    rect,
    txt,
    line,
    disk,
    path,
    hero,
    block,
    range,
    act,
    touch,
    metrics,
    say,
    head,
    min,
    max,
    round,
    clamp,
  } = L;
  const ping = range('往返延迟', 0, 460, 180, 10, ' ms');
  const limit = range('回看上限', 0, 480, 220, 10, ' ms');
  const speed = range('目标速度', 160, 670, 440, 10, ' px/s');
  const aim = range('准星横坐标', 80, 560, 302, 1, ' px');
  const gate = range('掩体左沿', 270, 510, 349, 1, ' px');
  // 以射手看到的画面为 t=0，忽略额外插值延迟。服务器在 t=RTT 时收到指令。
  const pos = (t) => 302 + speed() * t * 0.001;
  act('锁定画面中心', () => aim.set(302), 'btn-action');
  act('禁止回看', () => limit.set(0));
  act('允许全程回看', () => limit.set(ping()));
  touch((x) => aim.set(x), true);
  L.draw(() => {
    const back = min(ping(), limit()),
      test = ping() - back;
    let ok = false;
    head('跑进掩体的那一刻', '横拖准星 · 只判定水平位置');
    [0, ping(), test].forEach((t, k) => {
      const x = pos(t),
        y = 125 + 84 * k;
      const hit = Math.abs(aim() - x) <= 14 && aim() < gate();
      ok = hit;
      line(26, y, 610, y, '#415973', 2);
      rect(x - 14, y - 46, 28, 46, '#67cef72d', 4, blue, 1);
      hero(x, y, blue);
      block(gate(), y - 48, L.W - gate(), 48, '#8592a8');
      txt(
        ['射手所见', '服务器收包', '回看判定'][k] + '　+' + t + ' ms',
        31,
        y - 60,
        white,
        16,
        'left'
      );
      txt(
        hit ? '命中' : aim() >= gate() ? '挡住' : '落空',
        606,
        y - 60,
        hit ? green : red,
        16,
        'right'
      );
      const a = aim();
      disk(a, y - 22, 13, null, gold, 2);
      line(a - 19, y - 22, a + 19, y - 22, gold, 1);
      line(a, y - 40, a, y - 4, gold, 1);
    });
    line(48, 338, 592, 338, muted, 2);
    const at = (t) => 48 + (t / 480) * 544;
    line(at(test), 338, at(ping()), 338, green, 6);
    disk(at(ping()), 338, 6, white);
    disk(at(test), 338, 5, green);
    txt('开火画面', 44, 369, muted, 15, 'left');
    txt('绿线为实际回看时间', 596, 369, green, 15, 'right');
    metrics(
      '回看判定',
      ok ? '命中' : '未命中',
      '实际回看 ' + back + ' ms',
      '目标中心偏移',
      round(pos(test) - 302) + ' px',
      '以射手画面为基准'
    );
    say(
      '上下行各算一半延迟，目标匀速、墙固定。' +
        (ok && pos(ping()) - 14 >= gate()
          ? '收包时已完全进墙，但较早的画面里仍能命中。'
          : '调回看上限，观察第三行依据哪个时刻判定。')
    );
  });
});
