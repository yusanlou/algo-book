// 326 · 让小车的横轴跟随纸带的局部横截线
BookLab(326, (L) => {
  const {
    sin,
    cos,
    tau,
    seq,
    poly,
    line,
    disk,
    txt,
    arrow,
    white,
    green,
    red,
    blue,
    gold,
    muted,
    head,
    mode,
    act,
    range,
    animate,
    touch,
    play,
    stop,
    round,
    metrics,
    say,
  } = L;
  let lap = 0,
    target = 0;
  const kind = mode(['普通环', '半扭环'], 1, reset, '接法');
  const view = range('转动纸带', -160, 160, -25, 5, '°');
  const step = range('沿中线行驶', 0, 200, 0, 1, '%', (v) => {
    stop();
    lap = target = v / 100;
  });
  function reset() {
    stop();
    lap = target = 0;
    step.set(0, false);
  }
  function point(t, s = 0) {
    const a = t * tau + (view() * Math.PI) / 180,
      twist = kind() * t * Math.PI;
    const r = 175 + s * cos(twist);
    return [
      251 + r * cos(a),
      214 + 0.49 * r * sin(a) - s * 0.87 * sin(twist),
      0.87 * r * sin(a) + 0.49 * s * sin(twist),
    ];
  }
  function ride(n) {
    if (lap >= 2 - 1e-4) reset();
    target = Math.min(2, Math.floor(lap + 1e-5) + n);
    play();
  }
  act('开一圈', () => ride(1), 'btn-action');
  act('回起点', reset);
  touch((x, y) => {
    view.set(round((x - 320) / 2));
  }, true);
  animate(
    (dt) => {
      lap = L.min(target, lap + dt / 5);
      step.set(round(lap * 100), false);
      if (lap >= target) stop();
    },
    false,
    () => lap < target
  );
  L.draw(() => {
    head('绕一圈，左右手换位了吗？', '绿为左手 · 红为右手');
    const pieces = seq(152, (i) => ({
      a: i / 152,
      b: (i + 1) / 152,
      z: point((i + 0.5) / 152)[2],
    }));
    pieces
      .sort((a, b) => a.z - b.z)
      .forEach(({ a, b, z }) => {
        const A = point(a, -45),
          B = point(a, 45),
          C = point(b, 45),
          D = point(b, -45);
        const color = cos(a * Math.PI * kind()) < 0 ? '#695788' : '#285d77';
        poly([A, B, C, D], color, color, 1);
        line(A[0], A[1], D[0], D[1], blue, 2);
        line(B[0], B[1], C[0], C[1], blue, 2);
        if (round(a * 152) % 4 < 2) L.path([point(a), point(b)], '#c8eef59c', 2);
      });
    L.path([point(0, -45), point(0, 45)], gold, 3, [5, 3]);
    const origin = point(0),
      center = point(lap),
      left = point(lap, 34),
      right = point(lap, -34);
    L.path([left, right], white, 4);
    for (const [[x, y], col] of [
      [left, green],
      [right, red],
      [center, gold],
    ])
      disk(x, y, 8, col, L.dark, 2);
    txt('起点', origin[0], origin[1] + (origin[1] > 215 ? 40 : -40), gold, 15);
    const a = lap * Math.PI * kind();
    txt('随车横轴', 557, 107, muted, 16);
    disk(557, 193, 61, '#173349', muted, 1);
    line(497, 193, 617, 193, muted, 1, [5, 5]);
    for (let s of [-1, 1]) {
      const x = 557 + 49 * s * cos(a),
        y = 193 + 49 * s * sin(a);
      arrow(557, 193, x, y, s < 0 ? green : red, 3);
      disk(x, y, 6, s < 0 ? green : red);
    }
    txt(round((a * 180) / Math.PI) + '°', 557, 281, white, 21);
    txt('金色虚线是接缝，拖动可换视角', 315, 376, muted, 16);
    let msg = lap === 1 && kind() ? '左右对调' : lap % 1 === 0 ? '与起点一致' : '行驶中';
    metrics(
      '行程',
      lap.toFixed(2) + ' 圈',
      '同一条中线',
      '回到接缝',
      msg,
      kind() ? '半扭接合' : '直接接合'
    );
    say(
      lap === 1 && kind()
        ? '回到原处却换了左右。再开一圈，横轴才回到起始方向。'
        : '右侧圆盘只显示纸带的扭转，排除了小车沿圆环转弯的影响。'
    );
  });
});
