// 181 · 拆字造景
BookLab(181, (lab) => {
  const {
    W,
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    sin,
    floor,
    seq,
    mod,
    nearest,
    rect,
    disk,
    txt,
    head,
    diamond,
    scene,
    hero,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const parts = ['日', '月', '人', '木', '木', '火', '小', '土', '林', '水'],
    rules = [
      ['日', '月', '明', '月色亮起来了。'],
      ['人', '木', '休', '旅人坐到树下休息。'],
      ['木', '木', '林', '树木连成一片。'],
      ['林', '火', '焚', '树林升起火焰。'],
      ['小', '土', '尘', '地上扬起尘土。'],
      ['日', '木', '杲', '太阳升到树梢上方。'],
      ['木', '林', '森', '河边长出茂密的森林。'],
      ['水', '木', '沐', '雨水落在林间。'],
    ];
  let selected = [],
    found = new Set(),
    result = null;
  const point = (i) => [96 + (i % 5) * 112, 275 + floor(i / 5) * 76];
  function choose(i) {
    if (selected.length === 2) selected = [];
    if (selected.includes(i)) selected = [];
    else selected.push(i);
    result = null;
    if (selected.length === 2) {
      const [a, b] = selected.map((j) => parts[j]);
      result = rules.find(([x, y]) => (a === x && b === y) || (a === y && b === x));
      if (result) found.add(result[2]);
    }
  }
  touch((x, y) => {
    const i = nearest(seq(parts.length, point), x, y, 53);
    if (i >= 0) choose(i);
  });
  act('拆开', () => {
    selected = [];
    result = null;
  });
  act('给个提示', () => {
    const r = rules.find((i) => !found.has(i[2])) || rules[0];
    selected = [parts.indexOf(r[0])];
    result = null;
  });
  draw(() => {
    const word = result?.[2];
    scene();
    rect(0, 230, W, 170, dark);
    head('河畔字坊', '已发现 ' + found.size + ' / ' + rules.length);
    if (word === '明' || word === '杲') {
      disk(114, 109, 39, gold);
      rect(0, 48, 640, 182, '#ffd9753d');
    }
    for (let i = 0; i < (word === '森' ? 8 : word === '林' || word === '焚' ? 5 : 2); i++) {
      const x = 32 + i * 30;
      rect(x - 4, 172, 8, 58, '#936949');
      disk(x, 163 + sin(i) * 9, 29, word === '焚' ? red : '#459e82');
      if (word === '焚') diamond(x, 134, 26, gold);
    }
    hero(130, 228, green, word === '休' ? 0.62 : 1.1);
    if (word === '尘' || word === '沐')
      seq(39, (i) =>
        disk(
          mod(i * 103, 640),
          word === '尘' ? 205 + 14 * sin(i) : 55 + mod(i * 41, 164),
          word === '尘' ? 5 : 3,
          word === '尘' ? gold : blue
        )
      );
    rect(227, 77, 277, 128, '#0b1a30e8', 14, white);
    txt((parts[selected[0]] || '？') + ' ＋ ' + (parts[selected[1]] || '？'), 304, 139, white, 28);
    txt('→', 380, 139, muted, 25);
    txt(word || '？', 445, 139, word ? gold : muted, 55);
    parts.forEach((p, i) => {
      const [x, y] = point(i);
      rect(x - 45, y - 31, 90, 62, selected.includes(i) ? gold : '#29405d', 9, muted);
      txt(p, x, y, selected.includes(i) ? dark : white, 28);
    });
    metrics(
      '组合结果',
      word || '待组字',
      '已选 ' + selected.length + ' 个字根',
      '已发现',
      found.size + ' / 8',
      [...found].join(' ') || '试试日和月'
    );
    const first = parts[selected[0]];
    const remaining = rules.filter(([a, b]) => a === first || b === first);
    const suggestion = remaining.find((r) => !found.has(r[2])) || remaining[0];
    const other = suggestion && (suggestion[0] === first ? suggestion[1] : suggestion[0]);
    say(
      result
        ? result[3]
        : selected.length === 2
          ? '这对字根还没有组合规则。再选一对。'
          : selected.length
            ? '试试把「' + first + '」和「' + other + '」放在一起。'
            : '先从下方选一个字根。'
    );
  });
});
