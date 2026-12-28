// 289 · 细桥和断墙
BookLab(289, (lab) => {
  const {
    seq,
    mode,
    range,
    touch,
    draw,
    act,
    head,
    rect,
    txt,
    metrics,
    say,
    floor,
    abs,
    max,
    white,
    muted,
    blue,
    green,
    red,
  } = lab;
  const w = 31,
    h = 27,
    s = 9,
    blank = () => seq(h, () => seq(w, () => false));
  let map = blank(),
    last;
  function sample() {
    map = blank();
    const box = (x, y, a, b) => {
      for (let i = x; i < x + a; i++) for (let j = y; j < y + b; j++) map[j][i] = true;
    };
    box(2, 4, 10, 9);
    box(19, 3, 10, 11);
    box(12, 8, 7, 1);
    box(2, 18, 13, 6);
    box(17, 18, 12, 6);
    box(5, 12, 1, 4);
    box(24, 14, 3, 4);
    box(11, 2, 1, 3);
    map[6][24] = false;
    box(15, 3, 1, 1);
    box(8, 15, 1, 1);
  }
  sample();
  const order = mode(['开 · 先缩后扩', '闭 · 先扩后缩']),
    shape = mode(['方形', '圆形'], 0, undefined, '模板形状'),
    brush = mode(['画墙', '擦除'], 0, undefined, '画笔'),
    radius = range('模板半径', 1, 4, 1, 1, ' 格');
  act('清空', () => (map = blank()));
  act('恢复示例', sample);
  touch((x, y, down) => {
    const a = floor((x - (x < 320 ? 20 : 341)) / s),
      b = floor((y - 94) / s);
    if (down) last = null;
    if (a < 0 || a >= w || b < 0 || b >= h) {
      last = null;
      return;
    }
    const [u, v] = last || [a, b],
      n = max(1, abs(u - a), abs(v - b));
    for (let k = 0; k <= n; k++)
      map[Math.round(v + ((b - v) * k) / n)][Math.round(u + ((a - u) * k) / n)] = !brush();
    last = [a, b];
  }, true);
  draw(() => {
    const r = radius(),
      offsets = [];
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) if (!shape() || x * x + y * y <= r * r) offsets.push([x, y]);
    // 扩张时保留边界外的临时像素，避免二次腐蚀时吃掉画面边缘。
    const src = seq(h + 2 * r, (y) => seq(w + 2 * r, (x) => !!map[y - r]?.[x - r]));
    const morph = (g, grow) =>
      g.map((row, y) =>
        row.map((_, x) =>
          grow
            ? offsets.some(([a, b]) => g[y + b]?.[x + a])
            : offsets.every(([a, b]) => g[y + b]?.[x + a])
        )
      );
    const result = morph(morph(src, order()), !order());
    let removed = 0,
      added = 0;
    head('在任一格板上拖动画笔', '模板含 ' + offsets.length + ' 格');
    txt('原图', 159, 72, white, 17);
    txt(order() ? '闭运算' : '开运算', 480, 72, blue, 17);
    map.forEach((row, y) =>
      row.forEach((v, x) => {
        const z = result[y + r][x + r],
          Y = 94 + y * s;
        if (v && !z) removed++;
        if (!v && z) added++;
        rect(20 + x * s, Y, 8, 8, v ? white : '#203750', 1);
        rect(341 + x * s, Y, 8, 8, v === z ? (v ? white : '#203750') : z ? green : '#843e53', 1);
        if (v && !z) lab.line(342 + x * s, Y + 7, 348 + x * s, Y + 1, red, 1.3);
      })
    );
    txt('红斜线  去掉', 156, 367, red, 16);
    txt('绿色  补上', 482, 367, green, 16);
    metrics('去掉', removed + ' 格', '原有的白区', '补上', added + ' 格', '原有的空隙');
    say(
      order()
        ? '闭运算能接上窄缝，试着把缝擦得宽一点。'
        : '开运算保留所有能完整放进白区的模板所覆盖的格子。'
    );
  });
});
