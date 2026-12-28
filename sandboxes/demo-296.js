// 296 · 前方封桥，重新找路
BookLab(296, (lab) => {
  const {
    seq,
    head,
    act,
    touch,
    draw,
    rect,
    line,
    disk,
    path,
    txt,
    diamond,
    metrics,
    say,
    min,
    abs,
    floor,
    green,
    gold,
    white,
    blue,
    muted,
    red,
  } = lab;
  const w = 23,
    h = 11,
    n = w * h,
    X = 21,
    Y = 74,
    S = 26,
    goal = 9 * w + 21;
  let car = w + 1,
    wall = seq(n, (k) => {
      const x = k % w,
        y = floor(k / w);
      return (
        (x === 6 && ![2, 9].includes(y)) ||
        (x === 11 && ![1, 7].includes(y)) ||
        (x === 16 && ![3, 9].includes(y))
      );
    });
  const adj = (k) =>
    [k - 1, k + 1, k - w, k + w].filter((j) => j >= 0 && j < n && abs((j % w) - (k % w)) <= 1);
  const distance = (i, j) => abs((i % w) - (j % w)) + abs(floor(i / w) - floor(j / w));
  const less = ([a, b], [x, y]) => a < x || (a === x && b < y);
  function planner() {
    const g = Array(n).fill(Infinity),
      rhs = g.slice(),
      Q = new Map();
    let km = 0,
      last = car;
    function key(i) {
      const v = min(g[i], rhs[i]);
      return [v + distance(car, i) + km, v];
    }
    function update(i) {
      rhs[i] = wall[i]
        ? Infinity
        : i === goal
          ? 0
          : 1 + min(...adj(i).map((j) => (wall[j] ? Infinity : g[j])));
      if (rhs[i] === g[i]) Q.delete(i);
      else Q.set(i, key(i));
    }
    update(goal);
    return (changed) => {
      km += distance(last, car);
      last = car;
      for (const i of changed) {
        update(i);
        adj(i).forEach(update);
      }
      const seen = new Set();
      while (Q.size) {
        let u, old;
        for (const [i, val] of Q)
          if (old === undefined || less(val, old)) {
            u = i;
            old = val;
          }
        if (!less(old, key(car)) && g[car] === rhs[car]) break;
        if (less(old, key(u))) {
          Q.set(u, key(u));
          continue;
        }
        seen.add(u);
        Q.delete(u);
        if (g[u] > rhs[u]) g[u] = rhs[u];
        else {
          g[u] = Infinity;
          update(u);
        }
        adj(u).forEach(update);
      }
      const route = [car];
      if (Number.isFinite(g[car])) {
        let v = car;
        while (v !== goal) {
          const next = adj(v).find((i) => !wall[i] && g[i] + 1 === g[v]);
          if (next === undefined) throw new Error('路径代价不连续');
          route.push(next);
          v = next;
        }
      }
      return { seen, route, cost: g[car] };
    };
  }
  const reuse = planner();
  let inc,
    fresh,
    stamp = '首次搜索';
  function plan(change = [], name = '首次搜索') {
    inc = reuse(change);
    fresh = planner()([]);
    stamp = name;
  }
  plan();
  function go(k) {
    if (inc.route.length === 1) return;
    car = inc.route[min(k, inc.route.length - 1)];
    plan([], '车辆前进');
  }
  act('走一步', () => go(1), 'btn-action');
  act('走到半路', () => go(floor(inc.route.length / 2)));
  act('封住下一格', () => {
    const k = inc.route[1];
    if (k != null && k !== goal) {
      wall[k] = true;
      plan([k], '临时封路');
    }
  });
  act('改建整排', () => {
    const changed = seq(w, (i) => 5 * w + i).filter(
      (k) => k !== car && k !== goal && k % w !== 19 && k % w !== 2
    );
    changed.forEach((k) => (wall[k] = !wall[k]));
    plan(changed, '整排改建');
  });
  touch((x, y) => {
    const u = floor((x - X) / S),
      v = floor((y - Y) / S),
      k = u + w * v;
    if (u < 0 || u >= w || v < 0 || v >= h || k === car || k === goal) return;
    wall[k] = !wall[k];
    plan([k], wall[k] ? '封路' : '开路');
  });
  draw(() => {
    const point = (k) => [X + ((k % w) + 0.5) * S, Y + (floor(k / w) + 0.5) * S];
    wall.forEach((v, k) => {
      const [x, y] = point(k);
      rect(x - 12, y - 12, 24, 24, v ? '#677a91' : inc.seen.has(k) ? '#235b60' : '#172c44', 4);
      if (v) line(x - 7, y - 7, x + 7, y - 7, '#acb9c8', 2);
      if (inc.seen.has(k)) disk(x - 8, y + 7, 2, green);
    });
    path(inc.route.map(point), green, 6);
    path(fresh.route.map(point), gold, 2, [5, 5]);
    diamond(...point(goal), 12, gold);
    disk(...point(car), 10, blue, white, 2);
    txt('车', ...point(car), lab.dark, 14);
    head('点格子开路或封路', stamp);
    txt('绿底小点是本轮修复格', 168, 379, green, 16);
    txt('金色虚线是全新搜索', 474, 379, gold, 16);
    const cost = (p) => (p.cost === Infinity ? '无法抵达' : '最短 ' + p.cost + ' 步');
    metrics(
      '增量处理',
      inc.seen.size + ' 格',
      cost(inc),
      '从头处理',
      fresh.seen.size + ' 格',
      cost(fresh)
    );
    say(
      car === goal
        ? '已抵达终点，点重置再试。'
        : inc.cost === Infinity
          ? '道路已断。点开几面墙试试。'
          : '两次搜索都从终点向车推算，按本轮更新过代价的不同格子计数。'
    );
  });
});
