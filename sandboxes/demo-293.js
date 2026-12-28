// 293 · 隔墙看得见，走到要多久
BookLab(293, (lab) => {
  const {
    seq,
    head,
    txt,
    draw,
    touch,
    act,
    rect,
    line,
    path,
    disk,
    metrics,
    say,
    abs,
    floor,
    min,
    hypot,
    white,
    muted,
    red,
    gold,
    green,
    dark,
  } = lab;
  const w = 17,
    h = 15,
    s = 17,
    y0 = 90,
    N = w * h;
  const open = seq(N, (k) => {
    const x = k % w,
      y = floor(k / w);
    return !((x === 4 && y < 13) || (x === 8 && y > 1) || (x === 12 && y < 13));
  });
  let first = 2 + w * 2,
    count = 4;
  function walk(sites) {
    const d = Array(N).fill(Infinity),
      prev = Array(N).fill(-1),
      q = [...sites];
    for (const i of sites) d[i] = 0;
    for (let j = 0; j < q.length; j++) {
      const u = q[j];
      for (const v of [u - w, u + w, u - 1, u + 1]) {
        if (open[v] && abs((u % w) - (v % w)) <= 1 && d[v] === Infinity) {
          q.push(v);
          d[v] = d[u] + 1;
          prev[v] = u;
        }
      }
    }
    return { d, prev };
  }
  const far = (d) =>
    d.reduce((best, v, i) => (open[i] && Number.isFinite(v) && v > d[best] ? i : best), first);
  function choose(routes) {
    const sites = [first];
    while (sites.length < count) {
      const d = routes
        ? walk(sites).d
        : seq(N, (k) =>
            min(...sites.map((i) => hypot((k % w) - (i % w), floor(k / w) - floor(i / w))))
          );
      sites.push(far(d));
    }
    const { d, prev } = walk(sites),
      end = far(d),
      trail = [];
    for (let i = end; i !== -1; i = prev[i]) trail.push(i);
    return { sites, d, end, trail, cost: d[end] };
  }
  act('只留第一站', () => (count = 1));
  act('添一站', () => (count = min(4, count + 1)), 'btn-action');
  act('放满四站', () => (count = 4));
  touch((x, y) => {
    const i = floor((x - (x >= 320 ? 336 : 15)) / s),
      j = floor((y - y0) / s);
    if (i >= 0 && i < w && j >= 0 && j < h && open[j * w + i]) first = j * w + i;
  });
  draw(() => {
    const plans = [choose(false), choose(true)],
      peak = Math.max(...plans.map((p) => p.cost));
    head('点空地指定第一站', '已放 ' + count + ' / 4 站');
    plans.forEach(({ sites, d, end, trail, cost }, j) => {
      const X = 15 + 321 * j,
        pt = (k) => [X + s * ((k % w) + 0.5), y0 + s * (floor(k / w) + 0.5)];
      txt(j ? '按照步行距离放' : '按照直线距离放', X + 145, 69, j ? green : gold, 17);
      open.forEach((ok, k) => {
        const [x, y] = pt(k);
        rect(
          x - 8,
          y - 8,
          16,
          16,
          ok ? 'hsl(' + (181 - (157 * d[k]) / peak) + ' 50% 27%)' : '#060d19',
          2
        );
        if (!ok) line(x - 3, y - 3, x + 3, y + 3, '#344459', 1);
      });
      path(trail.map(pt), white, 2.5);
      disk(...pt(end), 6, red, white);
      sites.forEach((k, i) => {
        disk(...pt(k), 9, gold, dark);
        txt(i + 1, ...pt(k), dark, 13);
      });
      txt('最远要走 ' + cost + ' 步', X + 145, 370, white, 17);
    });
    const [a, b] = plans.map((p) => p.cost);
    metrics('按直线选址', a + ' 步', '最远步行距离', '按步行选址', b + ' 步', '最远步行距离');
    say(
      a === b
        ? '两种选址的最远路程一样。换个起点再试。'
        : (a > b ? '按步行选址' : '按直线选址') + '让最远的居民少走 ' + abs(a - b) + ' 步。'
    );
  });
});
