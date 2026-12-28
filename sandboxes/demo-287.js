// 287 · 挥棒临时改格挡
BookLab(287, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    purple,
    white,
    muted,
    dark,
    sin,
    cos,
    PI,
    hypot,
    min,
    clamp,
    mix,
    seq,
    dist,
    rect,
    disk,
    path,
    line,
    txt,
    head,
    grid,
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

  let t = 0.54,
    active = false;
  const kind = mode(['硬切', '交叉淡化', '惯性过渡'], 2, rewind, '过渡算法');
  const cut = range('改成格挡的时刻', 0.26, 0.75, 0.48, 0.01, ' 秒', rewind);
  const span = range('过渡时间', 0.1, 0.65, 0.36, 0.01, ' 秒', rewind);
  function rewind() {
    stop();
    active = false;
    t = cut();
  }
  function swing(s) {
    const u = clamp((s - 0.09) / 0.78),
      m = 0.5 - 0.5 * cos(u * PI);
    return [-2.78 + 3.65 * m, 1.16 - 0.83 * m, -2.59 + 3.01 * m];
  }
  function blockPose(s) {
    return [0.18 + 0.025 * sin(6 * s), -1.27 + 0.04 * sin(6 * s), -1.53 + 0.09 * sin(6 * s)];
  }
  function pose(at) {
    const e = at - cut();
    if (e < 0) return swing(at);
    const q = blockPose(e),
      f = clamp(e / span());
    if (f >= 1 || kind() === 0) return q;
    if (kind() === 1) return q.map((v, i) => mix(swing(at)[i], v, f * f * (3 - 2 * f)));
    // 只在切换处采样旧动作。三次 Hermite 补偿满足起点位置、速度和终点双零条件。
    const dv = (fn) => fn(0.0001).map((x, i) => (x - fn(-0.0001)[i]) / 0.0002);
    const dq = swing(cut()).map((x, i) => x - blockPose(0)[i]);
    const vel = dv((s) => swing(cut() + s)),
      vNew = dv(blockPose);
    return q.map(
      (v, i) =>
        v + dq[i] * (1 - f) ** 2 * (1 + 2 * f) + (vel[i] - vNew[i]) * span() * f * (1 - f) ** 2
    );
  }
  const shoulder = [302, 227];
  function point(p, a, r) {
    return [p[0] + cos(a) * r, p[1] + sin(a) * r];
  }
  function wrist(q) {
    return point(point(shoulder, q[0], 53), q[0] + q[1], 50);
  }
  const length = 1.65;
  act(
    '挥棒转格挡',
    () => {
      t = 0;
      active = true;
      play();
    },
    'btn-action'
  );
  touch((x, y) => {
    if (y > 330) {
      stop();
      active = false;
      t = length * clamp((x - 32) / 576);
    }
  }, true);
  animate(
    (dt) => {
      t = min(length, t + dt * 0.62);
      if (t >= length) {
        active = false;
        stop();
      }
    },
    false,
    () => active
  );
  draw(() => {
    head(
      '拖底部进度线，逐帧核对',
      t < cut() ? '挥棒中' : t < cut() + span() && kind() ? '过渡中' : '格挡'
    );
    grid(0, 55, 640, 284, 35, '#213650');
    const old = wrist(swing(cut())),
      q = pose(t),
      hand = wrist(q),
      bat = point(hand, q[2], 64),
      elbow = point(shoulder, q[0], 53);
    const full = seq(151, (i) => wrist(pose((i * length) / 150)));
    path(full, '#627f9e', 2, [4, 6]);
    path(
      seq(121, (i) => wrist(pose((i * t) / 120))),
      gold,
      3
    );
    disk(...old, 7, null, red, 2);
    for (let k of [-1, 1]) {
      line(300, 272, 300 + 29 * k, 297, blue, 13);
      line(300 + 29 * k, 297, 300 + 44 * k, 328, blue, 12);
      line(292 + 44 * k, 330, 314 + 44 * k, 330, white, 8);
    }
    line(300, 274, ...shoulder, '#37628a', 31);
    disk(298, 195, 20, blue, dark, 2);
    rect(295, 188, 26, 10, dark, 3);
    disk(313, 193, 2, white);
    line(...shoulder, ...elbow, green, 13);
    line(...elbow, ...hand, '#93dada', 11);
    disk(...elbow, 7, green, white);
    line(...hand, ...bat, gold, 9);
    line(...point(hand, q[2], 28), ...bat, '#ffe6c9', 14);
    disk(...hand, 7, gold, dark);
    const h = 0.001,
      p0 = wrist(pose(cut())),
      before = wrist(pose(cut() - h)),
      after = wrist(pose(cut() + h));
    const jump = dist(old, p0),
      dVel = hypot(...p0.map((x, j) => (after[j] - x + before[j] - old[j]) / h));
    txt('红圈  切换前手腕', 16, 77, red, 15, 'left');
    txt('金线  已走过的轨迹', 16, 101, gold, 15, 'left');
    const X = (s) => 32 + (s / length) * 576;
    line(32, 360, 608, 360, '#344966', 7);
    line(X(cut()), 360, X(cut() + (kind() ? span() : 0)), 360, purple, 8);
    line(X(cut()), 349, X(cut()), 371, red, 3);
    disk(X(t), 360, 8, white, blue);
    txt('0 秒', 32, 383, muted, 14);
    txt('切换 ' + cut() + ' 秒', X(cut()), 383, red, 14);
    txt(length + ' 秒', 592, 383, muted, 14);
    metrics(
      '切换瞬间位移',
      jump.toFixed(1) + ' px',
      '新旧手腕位置差',
      '交接速度差',
      dVel.toFixed(1) + ' px/s',
      '前后各取 1 毫秒估算'
    );
    say('交叉淡化继续播放原动作，再逐渐降低它的权重。惯性过渡在切换时就可以放下旧动作。');
  });
});
