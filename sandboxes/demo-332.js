// 332 · 在同一批显示帧上运行三份仿真，落地时在线段内求交
BookLab(332, (L) => {
  const {
    head,
    rect,
    disk,
    hero,
    block,
    scene,
    txt,
    line,
    path,
    range,
    act,
    mode,
    animate,
    play,
    stop,
    metrics,
    say,
    green,
    gold,
    blue,
    muted,
    white,
    seq,
    mix,
    round,
  } = L;
  let time = 0,
    frames,
    lands;
  const col = [gold, blue, green];
  const rate = range('显示帧率', 18, 90, 48, 1, ' fps', simulate);
  const jitter = range('间隔波动', 0, 90, 78, 2, '%', simulate);
  const hz = range('物理更新', 8, 60, 15, 1, ' Hz', simulate);
  const focus = mode(['可变步长', '固定步长', '固定＋插值'], 2, () => {}, '跟踪球');
  function start() {
    return { x: 50, y: 289, v: -521 };
  }
  function step(b, dt) {
    if (b.y >= 318) return;
    b.v += 602 * dt;
    let yy = b.y + dt * b.v,
      dx = dt * 280;
    if (yy >= 318) {
      b.x += (dx * (318 - b.y)) / (yy - b.y);
      b.y = 318;
    } else {
      b.x += dx;
      b.y = yy;
    }
  }
  function simulate() {
    let a = start(),
      b = start(),
      prev = { ...b },
      fixed = 1 / hz(),
      bank = 0,
      t = 0;
    frames = [{ t, balls: [a, b, prev].map((z) => [z.x, z.y]) }];
    time = 0;
    stop();
    for (let i = 0; t < 2.3; i++) {
      const dt = (1 + (jitter() / 100) * Math.cos(1.17 * i)) / rate();
      t += dt;
      step(a, dt);
      bank += dt;
      while (bank + 1e-10 >= fixed) {
        prev = { ...b };
        step(b, fixed);
        bank = Math.max(0, bank - fixed);
      }
      let u = bank / fixed;
      frames.push({
        t,
        balls: [
          [a.x, a.y],
          [b.x, b.y],
          [mix(prev.x, b.x, u), mix(prev.y, b.y, u)],
        ],
      });
    }
    lands = [a.x, b.x, b.x];
  }
  function fire() {
    time = 0;
    play();
  }
  simulate();
  time = 0.76;
  act('重新发射', fire, 'btn-action');
  act('看落点', () => {
    stop();
    time = 2.25;
  });
  animate(
    (dt) => {
      time += dt * 0.52;
      if (time >= 2.25) {
        time = 2.25;
        stop();
      }
    },
    false,
    () => time < 2.25
  );
  L.touch((x) => {
    stop();
    time = (2.25 * x) / 640;
  }, true);
  L.draw(() => {
    const j = focus(),
      i = frames.findIndex((f) => f.t > time + 1e-10) - 1,
      current = frames[i],
      b = current.balls[j];
    scene();
    block(0, 326, 640, 80, muted);
    for (let k = 0; k < 3; k++) {
      path(
        frames.map((f) => f.balls[k]),
        col[k] + (k === j ? 'cc' : '58'),
        k === j ? 2.4 : 1.5,
        k === j ? [] : [3, 6]
      );
      let [x, y] = current.balls[k];
      disk(x, y, k === j ? 10 : 6, col[k], k === j ? white : null, 1.5);
    }
    head('发射条件完全相同', time.toFixed(2) + ' s · 横拖可回看');
    const recent = frames.slice(Math.max(0, i - 44), i + 1);
    rect(14, 337, 610, 50, '#091728', 7);
    txt('逐帧横移', 74, 362, col[j], 16);
    recent.slice(1).forEach((f, k) => {
      const dx = f.balls[j][0] - recent[k].balls[j][0];
      rect(
        139 + k * 10,
        376 - Math.min(35, dx * 1.4),
        7,
        Math.max(1, Math.min(35, dx * 1.4)),
        col[j],
        1
      );
    });
    txt('→', 600, 360, white, 18);
    const stalls = frames.filter(
      (f, l) =>
        l && f.balls[j][1] < 318 && Math.abs(f.balls[j][0] - frames[l - 1].balls[j][0]) < 0.001
    ).length;
    metrics(
      '落地横坐标',
      lands[j].toFixed(1) + ' px',
      '两种步长差 ' + Math.abs(lands[0] - lands[1]).toFixed(1) + ' px',
      '空中停帧',
      stalls + ' 帧',
      '整段飞行中横移为零'
    );
    say(
      [
        '金球按画面间隔更新，改变刷新率再看落点。',
        '蓝球只在物理步结束时移动。显示帧越密，越容易看到位置重复。',
        '绿球在上两个物理状态之间取值。轨迹平滑，但显示比模拟慢约一个物理步。',
      ][j]
    );
  });
});
