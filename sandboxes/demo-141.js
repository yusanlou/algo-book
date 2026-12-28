// 141 · 传送带上的空格
BookLab(141, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    muted,
    dark,
    min,
    max,
    seq,
    sum,
    rect,
    disk,
    line,
    txt,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    stop,
    draw,
  } = lab;
  const size = 22;
  let gaps = [2, 0, 0, 1, 2, 0, 0, 0, 2, 0, 1, 0],
    out = 0,
    spare = 0,
    tick = 0,
    last = -1,
    moves = 0;
  function unpack() {
    let p = size + 1;
    return gaps.map((g) => (p -= g + 1));
  }
  let coords = unpack();
  // 切换时只转换一次表示方式，货物仍在原来的格子里。
  const alg = mode(['逐件改坐标', '只改空隙'], 1, (i) => {
      if (i) gaps = coords.map((p, k) => (k ? coords[k - 1] : size + 1) - p - 1);
      else coords = unpack();
    }),
    gate = mode(['开闸', '关闸']),
    speed = range('每秒推进', 1, 12, 5, 1, ' 格'),
    spacing = range('新货间距', 0, 4, 1, 1, ' 格');
  function advance() {
    if (alg()) {
      if (!gate() && gaps[0] === 0) {
        gaps.shift();
        out++;
        if (gaps.length) gaps[0]++;
      }
      last = gaps.findIndex((g) => g > 0);
      moves = last < 0 ? 0 : gaps.length - last;
      if (last >= 0) gaps[last]--;
      const free = size - gaps.length - sum(gaps);
      if (free > spacing()) gaps.push(free - 1);
    } else {
      if (!gate() && coords[0] === size) {
        coords.shift();
        out++;
      }
      last = -1;
      moves = 0;
      for (let i = 0; i < coords.length; i++) {
        const ahead = i ? coords[i - 1] : size + 1;
        if (coords[i] + 1 < ahead) {
          if (last < 0) last = i;
          coords[i]++;
          moves++;
        }
      }
      if ((coords.at(-1) ?? size + 1) - 1 > spacing()) coords.push(1);
    }
    tick++;
  }
  const changed = (i) => last >= 0 && i >= last && i < last + (alg() ? 1 : moves);
  animate(
    (dt) => {
      spare += dt * speed();
      if (spare >= 1) {
        spare--;
        advance();
      } else return false;
    },
    true,
    null,
    false
  );
  act('推进一拍', () => {
    stop();
    spare = 0;
    advance();
  });
  touch(() => gate.set(1 - gate()));
  draw(() => {
    head('入库 → 装车口', gate() ? '出口关闭' : '出口畅通');
    rect(23, 121, 594, 65, '#2a4259', 14, '#57758d');
    seq(size, (i) => {
      disk(44 + i * 26, 171, 8, dark, muted);
      line(44 + i * 26, 167, 44 + i * 26, 175, muted, 2);
    });
    const boxes = alg() ? unpack() : coords;
    boxes.forEach((p, i) => {
      const x = 31 + (p - 1) * 26,
        c = changed(i) ? gold : blue;
      rect(x, 124, 24, 32, c, 4);
      rect(x + 8, 125, 8, 14, '#ffffff70');
      line(x + 4, 148, x + 20, 148, dark, 2);
    });
    rect(608, 93, 12, gate() ? 86 : 22, gate() ? red : green, 4);
    disk(614, 78, 7, gate() ? red : green);
    txt(alg() ? '记录前方空格数' : '记录所在格号（1–22）', 26, 226, muted, 18, 'left');
    txt('黄色为本拍移动要改的数', 613, 226, gold, 17, 'right');
    const data = alg() ? gaps : coords,
      stride = 584 / max(13, data.length);
    data.forEach((g, i) => {
      let x = 30 + i * stride,
        c = changed(i) ? gold : green,
        h = alg() ? min(68, 16 * g) : g * 3.45;
      rect(x, 336 - h, stride - 5, 4 + h, c, 3);
      txt(g, x + stride / 2 - 2, 360, c, 17);
    });
    metrics(
      '本拍移动写入',
      alg() ? Number(moves > 0) : moves,
      '只统计移动操作',
      '已送出',
      out + ' 件',
      boxes.length + ' 件在带上'
    );
    say(
      !tick
        ? '刚装入第一批货物。点“推进一拍”，再切换记录方式。'
        : moves
          ? '第 ' +
            tick +
            ' 拍有 ' +
            moves +
            ' 件一起前移。' +
            (alg() ? '空隙表中只需将一项减 1。' : '逐件记录需要改写 ' + moves + ' 个格号。')
          : '队首堵住了，打开出口就能继续。'
    );
  });
});
