// 291 · 墙角漏掉的那一格
BookLab(291, (lab) => {
  const {
    mode,
    range,
    touch,
    draw,
    rect,
    head,
    txt,
    disk,
    line,
    metrics,
    say,
    seq,
    clamp,
    floor,
    abs,
    hypot,
    white,
    gold,
    red,
    green,
    blue,
    muted,
  } = lab;
  const w = 24,
    h = 12,
    s = 25,
    X = 20,
    Y = 65,
    from = [1.5, 9.5];
  let to = [22.5, 2.35];
  const walls = new Set();
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) walls.add(4 + i * 4 + w * (7 - i + j - (i % 2) * 2));
  const edit = mode(['移动射线', '改墙']),
    stride = range('采样步长', 0.25, 5, 2.5, 0.25, ' 格');
  touch((x, y, start) => {
    if (y < Y || y >= Y + h * s || x < X || x >= X + s * w) return;
    let u = (x - X) / s,
      v = (y - Y) / s;
    if (!edit()) to = [clamp(u, 0.01, w - 0.01), clamp(v, 0.01, h - 0.01)];
    else if (start) {
      const k = floor(v) * w + floor(u);
      if (k !== 217) walls.has(k) ? walls.delete(k) : walls.add(k);
    }
  }, true);
  lab.act('对准格角', () => {
    to = [22.5, 2.5];
    edit.set(0);
  });
  function trace(dx, dy) {
    let x = floor(from[0]),
      y = floor(from[1]),
      sx = Math.sign(dx),
      sy = Math.sign(dy),
      tx = dx ? 1 / abs(dx) : Infinity,
      ty = dy ? 1 / abs(dy) : Infinity;
    let a = tx * 0.5,
      b = ty * 0.5;
    const cells = [x + w * y];
    while (Math.min(a, b) < 1 - 1e-10) {
      const t = Math.min(a, b);
      if (a <= t + 1e-10) {
        x += sx;
        a += tx;
      }
      if (b <= t + 1e-10) {
        y += sy;
        b += ty;
      }
      cells.push(x + w * y);
    }
    return cells;
  }
  draw(() => {
    const dx = to[0] - from[0],
      dy = to[1] - from[1],
      l = hypot(dx, dy),
      ray = trace(dx, dy);
    const points = seq(Math.max(1, Math.ceil(l / stride())), (i) => [
      from[0] + (dx * i * stride()) / (l || 1),
      from[1] + (dy * i * stride()) / (l || 1),
    ]);
    const sampled = new Set(points.map(([x, y]) => floor(x) + w * floor(y)));
    const hit = ray.filter((k) => walls.has(k)),
      missed = hit.filter((k) => !sampled.has(k));
    head(edit() ? '点格子增删墙' : '拖动金色终点', '白点间隔 ' + stride() + ' 格');
    for (let k = 0; k < w * h; k++) {
      const x = X + (k % w) * s,
        y = Y + floor(k / w) * s,
        a = walls.has(k);
      const c = missed.includes(k)
        ? red
        : hit.includes(k)
          ? green
          : a
            ? '#627895'
            : ray.includes(k)
              ? '#266395'
              : '#1b3148';
      rect(x + 1, y + 1, s - 2, s - 2, c, 3);
      if (a) line(x + 5, y + 6, x + s - 5, y + 6, '#ffffff50', 2);
      if (k === hit[0]) rect(x - 1, y - 1, s + 2, s + 2, null, 3, gold, 3.5);
    }
    const pix = ([x, y]) => [X + x * s, Y + y * s];
    line(...pix(from), ...pix(to), gold, 2);
    for (const p of points) disk(...pix(p), 4.3, white, lab.dark);
    disk(...pix(from), 7, blue, white);
    disk(...pix(to), 9, gold, white, 2);
    txt('红色  漏墙', 116, 383, red, 15);
    txt('绿色  采到墙', 320, 383, green, 15);
    txt('金框  第一面墙', 522, 383, gold, 15);
    metrics(
      '逐格穿过',
      hit.length + ' 格墙',
      '共走过 ' + ray.length + ' 格',
      '等距漏检',
      missed.length + ' 格墙',
      points.length + ' 个采样点'
    );
    say(
      hit.length
        ? '首面墙在第 ' +
            ((hit[0] % w) + 1) +
            ' 列、第 ' +
            (1 + floor(hit[0] / w)) +
            ' 行。白点从起点采到终点之前。'
        : '这条射线畅通，试着在蓝格上筑墙。'
    );
  });
});
