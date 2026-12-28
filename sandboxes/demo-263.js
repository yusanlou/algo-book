// 263 · 六个方向的应招
BookLab(263, (lab) => {
  const {
    W,
    green,
    red,
    gold,
    white,
    muted,
    colors,
    sin,
    PI,
    hypot,
    round,
    clamp,
    mix,
    seq,
    rect,
    disk,
    path,
    txt,
    head,
    scene,
    block,
    hero,
    titan,
    act,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  const names = ['后撤斩', '突进', '地波', '挑空', '斜刺', '飞矢'];
  let x = 454,
    y = 298,
    band = 1,
    air = false,
    changes = 0,
    attack = null,
    age = 0,
    wiggle = false,
    phase = 0,
    hits = 0;
  const margin = range('切换缓冲', 0, 42, 18, 1, ' px', classify);
  function classify() {
    const d = x - 92,
      old = band + (air ? 3 : 0),
      w = margin();
    if (band === 0 && d > 150 + w) band = 1;
    if (band === 2 && d < 320 - w) band = 1;
    if (band === 1) band = d < 150 - w ? 0 : d > 320 + w ? 2 : 1;
    if (air && y > 212 + w) air = false;
    else if (!air && y < 212 - w) air = true;
    if (old !== band + (air ? 3 : 0)) changes++;
  }
  classify();
  function strike() {
    attack = { x, y, k: band + (air ? 3 : 0), checked: false };
    age = 0;
    play();
  }
  act('出招', strike, 'btn-action');
  act('边界往返', () => {
    wiggle = !wiggle;
    phase = 0;
    changes = 0;
    if (wiggle) play();
  });
  act('站在头顶', () => {
    wiggle = false;
    x = 133;
    y = 133;
    classify();
  });
  touch((u, v) => {
    wiggle = false;
    x = clamp(u, 113, 616);
    y = clamp(v, 109, 308);
    classify();
  }, true);
  animate(
    (dt) => {
      if (wiggle) {
        phase += dt * 7;
        x = 242 + 14 * sin(phase);
        y = 302;
        classify();
      }
      if (attack) {
        age += dt;
        if (age >= 0.62 && !attack.checked) {
          attack.checked = true;
          attack.hit = hypot(x - attack.x, y - attack.y) < 43;
          if (attack.hit) hits++;
        }
        if (age > 1.34) attack = null;
      }
      if (!wiggle && !attack) stop();
    },
    false,
    () => wiggle || !!attack
  );
  draw(() => {
    scene();
    block(0, 315, W, 90);
    const k = band + (air ? 3 : 0);
    seq(6, (i) => {
      let col = i % 3,
        u = [97, 242, 412][col],
        v = i >= 3 ? 62 : 212,
        w = [145, 170, 214][col];
      rect(
        u,
        v,
        w,
        i >= 3 ? 150 : 100,
        i === k ? '#5ce8ba38' : '#0d193255',
        1,
        i === k ? green : '#7d99ab'
      );
      rect(u + w / 2 - 40, v + 6, 80, 28, '#0d1e35dc', 8);
      txt(names[i], u + w / 2, v + 20, i === k ? green : white, 16);
    });
    for (let a of [242, 412]) rect(a - margin(), 62, 2 * margin(), 250, '#a2d4ff12');
    titan(63, 315, red, 0.93);
    hero(x, y, green, 1.02, -1);
    if (attack) {
      const a = attack;
      disk(a.x, a.y - 15, 43, age < 0.62 ? '#ffce712d' : '#ff788947', age < 0.62 ? gold : red, 3);
      if (age >= 0.62 && age < 0.91) {
        const h = [55, 0, -10, 90, 36, 25][a.k];
        path(
          seq(17, (i) => [
            mix(64, a.x, i / 16),
            mix(270, a.y - 15, i / 16) - h * sin((i * PI) / 16),
          ]),
          colors[a.k],
          8
        );
      }
    }
    head(
      '距离 × 高度',
      attack
        ? attack.checked
          ? attack.hit
            ? '命中'
            : '避开'
          : '锁定 ' + names[attack.k]
        : '拖动旅人换位'
    );
    txt(
      '水平距离 ' +
        round(x - 92) +
        ' px　·　' +
        (air ? '空中' : '地面') +
        '　·　当前选招 ' +
        names[k],
      320,
      359,
      white,
      17
    );
    metrics(
      '切换次数',
      changes + ' 次',
      '当前 ' + ['近', '中', '远'][band] + '距离',
      '应对招式',
      names[k],
      '累计命中 ' + hits + ' 次'
    );
    say(
      attack
        ? '金圈锁定出招时的位置。趁蓄力时把人拖走，试着避开攻击。'
        : '开启边界往返后先把缓冲设为 0，再设为 18 像素，比较切换次数。'
    );
  });
});
