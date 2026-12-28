// 275 · 不用保存每一帧
BookLab(275, (lab) => {
  const {
    red,
    blue,
    gold,
    muted,
    abs,
    hypot,
    floor,
    seq,
    sum,
    mod,
    rect,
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
    play,
    stop,
    draw,
  } = lab;

  const nx = 42,
    ny = 26,
    N = nx * ny;
  const original = seq(N, (i) => {
    const x = (i % nx) - 20.5,
      y = floor(i / nx) - 12.5;
    return +((hypot(x, y) < 10.5 && hypot(x - 4, y + 3) > 8) || abs(x - 5) + abs(y + 4) < 3.5);
  });
  let a = original.slice(),
    t = 0,
    dir = 1,
    wait = 0;
  const speed = range('每秒变换', 5, 60, 34, 1, ' 步');
  function change(d) {
    if (t + d < 0 || t + d > 100) return;
    // 正向用当前相位，逆向先退回上一次的相位。每块的粒子数在旋转前后不变。
    const phase = (d > 0 ? t : t - 1) % 2;
    for (let y = phase; y < ny; y += 2)
      for (let x = phase; x < nx; x += 2) {
        const u = (x + 1) % nx,
          v = (y + 1) % ny;
        const ids = [y * nx + x, y * nx + u, v * nx + u, v * nx + x];
        const values = ids.map((i) => a[i]),
          k = sum(values);
        if (k === 0 || k === 4) continue;
        const shift = k === 1 ? 1 : k === 3 ? -1 : values[0] === values[2] ? 1 : 2;
        ids.forEach((id, i) => (a[id] = values[mod(i - d * shift, 4)]));
      }
    t += d;
  }
  function valid() {
    return dir > 0 ? t < 100 : t > 0;
  }
  act(
    '打散至 100 步',
    () => {
      dir = 1;
      if (valid()) play();
    },
    'btn-action'
  );
  act('倒推到起点', () => {
    dir = -1;
    if (valid()) play();
  });
  act('退一步', () => {
    stop();
    change(-1);
    dir = 1;
  });
  act('进一步', () => {
    stop();
    change(1);
    dir = t === 100 ? -1 : 1;
  });
  const guides = mode(['隐藏分块', '显示分块'], 0, () => {}, '分块线');
  touch((x, y) => {
    const u = floor((x - 68) / 12),
      v = floor((y - 59) / 12);
    if (u >= 0 && u < nx && v >= 0 && v < ny) {
      stop();
      a[v * nx + u] ^= 1;
    }
  });
  animate(
    (dt) => {
      wait += dt * speed();
      if (wait < 1) return false;
      wait -= 1;
      change(dir);
      if (!valid()) {
        dir *= -1;
        stop();
      }
    },
    false,
    valid,
    false
  );
  draw(() => {
    const diff = a.filter((v, i) => v !== original[i]).length;
    head('月牙与星星', t + ' / 100 步   ·   点击翻一格');
    a.forEach((v, i) => {
      const x = 68 + (i % nx) * 12,
        y = 59 + floor(i / nx) * 12;
      rect(
        x + 0.7,
        y + 0.7,
        10.6,
        10.6,
        v ? gold : '#1b3955',
        v ? 3 : 1,
        !t && v !== original[i] ? red : null,
        2.5
      );
    });
    const phase = (dir === 1 ? t : t - 1) & 1;
    if (guides()) {
      for (let x = phase; x <= nx; x += 2) line(68 + x * 12, 59, 68 + x * 12, 371, blue, 1);
      for (let y = phase; y <= ny; y += 2) line(68, 59 + y * 12, 572, 59 + y * 12, blue, 1);
    }
    txt('单粒顺转   ·   三粒逆转   ·   两粒按排列换位', 320, 386, muted, 15);
    metrics(
      '与原图不同',
      diff + ' 格',
      t ? '倒推到第零步再核对' : diff ? '红框标出差异' : '完整复原',
      '亮格总数',
      sum(a) + ' 格',
      '原图 ' + sum(original) + ' 格'
    );
    say(
      t
        ? '点一下暂停并翻转一格。再倒推，观察这次改动会不会扩散。'
        : diff
          ? '这些差异来自你中途改过的格子。'
          : '每步都用相反的转法，就能按原路复原图案。'
    );
  });
});
