// 217 · 方块世界压缩
BookLab(217, (lab) => {
  const {
    white,
    muted,
    colors,
    floor,
    ceil,
    seq,
    rand,
    rect,
    txt,
    head,
    bar,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const scattered = mode(['成团', '打散'], 0, build),
    density = range('实体占比', 0, 100, 36, 1, '%', build),
    types = range('实体材料上限', 1, 7, 3, 1, ' 种', build),
    z = range('切片高度', 1, 16, 6, 1, ' 层');
  // 两组使用完全相同的材料和数量，只改变摆放位置。
  const order = seq(4096);
  for (let i = order.length - 1; i > 0; i--) {
    const j = floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let vox, bits, leaves, nodes, dict, packed, oct;
  function build() {
    const occupied = Math.round((4096 * density()) / 100);
    vox = seq(4096, (i) => {
      const j = scattered() ? order[i] : i;
      return j < occupied ? 1 + floor(((j % 16) / 16) * types()) : 0;
    });
    dict = [...new Set(vox)];
    bits = ceil(Math.log2(dict.length));
    nodes = leaves = 0;
    function split(x, y, h, s) {
      const v = vox[x + 16 * y + 256 * h];
      nodes++;
      for (let k = h; k < h + s; k++)
        for (let j = y; j < y + s; j++)
          for (let i = x; i < x + s; i++)
            if (vox[i + 16 * j + 256 * k] !== v) {
              let a = s / 2;
              for (let n = 0; n < 8; n++)
                split(x + (n & 1) * a, y + ((n >> 1) & 1) * a, h + ((n >> 2) & 1) * a, a);
              return;
            }
      leaves++;
    }
    split(0, 0, 0, 16);
    packed = dict.length * 2 + ceil((4096 * bits) / 8);
    oct = dict.length * 2 + ceil((nodes + leaves * bits) / 8);
  }
  build();
  touch((x, y) => z.set(1 + floor((y - 75) / 18)), true);
  draw(() => {
    head('16 × 16 × 16', '第 ' + z() + ' 层 · 灰色为空气');
    seq(256, (i) => {
      const v = vox[(z() - 1) * 256 + i];
      rect(28 + (i % 16) * 18, 75 + floor(i / 16) * 18, 16, 16, v ? colors[v - 1] : '#233851', 2);
    });
    [
      ['原始 16 位', 8192],
      ['局部调色板', packed],
      ['八叉树', oct],
    ].forEach(([name, n], i) => {
      let y = 112 + i * 78;
      txt(name, 342, y, muted, 17, 'left');
      txt(n + ' B', 609, y, white, 17, 'right');
      bar(344, y + 21, 265, 15, n / 8192, colors[i]);
    });
    txt('叶节点 ' + leaves + ' / ' + nodes, 471, 345, muted, 17);
    metrics(
      '调色板',
      packed + ' B',
      dict.length + ' 项 · 每格 ' + bits + ' 位',
      '八叉树',
      oct + ' B',
      '含节点标记和字典'
    );
    say(
      oct < packed
        ? '相邻块大多相同，合并后更省。'
        : '细碎区域让树分出很多子节点，直接存调色板索引更合算。'
    );
  });
});
