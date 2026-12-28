// 304 · 打乱十步，复原要几步
BookLab(304, (lab) => {
  const {
    act,
    mode,
    touch,
    pick,
    draw,
    head,
    rect,
    txt,
    line,
    metrics,
    say,
    animate,
    play,
    stop,
    abs,
    floor,
    colors,
    green,
    red,
    white,
    gold,
    muted,
    dark,
  } = lab;
  const goal = '123450';
  function next(s) {
    const i = s.indexOf('0');
    return [i - 3, i + 3, i - 1, i + 1]
      .filter((j) => j >= 0 && j < 6 && abs((i % 3) - (j % 3)) <= 1)
      .map((j) => {
        const a = s.split('');
        [a[i], a[j]] = [a[j], a[i]];
        return a.join('');
      });
  }
  // 从终局做一次广度优先搜索，为六格棋盘上的每个可达状态记下最短后继。
  const table = new Map([[goal, goal]]),
    q = [goal];
  for (let i = 0; i < q.length; i++)
    for (const v of next(q[i]))
      if (!table.has(v)) {
        table.set(v, q[i]);
        q.push(v);
      }
  let history = [goal],
    solution = [],
    frame = 0,
    t = 0;
  const modeIdx = mode(['反放记录', '最短解'], 0, rewind);
  function rewind() {
    stop();
    solution = [];
    frame = 0;
    t = 0;
  }
  function shortest() {
    const path = [history[history.length - 1]];
    while (path[path.length - 1] !== goal) path.push(table.get(path[path.length - 1]));
    return path;
  }
  function shuffle() {
    rewind();
    history = [goal];
    for (let i = 0; i < 10; i++) history.push(pick(next(history[i])));
  }
  act('合法打乱十步', shuffle, 'btn-action');
  act('开始复原', () => {
    rewind();
    solution = modeIdx() ? shortest() : history.slice().reverse();
    if (solution.length > 1) play();
  });
  act('回到题面', rewind);
  act('退一步', () => {
    rewind();
    if (history.length > 1) history.pop();
  });
  act('回到终局', () => {
    rewind();
    history = [goal];
  });
  touch((x, y) => {
    const a = floor((x - 36) / 105),
      b = floor((y - 74) / 105);
    if (a < 0 || a > 2 || b < 0 || b > 1 || history.length >= 31) return;
    const v = next(history[history.length - 1]).find((s) => s[3 * b + a] === '0');
    if (v) {
      rewind();
      history.push(v);
    }
  });
  animate(
    (dt) => {
      t += dt;
      if (t < 0.38) return false;
      t = 0;
      frame++;
      if (frame + 1 === solution.length) stop();
    },
    false,
    () => frame + 1 < solution.length,
    false
  );
  draw(() => {
    const n = history.length - 1,
      k = shortest().length - 1,
      s = solution[frame] || history[n];
    const moves = history.slice(1).map((v, i) => history[i][v.indexOf('0')]),
      cancel = new Set(),
      stack = [];
    moves.forEach((d, i) => {
      if (stack.length && moves[stack[stack.length - 1]] === d) {
        cancel.add(stack.pop());
        cancel.add(i);
      } else stack.push(i);
    });
    head(
      '点空位旁的滑块出题',
      solution.length ? '复原 ' + frame + ' / ' + (solution.length - 1) + ' 步' : '从排好顺序开始'
    );
    rect(28, 67, 328, 222, '#061320', 14);
    s.split('').forEach((v, i) => {
      const x = 36 + (i % 3) * 105,
        y = 74 + floor(i / 3) * 105;
      rect(x, y, 100, 100, v === '0' ? '#14273f' : colors[v - 1], 12);
      if (v !== '0') {
        rect(x + 9, y + 8, 82, 5, '#ffffff54', 2);
        txt(v, x + 50, y + 52, dark, 36);
      }
    });
    txt('打乱记录', 492, 92, muted, 16);
    txt(n + ' 步', 492, 128, gold, 28);
    line(390, 164, 594, 164, '#344d66');
    txt('最短解', 492, 193, muted, 16);
    txt(k + ' 步', 492, 229, green, 28);
    txt('可抵消 ' + cancel.size + ' 步', 492, 268, red, 16);
    if (!n) txt('试着把同一块滑块移过去再移回来。', 320, 343, muted, 17);
    moves.forEach((v, i) => {
      const x = 36 + (i % 15) * 39,
        y = 307 + floor(i / 15) * 40;
      rect(x, y, 33, 32, cancel.has(i) ? '#583040' : '#223c54', 5);
      txt(v, x + 16, y + 16, cancel.has(i) ? red : white, 15);
      if (!modeIdx() && frame > n - i - 1) line(x + 3, y + 28, x + 29, y + 28, green, 3);
    });
    metrics(
      '打乱记录',
      n + ' 步',
      '可直接抵消 ' + cancel.size + ' 步',
      '真正最短',
      k + ' 步',
      '可省 ' + (n - k) + ' 步'
    );
    say(
      solution.length && frame === solution.length - 1
        ? '已复原，点「回到题面」再换一条解法。'
        : n >= 30
          ? '记录已满 30 步，可撤回或重新打乱。'
          : n
            ? '红色是折返动作。最短解还可能绕开更长的弯路。'
            : '终局已经排好，空格在右下角。'
    );
  });
});
