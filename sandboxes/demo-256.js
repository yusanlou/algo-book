// 256 · 地形画笔
BookLab(256, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    dark,
    floor,
    seq,
    sum,
    rect,
    disk,
    path,
    poly,
    txt,
    head,
    grid,
    act,
    mode,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const w = 16,
    h = 9,
    s = 36,
    ox = 32,
    oy = 62;
  let cells = seq(w * h, (i) => {
      let x = i % w,
        y = floor(i / w);
      return (
        y >= 7 ||
        (y >= 4 && x < 5) ||
        (y === 3 && x > 7 && x < 14) ||
        (x === 12 && y > 3) ||
        (y >= 5 && x > 13)
      );
    }),
    chosen = 4 * w + 4;
  const brush = mode(['加砖', '挖掉', '只查看']),
    show = mode(['自动铺砖', '查看编号', '碰撞边']);
  const at = (x, y) => x >= 0 && x < w && y >= 0 && y < h && cells[x + y * w];
  const dirs = [
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
  ];
  function trim(m) {
    for (let j = 1; j < 8; j += 2)
      if (!(m & (1 << (j - 1))) || !(m & (1 << (j + 1) % 8))) m &= ~(1 << j);
    return m;
  }
  const types = [...new Set(seq(256, trim))];
  const mask = (x, y) => trim(sum(dirs.map(([a, b], i) => (at(x + a, y + b) ? 1 << i : 0))));
  act('填满', () => cells.fill(true));
  act('清空', () => cells.fill(false));
  touch((u, v) => {
    const x = floor((u - ox) / s),
      y = floor((v - oy) / s);
    if (x >= 0 && x < w && y >= 0 && y < h) {
      chosen = x + y * w;
      if (brush() !== 2) cells[chosen] = !brush();
    }
  }, true);
  function boundaries() {
    const rows = new Map();
    let count = 0;
    cells.forEach((v, i) => {
      if (!v) return;
      let x = i % w,
        y = floor(i / w);
      for (let k = 0; k < 4; k++) {
        const [a, b] = dirs[k * 2];
        if (at(x + a, y + b)) continue;
        const fixed = a ? x + Number(a === 1) : y + Number(b === 1),
          key = k + ':' + fixed;
        if (!rows.has(key)) rows.set(key, { a, fixed, values: [] });
        rows.get(key).values.push(a ? y : x);
        count++;
      }
    });
    const segments = [];
    for (const { a, fixed, values } of rows.values()) {
      const p = (t) => [ox + s * (a ? fixed : t), oy + s * (a ? t : fixed)];
      let start = values[0];
      values.forEach((v, j) => {
        if (values[j + 1] !== v + 1) {
          segments.push([p(start), p(v + 1)]);
          start = values[j + 1];
        }
      });
    }
    return { count, segments };
  }
  draw(() => {
    const { segments, count } = boundaries();
    grid(ox, oy, s * w, s * h, s);
    let kind = '空格';
    cells.forEach((v, i) => {
      if (!v) return;
      const a = i % w,
        b = floor(i / w),
        m = mask(a, b),
        id = types.indexOf(m) + 1,
        x = ox + a * s,
        y = oy + b * s;
      if (i === chosen) kind = id + ' / 47';
      rect(x, y, s, s, '#27536a');
      for (let k = 0; k < 4; k++) {
        const j = 1 + 2 * k,
          dx = dirs[j][0],
          dy = dirs[j][1],
          cx = x + (dx > 0 ? s : 0),
          cy = y + (dy > 0 ? s : 0);
        const left = m & (1 << (j - 1)),
          right = m & (1 << (j + 1) % 8);
        if (!left && !right)
          poly(
            [
              [cx, cy],
              [cx - dx * 9, cy],
              [cx, cy - dy * 9],
            ],
            dark
          );
        if (left && right && !(m & (1 << j)))
          poly(
            [
              [cx, cy],
              [cx - dx * 7, cy],
              [cx, cy - dy * 7],
            ],
            blue
          );
      }
      if (!(m & 1)) rect(x + 2, y + 1, s - 4, 6, green, 3);
      if (show() === 1) txt(id, x + 18, y + 20, white, 14);
      else if (!show()) rect(x + 11, y + 17, 12, 6, '#427591', 3);
    });
    if (show() === 2)
      segments.forEach((p) => {
        path(p, gold, 3);
        p.forEach((a) => disk(...a, 3, white));
      });
    rect(ox + (chosen % w) * s + 1, oy + floor(chosen / w) * s + 1, s - 2, s - 2, null, 3, red, 2);
    const code = mask(chosen % w, floor(chosen / w))
      .toString(2)
      .padStart(8, '0');
    head('地形编辑器 · ' + cells.filter(Boolean).length + ' 块', '选中格邻域 ' + code);
    metrics(
      '拼图编号',
      kind,
      '有效形状 ' + types.length + ' 种',
      '合并后边数',
      segments.length + ' 条',
      '原始外边 ' + count + ' 条'
    );
    say(
      '从正上方开始顺时针读取，正上方是最低位。' +
        (show() === 2
          ? '黄色线段只沿外轮廓延伸，相邻砖之间没有碰撞缝。'
          : '试试挖掉一块，附近的格子会自动更新形状。')
    );
  });
});
