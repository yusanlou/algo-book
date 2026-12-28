// 248 · 环形缓冲交接班
BookLab(248, (lab) => {
  const {
    green,
    red,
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
    rect,
    disk,
    line,
    arrow,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let slots, t, submitted, wait, sent, latest, records;
  const read = mode(['立即回读', '延迟回读'], 1, init),
    n = range('环形槽数', 1, 6, 3, 1, ' 个', init),
    lag = range('处理延迟', 1, 6, 3, 1, ' 拍', init);
  function step() {
    const slot = slots[submitted % n()],
      before = t;
    t = max(t, slot.ready);
    slot.id = ++submitted;
    slot.ready = t + lag();
    sent.push({ id: submitted, ready: slot.ready });
    t += read() ? 1 : lag();
    const idle = t - before - 1;
    wait += idle;
    while (sent.length && sent[0].ready <= t) latest = sent.shift().id;
    records.push(idle);
    records = records.slice(-13);
  }
  function init() {
    slots = seq(n(), () => ({ id: 0, ready: 0 }));
    t = submitted = wait = latest = 0;
    sent = [];
    records = [];
    seq(4, step);
  }
  init();
  act('提交一帧', step, 'btn-action');
  act('连续十帧', () => seq(10, step));
  touch(step);
  draw(() => {
    head('上传缓冲池', '绿框可复用 · 金框使用中');
    const pos = (i) => [186 + 114 * sin((i * tau) / n()), 223 - 113 * cos((i * tau) / n())];
    disk(186, 223, 111, null, '#416080', 3);
    slots.forEach(({ id, ready }, i) => {
      const [x, y] = pos(i),
        c = ready <= t ? green : gold;
      rect(x - 46, y - 36, 92, 72, dark, 12, c, 3);
      txt(id ? '帧 ' + id : '空闲', x, y - 11, c, 17);
      txt(ready <= t ? '可写' : '余 ' + (ready - t) + ' 拍', x, y + 13, muted, 15);
    });
    const [x, y] = pos(submitted % n());
    arrow(186, 223, mix(186, x, 0.57), mix(223, y, 0.57), white, 4);
    txt('下次写入', 186, 247, white, 15);
    txt('每帧等待时间', 482, 112, muted, 18);
    line(365, 308, 602, 308, muted, 1);
    records.forEach((d, i) => {
      rect(365 + i * 18, 300 - d * 27, 14, 8 + d * 27, d ? red : green, 2);
    });
    txt('第 ' + t + ' 拍', 482, 343, white, 18);
    metrics(
      '累计等待',
      wait + ' 拍',
      '已提交 ' + submitted + ' 帧',
      '已回读',
      latest + ' 帧',
      '还有 ' + sent.length + ' 帧处理中'
    );
    say(
      '下一格' +
        (slots[submitted % n()].ready <= t ? '已经空闲。' : '还在使用，提前覆盖会破坏旧帧。') +
        (read() ? '结果就绪才领取。' : '每次提交都要等这一帧算完。')
    );
  });
});
