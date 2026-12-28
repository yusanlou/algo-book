// 261 · 追上高台的旅人
BookLab(261, (lab) => {
  const {
    ctx,
    green,
    red,
    blue,
    gold,
    white,
    abs,
    sqrt,
    min,
    seq,
    sum,
    nearest,
    path,
    arrow,
    txt,
    head,
    scene,
    block,
    hero,
    titan,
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
  const zoom = 0.87,
    floorY = 361;
  const nodes = [
    [69, 341],
    [222, 286],
    [391, 333],
    [560, 254],
    [401, 181],
    [222, 122],
  ];
  let edges,
    pathIds,
    target = 5,
    part = 0,
    elapsed = 0,
    p = nodes[0],
    running = false;
  const height = range('守卫跳高', 55, 145, 112, 1, ' px', solve),
    speed = range('横向速度上限', 145, 410, 346, 1, ' px/s', solve),
    links = mode(['只会平走', '启用跳跃边'], 1, solve);
  function position(e, t) {
    const [x, y] = nodes[e.from];
    return [x + e.vx * t, y - e.v * t + 490 * t * t];
  }
  function link(i, j) {
    const [x, y] = nodes[i],
      [u, z] = nodes[j],
      v = sqrt(1960 * height()),
      term = v * v + 1960 * (z - y);
    if (term < 0 || !links()) return null;
    const time = (v + sqrt(term)) / 980,
      vx = (u - x) / time;
    if (abs(vx) > speed()) return null;
    const e = { from: i, to: j, time, vx, v };
    for (let k = 1; k < 96; k++) {
      const [a, b] = position(e, (time * k) / 96);
      if (
        nodes.some(
          ([ox, oy], s) => s !== i && s !== j && abs(a - ox) < 53 && b > oy && b - 41 < oy + 18
        )
      )
        return null;
      if (abs(a - u) < 48 && b > z + 1) return null;
    }
    return e;
  }
  function solve() {
    stop();
    running = false;
    part = elapsed = 0;
    p = nodes[0];
    edges = nodes.map((_, i) =>
      seq(nodes.length, (j) => (i === j ? null : link(i, j))).filter(Boolean)
    );
    const d = nodes.map(() => Infinity),
      from = [],
      todo = [0];
    d[0] = 0;
    const f = (i) => d[i] + abs(nodes[i][0] - nodes[target][0]) / speed();
    while (todo.length) {
      todo.sort((a, b) => f(a) - f(b));
      const i = todo.shift();
      if (i === target) break;
      for (const e of edges[i])
        if (d[e.to] > d[i] + e.time) {
          d[e.to] = d[i] + e.time;
          from[e.to] = e;
          todo.push(e.to);
        }
    }
    pathIds = [];
    for (let i = target; from[i]; i = from[i].from) pathIds.unshift(from[i]);
  }
  solve();
  act(
    '开始追踪',
    () => {
      solve();
      if (pathIds.length) {
        running = true;
        play();
      }
    },
    'btn-action'
  );
  act('切换目标', () => {
    target = target === 5 ? 1 : target + 1;
    solve();
  });
  touch((x, y) => {
    // 把指针还原到关卡坐标，点击平台边缘也能选中。
    target = nearest(nodes, 320 + (x - 320) / zoom, 341 + (y - floorY) / zoom - 11);
    solve();
  });
  animate(
    (dt) => {
      if (!running) {
        stop();
        return;
      }
      const e = pathIds[part];
      elapsed += dt * 0.72;
      p = position(e, min(e.time, elapsed));
      if (elapsed >= e.time) {
        p = nodes[e.to];
        part++;
        elapsed = 0;
        if (part === pathIds.length) {
          running = false;
          stop();
        }
      }
    },
    false,
    () => running
  );
  draw(() => {
    scene();
    // 预留最高跳点上方的角色高度，所有平台使用同一比例。
    ctx.save();
    ctx.translate(320, floorY);
    ctx.scale(zoom, zoom);
    ctx.translate(-320, -341);
    for (const arcs of edges)
      for (const e of arcs)
        path(
          seq(33, (i) => position(e, (e.time * i) / 32)),
          '#b2d7f566',
          1.5,
          [4, 6]
        );
    for (const e of pathIds) {
      path(
        seq(49, (i) => position(e, (e.time * i) / 48)),
        green,
        3
      );
      arrow(...position(e, e.time * 0.65), ...position(e, e.time * 0.75), green, 3);
    }
    nodes.forEach(([x, y], i) => {
      block(x - 49, y, 98, 23, i === target ? gold : blue);
      txt(i + 1, x, y + 15, white, 14);
    });
    hero(nodes[target][0] + 21, nodes[target][1], gold, 0.88, -1);
    titan(p[0] - 10, p[1], red, 0.55);
    ctx.restore();
    head(
      '守卫追踪 · 平台 ' + (target + 1),
      running ? '追踪中' : target === 0 || pathIds.length ? '路线连通' : '无法到达'
    );
    metrics(
      '可行有向边',
      sum(edges.map((r) => r.length)) + ' 条',
      '检查 30 个方向',
      '最短路线',
      !target ? '已在同台' : pathIds.length ? pathIds.length + ' 跳' : '断路',
      '预计 ' + sum(pathIds.map((e) => e.time)).toFixed(2) + ' 秒'
    );
    say(
      !target
        ? '目标就在出发平台。'
        : !pathIds.length
          ? '当前能力无法抵达。增加跳高或横向速度，检查新的路线。'
          : '平台顺序为 1 → ' + pathIds.map((e) => e.to + 1).join(' → ') + '。绿线为实际起跳路径。'
    );
  });
});
