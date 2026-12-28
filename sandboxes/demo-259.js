// 259 · 四道闸门的节拍
BookLab(259, (lab) => {
  const {
    green,
    red,
    white,
    muted,
    dark,
    abs,
    floor,
    clamp,
    seq,
    mod,
    rect,
    disk,
    line,
    txt,
    head,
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
    stop,
    draw,
  } = lab;
  let timer = 0,
    running = false,
    passed = 0,
    result = '',
    x = 49;
  const gates = [170, 285, 405, 520],
    period = [2, 4, 2, 4];
  const synced = mode(['独立相位', '同步开放'], 1, init),
    speed = range('奔跑速度', 100, 280, 180, 5, ' px/s', init),
    start = range('出发时刻', 0, 3.99, 0.5, 0.01, ' 秒', init),
    width = range('开放时长', 0.6, 1.8, 1.1, 0.1, ' 秒', init);
  const arrival = (i) => (gates[i] - 49) / speed(),
    offset = (i) => (synced() ? 0.5 + arrival(i) : [0.4, 1, 0.1, 2.9][i]);
  const delta = (t, i) => abs(mod(t - offset(i) + period[i] / 2, period[i]) - period[i] / 2);
  const safe = (t, i) => delta(t, i) + 14 / speed() <= width() / 2 + 1e-9;
  const works = (t) => gates.every((_, i) => safe(t + arrival(i), i));
  function init() {
    timer = 0;
    running = false;
    passed = 0;
    x = 49;
    result = '';
    stop();
  }
  function go() {
    init();
    running = true;
    play();
  }
  act('全速跑', go, 'btn-action');
  act('选一个安全时刻', () => {
    const options = seq(400, (i) => i / 100).filter(works);
    if (options.length) start.set(options[floor(options.length / 2)]);
    else result = '没有连续通过的窗口';
  });
  touch((u, v) => {
    if (v > 274) start.set(clamp(((u - 39) / 562) * 4, 0, 3.99));
    else go();
  }, true);
  animate(
    (dt) => {
      if (!running) {
        stop();
        return;
      }
      timer += dt;
      x = 49 + timer * speed();
      while (passed < 4 && timer >= arrival(passed)) {
        if (!safe(start() + arrival(passed), passed)) {
          x = gates[passed] - 14;
          timer = arrival(passed);
          running = false;
          result = '在第 ' + (passed + 1) + ' 道门受阻';
          stop();
          return;
        }
        passed++;
      }
      if (x >= 601) {
        x = 601;
        running = false;
        result = '四道门全通过';
        stop();
      }
    },
    false,
    () => running
  );
  draw(() => {
    scene();
    block(0, 267, 640, 133);
    gates.forEach((u, i) => {
      const open = delta(start() + timer, i) <= width() / 2 + 1e-9;
      rect(u - 13, 75, 26, open ? 91 : 192, open ? green : red, 5);
      seq(3, (k) => {
        if (!open) line(u - 9, 207 + k * 18, u + 9, 196 + k * 18, dark, 4);
      });
      txt(period[i] + 's', u, 64, white, 15);
      disk(u, 185, 6, open ? green : red);
    });
    hero(x, 267);
    head('全速试跑', result || '第 ' + (start() + timer).toFixed(2) + ' 秒');
    let count = 0;
    seq(400, (i) => {
      let ok = works(i / 100);
      count += Number(ok);
      rect(39 + i * 1.405, 313, 1.7, 27, ok ? green : '#9f475e');
    });
    const u = 39 + start() * 140.5;
    line(u, 299, u, 351, white, 3);
    for (let i = 0; i <= 4; i++) txt(i + 's', 39 + i * 140.5, 371, muted, 15);
    metrics(
      '可出发时间',
      (count * 0.01).toFixed(2) + ' 秒',
      '每 4 秒 · 采样 400 次',
      '已穿过',
      passed + ' / 4',
      '当前 ' + (works(start()) ? '可通行' : '会受阻')
    );
    say(
      result || '绿条表示可以全速通过的出发时刻。白线是当前选择。每次检查额外留出半个身位的时间。'
    );
  });
});
