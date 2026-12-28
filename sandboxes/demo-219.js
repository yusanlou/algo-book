// 219 · 六十四格火场
BookLab(219, (lab) => {
  const { red, gold, abs, floor, rect, txt, head, diamond, act, mode, metrics, say, touch, draw } =
    lab;
  const bit = (i) => 1n << BigInt(i),
    mask = (1n << 64n) - 1n,
    west = 0x0101010101010101n,
    east = west << 7n;
  let fire = bit(18) | bit(55),
    wall = bit(11) | bit(19) | bit(27) | bit(35) | bit(36) | bit(37),
    t = 0;
  const tool = mode(['火种', '围墙', '擦除']);
  function next() {
    return (
      (fire | (fire << 8n) | (fire >> 8n) | ((fire & ~west) >> 1n) | ((fire & ~east) << 1n)) &
      mask &
      ~wall
    );
  }
  function slow() {
    let r = fire;
    for (let i = 0; i < 64; i++)
      if (fire & bit(i))
        for (const j of [i - 8, i + 8, i + 1, i - 1])
          if (j >= 0 && j < 64 && abs((i % 8) - (j % 8)) <= 1 && !(wall & bit(j))) r |= bit(j);
    return r;
  }
  act(
    '蔓延一步',
    () => {
      fire = next();
      t++;
    },
    'btn-action'
  );
  act('只留边缘火种', () => {
    fire = bit(7);
    wall = 0n;
    t = 0;
  });
  act('清空', () => {
    wall = fire = 0n;
    t = 0;
  });
  let previous = -1;
  touch((x, y, first) => {
    let i = floor((x - 34) / 38),
      j = floor((y - 71) / 38);
    if (i < 0 || j < 0 || i > 7 || j > 7) return;
    const k = i + 8 * j;
    if (!first && k === previous) return;
    previous = k;
    const b = bit(k);
    if (tool() === 0) fire ^= b;
    else fire &= ~b;
    if (tool() === 1) wall ^= b;
    else wall &= ~b;
  }, true);
  draw(() => {
    head('火场 · 第 ' + t + ' 步', '红色着火 · 黄色预告 · 灰墙');
    const value = next();
    let count = 0;
    for (let i = 0; i < 64; i++) {
      const b = bit(i),
        x = i % 8,
        y = floor(i / 8),
        v = !!(fire & b);
      if (v) count++;
      rect(
        34 + x * 38,
        71 + y * 38,
        34,
        34,
        v ? red : wall & b ? '#8192a9' : value & b ? '#9e732b' : '#263a51',
        5
      );
      if (v) diamond(51 + x * 38, 88 + y * 38, 10, gold);
      txt(v ? '1' : '0', 383 + x * 30, 88 + y * 38, v ? red : '#748da7', 21);
    }
    metrics(
      '着火格数',
      count + ' / 64',
      '火场占 64 位',
      '双算法校验',
      slow() === value ? '一致' : '不同',
      '逐格核对下一步'
    );
    say('火场位图 0x' + fire.toString(16).padStart(16, '0') + '。墙另外占用一张位图。');
  });
});
