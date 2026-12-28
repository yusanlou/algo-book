// 282 · 慢描与快划
BookLab(282, (lab) => {
  const {
    green,
    red,
    gold,
    white,
    muted,
    dark,
    tau,
    sin,
    cos,
    PI,
    hypot,
    min,
    max,
    ceil,
    clamp,
    mix,
    seq,
    sum,
    dist,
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

  let pts,
    filtered,
    pen,
    playing = false,
    index = 0;
  const method = mode(['固定平滑', '速度自适应'], 1, rerun, '滤波方式');
  const low = range('基础截止频率', 0.3, 8, 1.4, 0.1, ' Hz', rerun);
  const beta = range('速度响应', 0, 0.05, 0.018, 0.001, '', rerun);
  function example() {
    pts = seq(180, (i) => {
      const a = (2 * PI * min(i, 114)) / 114,
        s = clamp((i - 114) / 26);
      return [
        168 + 74 * cos(a) + 310 * s + 2.1 * sin(i * 2.6),
        221 + 74 * sin(a) - 97 * s + 155 * clamp((i - 140) / 39) + 1.6 * cos(i * 2),
      ];
    });
    compute();
    index = pts.length;
    playing = false;
    stop();
  }
  function compute() {
    let v = [0, 0];
    const gain = (f) => (tau * f) / (60 + tau * f);
    filtered = [];
    pts.forEach((p, i) => {
      if (!i) {
        filtered.push(p);
        return;
      }
      v = v.map((a, k) => mix(a, 60 * (p[k] - pts[i - 1][k]), gain(1)));
      const f = low() + (method() ? beta() * hypot(...v) : 0);
      filtered.push(p.map((x, j) => mix(filtered[i - 1][j], x, gain(f))));
    });
  }
  function rerun() {
    if (!pts) return;
    compute();
    index = 1;
    playing = pts.length > 1;
    if (playing) play();
  }
  function finish() {
    if (!pen) return;
    const end = pen.at(-1)[2] - pen[0][2];
    let j = 1;
    if (end > 0 && pen.length > 1)
      pts = seq(min(900, ceil(end * 0.06) + 1), (i) => {
        const ms = pen[0][2] + min(end, (i * 1000) / 60);
        while (j < pen.length - 1 && pen[j][2] < ms) j++;
        const a = pen[j - 1],
          b = pen[j],
          u = clamp((ms - a[2]) / max(0.01, b[2] - a[2]));
        return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
      });
    pen = null;
    rerun();
  }
  act('回放这一笔', rerun, 'btn-action');
  act('示例笔迹', example);
  touch(
    (x, y, down) => {
      if (down) {
        stop();
        pen = [];
        playing = false;
      }
      if (!pen) return;
      pen.push([clamp(x, 8, 632), clamp(y, 67, 352), performance.now()]);
      pts = pen.map((p) => p.slice(0, 2));
      index = pts.length;
      compute();
      if (pen.length >= 1600) finish();
    },
    true,
    finish
  );
  example();
  animate(
    () => {
      index++;
      if (index >= pts.length) {
        playing = false;
        stop();
      }
    },
    false,
    () => playing
  );
  draw(() => {
    head(
      method() ? '速度自适应' : '固定截止频率',
      pen ? '正在记录' : (index / 60).toFixed(2) + ' 秒'
    );
    grid(0, 55, 640, 303, 30, '#1e354d');
    path(pts, muted + 'a0', 2);
    const ink = method() ? green : gold;
    path(filtered.slice(0, index), ink, 4);
    const last = min(index, pts.length) - 1;
    line(...pts[last], ...filtered[last], red, 2, [3, 4]);
    disk(...pts[last], 5, white);
    disk(...filtered[last], 6, ink, dark);
    txt('原始笔迹', 110, 379, muted, 16);
    txt('滤波结果', 310, 379, ink, 16);
    txt('即时落后 ' + dist(pts[last], filtered[last]).toFixed(1) + ' px', 516, 379, white, 16);
    let jerk = [],
      lag = [];
    // 用前后几帧的平均速度分段，减少单个噪点对快慢判断的干扰。
    for (let i = 2; i < pts.length; i++) {
      const j = max(0, i - 6),
        speed = (dist(pts[i], pts[j]) * 60) / (i - j);
      if (speed < 300)
        jerk.push(
          hypot(...filtered[i].map((x, k) => x - 2 * filtered[i - 1][k] + filtered[i - 2][k]))
        );
      if (speed >= 430) lag.push(dist(pts[i], filtered[i]));
    }
    const mean = (v) => (v.length ? (sum(v) / v.length).toFixed(2) + ' px' : '暂无');
    metrics(
      '慢段抖动参考',
      mean(jerk),
      '相邻两步位移之差',
      '快段平均落后',
      mean(lag),
      '滤后点与原点的距离'
    );
    say('松手后按每秒 60 点重采样。慢段和快段按整笔统计，缺少某种速度时没有对应读数。');
  });
});
