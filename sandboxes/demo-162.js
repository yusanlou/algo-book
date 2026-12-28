// 162 · 镜头外的弓箭手
BookLab(162, (lab) => {
  const {
    red,
    blue,
    gold,
    muted,
    abs,
    clamp,
    mix,
    rect,
    line,
    arrow,
    head,
    bar,
    grid,
    hero,
    titan,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  const foes = [
      [64, 118],
      [115, 300],
      [229, 165],
      [412, 284],
      [519, 95],
      [574, 220],
    ],
    seen = foes.map(() => 0);
  let center = 320,
    shots = [],
    clock = 0,
    rounds = 0,
    out = 0,
    all = 0;
  const mercy = mode(['自由开火', '进镜后瞄准'], 1, () => {
      shots = [];
      out = all = 0;
      seen.fill(0);
    }),
    delay = range('瞄准时间', 0.1, 1.5, 0.6, 0.1, ' 秒'),
    width = range('视野宽度', 170, 500, 300, 10, ' 像素');
  const inside = (x) => abs(x - center) <= width() / 2;
  touch((x) => (center = clamp(x, 50, 590)), true);
  act('镜头转向', () => (center = center >= 320 ? 153 : 488));
  animate((dt) => {
    clock += dt;
    foes.forEach(([x, y], i) => (seen[i] = inside(x) ? seen[i] + dt : 0));
    if (clock >= 1.65) {
      clock = 0;
      rounds++;
      foes.forEach(([x, y], i) => {
        if (mercy() && seen[i] < delay()) return;
        all++;
        if (!inside(x)) out++;
        shots.push({ x, y, u: center, t: 0 });
      });
    }
    shots = shots.filter((s) => (s.t += dt * 1.65) < 1);
  });
  draw(() => {
    head('俯视战场 · 拖动取景框', '红线表示即将发射');
    grid();
    rect(center - width() / 2, 57, width(), 327, '#69c8ff17', 8, blue, 2);
    foes.forEach(([x, y], i) => {
      const ok = !mercy() || seen[i] >= delay();
      if (ok && clock > 1.19) line(x, y, center, 211, red, 2, [5, 5]);
      titan(x, y + 20, ok ? red : muted, 0.55);
      bar(x - 22, y + 27, 44, 6, mercy() ? seen[i] / delay() : 1, ok ? red : gold);
    });
    hero(center, 235);
    shots.forEach((s) =>
      arrow(
        mix(s.x, s.u, s.t - 0.06),
        mix(s.y, 211, s.t - 0.06),
        mix(s.x, s.u, s.t),
        mix(s.y, 211, s.t),
        gold,
        4
      )
    );
    metrics(
      '来自画外',
      out + ' 支',
      '累计射出 ' + all + ' 支',
      '允许开火',
      mercy() ? seen.filter((s) => s >= delay()).length : 6,
      '场上 6 名弓箭手'
    );
    say(
      mercy()
        ? '灰色守卫还不能开火。进镜后，脚下的黄条需要先读满。'
        : '视野外也能射箭。试着把镜头停在一侧，看箭从哪里来。'
    );
  });
});
