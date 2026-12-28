// 273 · 三颗光点和一棵树
BookLab(273, (lab) => {
  const {
    green,
    blue,
    gold,
    purple,
    white,
    muted,
    sin,
    cos,
    hypot,
    clamp,
    seq,
    dist,
    nearest,
    rect,
    disk,
    line,
    txt,
    head,
    diamond,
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

  const targets = [
    [170, 150],
    [320, 102],
    [470, 150],
  ];
  const fixed = seq(55, (i) => {
    const a = i * 2.4;
    const k = i % 3;
    return [
      [146, 320, 494][k] + cos(a) * (25 + ((i * 29) % 61)),
      [186, 166, 186][k] + sin(a) * (24 + ((i * 7) % 39)),
    ];
  });
  const suns = [
    [85, 103],
    [258, 70],
    [568, 105],
  ];
  let branches,
    light,
    rounds,
    over,
    drag = -1,
    timer = 0;
  const reach = range('吸引半径', 60, 235, 180, 5, ' px', reset);
  function reset() {
    stop();
    branches = [{ p: [320, 355], parent: -1 }];
    rounds = 0;
    over = false;
    light = [...suns, ...fixed].map((p, i) => ({ p, i, gone: false }));
    assign();
  }
  function assign() {
    for (const b of branches) {
      b.v = [0, 0];
      b.count = 0;
    }
    for (const s of light) {
      if (s.gone) continue;
      let d = reach(),
        owner;
      for (const b of branches) {
        const m = dist(b.p, s.p);
        if (m < d) {
          owner = b;
          d = m;
        }
      }
      s.owner = owner;
      if (!owner) continue;
      if (d < 13) {
        s.gone = true;
        continue;
      }
      const weight = s.i < 3 ? 6 : 1;
      owner.count++;
      for (let j = 0; j < 2; j++) owner.v[j] += (weight * (s.p[j] - owner.p[j])) / d;
    }
  }
  function grow() {
    const fresh = [];
    branches.forEach(({ p, v, count }, i) => {
      const d = hypot(...v);
      if (!count || d < 0.001) return;
      const q = p.map((x, j) => x + (8 * v[j]) / d);
      if (!branches.some((b) => dist(b.p, q) < 4)) fresh.push({ p: q, parent: i });
    });
    branches.push(...fresh);
    assign();
    rounds++;
    if (!fresh.length || rounds >= 85) {
      over = true;
      stop();
    }
  }
  act(
    '开始生长',
    () => {
      reset();
      play();
    },
    'btn-action'
  );
  act('只长一轮', () => {
    stop();
    if (over) reset();
    grow();
  });
  act('退回树苗', reset);
  touch(
    (x, y, down) => {
      if (down) drag = nearest(suns, x, y, 36);
      if (drag >= 0) {
        suns[drag] = [clamp(x, 20, 620), clamp(y, 64, 334)];
        reset();
      }
    },
    true,
    () => (drag = -1)
  );
  reset();
  animate(
    (dt) => {
      timer += dt;
      if (timer < 0.105) return false;
      timer = 0;
      grow();
    },
    false,
    () => !over,
    false
  );
  draw(() => {
    const hits = targets.map((p) => branches.some((b) => dist(p, b.p) < 19));
    head('拖动金色光点', '生长 ' + rounds + ' 轮');
    rect(0, 355, 640, 45, '#163a40');
    for (let i = 0; i < 30; i++) line(10 + i * 22, 359, 5 + i * 22, 349 - sin(i) * 6, '#3a8277', 2);
    targets.forEach(([x, y], i) => {
      disk(x, y, 19, '#0d233d', hits[i] ? green : purple, 3);
      disk(x, y, 24, null, '#a796ff4a', 1.5);
    });
    for (const { p, i, gone, owner } of light) {
      if (!gone && owner) line(...p, ...owner.p, i < 3 ? '#ffcf696d' : '#62def329', 1, [3, 5]);
      if (i < 3) {
        disk(...p, 14, '#ffcb622b', gold, 1);
        diamond(...p, 9, gone ? muted : gold);
      } else if (!gone) disk(...p, 3, blue);
    }
    branches.forEach(({ p, parent, count }, i) => {
      if (i)
        line(
          ...p,
          ...branches[parent].p,
          p[1] > 240 ? '#e0a174' : green,
          clamp(1 + (p[1] - 100) / 31, 2, 10)
        );
      if (count) disk(...p, 4, white);
    });
    txt('金点吸引力 × 6   ·   紫色圆环是目标', 320, 379, white, 15);
    metrics(
      '穿过圆环',
      hits.filter(Boolean).length + ' / 3',
      '任一枝点进入即算',
      '已吸收光点',
      light.filter((s) => s.gone).length + ' / ' + light.length,
      '枝点 ' + branches.length + ' 个'
    );
    say(
      over
        ? '本轮生长结束。把金点移到未穿过的圆环外沿再试。'
        : '金点可以反复拖动，每次移动都从树苗重新开始。变暗的金点已经被吸收。'
    );
  });
});
