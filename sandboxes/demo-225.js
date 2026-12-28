// 225 · 两车让行
BookLab(225, (lab) => {
  const {
    green,
    red,
    white,
    dark,
    colors,
    abs,
    min,
    max,
    floor,
    seq,
    rect,
    disk,
    path,
    txt,
    head,
    act,
    mode,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let paths, at, roads, start, goals, collision, expanded;
  const map = mode(['十字路口', '狭窄会车'], 0, solve),
    resolve = mode(['各走各的', '冲突搜索'], 1, solve);
  const cell = (x, y) => x + y * 9,
    point = (i) => [62 + (i % 9) * 51, 95 + floor(i / 9) * 55];
  const get = (route, t) => route[min(t, route.length - 1)];
  function plan(i, rules) {
    const q = [[start[i]]],
      seen = new Set();
    for (let k = 0; k < q.length; k++) {
      const path = q[k],
        a = path.at(-1),
        t = path.length;
      if (a === goals[i] && !rules.some((r) => r.t >= t && r.b === a && (r.a === -1 || r.a === a)))
        return path;
      if (t > 24) continue;
      for (let b of [a + 1, a - 1, a + 9, a - 9, a]) {
        let key = b + 45 * t;
        if (
          !roads.has(b) ||
          abs((a % 9) - (b % 9)) > 1 ||
          seen.has(key) ||
          rules.some((r) => r.t === t && r.b === b && (r.a === -1 || r.a === a))
        )
          continue;
        seen.add(key);
        q.push([...path, b]);
      }
    }
  }
  function conflict(routes) {
    const [p, q] = routes;
    for (let t = 1; t < max(p.length, q.length); t++) {
      const a = get(p, t),
        b = get(q, t);
      if (a === b) return { t, swap: false };
      if (a === get(q, t - 1) && b === get(p, t - 1)) return { t, swap: true };
    }
    return null;
  }
  const cost = (r) => r[0].length + r[1].length - 2;
  function solve() {
    roads = new Set(seq(9, (i) => 18 + i));
    if (map()) {
      roads.add(13);
      roads.add(31);
      start = [19, 24];
      goals = [24, 19];
    } else {
      for (let y = 0; y < 5; y++) roads.add(cell(4, y));
      start = [20, 4];
      goals = [26, 40];
    }
    at = 0;
    expanded = 0;
    const queue = [{ paths: [plan(0, []), plan(1, [])], rules: [[], []] }];
    while (queue.length) {
      queue.sort((a, b) => cost(a.paths) - cost(b.paths));
      const node = queue.shift();
      paths = node.paths;
      collision = conflict(paths);
      expanded++;
      if (!collision || !resolve()) break;
      for (let i = 0; i < 2; i++) {
        const t = collision.t,
          p = paths[i],
          rules = node.rules.slice();
        rules[i] = [...rules[i], { t, b: get(p, t), a: collision.swap ? get(p, t - 1) : -1 }];
        const next = paths.slice();
        next[i] = plan(i, rules[i]);
        if (next[i]) queue.push({ rules, paths: next });
      }
    }
  }
  solve();
  function step() {
    at = (at + 1) % max(...paths.map((r) => r.length));
  }
  act('前进一拍', step, 'btn-action');
  act('回到出发时', () => (at = 0));
  touch(step);
  draw(() => {
    head('双车调度 · 第 ' + at + ' 拍', '空心方框为目的地');
    for (let i = 0; i < 45; i++) {
      const [x, y] = point(i);
      rect(
        x - 23,
        y - 23,
        46,
        46,
        roads.has(i) ? '#29445e' : '#142335',
        6,
        roads.has(i) ? '#5a7891' : '#1e3448'
      );
    }
    paths.forEach((p, i) => {
      const [x, y] = point(goals[i]);
      rect(x - 18, y - 18, 36, 36, null, 5, colors[i], 3);
      path(
        p.map((a) => {
          const [u, v] = point(a);
          return [u + (i ? 3 : -3), v + (i ? 4 : -4)];
        }),
        colors[i],
        3,
        [6, 6]
      );
      const [u, v] = point(get(p, at));
      disk(u, v, 17, colors[i]);
      txt(i ? '乙' : '甲', u, v, dark, 18);
      txt(i ? '乙车' : '甲车', 552, 124 + i * 95, colors[i]);
      txt(p.length - 1 + ' 拍', 552, 157 + i * 95, white, 21);
    });
    if (collision) {
      const [x, y] = point(get(paths[0], collision.t));
      disk(x, y, 24, null, red, 4);
    }
    txt(
      collision
        ? '第 ' + collision.t + ' 拍会' + (collision.swap ? '对穿' : '同格碰撞')
        : '逐拍核对通过 · 无同格与对穿',
      316,
      373,
      collision ? red : green,
      18
    );
    metrics(
      '两车总用时',
      cost(paths) + ' 拍',
      '含等待时间',
      '检查候选',
      expanded + ' 组',
      collision ? '仍有冲突' : '安全通过'
    );
    say(
      collision
        ? '红圈是第一处冲突。换成冲突搜索，试试让一辆车等待或绕入侧边空格。'
        : '最短的安全方案已经找到。点前进一拍，看看谁先让路。'
    );
  });
});
