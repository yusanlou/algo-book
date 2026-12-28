// 329 · Machado 等（2009）严重度 1.0 的线性 RGB 矩阵
BookLab(329, (L) => {
  const {
    green,
    gold,
    white,
    muted,
    red,
    blue,
    rect,
    disk,
    txt,
    line,
    head,
    rand,
    seq,
    sum,
    clamp,
    round,
    mode,
    act,
    metrics,
    say,
    play,
    stop,
  } = L;
  const matrix = [
    null,
    [
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ],
    [
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998],
    ],
  ];
  const rgb = [
    [230, 77, 61],
    [55, 156, 45],
  ];
  let board = [],
    done = [],
    errors = 0,
    remain = 10,
    playing = false,
    result = '',
    memo = '尚无成绩';
  const view = mode(['原色', '绿盲模拟', '红盲模拟'], 1, shuffle, '观察条件');
  const marks = mode(['只看颜色', '加形状'], 0, shuffle, '辅助提示');
  function ink(i) {
    const m = matrix[view()];
    let cs = rgb[i].map((v) => v / 255);
    if (m) {
      const linear = cs.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      cs = m.map((row) => {
        let f = clamp(sum(row.map((c, j) => c * linear[j])));
        return f <= 0.0031308 ? 12.92 * f : 1.055 * f ** (1 / 2.4) - 0.055;
      });
    }
    return 'rgb(' + cs.map((v) => round(255 * v)).join(',') + ')';
  }
  function shuffle() {
    stop();
    playing = false;
    errors = 0;
    result = '';
    remain = 10;
    done = [];
    board = seq(24, (i) => i % 2);
    for (let i = 23; i > 0; i--) {
      let j = Math.floor(rand() * (i + 1));
      [board[i], board[j]] = [board[j], board[i]];
    }
  }
  function token(i, x, y, r) {
    disk(x, y, r, ink(i), white, 1.2);
    if (marks()) {
      if (!i)
        L.poly(
          [
            [x, y - r * 0.64],
            [x - r * 0.61, y + r * 0.45],
            [x + r * 0.61, y + r * 0.45],
          ],
          white
        );
      else rect(x - r * 0.45, y - r * 0.45, r * 0.9, r * 0.9, white, 2);
    }
  }
  const correct = () => done.filter((i) => board[i] === 0).length;
  function finish() {
    stop();
    playing = false;
    result = correct() === 12 ? '找齐了' : '时间到';
    memo =
      ['原色', '绿差异', '红差异'][view()] +
      ' · ' +
      (marks() ? '形状' : '颜色') +
      '　正确 ' +
      correct() +
      '　误点 ' +
      errors +
      '　用时 ' +
      (10 - remain).toFixed(1) +
      ' 秒';
  }
  act('重新洗牌', shuffle);
  shuffle();
  L.touch((x, y) => {
    if (result || (playing && L.paused())) return;
    let i = board.findIndex(
      (k, j) => Math.hypot(x - 130 - (j % 6) * 83, y - 102 - Math.floor(j / 6) * 73) <= 30
    );
    if (i < 0 || done.includes(i)) return;
    if (!playing) {
      playing = true;
      play();
    }
    done.push(i);
    if (board[i] !== 0) errors++;
    if (correct() === 12) finish();
  });
  L.animate(
    (dt) => {
      remain = Math.max(0, remain - dt);
      if (!remain) finish();
    },
    false,
    () => playing,
    false
  );
  L.draw(() => {
    head(
      '找出与左边样本相同的 12 枚',
      result ||
        (playing && L.paused()
          ? '暂停中 · 点播放继续'
          : playing
            ? '倒计时 ' + remain.toFixed(1) + ' 秒'
            : '点第一枚后计时')
    );
    token(0, 49, 180, 30);
    txt('样本', 49, 229, muted, 17);
    line(91, 67, 91, 344, '#4b6279');
    board.forEach((k, i) => {
      const x = 130 + (i % 6) * 83,
        y = 102 + Math.floor(i / 6) * 73;
      if (done.includes(i)) {
        disk(x, y, 26, '#223b51');
        txt(k ? '×' : '✓', x, y, white, 26);
      } else {
        token(k, x, y, 28);
        if (result && !k) disk(x, y, 33, null, gold, 2);
      }
    });
    txt('上一轮　' + memo, 320, 375, muted, 16);
    metrics(
      '命中',
      correct() + ' / 12',
      '误点 ' + errors + ' 次',
      '剩余时间',
      remain.toFixed(1) + ' s',
      marks() ? '颜色和形状' : '只看颜色'
    );
    say(
      result
        ? '金圈标记遗漏。切换形状提示再试一轮。'
        : '切换条件会重新洗牌。模型只近似表现辨色差异，不能据此判断个人色觉。'
    );
  });
});
