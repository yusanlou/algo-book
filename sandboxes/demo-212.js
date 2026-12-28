// 212 · 门缝后的物件
BookLab(212, (lab) => {
  const {
    green,
    muted,
    dark,
    colors,
    min,
    max,
    floor,
    round,
    clamp,
    seq,
    rand,
    rect,
    line,
    txt,
    head,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let center = 30;
  const use = mode(['全部提交', '分层剔除'], 1),
    width = range('门宽', 0, 40, 12, 2, ' 列'),
    size = range('箱子宽度', 1, 8, 4, 1, ' 列');
  const objs = seq(48, (i) => ({ x: floor(rand() * 57), z: 3 + rand() * 6, y: 99 + (i % 5) * 31 }));
  touch((x) => (center = clamp(round((x - 32) / 9), 0, 64)), true);
  draw(() => {
    const levels = [
      seq(64, (i) => (i >= center - width() / 2 && i < center + width() / 2 ? 10 : 2)),
    ];
    while (levels.at(-1).length > 1) {
      const a = levels.at(-1);
      levels.push(seq(a.length / 2, (i) => max(a[i * 2], a[i * 2 + 1])));
    }
    let checks = 0,
      skip = 0,
      submitted = 0;
    function query(lo, hi, level = 6, i = 0) {
      const s = 2 ** level,
        a = i * s,
        b = a + s;
      if (hi <= a || lo >= b) return 0;
      if (lo <= a && hi >= b) {
        checks++;
        return levels[level][i];
      }
      return max(query(lo, hi, level - 1, i * 2), query(lo, hi, level - 1, i * 2 + 1));
    }
    head('一维深度层级', '青色为门洞 · 灰色为墙');
    for (const o of objs) {
      const visible = query(o.x, min(64, o.x + size())) >= o.z;
      if (!visible) skip++;
      if (!visible && use()) continue;
      submitted++;
      rect(32 + o.x * 9, o.y, size() * 9, 27, colors[floor(o.z) % 6], 3, dark);
    }
    levels[0].forEach((z, i) => {
      if (z === 2) rect(32 + i * 9, 73, 9, 185, '#44556a');
      if (z === 2 && !(i % 5)) line(32 + i * 9, 73, 32 + i * 9, 258, '#52677e', 2);
    });
    txt('逐层合并深度', 32, 280, muted, 16, 'left');
    txt('64 → 32 → 16 → 8 → 4 → 2 → 1', 603, 280, muted, 15, 'right');
    levels.forEach((a, j) =>
      a.forEach((z, i) =>
        rect(
          32 + (i * 576) / a.length,
          299 + j * 13,
          576 / a.length - 1,
          10,
          z === 10 ? green : '#61788d',
          2
        )
      )
    );
    metrics(
      '提交箱子',
      submitted + ' / 48',
      '完全遮挡 ' + skip + ' 个',
      '深度读取',
      use() ? checks : 0,
      '按箱子覆盖范围查询'
    );
    say(
      use()
        ? '只要某一列露出门缝，就保留整个箱子。深度条越往下，每块代表的范围越大。'
        : '即使最后被墙盖住，所有箱子也先提交绘制。'
    );
  });
});
