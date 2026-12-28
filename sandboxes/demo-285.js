// 285 · 两指同时贴住地图
BookLab(285, (lab) => {
  const {
    ctx,
    canvas,
    green,
    red,
    gold,
    white,
    dark,
    sin,
    cos,
    PI,
    hypot,
    min,
    max,
    round,
    atan2,
    clamp,
    seq,
    dist,
    nearest,
    rect,
    disk,
    path,
    poly,
    line,
    head,
    act,
    mode,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;

  let start,
    points,
    base,
    drag = -1,
    demo = false,
    clock = 0,
    dirty = false;
  const method = mode(['双指中点', '屏幕中心'], 0, () => {}, '旋转与缩放中心');
  function reset() {
    stop();
    demo = false;
    start = [
      [119, 163],
      [328, 183],
    ];
    points = start.map((p) => p.slice());
    base = [1, 0, 0, 0];
  }
  function move([a, b, x, y], [u, v]) {
    return [a * u - b * v + x, b * u + a * v + y];
  }
  function center([p, q]) {
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  }
  function transform() {
    const src = center(start),
      dst = center(points);
    const [x, y] = start[0].map((v, k) => start[1][k] - v),
      [u, v] = points[0].map((q, k) => points[1][k] - q);
    const d = x * x + y * y,
      a = (x * u + y * v) / d,
      b = (x * v - y * u) / d;
    const p = method() ? [320, 200] : src;
    return [
      a,
      b,
      p[0] + dst[0] - src[0] - a * p[0] + b * p[1],
      p[1] + dst[1] - src[1] - b * p[0] - a * p[1],
    ];
  }
  function compose([a, b, x, y], [c, d, u, v]) {
    return [a * c - b * d, b * c + a * d, a * u - b * v + x, b * u + a * v + y];
  }
  reset();
  const hands = new Map();
  let dual = false;
  // BookLab 自带拖动只捕获首指。第二指单独捕获，重置时解绑上一次的监听。
  canvas._pinEvents?.abort();
  const events = new AbortController();
  canvas._pinEvents = events;
  canvas.style.touchAction = 'none';
  function read(e) {
    const r = canvas.getBoundingClientRect();
    return [
      clamp((640 * (e.clientX - r.left)) / r.width, 0, 640),
      clamp((400 * (e.clientY - r.top)) / r.height, 0, 400),
    ];
  }
  function fingers(e) {
    if (e.pointerType !== 'touch') return;
    if (e.type === 'pointerdown') {
      if (hands.size >= 2) return;
      hands.set(e.pointerId, read(e));
      canvas.setPointerCapture(e.pointerId);
      if (hands.size === 2) {
        const pair = Array.from(hands.values());
        if (dist(...pair) < 12) {
          hands.delete(e.pointerId);
          return;
        }
        base = compose(transform(), base);
        start = pair;
        points = pair.slice();
        dual = true;
        demo = false;
        drag = -1;
      }
    } else if (e.type === 'pointermove') {
      if (!hands.has(e.pointerId)) return;
      hands.set(e.pointerId, read(e));
      if (hands.size === 2) {
        const next = Array.from(hands.values());
        if (dist(...next) >= 12) points = next;
      }
    } else {
      hands.delete(e.pointerId);
      if (!hands.size) dual = false;
    }
    if (dual || !e.isPrimary) {
      dirty = true;
      play();
    }
  }
  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ])
    canvas.addEventListener(type, fingers, { capture: true, signal: events.signal });
  touch(
    (x, y, down) => {
      if (dual) return;
      if (down) {
        drag = nearest(points, x, y);
        demo = false;
        return;
      }
      if (drag < 0) return;
      const p = [clamp(x, 14, 626), clamp(y, 62, 385)];
      if (dist(points[1 - drag], p) > 12) points[drag] = p;
    },
    true,
    () => (drag = -1)
  );
  act(
    '示范捏合',
    () => {
      reset();
      demo = true;
      clock = 0;
      play();
    },
    'btn-action'
  );
  act('图钉归位', reset);
  animate(
    (dt) => {
      if (demo) {
        clock += dt;
        const s = 0.5 - 0.5 * cos(PI * min(1, clock / 1.8));
        points = [
          [119 + 4 * s, 163 + 124 * s],
          [328 + 182 * s, 183 - 88 * s],
        ];
        if (clock >= 1.8) demo = false;
      }
      dirty = false;
      if (!demo) stop();
    },
    false,
    () => demo || dirty,
    false
  );
  draw(() => {
    const trans = transform(),
      map = compose(trans, base);
    const pins = start.map((p) => move(trans, p)),
      err = max(...pins.map((p, i) => dist(p, points[i])));
    const scale = hypot(map[0], map[1]);
    ctx.save();
    ctx.transform(map[0], map[1], -map[1], map[0], map[2], map[3]);
    rect(-135, -140, 905, 675, '#204565');
    for (let i = 0; i < 18; i++)
      path(
        seq(12, (j) => [-100 + j * 80, 40 * i - 120 + 10 * sin(i + j)]),
        '#315976',
        1.6
      );
    const land = [
      [2, 55],
      [91, 69],
      [146, 24],
      [289, 65],
      [333, 129],
      [467, 109],
      [492, 166],
      [386, 236],
      [322, 214],
      [223, 353],
      [161, 322],
      [107, 253],
      [18, 238],
    ];
    poly(land, '#688d67', '#e2c483', 7);
    poly(
      [
        [515, 201],
        [665, 186],
        [720, 348],
        [563, 353],
        [483, 289],
      ],
      '#608360',
      '#e2c483',
      6
    );
    path(
      [
        [51, 139],
        [112, 179],
        [208, 143],
        [281, 183],
        [324, 185],
        [395, 166],
      ],
      '#f2dc9e',
      6
    );
    path(
      [
        [218, 76],
        [216, 141],
        [190, 202],
        [207, 254],
        [185, 342],
      ],
      '#8fceea',
      9
    );
    for (const [x, y] of [
      [115, 176],
      [308, 204],
      [255, 112],
      [581, 259],
      [170, 251],
    ]) {
      rect(x - 11, y - 12, 22, 23, '#f9d6ab', 2, dark);
      poly(
        [
          [x - 17, y - 10],
          [x, y - 27],
          [x + 17, y - 10],
        ],
        '#ce6656',
        dark
      );
    }
    ctx.restore();
    if (method()) {
      line(304, 200, 336, 200, white, 2);
      line(320, 184, 320, 216, white, 2);
    }
    line(...points[0], ...points[1], white, 1.5, [4, 5]);
    points.forEach((p, i) => {
      const c = i ? gold : green;
      line(...p, ...pins[i], red, 3);
      disk(...pins[i], 8, c, dark, 2);
      disk(...p, 17, '#132b453c', white, 3);
      disk(...p, 20, null, c, 2);
    });
    head('双指按住，或鼠标逐个拖环', method() ? '绕屏幕中心' : '绕双指中点');
    metrics(
      '本次缩放',
      hypot(trans[0], trans[1]).toFixed(2) + ' 倍',
      '旋转 ' + round((atan2(trans[1], trans[0]) * 180) / PI) + '°',
      '最大偏离',
      err.toFixed(1) + ' px',
      '圆环到对应图钉'
    );
    say(
      err > 0.05
        ? '红线是指尖与地图原接触点之间的偏离。换成双指中点，看红线是否消失。'
        : '两枚图钉都在圆环内。点示范捏合，再切换旋转中心比较同一手势。'
    );
  });
});
