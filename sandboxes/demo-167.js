// 167 · 数字记忆挑战
BookLab(167, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    floor,
    seq,
    rand,
    nearest,
    rect,
    txt,
    head,
    bar,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let code = '',
    input = '',
    left = 0,
    phase = 0,
    count = 0,
    win = 0;
  const group = mode(['连续', '每三位一组'], 1),
    length = range('数字长度', 6, 12, 9, 3, ' 位'),
    seconds = range('显示时间', 1, 6, 3, 0.5, ' 秒');
  function start() {
    code = seq(length(), () => floor(rand() * 10)).join('');
    input = '';
    phase = 1;
    left = seconds();
    play();
  }
  function submit() {
    if (phase !== 2) return;
    phase = 3;
    count++;
    if (code === input) win++;
  }
  act('出题', start, 'btn-action');
  act('退一位', () => {
    if (phase === 2) input = input.slice(0, -1);
  });
  act('提交', submit);
  animate(
    (dt) => {
      if (phase === 1) {
        left -= dt;
        if (left <= 0) {
          phase = 2;
          left = 0;
          stop();
        }
      } else stop();
    },
    false,
    () => phase === 1
  );
  const positions = seq(10, (i) => [102 + 109 * (i % 5), 247 + floor(i / 5) * 86]);
  touch((x, y) => {
    const i = nearest(positions, x, y, 52);
    if (phase === 2 && i >= 0 && input.length < code.length) input += i;
  });
  draw(() => {
    head(
      ['记忆挑战', '请记住', '凭记忆复原', '核对答案'][phase],
      phase === 1 ? left.toFixed(1) + ' 秒' : '点数字键输入'
    );
    const format = (s) => (group() ? s.match(/.{1,3}/g)?.join('  ') || '' : s);
    const sample = '529317684025'.slice(0, length());
    txt(
      phase === 0 ? '示例　' + format(sample) : phase === 2 ? '已遮住' : format(code),
      320,
      96,
      phase === 2 ? muted : gold,
      32
    );
    if (phase === 1) bar(91, 147, 458, 10, left / seconds());
    else
      txt(
        phase === 0 ? '点击出题开始' : format(input.padEnd(code.length, '_')),
        320,
        157,
        phase === 3 && input !== code ? red : green,
        27
      );
    positions.forEach(([x, y], i) => {
      rect(
        x - 45,
        y - 34,
        90,
        68,
        phase === 2 ? '#2d5777' : '#21334b',
        12,
        phase === 2 ? blue : muted
      );
      txt(i, x, y, white, 28);
    });
    metrics(
      '本次输入',
      input.length + ' 位',
      '题长 ' + (code.length || length()) + ' 位',
      '完全正确',
      win + ' / ' + count,
      '仅统计本次练习'
    );
    say(
      phase === 0
        ? '准备好再出题，倒计时从看到数字开始。'
        : phase === 1
          ? '记住数字顺序，倒计时结束后键盘会亮起。'
          : phase === 2
            ? '输完请提交。若记不全，也可以直接交卷。'
            : input === code
              ? '顺序完全正确。'
              : '有 ' +
                seq(code.length).filter((i) => input[i] === code[i]).length +
                ' 位在正确位置。金色为原题。'
    );
  });
});
