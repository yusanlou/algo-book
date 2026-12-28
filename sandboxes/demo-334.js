// 334 · 同一辆车的服务器快照，模拟有抖动、乱序、丢失的到达
BookLab(334, (L) => {
  const {
    green,
    blue,
    gold,
    white,
    red,
    muted,
    head,
    rect,
    txt,
    disk,
    seq,
    line,
    path,
    hero,
    range,
    mode,
    act,
    play,
    stop,
    sin,
    mix,
    round,
    metrics,
    say,
    clamp,
  } = L;
  const rate = 100,
    T = 6000;
  let time = 2370,
    packets = [],
    record = [];
  const jitter = range('延迟波动', 0, 210, 114, 6, ' ms', build);
  const loss = range('丢包', 0, 45, 12, 1, '%', build);
  const buffer = range('回看缓冲', 0, 600, 260, 10, ' ms', build);
  const clock = range('时间轴', 0, T, 2370, 10, ' ms', (x) => {
    stop();
    time = x;
  });
  const x = (t) => 319 + 213 * sin(t * 0.00144) + 31 * sin(t * 0.0039);
  function build() {
    let seed = 11;
    function rng() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    packets = seq(81, (i) => {
      const t = i * 100 - 1400;
      return {
        t,
        x: x(t),
        arr: t + 55 + round(rng() * jitter()),
        drop: rng() < loss() / 100 && i > 0,
      };
    });
    record = seq(T / 10 + 1, (k) => {
      let now = k * 10,
        known = packets.filter((p) => !p.drop && p.arr <= now),
        t = now - buffer();
      let lo = known[0],
        hi = null;
      for (let p of known) {
        if (p.t <= t) lo = p;
        else {
          hi = p;
          break;
        }
      }
      return {
        at: now,
        t,
        lo,
        hi,
        newest: known.at(-1),
        waiting: !hi && t > lo.t,
        delay: hi ? buffer() : now - lo.t,
        value: hi ? mix(lo.x, hi.x, (t - lo.t) / (hi.t - lo.t)) : lo.x,
      };
    });
  }
  function seek(x) {
    time = x;
    clock.set(round(x / 10) * 10, false);
  }
  act(
    '重放 6 秒',
    () => {
      seek(0);
      play();
    },
    'btn-action'
  );
  act('定位停顿', () => {
    stop();
    const onset = (f, i) => f.waiting && !record[i - 1]?.waiting;
    let k = record.findIndex((f, i) => i > round(time / 10) && onset(f, i));
    if (k < 0) k = record.findIndex(onset);
    if (k >= 0) seek(k * 10);
  });
  build();
  L.animate(
    (dt) => {
      seek(Math.min(T, time + dt * 700));
      if (time >= T) stop();
    },
    false,
    () => time < T
  );
  function car(left, y, c) {
    rect(left - 26, y - 20, 52, 17, c, 6);
    L.poly(
      [
        [left - 17, y - 19],
        [left - 9, y - 31],
        [left + 9, y - 31],
        [left + 17, y - 19],
      ],
      c
    );
    rect(left - 8, y - 28, 16, 8, L.dark, 2);
    for (let j of [-16, 16]) disk(left + j, y - 4, 6, L.dark, c, 1.7);
  }
  L.draw(() => {
    const f = record[Math.min(600, round(time / 10))],
      stuck = record.filter((f) => f.waiting).length;
    head(
      '这辆车应该显示在哪儿？',
      f.waiting ? '等下一张，暂时停在旧位置' : f.t === f.lo.t ? '正好命中快照' : '两侧快照齐全'
    );
    [x(f.at), f.newest.x, f.value].forEach((p, j) => {
      let y = 108 + 68 * j,
        c = [white, gold, green][j];
      line(40, y, 600, y, '#47617b', 2);
      txt(['服务器', '最新消息', '插值播放'][j], 23, y - 44, c, 15, 'left');
      line(x(f.at), y - 32, x(f.at), y, muted, 1, [3, 4]);
      car(p, y, c);
    });
    const sx = (t) => 42 + (t / T) * 556;
    txt('快照时间戳　蓝点已到 · 红叉丢失 · 灰圈未到', 320, 281, muted, 16);
    for (let p of packets.filter((p) => p.t >= 0 && p.t <= T)) {
      if (p.drop) {
        line(sx(p.t) - 3, 313, sx(p.t) + 3, 319, red, 1.6);
        line(sx(p.t) + 3, 313, sx(p.t) - 3, 319, red, 1.6);
      } else disk(sx(p.t), 316, 3, p.arr <= f.at ? blue : null, muted, 1);
    }
    line(sx(f.at), 297, sx(f.at), 338, white, 2);
    if (f.t >= 0) line(sx(f.t), 297, sx(f.t), 338, green, 3);
    txt('白线　现在 ' + f.at + ' ms      绿线　要播放 ' + f.t + ' ms', 320, 361, white, 16);
    metrics(
      '缺帧等待',
      round((100 * stuck) / record.length) + '%',
      '全程每 10 ms 采样',
      '当前延后',
      f.delay + ' ms',
      f.waiting ? '沿用最近一张' : f.t === f.lo.t ? '直接使用该快照' : '在两张之间插值'
    );
    say(
      !stuck
        ? '本次全程没有停顿。尝试缩短缓冲，或增加丢包。'
        : '同一批网络消息，增大缓冲会减少等待，但车也可能落后更多。红叉是模拟中预先选定的丢包。'
    );
  });
});
