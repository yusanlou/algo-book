// 163 · 三扇门
BookLab(163, (lab) => {
  const {
    ctx,
    W,
    green,
    gold,
    white,
    muted,
    sin,
    floor,
    round,
    clamp,
    mix,
    seq,
    mod,
    rand,
    rect,
    disk,
    path,
    poly,
    line,
    head,
    pill,
    diamond,
    scene,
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
  let k = 1,
    answer = -1,
    total = 0,
    correct = 0;
  const light = range('目标门暖光强度', 0, 100, 58, 1, '%'),
    lines = mode(['普通地砖', '线条汇聚'], 1),
    birds = mode(['无飞鸟', '飞鸟引路'], 0, (i) => (i ? play() : stop()));
  act('更换出口', () => {
    k = (k + 1 + floor(rand() * 2)) % 3;
    answer = -1;
  });
  touch((x, y) => {
    if (y < 90 || y > 310) return;
    answer = clamp(round((x - 128) / 192), 0, 2);
    total++;
    correct += Number(answer === k);
  });
  animate(
    () => {},
    false,
    () => birds()
  );
  draw((t) => {
    scene();
    const tx = 128 + 192 * k;
    rect(0, 54, W, 224, '#11223788');
    poly(
      [
        [0, 272],
        [640, 272],
        [640, 400],
        [0, 400],
      ],
      '#243951'
    );
    for (let i = -1; i <= 7; i++)
      line(100 * i, 400, lines() ? tx : 100 * i, 271, lines() ? '#8595a580' : '#354a61', 2);
    for (const y of [290, 322, 369]) line(0, y, W, y, '#54687f', 1);
    for (let i = 0; i < 3; i++) {
      const x = 128 + i * 192;
      rect(x - 83, 142, 166, 132, '#253954', 7);
      disk(x, 152, 83, '#253954');
      disk(x, 156, 57, '#0d1a2c', '#56748c', 5);
      rect(x - 57, 156, 114, 118, '#0d1a2c');
      if (i === k) {
        ctx.save();
        ctx.globalAlpha = light() / 100;
        const g = ctx.createRadialGradient(x, 221, 6, x, 221, 133);
        g.addColorStop(0, gold);
        g.addColorStop(1, '#ffce7100');
        rect(x - 138, 81, 276, 280, g);
        ctx.restore();
      }
      for (const s of [-1, 1]) {
        rect(x + 63 * s - 8, 145, 16, 129, '#597287', 4);
        rect(x + 63 * s - 13, 256, 26, 18, muted, 2);
      }
      diamond(x, 94, 12, answer >= 0 && i === k ? green : muted);
      pill('甲乙丙'[i], x, 309, answer === i ? gold : muted, 65);
    }
    if (birds())
      seq(4, (i) => {
        const z = mod(t * 0.3 + i * 0.1, 1),
          x = mix(tx > 320 ? 0 : 640, tx, z),
          y = 103 + 21 * i + sin(8 * t + i) * 6;
        path(
          [
            [x - 10, y - 6],
            [x, y],
            [x + 10, y - 6],
          ],
          white,
          3
        );
      });
    head('山门 · 选择一条路', '点门后揭晓出口');
    metrics(
      '选择正确',
      correct + ' / ' + total,
      '只记录本次选择',
      '提示数量',
      Number(light() > 0) + lines() + birds() + ' 项',
      '暖光、地砖、飞鸟'
    );
    say(
      answer < 0
        ? '哪扇门最先吸引你？点它试试。'
        : (answer === k ? '选对了。' : '这次选了别的门。') +
            '出口是' +
            '甲乙丙'[k] +
            '门。改变提示后可以再试。'
    );
  });
});
