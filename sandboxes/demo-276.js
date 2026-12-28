// 276 · 箱堆受力
BookLab(276, (lab) => {
  const {
    ctx,
    green,
    blue,
    gold,
    white,
    muted,
    dark,
    sin,
    cos,
    PI,
    abs,
    min,
    max,
    round,
    clamp,
    seq,
    sum,
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    grid,
    block,
    act,
    range,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;

  let boxes,
    contacts,
    time,
    peak,
    kind,
    active = false,
    samples;
  const layers = range('堆叠层数', 1, 6, 3, 1, ' 层', () => init(-1));
  const cycles = range('每步求解轮数', 1, 20, 7, 1, ' 轮');
  const mu = range('摩擦系数', 0, 1, 0.5, 0.05);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1],
    cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const plus = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1]];
  const scale = (a, k) => [a[0] * k, a[1] * k];
  function body(x, y, w, h, fixed = false) {
    return {
      p: [x, y],
      v: [0, 0],
      a: 0,
      s: 0,
      m: fixed ? 0 : 1,
      I: fixed ? 0 : 12 / (w * w + h * h),
      half: [w / 2, h / 2],
    };
  }
  function impulse(b, r, n, j) {
    b.v = plus(b.v, n, b.m * j);
    b.s += cross(r, n) * j * b.I;
  }
  function init(k) {
    stop();
    kind = k;
    time = 0;
    peak = 0;
    contacts = [];
    samples = [];
    active = k >= 0;
    boxes = seq(layers(), (i) => body(235, 326 - i * 44, 64, 44));
    boxes.push(
      body(320, 378, 640, 60, true),
      body(-15, 200, 30, 400, true),
      body(655, 200, 30, 400, true)
    );
    if (k > 0) impulse(boxes[layers() - 1], [0, k === 1 ? 0 : -20], [1, 0], 400);
    if (active) play();
  }
  function radius(b, n) {
    return abs(dot(n, b.axes[0])) * b.half[0] + abs(dot(n, b.axes[1])) * b.half[1];
  }
  // 分离轴确定参考面，裁去另一条边越出参考面两端的部分，最多得到两个接触点。
  function manifold(A, B, dt) {
    let depth = Infinity,
      ref,
      other,
      n,
      axis;
    for (const u of [A, B]) {
      const v = u === A ? B : A;
      for (let k = 0; k < 2; k++) {
        const a = u.axes[k],
          d = dot(plus(v.p, u.p, -1), a);
        const overlap = u.half[k] + radius(v, a) - abs(d);
        if (overlap < 0) return;
        if (overlap < depth) {
          depth = overlap;
          n = scale(a, d < 0 ? -1 : 1);
          ref = u;
          other = v;
          axis = k;
        }
      }
    }
    const a = ref,
      b = other,
      t = a.axes[1 - axis],
      h = a.half[1 - axis];
    const k = abs(dot(n, b.axes[0])) > abs(dot(n, b.axes[1])) ? 0 : 1;
    const edge = plus(b.p, b.axes[k], (dot(n, b.axes[k]) < 0 ? 1 : -1) * b.half[k]);
    const tangent = b.axes[1 - k],
      len = b.half[1 - k];
    const u = dot(plus(edge, a.p, -1), t),
      v = dot(tangent, t);
    let lo = -len,
      hi = len;
    if (abs(v) > 0.000001) {
      const l = (-h - u) / v,
        r = (h - u) / v;
      lo = max(lo, min(l, r));
      hi = min(hi, max(l, r));
    } else if (abs(u) > h) return;
    if (lo > hi) return;
    for (const f of hi - lo > 0.01 ? [lo, hi] : [lo]) {
      const p = plus(edge, tangent, f),
        d = a.half[axis] - dot(plus(p, a.p, -1), n);
      if (d < -0.0001) continue;
      const ra = plus(p, a.p, -1),
        rb = plus(p, b.p, -1);
      function mass(q) {
        return 1 / (a.m + b.m + a.I * cross(ra, q) ** 2 + b.I * cross(rb, q) ** 2);
      }
      const normal = mass(n),
        friction = mass(t),
        bias = min(100, (0.16 * max(0, d - 0.2)) / dt);
      let j = 0,
        jt = 0;
      function vel(q) {
        return dot(plus(b.v, a.v, -1), q) + b.s * cross(rb, q) - a.s * cross(ra, q);
      }
      function apply(q, s) {
        impulse(a, ra, q, -s);
        impulse(b, rb, q, s);
      }
      contacts.push({
        p,
        solve() {
          const old = j;
          j = max(0, j + (bias - vel(n)) * normal);
          apply(n, j - old);
          const prev = jt;
          jt = clamp(jt - vel(t) * friction, -mu() * j, mu() * j);
          apply(t, jt - prev);
        },
      });
    }
  }
  function step(h) {
    contacts = [];
    for (const b of boxes) {
      b.axes = [
        [cos(b.a), sin(b.a)],
        [-sin(b.a), cos(b.a)],
      ];
      if (b.m) b.v[1] += 720 * h;
    }
    for (let i = 0; i < layers(); i++)
      for (let j = i + 1; j < boxes.length; j++) manifold(boxes[i], boxes[j], h);
    for (let k = 0; k < cycles(); k++) for (const c of contacts) c.solve();
    for (const b of boxes)
      if (b.m) {
        b.p = plus(b.p, b.v, h);
        b.a += b.s * h;
      }
    time += h;
    peak = max(peak, abs(boxes[layers() - 1].a));
    if (time > 1.5) {
      samples.push(max(...boxes.map((b) => abs(b.v[1]))));
      if (samples.length > 60) samples.shift();
    }
    if (time >= 4) {
      active = false;
      stop();
    }
  }
  act('撞中心', () => init(1), 'btn-action');
  act('撞边角', () => init(2));
  act('只看堆叠', () => init(0));
  init(-1);
  animate(
    (dt) => {
      for (let i = 0; i < 2 && active; i++) step(dt / 2);
    },
    false,
    () => active
  );
  draw(() => {
    grid(0, 48, 640, 300, 30, '#1e374f');
    block(0, 348, 640, 52, blue);
    boxes.slice(0, layers()).forEach((b, i) => {
      const c = i === layers() - 1 ? gold : blue;
      ctx.save();
      ctx.translate(...b.p);
      ctx.rotate(b.a);
      rect(-31, -21, 62, 42, i === layers() - 1 ? '#87562e' : '#225177', 4, c, 2);
      line(-27, 17, 27, -17, c, 2);
      line(-27, -17, 27, 17, c, 2);
      disk(0, 0, 11, dark, c);
      txt(i + 1, 0, 0, white, 14);
      ctx.restore();
    });
    for (const c of contacts) disk(...c.p, 3, green, dark, 1);
    if (time < 0.18 && kind !== 0) {
      const y = 326 - (layers() - 1) * 44 - (kind === 2 ? 20 : 0);
      arrow(75, y, 195, y, gold, 5);
    }
    if (!time) {
      txt('同样的推力', 515, 125, gold, 17);
      txt('改变受力点', 515, 151, white, 19);
      txt('比较平移与旋转', 515, 179, muted, 16);
    }
    head(
      kind < 0 ? '选择一次撞击' : ['只看堆叠', '水平撞中心', '水平撞边角'][kind],
      time.toFixed(2) + ' 秒   ·   ' + contacts.length + ' 个接触点'
    );
    txt('绿点  当前接触位置', 320, 377, green, 16);
    metrics(
      '顶箱最大转角',
      round((peak * 180) / PI) + '°',
      '从起始姿势算起',
      '近期竖向速度',
      samples.length ? (sum(samples) / samples.length).toFixed(2) + ' px/s' : '待测',
      '1.5 秒后取近半秒均值'
    );
    say('将求解轮数设为 1，再用较高轮数重跑。只看堆叠时，速度越低说明箱子越稳。');
  });
});
