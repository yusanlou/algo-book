// 281 · 两次指令的间隔
BookLab(281, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    tau,
    sin,
    cos,
    PI,
    sqrt,
    hypot,
    min,
    max,
    round,
    clamp,
    seq,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    act,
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
    active = false;
  const length = range('吊绳长度', 72, 160, 128, 1, ' px', reset);
  const gap = range('两次指令间隔', 0, 1.65, 0.4, 0.01, ' 秒', reset);
  const w = () => sqrt(1280 / length()),
    run = 1.75,
    speed = 193;
  const finish = () => run + gap(),
    total = () => finish() + tau / w();
  function reset() {
    stop();
    t = 0;
    active = false;
  }
  function start() {
    reset();
    active = true;
    play();
  }
  function state(time) {
    let x = 121,
      delta = 0,
      v = 0;
    // 每次速度突变在悬点坐标系中给吊钩一个等大反向的初速度。
    for (const [at, dv] of [
      [0, speed / 2],
      [gap(), speed / 2],
      [run, -speed / 2],
      [finish(), -speed / 2],
    ]) {
      if (time < at) continue;
      x += dv * (time - at);
      delta -= (dv * sin(w() * (time - at))) / w();
      v -= dv * cos(w() * (time - at));
    }
    return { x, delta, v };
  }
  act('运一次', start, 'btn-action');
  act('试半周期', () => {
    gap.set(round((PI / w()) * 100) / 100);
    start();
  });
  act('不拆指令', () => {
    gap.set(0);
    start();
  });
  touch((x, y) => {
    if (y >= 290) {
      stop();
      t = total() * clamp((x - 32) / 576);
      active = t < total();
    }
  }, true);
  animate(
    (dt) => {
      t = min(t + dt, total());
      if (t >= total()) {
        active = false;
        stop();
      }
    },
    false,
    () => active
  );
  draw(() => {
    const { x, delta } = state(t),
      y = 94 + sqrt(max(0, length() ** 2 - delta ** 2)),
      end = state(finish()),
      amp = hypot(end.delta, end.v / w());
    head('吊钩的余摆', t.toFixed(2) + ' 秒  ·  ' + (t >= finish() ? '小车已停' : '运输阶段'));
    rect(43, 61, 554, 10, '#536a83', 5);
    line(121 + speed * run, 80, 121 + speed * run, 275, green, 1, [4, 4]);
    rect(x - 32, 72, 64, 22, blue, 6);
    for (const a of [-20, 20]) disk(x + a, 69, 7, dark, blue, 2);
    line(x, 94, x, 94 + length(), muted, 1, [3, 4]);
    line(x, 94, x + delta, y, white, 3);
    rect(x + delta - 25, y - 13, 50, 26, '#a66436', 4, gold, 2);
    for (const a of [-13, 13]) line(x + delta + a, y - 11, x + delta + a, y + 11, gold, 4);
    const X = (s) => 32 + (576 * s) / total();
    rect(X(finish()), 289, X(total()) - X(finish()), 91, '#143e41', 5);
    line(32, 335, 608, 335, muted, 1, [4, 4]);
    path(
      seq(201, (i) => [X((i * total()) / 200), 335 - 0.36 * state((i * total()) / 200).delta]),
      blue,
      2.5
    );
    for (const at of [0, gap(), run, finish()])
      line(X(at), 295, X(at), 373, at < run ? gold : red, 1.4, [3, 4]);
    disk(X(t), 335 - 0.36 * delta, 5, white, blue);
    txt('吊钩横向偏移', 38, 277, muted, 15, 'left');
    txt('停车后的一个周期', X(finish()) + 10, 277, green, 15, 'left');
    metrics(
      '停车后摆幅',
      amp.toFixed(2) + ' px',
      '按当前参数计算',
      '半个周期',
      (PI / w()).toFixed(2) + ' 秒',
      '总运输时间 ' + finish().toFixed(2) + ' 秒'
    );
    say('黄色线是启动，红色线是制动。拖动下方曲线回看过程。拆分指令也会延长运输时间。');
  });
});
