// 189 · 包裹分拣机
BookLab(189, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    dark,
    seq,
    pick,
    disk,
    path,
    arrow,
    txt,
    head,
    act,
    mode,
    field,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let state = 0,
    n = 0,
    s = 'BAAB',
    err = '',
    last = '';
  const rule = mode(['末尾为 AB', '偶数个 A'], 0, restart);
  const source = field('输入 A、B，最多 14 颗', s, restart);
  function restart() {
    const q = source.value.trim().toUpperCase();
    err = /^[AB]{1,14}$/.test(q) ? '' : '请输入 1 至 14 个 A 或 B。';
    s = err ? '' : q;
    n = state = 0;
    last = '';
  }
  function step() {
    if (source.value.trim().toUpperCase() !== s || n >= s.length) restart();
    if (err) return;
    const c = s[n++],
      before = state;
    state = rule() ? (c === 'A' ? 1 - state : state) : c === 'A' ? 1 : state === 1 ? 2 : 0;
    last = 'q' + before + ' 读入 ' + c + '，进入 q' + state + '。';
  }
  act('读一颗', step, 'btn-action');
  act('整包检查', () => {
    restart();
    while (n < s.length) step();
  });
  act('换一包', () => {
    source.value = seq(7, () => pick(['A', 'B'])).join('');
    restart();
  });
  touch(step);
  source.oninput = restart;
  draw(() => {
    const accept = rule() ? 0 : 2,
      ok = state === accept && n === s.length && !err;
    head('有限状态机', rule() ? '只看 A 的奇偶' : '只看末尾两颗');
    [...s].forEach((a, i) => {
      const x = 320 + (i - (s.length - 1) / 2) * 42;
      disk(x, 94, 17, i < n ? '#395065' : a === 'A' ? blue : gold, i === n ? white : null, 3);
      txt(a, x, 94, i < n ? white : dark, 17);
    });
    const pts = rule() ? [193, 447] : [99, 320, 541],
      labels = rule() ? ['偶数', '奇数'] : ['起始', '末尾 A', '末尾 AB'];
    function edge(a, b, dy, c) {
      const x = pts[a],
        u = pts[b],
        d = Math.sign(u - x);
      const col = c === 'A' ? blue : gold;
      if (a === b) {
        path(
          [
            [x - 23, 219],
            [x - 35, 168],
            [x + 35, 168],
          ],
          col
        );
        arrow(x + 35, 168, x + 23, 210, col, 2);
        txt(c, x, 151, col, 16);
      } else {
        const y = 244 + dy;
        path(
          [
            [x + d * 35, 244],
            [x + d * 65, y],
            [u - d * 65, y],
          ],
          col,
          2
        );
        arrow(u - d * 65, y, u - d * 38, 244, col, 2);
        txt(c, (x + u) / 2, y - 15, col, 17);
      }
    }
    if (rule()) {
      edge(0, 0, 0, 'B');
      edge(1, 1, 0, 'B');
      edge(0, 1, -22, 'A');
      edge(1, 0, 39, 'A');
    } else {
      edge(0, 0, 0, 'B');
      edge(1, 1, 0, 'A');
      edge(0, 1, 0, 'A');
      edge(1, 2, -20, 'B');
      edge(2, 1, 37, 'A');
      edge(2, 0, 96, 'B');
    }
    pts.forEach((x, i) => {
      disk(
        x,
        244,
        41,
        state === i ? '#335b74' : dark,
        i === accept ? green : muted,
        i === accept ? 5 : 2
      );
      txt('q' + i, x, 235, white, 21);
      txt(labels[i], x, 260, muted, 14);
      if (state === i) disk(x, 244, 49, null, white, 2);
    });
    metrics(
      '已读',
      n + ' / ' + s.length,
      '当前 q' + state,
      '分拣结果',
      err ? '输入有误' : n < s.length ? '待定' : ok ? '放行' : '退回',
      '终态 q' + accept
    );
    say(err || last || '白圈是当前位置，绿色边框是终态。点击履带也可逐颗读取。');
  });
});
