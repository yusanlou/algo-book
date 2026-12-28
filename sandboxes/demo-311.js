// 311 · 一颗近糖，还是远处一袋
BookLab(311, (lab) => {
  const {
    head,
    green,
    blue,
    gold,
    muted,
    rect,
    line,
    txt,
    path,
    arrow,
    diamond,
    disk,
    range,
    act,
    touch,
    rand,
    draw,
    metrics,
    say,
    seq,
    floor,
    max,
    min,
  } = lab;
  const start = 15,
    rewards = { 8: 1, 20: 5 },
    walls = [3, 10, 17, 23],
    dirs = [-7, 1, 7, -1],
    names = ['上', '右', '下', '左'];
  const walkable = (s) => s >= 0 && s < 35 && !walls.includes(s);
  const valid = (s, a) =>
    walkable(s + dirs[a]) && !(a === 1 && s % 7 === 6) && !(a === 3 && s % 7 === 0);
  const actions = (s) => [0, 1, 2, 3].filter((a) => valid(s, a));
  const log = [];
  let s = start,
    focus = start;
  for (let i = 0; i < 5000; i++) {
    const options = actions(s),
      a = options[floor(rand() * options.length)],
      next = s + dirs[a];
    log.push([s, a, next]);
    // 每隔一段重新放到随机非终点，覆盖远处走廊。
    s = next;
    if (rewards[next] || i % 28 === 27) {
      do {
        s = floor(rand() * 35);
      } while (!walkable(s) || rewards[s]);
    }
  }
  const discount = range('未来奖励权重', 10, 99, 90, 1, '%'),
    count = range('已学探索记录', 0, 5000, 5000, 1, ' 条');
  act('从头学习', () => count.set(0));
  const single = act('学一条', () => count.set(min(5000, count() + 1)));
  const more = act('学 500 条', () => count.set(min(5000, count() + 500)));
  const full = act('完成回放', () => count.set(5000));
  const X = (s) => 49 + 57 * (s % 7),
    Y = (s) => 101 + 57 * floor(s / 7);
  touch((x, y) => {
    const u = floor((x - 20) / 57),
      v = floor((y - 72) / 57),
      j = v * 7 + u;
    if (u >= 0 && u < 7 && walkable(j) && !rewards[j]) focus = j;
  });
  draw(() => {
    single.disabled = more.disabled = full.disabled = count() === log.length;
    const q = seq(35, () => [0, 0, 0, 0]);
    for (let i = 0; i < count(); i++) {
      const [s, a, n] = log[i];
      const target = rewards[n] || (discount() / 100) * max(...q[n]);
      q[s][a] += 0.4 * (target - q[s][a]);
    }
    const best = (s) => (max(...q[s]) > 0 ? q[s].indexOf(max(...q[s])) : -1);
    const route = [start];
    while (!rewards[route.at(-1)]) {
      const s = route.at(-1),
        a = best(s);
      if (a < 0 || route.includes(s + dirs[a])) break;
      route.push(s + dirs[a]);
    }
    head('同样的探索记录', '近处 1 分  ·  远处 5 分');
    for (let i = 0; i < 35; i++) {
      const x = X(i),
        y = Y(i),
        v = max(...q[i]);
      rect(
        x - 26,
        y - 26,
        52,
        52,
        walkable(i) ? 'rgba(55,188,169,' + (0.1 + v * 0.09) + ')' : '#354960',
        7,
        i === focus ? blue : null,
        3
      );
      if (!walkable(i)) line(x - 10, y + 10, x + 10, y - 10, '#567089', 4);
    }
    path(
      route.map((s) => [X(s), Y(s)]),
      gold + '92',
      5
    );
    for (let i = 0; i < 35; i++) {
      const x = X(i),
        y = Y(i),
        a = best(i);
      if (rewards[i]) {
        diamond(x, y, 20, gold);
        txt(rewards[i], x, y, '#592e14', 16);
      } else if (a >= 0) {
        const dx = (X(i + dirs[a]) - x) / 4,
          dy = (Y(i + dirs[a]) - y) / 4;
        arrow(x - dx * 0.6, y - dy * 0.6, x + dx, y + dy, i === start ? gold : green, 3);
      }
      if (i === start) disk(x - 17, y - 17, 4, gold);
    }
    rect(435, 75, 188, 278, '#132c46', 13);
    txt('蓝框内的动作', 529, 105, blue, 17);
    for (let j = 0; j < 4; j++) {
      const y = 148 + j * 42,
        c = best(focus) === j ? gold : muted;
      txt(names[j], 466, y, c, 16);
      txt(valid(focus, j) ? q[focus][j].toFixed(3) : '墙', 590, y, c, 18, 'right');
    }
    txt('每次修正差距的 40%', 529, 325, muted, 14);
    txt('金点是起点  ·  点空格查分', 220, 380, muted, 15);
    const end = rewards[route.at(-1)];
    metrics(
      '起点最高分',
      max(...q[start]).toFixed(3),
      '首步 ' + (names[best(start)] || '还没学会'),
      '沿箭头走',
      end ? end + ' 分糖' : '尚未到达',
      route.length - 1 + ' 步'
    );
    say(
      end === 5
        ? '愿意绕远路。再把未来奖励的权重调低，看看起点何时改选近糖。'
        : end
          ? '近糖到手快，远处奖励每多走一步都会再打一次折。'
          : '增加探索记录，让终点的奖励逐步传回起点。'
    );
  });
});
