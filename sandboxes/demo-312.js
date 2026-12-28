// 312 · 能跑也能跳的小兽
BookLab(312, (lab) => {
  const {
    head,
    range,
    mode,
    act,
    touch,
    draw,
    metrics,
    say,
    seq,
    rand,
    clamp,
    floor,
    min,
    rect,
    disk,
    txt,
    bar,
    line,
    poly,
    green,
    gold,
    white,
    muted,
    blue,
    dark,
  } = lab;
  const N = 10,
    samples = seq(2000, () => [rand(), rand() - 0.5, rand() - 0.5]);
  let focus = -1;
  const kind = mode(['只留冠军', '每格留一只'], 1, () => {
      focus = -1;
    }),
    tries = range('试验次数', 1, 2000, 400, 1, ' 次'),
    delta = range('最大变异幅度', 3, 35, 19, 1, '%');
  const more = act('再试 100 次', () => tries.set(min(2000, tries() + 100)));
  act('回到始祖', () => {
    tries.set(1);
    focus = -1;
  });
  function search(archive) {
    const seen = new Set(),
      live = new Map(),
      keys = [];
    let best = null;
    for (let i = 0; i < tries(); i++) {
      const [u, a, b] = samples[i],
        parent = i ? live.get(keys[floor(u * keys.length)]) : null;
      const x = parent ? clamp(parent.x + (2 * a * delta()) / 100, 0, 0.99999) : 0.32,
        y = parent ? clamp(parent.y + (2 * b * delta()) / 100, 0, 0.99999) : 0.4,
        key = floor(x * N) + N * floor(y * N);
      const score = 100 * (0.47 * x + 0.36 * y + 0.17 * (1 - Math.abs(x - y)));
      const child = { key, x, y, score };
      seen.add(key);
      if (!best || score > best.score) best = child;
      if (!archive) {
        live.clear();
        live.set(best.key, best);
        keys[0] = best.key;
      } else if (!live.has(key) || live.get(key).score < score) {
        if (!live.has(key)) keys.push(key);
        live.set(key, child);
      }
    }
    return { seen, live, best };
  }
  const X = (k) => 76 + (k % 10) * 29,
    Y = (k) => 337 - floor(k / 10) * 29;
  touch((x, y) => {
    const a = floor((x - 61.5) / 29),
      b = floor((351.5 - y) / 29);
    if (a >= 0 && a < 10 && b >= 0 && b < 10) focus = b * 10 + a;
  });
  draw(() => {
    more.disabled = tries() >= 2000;
    const { seen, live, best } = search(kind()),
      p = live.get(focus) || best;
    head('小兽图鉴  ·  ' + tries() + ' 次试验', '空圈是已淘汰的类型');
    txt('高', 33, 81, muted, 15);
    txt('跳', 33, 197, white, 16);
    txt('跃', 33, 218, white, 16);
    txt('低', 33, 338, muted, 15);
    txt('慢           奔跑速度           快', 207, 377, muted, 16);
    for (let k = 0; k < 100; k++) {
      const q = live.get(k),
        x = X(k),
        y = Y(k);
      rect(
        x - 13,
        y - 13,
        26,
        26,
        q ? 'hsl(' + (173 - q.score * 0.12) + ',56%,' + (22 + 0.36 * q.score) + '%)' : '#192f48',
        4,
        p.key === k ? white : best.key === k ? gold : null,
        2
      );
      if (!q && seen.has(k)) disk(x, y, 5, null, '#567895', 1.6);
      if (k === best.key) disk(x, y, 5, gold, dark);
    }
    rect(378, 64, 244, 296, '#142d48', 16);
    txt(p === best ? '全场冠军' : '格内优胜者', 500, 91, p === best ? gold : green, 18);
    const h = 187 - 30 * p.y,
      w = 37 + 21 * p.x,
      c = p === best ? gold : green;
    line(420, 218, 580, 218, muted, 2);
    for (const i of [-1, 1]) {
      line(500 + i * w * 0.65, h, 500 + i * (25 + 35 * p.x), 214, c, 10);
      disk(500 + i * (25 + 35 * p.x), 214, 6, white);
    }
    rect(500 - w, h - 16, 2 * w, 35, c, 16);
    disk(500 + w, h - 15, 21, c);
    poly(
      [
        [490 + w, h - 29],
        [497 + w, h - 46],
        [506 + w, h - 29],
      ],
      c
    );
    disk(507 + w, h - 20, 4, dark);
    line(502 - w, h, 481 - w, h - 17, c, 6);
    for (const [n, v, y] of [
      ['速度', p.x, 251],
      ['跳高', p.y, 284],
    ]) {
      txt(n, 416, y, muted, 15);
      bar(445, y - 5, 110, 10, v, blue);
      txt((100 * v).toFixed(0), 585, y, white, 15);
    }
    txt('得分 ' + p.score.toFixed(1), 500, 328, c, 19);
    metrics(
      '保留品种',
      live.size + ' 格',
      '到过 ' + seen.size + ' 格',
      '冠军得分',
      best.score.toFixed(1),
      '满分 100'
    );
    say(
      '同样的变异随机数，另一种留种规则会保留 ' +
        search(!kind()).live.size +
        ' 格。点亮格查看不同体型。'
    );
  });
});
