// 297 · 扩宽哪座桥才划算
BookLab(297, (lab) => {
  const {
    mode,
    range,
    act,
    touch,
    head,
    draw,
    seq,
    dist,
    nearest,
    metrics,
    say,
    rect,
    line,
    disk,
    txt,
    pill,
    min,
    max,
    green,
    blue,
    red,
    gold,
    white,
    muted,
    dark,
  } = lab;
  const p = [
    [48, 219],
    [188, 97],
    [436, 97],
    [200, 219],
    [423, 219],
    [165, 342],
    [468, 342],
    [591, 219],
  ];
  const bridges = ['甲', '乙', '丙'].map((s, i) =>
    range(s + '桥宽度', 1, 10, [5, 4, 6][i], 1, ' 米')
  );
  const modeIdx = mode(['最短路', '最宽路'], 1),
    edges = [
      [0, 1, 8],
      [1, 2, 0],
      [2, 7, 6],
      [0, 3, 7],
      [3, 4, 1],
      [4, 7, 8],
      [0, 5, 8],
      [5, 6, 2],
      [6, 7, 5],
      [1, 3, 4],
      [4, 6, 6],
    ];
  const positions = [
    [312, 97],
    [312, 219],
    [312, 342],
  ];
  let invest = -1;
  act('撤回投资', () => (invest = -1));
  touch((x, y) => {
    let k = nearest(positions, x, y, 58);
    if (k !== -1) invest = k === invest ? -1 : k;
  });
  function width([a, b, z]) {
    return z < 3 ? bridges[z]() + 3 * (invest === z) : z;
  }
  function search(wide) {
    const val = seq(p.length, () => (wide ? 0 : Infinity)),
      prev = [],
      done = new Set();
    val[0] = wide ? Infinity : 0;
    const better = (a, b) => (wide ? a > b : a < b);
    while (!done.has(7)) {
      let u = -1;
      p.forEach((_, i) => {
        if (!done.has(i) && (u < 0 || better(val[i], val[u]))) u = i;
      });
      done.add(u);
      edges.forEach((e, k) => {
        const [a, b] = e,
          j = a === u ? b : b === u ? a : -1;
        if (j < 0 || done.has(j)) return;
        const c = wide ? min(val[u], width(e)) : val[u] + dist(p[u], p[j]);
        if (better(c, val[j])) {
          val[j] = c;
          prev[j] = [u, k];
        }
      });
    }
    const route = [];
    let i = 7;
    while (i) {
      const [u, k] = prev[i];
      route.push(k);
      i = u;
    }
    return route;
  }
  draw(() => {
    const route = search(modeIdx()),
      cap = min(...route.map((k) => width(edges[k]))),
      len = lab.sum(route.map((k) => dist(p[edges[k][0]], p[edges[k][1]])));
    head(
      '点一座桥试投扩宽 3 米',
      invest < 0 ? '预算剩余 1 份' : '已投给' + '甲乙丙'[invest] + '桥'
    );
    rect(255, 48, 115, 354, '#183e61');
    for (let i = 0; i < 16; i++)
      line(264 + (i % 3) * 19, 59 + i * 22, 297 + (i % 3) * 19, 59 + i * 22, '#2b5779', 2);
    edges.forEach((e, k) => {
      const [a, b, j] = e,
        w = width(e),
        c = route.includes(k) ? (w === cap ? red : green) : '#637d9b';
      line(...p[a], ...p[b], dark, 6 + w * 1.3);
      line(...p[a], ...p[b], c, 2 + w * 1.3);
      const x = (p[a][0] + p[b][0]) / 2,
        y = (p[a][1] + p[b][1]) / 2;
      if (j < 3)
        pill(
          '甲乙丙'[j] + '桥 ' + w + 'm',
          312,
          y,
          invest === j ? gold : route.includes(k) ? c : white,
          104
        );
      else {
        disk(x, y, 13, dark);
        txt(w, x, y, white, 15);
      }
    });
    p.forEach((q, i) => {
      disk(...q, i % 7 ? 9 : 22, i % 7 ? blue : gold, dark, 2);
      if (i % 7 === 0) txt(i ? '终' : '起', ...q, dark, 17);
    });
    metrics(
      '最窄路段',
      cap + ' 米',
      '整车通行上限',
      '路线长度',
      Math.round(len) + ' 米',
      modeIdx() ? '优先保宽度' : '优先省路程'
    );
    say(
      '路旁数字是通行宽度。' +
        (invest < 0
          ? '给一座桥加宽后，留意红段会不会换位置。'
          : '扩建只改变桥宽，灰路也可能成为更好的选择。')
    );
  });
});
