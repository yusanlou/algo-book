// 325 · 在 N 维立方体的棱上求交，降到截面内的正交坐标
BookLab(325, (L) => {
  const {
    sin,
    cos,
    PI,
    seq,
    sum,
    abs,
    sqrt,
    clamp,
    round,
    txt,
    line,
    poly,
    disk,
    head,
    metrics,
    say,
    range,
    act,
    touch,
    animate,
    play,
    stop,
    green,
    blue,
    gold,
    muted,
    white,
  } = L;
  let sign = 1;
  const shift = range('切面位置', -105, 105, 32, 1, '%', stop),
    angle = range('切面倾斜', 0, 70, 60, 1, '°'),
    yaw = range('观察方向', -85, 85, 26, 1, '°');
  const dot = (a, b) => sum(a.map((v, i) => v * b[i]));
  function cut(d) {
    const a = (angle() * PI) / 180,
      k = d - 1;
    const normal = [...seq(k, () => sin(a) / sqrt(k)), cos(a)];
    const offset = (shift() / 100) * sum(normal);
    const vertices = seq(2 ** d, (i) => seq(d, (j) => ((i >> j) & 1) * 2 - 1));
    const section = [],
      edges = [];
    vertices.forEach((p, i) => {
      for (let j = 0; j < d; j++) {
        if ((i >> j) & 1) continue;
        const q = vertices[i + (1 << j)];
        edges.push([p, q]);
        const h = dot(p, normal) - offset,
          g = dot(q, normal) - offset;
        if (h * g > 1e-9) continue;
        const t = abs(g - h) < 1e-9 ? 0 : clamp(-h / (g - h));
        const r = p.map((x, b) => x + t * (q[b] - x));
        if (!section.some((s) => s.every((x, b) => abs(x - r[b]) < 1e-6))) section.push(r);
      }
    });
    const last = [...seq(k, () => cos(a) / sqrt(k)), -sin(a)];
    const project = (p) => {
      const [x, y, z] =
        d === 3 ? p : [(p[0] - p[1]) / sqrt(2), (p[0] + p[1] - 2 * p[2]) / sqrt(6), dot(p, last)];
      const u = (yaw() * PI) / 180,
        dx = x * cos(u) + z * sin(u),
        dz = z * cos(u) - x * sin(u);
      return [
        (d === 3 ? 153 : 469) + dx * 73,
        210 - 73 * (y * 0.87 - dz * 0.493),
        y * 0.493 + dz * 0.87,
      ];
    };
    const face = (pts) => {
      const ps = pts.map(project),
        cx = sum(ps.map((p) => p[0])) / ps.length,
        cy = sum(ps.map((p) => p[1])) / ps.length;
      ps.sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
      return { ps, z: sum(ps.map((p) => p[2])) / ps.length };
    };
    let faces = [];
    if (d === 3) {
      edges.forEach(([p, q]) =>
        line(...project(p).slice(0, 2), ...project(q).slice(0, 2), '#7393b099', 1.8)
      );
      if (section.length > 2) faces.push(face(section));
    } else {
      for (let j = 0; j < d; j++)
        for (const s of [-1, 1]) {
          const pts = section.filter((p) => abs(p[j] - s) < 1e-6);
          if (pts.length >= 3 && pts.length < section.length) faces.push(face(pts));
        }
    }
    faces
      .sort((p, q) => p.z - q.z)
      .forEach(({ ps }, i) =>
        poly(ps, d === 3 ? '#60eab879' : L.colors[i % 5] + '51', d === 3 ? green : blue, 2)
      );
    if (section.length === 2) L.path(section.map(project), green, 3);
    section.map(project).forEach(([x, y]) => disk(x, y, 4, gold, L.dark, 1));
    if (!section.length) txt('切面在外部', d === 3 ? 150 : 470, 210, muted);
    return [section.length, faces.length];
  }
  act(
    '从外侧切入',
    () => {
      shift.set(-105, false);
      sign = 1;
      play();
    },
    'btn-action'
  );
  act('正中斜切', () => {
    stop();
    shift.set(0);
    angle.set(60);
  });
  touch((x, y, start) => {
    stop();
    shift.set(round((x - 320) / 2.8));
  }, true);
  let remainder = 0;
  animate(
    (dt) => {
      remainder += dt * 36;
      if (remainder >= 1) {
        let v = shift() + sign;
        shift.set(v, false);
        remainder--;
        if (abs(v) >= 105) sign = -sign;
      }
    },
    false,
    null,
    false
  );
  L.draw(() => {
    head('同一把刀，多一个维度', '横拖画面移动切面');
    line(308, 72, 308, 342, '#345271', 1);
    const [n] = cut(3),
      [m, f] = cut(4);
    txt('立方体 → 平面图形', 156, 360, green, 17);
    txt('超立方体 → 三维形体', 472, 360, blue, 17);
    line(26, 385, 614, 385, muted, 1);
    disk(320 + shift() * 2.8, 385, 5, gold);
    metrics('左图截面', n + ' 个点', '三维切成二维', '右图截面', m + ' 个点', f + ' 个面');
    say(
      '金点是切面与棱的交点。' +
        (m ? '固定切面只转观察方向，顶点数不会变。' : '向中间移动，让切面碰到第一个角。')
    );
  });
});
