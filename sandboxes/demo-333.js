// 333 · 权威服务器逐个确认输入。消息未确认前，客户端还不知道门已关。
BookLab(333, (L) => {
  const {
    green,
    gold,
    blue,
    white,
    muted,
    red,
    range,
    mode,
    act,
    head,
    hero,
    rect,
    block,
    txt,
    line,
    play,
    stop,
    metrics,
    say,
    round,
    min,
    max,
    seq,
  } = L;
  let clock = 31,
    tape = [],
    noCorrection = false;
  const dt = 40,
    steps = 80;
  const label = ['等待回复', '直接覆盖', '重放输入'],
    color = [gold, red, green];
  const focus = mode(
    label,
    2,
    () => {
      noCorrection = false;
    },
    '看哪一行的指标'
  );
  const lag = range('往返延迟', 40, 600, 320, 40, ' ms', replay);
  const closes = range('服务器关门', 480, 1320, 1040, 40, ' ms', replay);
  const turn = range('转身时刻', 1280, 2080, 1760, 40, ' ms', replay);
  const cursor = range('回看输入帧', 0, steps, 31, 1, '', (n) => {
    noCorrection = false;
    clock = n;
    stop();
  });
  function move(x, dir, closed) {
    const next = max(53, min(575, x + dir * 10));
    if (!closed) return next;
    // 门中心在 335。合拢时若与角色重叠，将角色推回离中心较近的一侧。
    return x <= 335 ? min(317, next) : max(353, next);
  }
  function replay() {
    noCorrection = false;
    const delay = lag() / dt,
      directions = [0],
      server = [69];
    let raw = 69,
      pred = 69,
      maxjump = [0, 0, 0],
      known = false;
    tape = [{ ack: 0, xs: [69, 69, 69], jumps: [0, 0, 0], server: 69, known: false }];
    for (let i = 1; i <= steps; i++) {
      const closed = (i + delay / 2) * dt >= closes();
      directions[i] = i < turn() / dt ? 1 : i < turn() / dt + 18 ? -1 : 0;
      server[i] = move(server[i - 1], directions[i], closed);
      let ack = Math.max(0, i - delay);
      raw = move(raw, directions[i], known);
      pred = move(pred, directions[i], known);
      let j1 = 0,
        j2 = 0;
      if (ack > 0) {
        known = (ack + delay / 2) * dt >= closes();
        j1 = server[ack] - raw;
        raw = server[ack];
        let corrected = server[ack];
        for (let k = ack + 1; k <= i; k++) corrected = move(corrected, directions[k], known);
        j2 = corrected - pred;
        pred = corrected;
      }
      tape.push({
        ack,
        xs: [server[ack], raw, pred],
        jumps: [0, j1, j2],
        server: server[Math.max(0, Math.floor(i - delay / 2))],
        known,
      });
    }
  }
  function seek(n) {
    noCorrection = false;
    clock = n;
    cursor.set(Math.floor(n), false);
  }
  act(
    '跑过门口',
    () => {
      seek(0);
      play();
    },
    'btn-action'
  );
  act('看首次纠正', () => {
    stop();
    const i = tape.findIndex((t) => t.jumps[focus()] !== 0);
    if (i < 0) noCorrection = true;
    else seek(i);
  });
  replay();
  L.animate(
    (dt) => {
      seek(min(steps, clock + dt * 12));
      if (clock >= steps) stop();
    },
    false,
    () => clock < steps
  );
  L.draw(() => {
    const i = Math.floor(clock),
      item = tape[i],
      j = focus();
    head('同一串按键，三种处理', '输入 #' + i + '　已确认 #' + item.ack);
    const closed = i * dt >= closes();
    [0, 1, 2].forEach((k) => {
      let y = 131 + k * 88;
      if (j === k) rect(13, y - 73, 614, 84, '#22435c70', 10);
      line(36, y, 600, y, '#5d788e', 2);
      txt(label[k], 30, y - 57, color[k], 16, 'left');
      if (closed) rect(332, y - 63, 6, 63, item.known ? red : gold, 3);
      line(item.server, y - 46, item.server, y, white, 2, [3, 3]);
      hero(item.xs[k], y, color[k], 0.89, i >= turn() / dt ? -1 : 1);
      txt('x = ' + item.xs[k], 608, y - 55, muted, 15, 'right');
    });
    txt('白线为当前服务器位置，门变红表示关门消息已送到', 320, 330, muted, 16);
    for (let k = 1; k <= steps; k++)
      rect(38 + k * 7, 354, 5, 18, k <= item.ack ? blue : k <= i ? gold : '#32495f', 1);
    metrics(
      '未确认',
      i - item.ack + ' 条',
      '按输入帧编号累计',
      '本帧校正',
      item.jumps[j] + ' px',
      label[j] + ' · 不含正常移动'
    );
    say(
      noCorrection
        ? '当前模式全程没有位置校正。可以切换到另一行，或调整关门时刻后再试。'
        : [
            '等待模式只显示服务器确认的位置，转身也要等。',
            '未确认的按键被旧位置盖掉了。白线附近反复修正，手感会发黏。',
            '校正后重放金色的未确认按键。若服务器关了门，本地仍需纠正错误的穿门预测。',
          ][j]
    );
  });
});
