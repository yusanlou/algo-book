// 300 · 错过一班，信会停在哪座岛
BookLab(300, (lab) => {
  const {
    act,
    range,
    head,
    arrow,
    disk,
    txt,
    rect,
    draw,
    seq,
    touch,
    nearest,
    metrics,
    say,
    dist,
    mix,
    green,
    red,
    gold,
    blue,
    muted,
    white,
    dark,
  } = lab;
  const P = [
    [59, 206],
    [218, 100],
    [218, 302],
    [409, 100],
    [409, 302],
    [582, 206],
  ];
  const tickets = [
    [0, 1, 8],
    [0, 2, 9],
    [1, 3, 10],
    [2, 4, 11],
    [1, 2, 10],
    [3, 4, 12],
    [3, 5, 12],
    [4, 5, 10],
  ];
  const send = range('寄信时刻', 7, 12, 8, 1, ' 时'),
    duration = range('每段航程', 1, 3, 1, 1, ' 小时');
  const pos = ([a, b]) => P[a].map((v, i) => mix(v, P[b][i], 0.5));
  let selected = -1;
  function swap(i, j) {
    const t = tickets[i][2];
    tickets[i][2] = tickets[j][2];
    tickets[j][2] = t;
    selected = -1;
  }
  touch((x, y) => {
    const k = nearest(tickets.map(pos), x, y, 33);
    if (k < 0) return;
    if (selected < 0) selected = k;
    else swap(selected, k);
  });
  act(
    '错过转船',
    () => {
      send.set(8);
      duration.set(1);
      tickets[0][2] = 8;
      tickets[2][2] = 10;
      swap(0, 2);
    },
    'btn-action'
  );
  act('恢复班次', () => {
    [8, 9, 10, 11, 10, 12, 12, 10].forEach((v, i) => (tickets[i][2] = v));
    selected = -1;
  });
  draw(() => {
    const arrival = seq(P.length, () => Infinity),
      via = [];
    arrival[0] = send();
    // 航程严格为正，按发船时刻扫描一次即可。
    for (const e of [...tickets].sort((a, b) => a[2] - b[2])) {
      const [a, b, t] = e;
      if (arrival[a] <= t && t + duration() < arrival[b]) {
        arrival[b] = t + duration();
        via[b] = e;
      }
    }
    head(
      selected < 0 ? '点两张船票交换班次' : '再点另一张船票',
      '航行 ' + duration() + ' 小时  ·  允许等待'
    );
    for (let i = 0; i < 39; i++) {
      const x = 16 + ((i * 73) % 590),
        y = 59 + ((i * 113) % 310);
      lab.path(
        [
          [x, y],
          [x + 6, y + 3],
          [x + 12, y],
          [x + 18, y + 3],
        ],
        '#1f405d',
        1.5
      );
    }
    tickets.forEach((e, i) => {
      const [a, b, t] = e,
        c = arrival[a] > t ? red : via[b] === e ? green : muted;
      const [x, y] = P[a],
        [u, v] = P[b],
        f = 32 / dist(P[a], P[b]);
      arrow(mix(x, u, f), mix(y, v, f), mix(u, x, f), mix(v, y, f), c, 3);
      const [s, h] = pos(e);
      rect(
        s - 24,
        h - 15,
        48,
        30,
        i === selected ? gold : dark,
        6,
        i === selected ? white : c,
        1.5
      );
      txt(t + '时', s, h, i === selected ? dark : c, 15);
    });
    P.forEach(([x, y], k) => {
      const ok = arrival[k] !== Infinity;
      disk(x, y, 29, '#123856');
      disk(x, y, 22, ok ? green : '#4a6078', dark, 2);
      txt('港甲乙丙丁终'[k], x, y, dark, 18);
      rect(x - 31, y + 27, 62, 24, dark, 7);
      txt(ok ? arrival[k] + ' 时' : '未送达', x, y + 39, ok ? white : red, 14);
    });
    txt('绿  最早到达', 124, 379, green, 15);
    txt('灰  另有早班', 322, 379, muted, 15);
    txt('红  来不及', 528, 379, red, 15);
    const count = arrival.filter(Number.isFinite).length - 1;
    metrics(
      '送达岛屿',
      count + ' / 5',
      '起点港口不计',
      '终岛最早',
      arrival[5] === Infinity ? '未送达' : arrival[5] + ' 时',
      '寄信 ' + send() + ' 时'
    );
    say(
      selected < 0
        ? '每条航线只开一班。到站和发船同一时刻也能接上。'
        : '金色票已选中，再点自己可取消。'
    );
  });
});
