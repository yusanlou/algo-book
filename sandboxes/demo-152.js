// 152 · 八格行动轮
BookLab(152, (lab) => {
  const {
    green,
    blue,
    gold,
    white,
    muted,
    dark,
    tau,
    sin,
    cos,
    max,
    mix,
    seq,
    sum,
    mod,
    nearest,
    rect,
    disk,
    arrow,
    txt,
    head,
    act,
    mode,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const names = ['采木', '炼铁', '出航', '砌墙', '制陶', '探矿', '收租', '丰收'],
    pts = seq(8, (i) => [319 + 233 * sin((i * tau) / 8), 223 - 126 * cos((i * tau) / 8)]);
  let bowls, pos, coins, history, msg;
  function init() {
    bowls = [3, 1, 2, 5, 0, 2, 1, 2];
    pos = 0;
    coins = 7;
    history = [];
    msg = '点选一格开始。';
  }
  init();
  const wheel = mode(['播棋', '行动轮'], 0, init);
  function move(i) {
    let steps = wheel() ? mod(i - pos, 8) : bowls[i],
      cost = max(0, steps - 3);
    if (!steps) {
      msg = wheel() ? '请选当前位置之外的格子。' : '空格里没有棋子。';
      return;
    }
    if (wheel() && cost > coins) {
      msg = '还差 ' + (cost - coins) + ' 枚币。向前走三格以内是免费的。';
      return;
    }
    if (wheel()) {
      coins -= cost;
      pos = i;
    } else {
      bowls[i] = 0;
      for (let j = 1; j <= steps; j++) {
        pos = (i + j) % 8;
        bowls[pos]++;
      }
    }
    if (wheel() && pos === 6) coins += 3;
    history.push(pos);
    msg =
      '顺时针走了 ' +
      steps +
      ' 格，触发「' +
      names[pos] +
      '」。' +
      (wheel() ? '花费 ' + cost + ' 枚币。收租可得 3 枚。' : '下回合可从任意非空格开始。');
  }
  touch((x, y) => {
    const i = nearest(pts, x, y, 62);
    if (i >= 0) move(i);
  });
  act('示范一步', () => move(wheel() ? (pos + 2) % 8 : bowls.findIndex(Boolean)));
  draw(() => {
    head('顺时针行动', wheel() ? '前 3 格免费 · 超出每格 1 币' : '最后一颗决定行动');
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % 8];
      arrow(...p, mix(p[0], q[0], 0.65), mix(p[1], q[1], 0.65), muted, 2);
    });
    pts.forEach(([x, y], i) => {
      const cost = max(0, mod(i - pos, 8) - 3),
        c = i === pos ? gold : blue;
      rect(x - 54, y - 34, 108, 68, i === pos ? '#4d402a' : dark, 13, c, 2);
      txt(names[i], x, y - 13, c, 18);
      if (wheel()) txt(i === pos ? '当前位置' : cost ? cost + ' 币' : '免费', x, y + 14, white, 15);
      else {
        const n = bowls[i];
        if (n <= 6 && n) seq(n, (j) => disk(x + 12 * (j - (n - 1) / 2), y + 13, 5, green));
        else txt(n + ' 颗', x, y + 14, green);
      }
    });
    txt(history.length ? names[pos] : '选择起点', 320, 209, gold, 27);
    txt(
      history
        .slice(-3)
        .map((i) => names[i])
        .join(' › ') || '顺时针 ↻',
      320,
      249,
      muted,
      16
    );
    metrics(
      wheel() ? '剩余钱币' : '盘面棋子',
      wheel() ? coins + ' 枚' : sum(bowls) + ' 颗',
      wheel() ? '收租得 3 枚' : '播撒前后总数相同',
      '行动次数',
      history.length,
      '金框为当前落点'
    );
    say(msg);
  });
});
