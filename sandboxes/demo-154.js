// 154 · 旅行箱拼图
BookLab(154, (lab) => {
  const {
    white,
    muted,
    dark,
    colors,
    max,
    floor,
    seq,
    rect,
    txt,
    head,
    act,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const shapes = [
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
    ],
    [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    [
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
    ],
  ];
  let board = Array(16).fill(-1),
    choice = 0,
    rots = [0, 0, 0, 0],
    stack = [],
    msg = '先选一片，然后点它外框的左上角。';
  function shape(i, r = rots[i]) {
    let p = shapes[i];
    while (r--) {
      let top = max(...p.map((a) => a[1]));
      p = p.map(([x, y]) => [top - y, x]);
    }
    return p;
  }
  function indices(i, r, a, b) {
    const p = shape(i, r);
    if (p.some(([x, y]) => a + x >= 4 || y + b >= 4)) return [];
    const cells = p.map(([x, y]) => x + a + 4 * (y + b));
    return cells.some((k) => board[k] !== -1) ? [] : cells;
  }
  function remove(i) {
    if (i === undefined) return;
    stack = stack.filter((j) => j !== i);
    board = board.map((v) => (v === i ? -1 : v));
    choice = i;
    msg = '已取回第 ' + (i + 1) + ' 片。';
  }
  function rotate() {
    if (choice >= 0) {
      rots[choice] = (rots[choice] + 1) % 4;
      msg = '已旋转，点格子放下。';
    }
  }
  function solve(i = 0) {
    if (i === 4) return true;
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 16; k++) {
        const ids = indices(i, r, k % 4, floor(k / 4));
        if (!ids.length) continue;
        ids.forEach((z) => (board[z] = i));
        rots[i] = r;
        if (solve(i + 1)) return true;
        ids.forEach((z) => (board[z] = -1));
      }
    return false;
  }
  act('旋转 90°', rotate);
  act('撤销', () => remove(stack.at(-1)));
  act('看一种拼法', () => {
    board.fill(-1);
    if (solve()) {
      choice = -1;
      stack = [0, 1, 2, 3];
      msg = '这是逐个尝试位置和朝向找到的一种拼法。点一片可把它取回。';
    } else msg = '没有铺满方法。';
  });
  touch((x, y) => {
    if (x >= 372) {
      const i = floor((y - 66) / 77);
      if (i < 0 || i > 3) return;
      if (board.includes(i)) remove(i);
      else if (choice === i) rotate();
      else choice = i;
      return;
    }
    let a = floor((x - 30) / 76),
      b = floor((y - 70) / 76);
    if (a < 0 || b < 0 || a > 3 || b > 3) return;
    if (board[a + 4 * b] >= 0) return remove(board[a + 4 * b]);
    if (choice < 0) return;
    const cells = indices(choice, rots[choice], a, b);
    if (!cells.length) {
      msg = '这里会重叠或超出箱子，试试转一下。';
      return;
    }
    cells.forEach((i) => (board[i] = choice));
    stack.push(choice);
    choice = shapes.findIndex((_, i) => !board.includes(i));
    msg = choice < 0 ? '刚好填满，没有缝隙！' : '还剩 ' + (4 - stack.length) + ' 片。';
  });
  draw(() => {
    head('旅行箱 · 4 × 4', '再次点选中拼片也能旋转');
    board.forEach((v, i) => {
      let x = 30 + (i % 4) * 76,
        y = 70 + floor(i / 4) * 76;
      rect(x, y, 72, 72, v < 0 ? '#223951' : colors[v], 6, '#56708c');
      if (v >= 0) txt(v + 1, x + 36, y + 36, dark, 23);
    });
    seq(4, (i) => {
      let y = 66 + i * 77;
      rect(372, y, 242, 72, choice === i ? '#25435f' : dark, 9, choice === i ? white : '#405573');
      txt(i + 1, 400, y + 36, colors[i], 20);
      const p = shape(i),
        h = max(...p.map((z) => z[1])) + 1;
      p.forEach(([a, b]) => rect(438 + a * 16, y + 36 - h * 8 + b * 16, 15, 15, colors[i], 2));
      txt(board.includes(i) ? '取回' : choice === i ? '旋转' : '选择', 568, y + 36, muted, 16);
    });
    metrics(
      '占用格数',
      stack.length * 4 + ' / 16',
      '放下 ' + stack.length + ' 片',
      '当前拼片',
      choice < 0 ? '已铺满' : '第 ' + (choice + 1) + ' 片',
      choice < 0 ? '可取回' : rots[choice] * 90 + '°'
    );
    say(msg);
  });
});
