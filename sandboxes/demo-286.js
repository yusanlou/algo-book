// 286 · 哪一步能接上急转
BookLab(286, (lab) => {
  const {
    ctx,
    green,
    red,
    blue,
    gold,
    purple,
    white,
    dark,
    sin,
    cos,
    PI,
    abs,
    min,
    max,
    round,
    atan2,
    clamp,
    mix,
    seq,
    sum,
    mod,
    dist,
    rect,
    disk,
    path,
    line,
    arrow,
    txt,
    head,
    grid,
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

  const origin = [97, 220],
    duration = 1.36,
    period = 0.62;
  let desired,
    linework,
    choice,
    slip,
    t = 0,
    active = false;
  const weight = range('路线权重', 0, 100, 63, 1, '%', select);
  function root(k, u) {
    return [97 + 406 * u - 154 * abs(k) * u * u, 220 + 118 * k * u * u];
  }
  // 支撑期脚掌留在地上，摆动期从这个落点移到下一个落点。
  function foot(c, time, side) {
    const z = c.phase + side * 0.5 + time / period,
      f = mod(z, 1);
    const mid = (time + (0.25 - f) * period) / duration;
    function plant(u) {
      const p = root(c.k, u),
        q = root(c.k, u + 0.001);
      const a = atan2(q[1] - p[1], q[0] - p[0]),
        offset = side ? 13 : -13;
      return [p[0] - sin(a) * offset, p[1] + cos(a) * offset];
    }
    const a = plant(mid),
      b = plant(mid + period / duration);
    const m = 0.5 - 0.5 * cos(PI * clamp((f - 0.5) * 2));
    return a.map((v, j) => mix(v, b[j], m));
  }
  const incoming = { k: 0, phase: 0.25 };
  const clips = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].flatMap((k) =>
    [0, 1].map((j) => ({ k, phase: mod(0.25 + 0.37 * abs(k) + 0.5 * j, 1) }))
  );
  function poseCost(c) {
    let s = 0;
    for (const side of [0, 1]) {
      const pos = foot(c, 0, side),
        old = foot(incoming, 0, side);
      s += dist(pos, old) / 100;
      const vel = (q) => foot(q, 0.01, side).map((x, j) => (x - foot(q, 0, side)[j]) * 100);
      s += dist(vel(c), vel(incoming)) / 1800;
    }
    return s;
  }
  function fitted(c, time, side) {
    const p = foot(c, time, side),
      start = foot(c, 0, side),
      old = foot(incoming, 0, side);
    return p.map((x, j) => x + (old[j] - start[j]) * max(0, 1 - time / 0.14));
  }
  function select() {
    active = false;
    stop();
    t = 0;
    let best = Infinity;
    for (const c of clips) {
      const loss = sum(desired.map((p, i) => dist(p, root(c.k, (i + 1) / 6)))) / 6;
      const cost = (1 - weight() / 100) * poseCost(c) + ((weight() / 100) * loss) / 65;
      if (cost < best) {
        best = cost;
        choice = c;
      }
    }
    slip = sum(seq(9, (i) => dist(fitted(choice, i / 60, 0), fitted(choice, (i + 1) / 60, 0))));
  }
  function preset(k) {
    linework = seq(41, (i) => root(k, i / 40));
    desired = seq(6, (i) => root(k, (i + 1) / 6));
    select();
  }
  function sample() {
    let length = 0;
    const d = linework.map((p, i) => {
      if (i) length += dist(p, linework[i - 1]);
      return length;
    });
    if (length < 5) return;
    desired = seq(6, (i) => {
      const s = (length * (i + 1)) / 6;
      const j = min(
        d.length - 1,
        max(
          1,
          d.findIndex((x) => x >= s - 1e-6)
        )
      );
      return linework[j].map((x, h) =>
        mix(linework[j - 1][h], x, clamp((s - d[j - 1]) / max(0.001, d[j] - d[j - 1])))
      );
    });
    select();
  }
  touch(
    (x, y, down) => {
      if (down) linework = [origin];
      const p = [clamp(x, 75, 610), clamp(y, 86, 347)];
      if (dist(p, linework.at(-1)) > 3) {
        linework.push(p);
        sample();
      }
    },
    true,
    () => {
      if (linework.length < 2) preset(-1);
    }
  );
  act(
    '试走',
    () => {
      t = 0;
      active = true;
      play();
    },
    'btn-action'
  );
  act('左转示例', () => preset(-1));
  act('右转示例', () => preset(1));
  preset(-1);
  animate(
    (dt) => {
      t = min(duration, t + dt * 0.58);
      if (t >= duration) {
        stop();
        active = false;
      }
    },
    false,
    () => active
  );
  draw(() => {
    head('拖出一条期望路线', '姿态权重 ' + (100 - weight()) + '%  ·  18 个候选');
    grid(0, 60, 640, 290, 30, '#203650');
    for (const c of clips.filter((q, i) => i % 2 === 0))
      path(
        seq(40, (i) => root(c.k, i / 39)),
        '#314866',
        1
      );
    path(linework, gold, 3, [6, 5]);
    desired.forEach((p) => disk(...p, 4, gold));
    path(
      seq(40, (i) => root(choice.k, i / 39)),
      green,
      4
    );
    const u = t / duration,
      body = root(choice.k, u),
      next = root(choice.k, u + 0.01),
      a = atan2(next[1] - body[1], next[0] - body[0]);
    const left = foot(incoming, 0, 0);
    disk(...left, 10, null, red, 2);
    path(
      seq(10, (i) => fitted(choice, i / 60, 0)),
      red,
      3
    );
    for (let k = 0; k < 2; k++) {
      const f = fitted(choice, t, k);
      line(...body, ...f, k ? purple : blue, 9);
      disk(...f, 7, k ? purple : blue, white, 2);
    }
    ctx.save();
    ctx.translate(...body);
    ctx.rotate(a);
    rect(-11, -20, 22, 40, green, 9, dark);
    disk(3, 0, 12, '#ffe6c4', dark, 2);
    arrow(14, 0, 39, 0, white, 3);
    ctx.restore();
    txt('金色  期望', 96, 376, gold, 16);
    txt('绿色  匹配', 302, 376, green, 16);
    txt('红色  接入时脚底滑动', 511, 376, red, 16);
    metrics(
      '选中起步帧',
      round(choice.phase * 60) + ' / 60',
      choice.k === 0 ? '直行' : (choice.k < 0 ? '向左' : '向右') + ' ' + abs(choice.k) * 100 + '%',
      '支撑脚滑动',
      slip.toFixed(1) + ' px',
      '接入后的前 0.15 秒'
    );
    say('把路线权重从 0 调到 100。候选转弯越急，可选的起步姿势越少，观察地上的红线。');
  });
});
