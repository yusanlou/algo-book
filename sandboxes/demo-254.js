// 254 · 镜头跟着谁
BookLab(254, (lab) => {
  const {
    W,
    green,
    blue,
    gold,
    white,
    muted,
    floor,
    round,
    clamp,
    rect,
    txt,
    head,
    bar,
    diamond,
    scene,
    block,
    hero,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    play,
    draw,
  } = lab;
  const terrain = [300, 300, 244, 196, 244, 300, 264, 212, 262, 300],
    size = 206;
  let x = 356,
    y = 300,
    vy = 0,
    dir = 1,
    last = 300,
    cx = 66,
    cy = 0,
    walk = true,
    grounded = true,
    lead = 0;
  const style = mode(['直接跟随', '稳定镜头'], 1),
    zone = range('水平死区半宽', 0, 120, 58, 2, ' px'),
    ahead = range('前瞻偏移', 0, 170, 108, 2, ' px');
  const level = (u) => terrain[clamp(floor(u / size), 0, terrain.length - 1)];
  function jump() {
    if (grounded) {
      vy = -475;
      grounded = false;
      play();
    }
  }
  function run(d) {
    dir = d;
    walk = true;
    play();
  }
  act('向左跑', () => run(-1));
  act('向右跑', () => run(1));
  act('原地跳', () => {
    walk = false;
    jump();
  });
  act('跑跳', jump);
  touch((u) => run(u < 320 ? -1 : 1));
  animate((dt) => {
    const nx = clamp(x + dir * dt * (walk ? 167 : 0), 26, size * terrain.length - 26);
    if (walk && grounded && level(x + dir * 61) < y - 2) jump();
    if (level(nx) >= y - 1 || level(nx) === level(x)) x = nx;
    if (x <= 26 || x >= size * terrain.length - 26) dir = -dir;
    vy += 1120 * dt;
    y += vy * dt;
    if (y >= level(x) && vy >= 0) {
      y = level(x);
      vy = 0;
      last = y;
      grounded = true;
    } else grounded = false;
    lead += ((walk ? dir * ahead() : 0) - lead) * dt * 5;
    if (!style()) {
      cx = x - 320;
      cy = y - 280;
    } else {
      const focus = x - 320 + lead;
      cx += (clamp(cx, focus - zone(), focus + zone()) - cx) * dt * 8;
      cy += (last - 280 - cy) * dt * 6;
    }
    cx = clamp(cx, 0, size * terrain.length - W);
  });
  draw(() => {
    scene(cx, cy);
    terrain.forEach((v, i) => {
      const a = i * size - cx;
      block(a, v - cy, size, 330, i % 2 ? blue : green);
      txt('0' + i, a + size * 0.5, v - cy + 31, muted, 16);
      if (i % 2 === 0) diamond(a + size * 0.6, v - cy - 42, 11, gold);
    });
    if (style()) rect(320 - lead - zone(), 81, zone() * 2, 253, '#5ce8ba0c', 6, green, 1.5);
    hero(x - cx, y - cy, green, 1, dir);
    head('横向房间 · ' + (walk ? '自动跑跳' : '原地'), style() ? '绿框为跟随死区' : '镜头直接跟随');
    bar(47, 366, 546, 7, x / (size * terrain.length), gold);
    rect(
      47 + (cx / (size * terrain.length)) * 546,
      356,
      (640 / (size * terrain.length)) * 546,
      26,
      null,
      6,
      white
    );
    metrics(
      '镜头横坐标',
      round(cx) + ' px',
      '前方可见 ' + round(dir > 0 ? W - x + cx : x - cx) + ' px',
      '镜头纵偏移',
      round(cy) + ' px',
      grounded ? '已落地' : '跳跃中'
    );
    say(
      style()
        ? '短跳时竖向参考仍是上一次落脚高度。下方白框表示房间中被看到的范围。'
        : '观察小跳时远山和平台的上下移动幅度。'
    );
  });
});
