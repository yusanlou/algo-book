// 277 · 整团与局部的回弹
BookLab(277, (lab) => {
  const {
    green,
    blue,
    white,
    muted,
    sin,
    cos,
    abs,
    min,
    max,
    floor,
    round,
    atan2,
    seq,
    sum,
    disk,
    poly,
    line,
    txt,
    head,
    pill,
    block,
    act,
    mode,
    range,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;

  let pts,
    groups,
    t,
    cleared,
    peak,
    active = false;
  const model = mode(['整团匹配', '分区匹配'], 0, reset, '匹配范围');
  const gap = range('窄口宽度', 44, 108, 73, 1, ' px', reset);
  const stiffness = range('回形强度', 0.02, 0.18, 0.07, 0.01, '', reset);
  function reset() {
    stop();
    active = false;
    t = 0;
    cleared = 0;
    peak = 0;
    pts = seq(63, (i) => {
      const x = ((i % 9) - 4) * 13,
        y = (floor(i / 9) - 3) * 12;
      return { x: 320 + x, y: 107 + y, u: x, v: y, vx: 0, vy: 0 };
    });
    groups = model()
      ? [0, 2, 4, 6].map((s) => pts.filter((p, i) => i % 9 >= s && i % 9 <= s + 2))
      : [pts];
  }
  function start() {
    reset();
    active = true;
    play();
  }
  function walls(y) {
    return gap() / 2 + max(0, 234 - y) * 0.82;
  }
  function solve(h) {
    for (const p of pts) {
      p.ox = p.x;
      p.oy = p.y;
      p.x += h * p.vx;
      p.y += h * p.vy + 550 * h * h;
      p.tx = p.ty = p.w = 0;
    }
    // 每组以质心为原点，点积和叉积给出最小二乘拟合的旋转角。
    for (const g of groups) {
      const mean = (k) => sum(g.map((p) => p[k])) / g.length;
      const x = mean('x'),
        y = mean('y'),
        u = mean('u'),
        v = mean('v');
      let a = 0,
        b = 0;
      for (const p of g) {
        a += (p.x - x) * (p.u - u) + (p.y - y) * (p.v - v);
        b += (p.y - y) * (p.u - u) - (p.x - x) * (p.v - v);
      }
      const angle = atan2(b, a),
        c = cos(angle),
        s = sin(angle);
      for (const p of g) {
        p.tx += x + c * (p.u - u) - s * (p.v - v);
        p.ty += y + s * (p.u - u) + c * (p.v - v);
        p.w++;
      }
    }
    for (const p of pts) {
      p.x += stiffness() * (p.tx / p.w - p.x);
      p.y += stiffness() * (p.ty / p.w - p.y);
      if (p.y < 269) {
        const sign = p.x < 320 ? -1 : 1,
          s = p.y < 234 ? 0.82 : 0,
          d = abs(p.x - 320) + 4 - walls(p.y);
        if (d > 0) {
          p.x -= (sign * d) / (1 + s * s);
          p.y -= (s * d) / (1 + s * s);
        }
      }
      p.y = min(381, p.y);
      p.vx = ((p.x - p.ox) / h) * 0.968;
      p.vy = ((p.y - p.oy) / h) * 0.993;
    }
    t += h;
    if (!cleared && pts.every((p) => p.y >= 269)) cleared = t;
    if (cleared) peak = max(peak, width() - 104);
    if (t >= (cleared ? cleared + 1.8 : 5)) {
      active = false;
      stop();
    }
  }
  function width() {
    const xs = pts.map((p) => p.x);
    return max(...xs) - min(...xs);
  }
  act('挤入窄口', start, 'btn-action');
  act('放回入口', reset);
  reset();
  animate(
    (dt) => {
      for (let i = 0; i < 2 && active; i++) solve(dt / 2);
    },
    false,
    () => active
  );
  draw(() => {
    head('自由落下的软糖', cleared ? '已经通过' : t >= 5 ? '五秒内未通过' : t.toFixed(2) + ' 秒');
    for (const s of [-1, 1]) {
      const side = s === 1 ? 640 : 0,
        x = 320 + (s * gap()) / 2;
      poly(
        [
          [side, 153],
          [320 + s * walls(153), 153],
          [x, 234],
          [x, 265],
          [side, 265],
        ],
        '#27415a',
        '#6ba4cc'
      );
      line(320 + s * walls(153), 153, x, 234, blue, 4);
      line(x, 234, x, 264, blue, 4);
    }
    line(0, 265, 640, 265, muted, 1, [5, 5]);
    for (let i = 0; i < 54; i++)
      if (i % 9 < 8)
        poly(
          [i, i + 1, i + 10, i + 9].map((j) => [pts[j].x, pts[j].y]),
          model() ? ['#32a08f', '#387ca8', '#8d77ca', '#af6a86'][floor((i % 9) / 2)] : '#29a58c',
          '#90fbd8',
          1
        );
    for (const p of pts) disk(p.x, p.y, 2, white);
    block(0, 385, 640, 15, green);
    pill(gap() + ' px', 522, 207, blue);
    txt(model() ? '四组重叠求解' : '整团求解', 117, 208, white, 16);
    txt('初始宽 104 px', 111, 335, muted, 15);
    txt('当前 ' + round(width()) + ' px', 531, 335, white, 15);
    metrics(
      '通过时间',
      cleared ? cleared.toFixed(2) + ' 秒' : t >= 5 ? '未通过' : '—',
      '全部点越过虚线',
      '出缝后最大超宽',
      cleared ? peak.toFixed(1) + ' px' : '—',
      '相对原宽 104 px'
    );
    say('分区时每两列划一组，交界点取两边的平均目标。把缝调窄，试试哪种还能落下。');
  });
});
