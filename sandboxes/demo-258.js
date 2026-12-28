// 258 · 峡谷钩索
BookLab(258, (lab) => {
  const {
    pill,
    green,
    red,
    blue,
    txt,
    bar,
    rect,
    gold,
    white,
    dark,
    sin,
    cos,
    PI,
    abs,
    min,
    max,
    round,
    atan2,
    clamp,
    disk,
    path,
    line,
    arrow,
    head,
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
    stop,
    draw,
  } = lab;
  const anchor = [330, 88],
    length = range('绳长', 135, 245, 218, 5, ' px', (v) => {
      if (state === '挂钩') sync();
    }),
    friction = range('墙滑限速', 20, 180, 58, 2, ' px/s'),
    lock = range('反拉锁定', 0, 220, 120, 10, ' ms');
  let state, x, y, vx, vy, angle, omega, cd, msg, trail, stamina, climbing;
  function init() {
    state = '贴墙';
    stamina = 100;
    climbing = false;
    x = 86;
    y = 173;
    vx = vy = cd = 0;
    trail = [];
    msg = '从左边的岩壁蹬出去，再挂到上方的钩子。';
    stop();
  }
  function sync() {
    x = anchor[0] + length() * sin(angle);
    y = anchor[1] + length() * cos(angle);
    vx = omega * length() * cos(angle);
    vy = -omega * length() * sin(angle);
  }
  function kick() {
    if (state !== '贴墙' && state !== '谷底') return;
    if (state === '谷底') init();
    climbing = false;
    state = '腾空';
    vx = 235;
    vy = -290;
    cd = lock() / 1000;
    msg = '现在能挂钩了。水平反拉延迟生效。';
    play();
  }
  function latch() {
    if (state === '落地' || state === '谷底' || state === '挂钩') return;
    angle = clamp(atan2(x - anchor[0], y - anchor[1]), -1.3, 1.3);
    omega = (vx * cos(angle) - vy * sin(angle)) / length();
    climbing = false;
    state = '挂钩';
    sync();
    msg = '接近最低点时借力，向右上方摆起时松钩。';
    play();
  }
  function releaseRope() {
    if (state !== '挂钩') return;
    state = '松钩';
    msg = '正在沿松钩时的切线飞出。';
    play();
  }
  function pump() {
    if (state === '挂钩') {
      omega = clamp(omega + (omega < 0 ? -1 : 1) * 0.65 * max(0.08, cos(angle)), -3.85, 3.85);
      sync();
      play();
    }
  }
  init();
  function climb() {
    if (state !== '贴墙') {
      msg = '等到贴墙时再抓住岩壁。';
      return;
    }
    if (!stamina) {
      msg = '体力耗尽，仍然可以蹬墙起跳。';
      return;
    }
    climbing = !climbing;
    msg = climbing ? '正在攀爬。到达岩壁上端后，抓住不放也会消耗体力。' : '已经松手，沿墙下滑。';
    play();
  }
  act('攀爬 / 放手', climb);
  act('墙跳', kick);
  act('挂钩', latch);
  act('借力', pump);
  act('松钩', releaseRope);
  const back = mode(['不反拉', '向左反拉']);
  touch(() =>
    state === '挂钩' ? releaseRope() : state === '贴墙' || state === '谷底' ? kick() : latch()
  );
  animate(
    (dt) => {
      const old = y;
      cd = max(0, cd - dt);
      if (state === '挂钩') {
        omega += (-770 / length()) * sin(angle) * dt;
        omega *= 0.999;
        angle += omega * dt;
        if (abs(angle) > 1.32) {
          angle = clamp(angle, -1.32, 1.32);
          omega *= -0.38;
        }
        sync();
      } else if (state !== '落地' && state !== '谷底') {
        vy += 770 * dt;
        if (state === '贴墙' && climbing) {
          stamina = max(0, stamina - 32 * dt);
          vy = max(-76, (129 - y) / dt);
          if (!stamina) {
            climbing = false;
            msg = '体力耗尽，开始下滑。现在仍可墙跳。';
          }
        } else if (state === '贴墙') vy = min(vy, friction());
        else if (cd <= 0 && back()) vx = max(-225, vx - 810 * dt);
        x += vx * dt;
        y += vy * dt;
        if (x >= 603 && vx > 0) {
          x = 603;
          vx = 0;
        }
        if (y < 95 && vy < 0) {
          y = 95;
          vy = 0;
        }
        if (x < 86) {
          x = 86;
          vx = 0;
          state = '贴墙';
        }
        if (x >= 508 && x < 651 && y >= 258 && old <= 258) {
          state = '落地';
          stamina = 100;
          y = 258;
          x = clamp(x, 510, 620);
          msg = '成功到达右岸！';
          stop();
        }
        if (y > 395) {
          state = '谷底';
          msg = '没踩上平台。按墙跳再来一次。';
          stop();
        }
      }
      trail.push([x, y]);
      if (trail.length > 60) trail.shift();
    },
    false,
    () => state !== '谷底' && state !== '落地'
  );
  draw(() => {
    scene();
    block(0, 82, 72, 318, blue);
    block(508, 258, 132, 143, gold);
    block(618, 69, 22, 190, gold);
    diamond(575, 222, 16, gold);
    disk(...anchor, 12, dark, gold, 4);
    path(trail, '#6adacb88', 2);
    line(
      ...anchor,
      x,
      y - 16,
      state === '挂钩' ? white : '#aec6de88',
      2,
      state === '挂钩' ? [] : [4, 7]
    );
    if (state === '挂钩') arrow(x, y - 16, x + vx * 0.12, y - 16 + vy * 0.12, green, 4);
    if (state === '挂钩' && x <= 508 && vx > 0 && !back()) {
      const t = (508 - x) / vx,
        landing = y + vy * t + 385 * t * t;
      if (landing < 258) pill('现在可松钩', 479, 352, gold, 148);
    }
    hero(x, y);
    rect(89, 56, 195, 34, '#0e203ae8', 8);
    txt('体力', 119, 73, white, 16);
    bar(148, 68, 123, 10, stamina / 100, stamina < 26 ? red : green);
    head('峡谷 · ' + (climbing ? '攀爬' : state), '绿色箭头为切向速度');
    metrics(
      '水平速度',
      round(vx) + ' px/s',
      '竖向 ' + round(vy) + ' px/s',
      '反拉锁定',
      round(cd * 1000) + ' ms',
      state === '挂钩' ? '摆角 ' + round((angle * 180) / PI) + '°' : state
    );
    say(msg);
  });
});
