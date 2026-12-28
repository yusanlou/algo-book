// 284 · 摇杆方向和死区
BookLab(284, (lab) => {
  const {
    green,
    red,
    blue,
    white,
    muted,
    tau,
    sin,
    cos,
    PI,
    abs,
    hypot,
    min,
    max,
    round,
    atan2,
    clamp,
    seq,
    rect,
    disk,
    path,
    line,
    arrow,
    txt,
    head,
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

  let angle = -PI / 4,
    loop = 0,
    active = false;
  const kind = mode(['逐轴死区', '径向死区'], 0, () => {}, '死区算法');
  const size = range('死区半径', 0, 60, 24, 1, '%');
  const radius = range('推杆幅度', 0, 100, 32, 1, '%');
  function output(a) {
    const r = radius() / 100,
      d = size() / 100;
    const remap = (v) => (Math.sign(v) * max(0, abs(v) - d)) / (1 - d);
    const p = [cos(a) * r, sin(a) * r];
    return kind() ? [cos(a) * remap(r), sin(a) * remap(r)] : p.map(remap);
  }
  act(
    '绕一圈',
    () => {
      angle = 0;
      loop = 0;
      active = true;
      play();
    },
    'btn-action'
  );
  act('松开摇杆', () => {
    active = false;
    stop();
    radius.set(0);
  });
  touch((x, y) => {
    if (x > 330) return;
    stop();
    active = false;
    angle = atan2(y - 219, x - 163);
    radius.set(min(100, round(hypot(x - 163, y - 219) / 1.3)));
  }, true);
  animate(
    (dt) => {
      loop += dt;
      angle = min(tau, (tau * loop) / 4);
      if (angle >= tau) {
        active = false;
        stop();
      }
    },
    false,
    () => active
  );
  draw(() => {
    const p = output(angle),
      r = radius() / 100,
      s = hypot(...p),
      d = size() * 1.3;
    const error =
      s > 0.00001
        ? (Math.acos(clamp((p[0] * cos(angle) + p[1] * sin(angle)) / s, -1, 1)) * 180) / PI
        : null;
    head('拖动左边的摇杆', kind() ? '径向重映射' : '横纵轴独立重映射');
    for (const x of [163, 477]) {
      disk(x, 219, 130, '#132b44', '#456078', 2);
      disk(x, 219, 65, null, '#2c4862');
      line(x - 130, 219, x + 130, 219, muted, 1);
      line(x, 89, x, 349, muted, 1);
      line(x, 219, x + 130 * cos(angle), 219 + 130 * sin(angle), white, 1.5, [4, 6]);
    }
    if (kind()) disk(163, 219, d, '#ff788936', red);
    else rect(163 - d, 219 - d, 2 * d, 2 * d, '#ff788936', 0, red);
    disk(163, 219, r * 130, null, blue, 1);
    path(
      seq(181, (i) => {
        const v = output((i * tau) / 180);
        return [477 + 130 * v[0], 219 + 130 * v[1]];
      }),
      green,
      2
    );
    line(163, 219, 163 + 130 * r * cos(angle), 219 + 130 * r * sin(angle), blue, 6);
    disk(163 + 130 * r * cos(angle), 219 + 130 * r * sin(angle), 14, blue, white);
    arrow(477, 219, 477 + 130 * p[0], 219 + 130 * p[1], green, 4);
    disk(477 + 130 * p[0], 219 + 130 * p[1], 6, green, white);
    txt('输入行程', 163, 68, blue, 17);
    txt('移动速度', 477, 68, green, 17);
    txt('红色区域内没有输出', 163, 374, red, 15);
    txt('绿色轮廓是转一圈的输出', 477, 374, green, 15);
    metrics(
      '当前速度',
      (s * 100).toFixed(1) + '%',
      '满推为 100% 标尺',
      '方向偏差',
      error === null ? '静止' : error.toFixed(1) + '°',
      '相对输入角度'
    );
    say('将推杆幅度设在略高于死区的位置，切换逐轴和径向，观察斜向输出有没有消失。');
  });
});
