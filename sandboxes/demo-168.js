// 168 · 守夜人的台词
BookLab(168, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    abs,
    clamp,
    seq,
    rect,
    disk,
    poly,
    line,
    txt,
    head,
    scene,
    block,
    hero,
    act,
    mode,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let door = false,
    lit = true,
    tracks = false,
    history = [],
    alert = 0,
    x = 121;
  const detail = mode(['通用台词', '情境台词'], 1);
  const names = ['门开了', '灯灭了', '地上有新脚印'];
  function event(i) {
    if (i === 0) door = true;
    if (i === 1) lit = false;
    if (i === 2) tracks = true;
    if (!history.includes(i)) history.push(i);
    alert = history.length;
    play();
  }
  act('开门', () => event(0));
  act('灭灯', () => event(1));
  act('留下脚印', () => event(2));
  act('恢复巡逻', () => {
    door = tracks = false;
    lit = true;
    history = [];
    alert = 0;
    play();
  });
  animate(
    (dt) => {
      const target = 121 + alert * 88;
      x += clamp(target - x, -130 * dt, 130 * dt);
      if (abs(x - target) < 0.1) stop();
    },
    false,
    () => abs(121 + alert * 88 - x) > 0.1
  );
  draw(() => {
    scene();
    block(0, 320, 640, 80);
    head('北门夜巡', '警觉等级 ' + alert);
    rect(498, 175, 98, 145, '#102235', 5, muted, 5);
    rect(505, 178, door ? 17 : 84, 140, '#865a38', 4);
    disk(door ? 519 : 572, 257, 4, gold);
    line(79, 320, 79, 162, muted, 6);
    if (lit) disk(79, 166, 56, '#ffce711a');
    disk(79, 166, 15, lit ? gold : dark, white);
    if (tracks) seq(5, (i) => disk(385 + i * 23, 329 + (i % 2) * 8, 5, '#86a2b7'));
    hero(x, 320, alert ? gold : green, 1.55);
    const generic = ['一切正常。', '有点不对。', '去看看。', '拉响警报！'][alert];
    const msg =
      !detail() || !alert
        ? generic
        : (alert > 1 ? '刚才' + names[history.at(-2)] + '，' : '') +
          names[history.at(-1)] +
          (alert >= 3 ? '，快封门！' : '？');
    rect(48, 69, 544, 67, white, 15);
    poly(
      [
        [x - 12, 133],
        [x + 11, 133],
        [x, 153],
      ],
      white
    );
    txt(msg, 320, 102, dark, 21, 'center', 510);
    txt(history.map((i) => names[i]).join(' → ') || '尚未发现异常', 320, 366, muted, 17);
    metrics(
      '当前行动',
      ['巡逻', '观察', '调查', '报警'][alert],
      '与台词模式无关',
      '已见线索',
      alert + ' / 3',
      detail() ? '提取近期事件' : '只读警觉等级'
    );
    say(
      detail()
        ? '守卫会提到最近两件事。重复同一个操作不会凭空增加线索。'
        : '台词只由当前警觉等级决定，不读取事件细节。'
    );
  });
});
