// 320 · 最后一件还要等多久
BookLab(320, (lab) => {
  const {
    head,
    mode,
    range,
    act,
    seq,
    rand,
    draw,
    metrics,
    say,
    colors,
    rect,
    txt,
    bar,
    green,
    blue,
    white,
    muted,
    gold,
    diamond,
    floor,
    max,
  } = lab;
  let book,
    avg,
    last,
    previous = 0;
  const size = mode(['6 种', '12 种'], 1, restart, '图鉴大小'),
    swap = mode(['不兑换', '重复品兑换'], 0, restart, '补缺方式'),
    price = range('兑换所需重复品', 2, 10, 4, 1, ' 件', restart);
  const make = () => ({
    got: seq(size() ? 12 : 6, () => 0),
    n: 0,
    dupes: 0,
    pulls: 0,
    marks: [0, 0, 0],
  });
  function pull(b, u) {
    const N = b.got.length;
    if (b.n >= N) return;
    const k = floor(u * N);
    b.pulls++;
    if (!b.got[k]) {
      b.got[k] = 1;
      b.n++;
    } else if (++b.dupes >= price() && swap()) {
      b.dupes -= price();
      b.got[b.got.indexOf(0)] = 2;
      b.n++;
    }
    for (const [i, n] of [N / 2, N - 1, N].entries())
      if (b.n === n && !b.marks[i]) b.marks[i] = b.pulls;
    return k;
  }
  function restart() {
    book = make();
    last = -1;
    avg = [0, 0, 0];
    for (let r = 0; r < 2000; r++) {
      const b = make();
      let state = (3211 + Math.imul(r, 2654435761)) >>> 0;
      while (b.n < b.got.length) {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        pull(b, state / 4294967296);
      }
      b.marks.forEach((v, i) => (avg[i] += v / 2000));
    }
  }
  function one() {
    if (book.n === book.got.length) book = make();
    previous = book.n;
    last = pull(book, rand());
  }
  restart();
  act('抽一次', one, 'btn-action');
  act('抽到集齐', () => {
    do {
      one();
    } while (book.n < book.got.length);
  });
  act('清空本轮', () => {
    book = make();
    last = -1;
  });
  draw(() => {
    const N = book.got.length;
    head(
      '本轮  ·  ' + book.pulls + ' 抽',
      '图鉴 ' + book.n + ' / ' + N + '   ·   重复品 ' + book.dupes
    );
    book.got.forEach((v, i) => {
      const x = 80 + (i % 6) * 96,
        y = (N === 6 ? 134 : 97) + floor(i / 6) * 76;
      rect(
        x - 39,
        y - 31,
        78,
        62,
        v ? '#213e59' : '#15293e',
        9,
        v === 2 ? gold : last === i ? green : '#38506a',
        v === 2 ? 3 : 1.6
      );
      if (v) {
        diamond(x - 14, y, 19, colors[i % 8]);
        txt(i + 1, x + 16, y, white, 16);
      } else txt(i + 1, x, y, muted, 16);
    });
    txt('2,000 轮均值', 40, 236, white, 16, 'left');
    txt('本轮', 600, 236, muted, 15, 'right');
    avg.forEach((v, i) => {
      const y = 273 + i * 45;
      txt(['一半', '差一个', '集齐'][i], 65, y, white, 16);
      bar(113, y - 7, 320, 14, v / max(40, avg[2]), [blue, green, gold][i]);
      txt(v.toFixed(1) + ' 抽', 490, y, white, 16);
      txt(book.marks[i] || '—', 585, y, muted, 16);
    });
    metrics(
      '集齐平均用时',
      avg[2].toFixed(1) + ' 抽',
      '模拟 2,000 轮',
      '最后一种等待',
      (avg[2] - avg[1]).toFixed(1) + ' 抽',
      swap() ? '兑换也计入进度' : '理论均值 ' + N + ' 抽'
    );
    say(
      book.n === N
        ? '这一轮用 ' + book.pulls + ' 抽集齐，再抽会开新一轮。'
        : (last < 0
            ? ''
            : '刚抽到 ' +
              (last + 1) +
              ' 号，' +
              (book.n === previous ? '重复了。' : '多收集一种。')) +
            '下次直接抽到缺项的概率是 ' +
            ((1 - book.n / N) * 100).toFixed(1) +
            '%。'
    );
  });
});
