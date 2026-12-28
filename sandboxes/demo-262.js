// 262 · 守卫的下一招
BookLab(262, (lab) => {
  const {
    red,
    white,
    muted,
    dark,
    colors,
    sin,
    cos,
    max,
    round,
    seq,
    sum,
    mod,
    rect,
    path,
    line,
    arrow,
    txt,
    head,
    bar,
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
    draw,
  } = lab;
  const names = ['横斩', '冲刺', '落锤', '光束', '收招'],
    cd = [1, 2, 2, 3],
    base = [4, 7, 3, 2];
  let turns, age, wait, rest, repeats, seed, used;
  const strategy = mode(['纯加权随机', '冷却与收招'], 1, init),
    dash = range('冲刺基础权重', 1, 30, 11, 1, '', init),
    hunger = range('每轮未出加权', 0, 5, 2, 0.5, '', init);
  function init() {
    turns = [];
    age = [0, 0, 0, 0];
    wait = age.slice();
    rest = false;
    repeats = used = 0;
    seed = 0.371;
  }
  init();
  function weights() {
    const w = base.map((v, i) => (i === 1 ? dash() : v));
    if (!strategy()) return [...w, 0];
    if (rest) return [0, 0, 0, 0, 1];
    return [...w.map((v, i) => (wait[i] ? 0 : v + hunger() * age[i])), 0];
  }
  function choose() {
    const w = weights();
    seed = mod(seed * 173 + 0.37891, 1);
    let t = seed * sum(w);
    let k = w.findIndex((v) => (t -= v) < 0);
    if (k < 0) k = 4;
    if (turns.at(-1) === k && k !== 4) repeats++;
    turns.push(k);
    if (k === 4) used++;
    wait = wait.map((n, i) => (i === k && strategy() ? cd[i] : max(0, n - 1)));
    age = age.map((d, i) => (i === k ? 0 : d + 1));
    rest = strategy() && (k === 2 || k === 3);
  }
  act('出一招', choose, 'btn-action');
  act('连出十二招', () => seq(12, choose));
  touch(choose);
  draw(() => {
    scene();
    block(0, 250, 640, 150);
    const k = turns.at(-1),
      w = weights(),
      c = colors[k] || red;
    hero(60, 250);
    titan(196, 250, c, k === 4 ? 0.82 : 1.23);
    if (k === 0)
      path(
        seq(24, (i) => [196 - 109 * cos(i * 0.07), 220 - 83 * sin(i * 0.07)]),
        c,
        8
      );
    if (k === 1) arrow(163, 218, 86, 218, c, 8);
    if (k === 2) rect(94, 143, 56, 93, c, 7);
    if (k === 3) line(193, 192, 55, 206, c, 7);
    head('第 ' + turns.length + ' 拍　' + (names[k] || '待出招'), '下一拍的权重分布');
    rect(285, 61, 341, 182, '#102036e8', 9);
    w.forEach((v, i) => {
      const y = 84 + i * 34;
      txt(names[i], 325, y, colors[i], 16);
      bar(367, y - 6, 141, 12, v / max(1, sum(w)), colors[i]);
      txt(wait[i] ? '冷却 ' + wait[i] : round((100 * v) / max(1, sum(w))) + '%', 568, y, white, 15);
    });
    txt('最近十二拍', 28, 280, muted, 16, 'left');
    turns.slice(-12).forEach((v, i) => {
      const x = 47 + 49 * i;
      rect(x - 20, 304, 41, 55, colors[v], 6);
      txt(names[v], x, 332, dark, 16);
    });
    if (!turns.length) txt('点画面出招', 320, 330, white, 21);
    metrics(
      '连续同招',
      repeats + ' 次',
      '已演示 ' + turns.length + ' 拍',
      '收招空档',
      used + ' 拍',
      '大招为落锤与光束'
    );
    say(
      rest
        ? '重招刚结束，下一拍固定收招。'
        : strategy()
          ? '冷却中的招式本轮不会抽中，越久没出的可用招式权重越高。'
          : '只按基础权重抽取，没有冷却和强制空档。'
    );
  });
});
