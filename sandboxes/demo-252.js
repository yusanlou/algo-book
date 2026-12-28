// 252 · 蹭到两像素
BookLab(252, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    rect,
    path,
    line,
    txt,
    head,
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
  let t = 0,
    rescue = 0,
    hit = false,
    running = false,
    x,
    y,
    vy,
    done = false,
    trail;
  const type = mode(['头顶蹭角', '脚下差一点'], 0, init),
    fix = mode(['硬碰撞', '允许校正'], 1, init),
    error = range('重叠或高度差', 1, 10, 3, 1, ' px', init),
    margin = range('最大校正距离', 0, 8, 4, 1, ' px', init);
  function init() {
    t = rescue = 0;
    hit = done = running = false;
    x = type() ? 130 : 276 + error();
    y = type() ? 211 + error() : 338;
    vy = type() ? 0 : -640;
    trail = [];
    stop();
  }
  function start() {
    init();
    running = true;
    play();
  }
  init();
  act('试跳', start, 'btn-action');
  touch(start);
  animate(
    (dt) => {
      if (done) {
        stop();
        return;
      }
      running = true;
      const h = dt * 0.56;
      t += h;
      if (!type()) {
        const prev = y;
        vy += 895 * h;
        y += vy * h;
        if (!hit && prev - 44 >= 207 && y - 44 < 207) {
          hit = true;
          if (fix())
            for (let d = 1; d <= margin(); d++) {
              if (x + 14 - d <= 290) {
                rescue = d;
                x -= d;
                break;
              }
            }
          if (!rescue) {
            y = 251;
            vy = 0;
          }
        }
        if (y >= 338) {
          y = 338;
          done = true;
        }
      } else {
        x += 237 * h;
        if (!hit && x + 14 >= 290) {
          hit = true;
          if (fix())
            for (let d = 1; d <= margin(); d++) {
              if (y - d <= 211) {
                rescue = d;
                y -= d;
                break;
              }
            }
          if (!rescue) {
            x = 276;
            done = true;
          }
        }
        if (x >= 433) done = true;
      }
      trail.push([x, y]);
      if (done) {
        stop();
        running = false;
      }
    },
    false,
    () => !done
  );
  draw(() => {
    scene();
    if (type()) {
      block(0, 211 + error(), 290, 190);
      block(290, 211, 350, 190, gold);
    } else {
      block(0, 338, 640, 62);
      block(290, 90, 350, 117, gold);
    }
    path(trail, green, 3);
    hero(x, y, green, 1.03);
    rect(x - 14, y - 44, 28, 44, null, 1, hit && !rescue ? red : green, 2);
    rect(418, 65, 203, 128, dark, 10, muted);
    txt(type() ? '边缘放大 × 4' : '边缘放大 × 6', 518, 87, white, 16);
    if (type()) {
      rect(509, 129, 96, 48, gold);
      rect(442, 108 + error() * 4, 67, 21, blue);
      line(449, 129, 505, 129, white, 1, [4, 3]);
      if (rescue) rect(442, 108, 67, 21, null, 0, green, 3);
    } else {
      rect(510, 110, 95, 28, gold);
      rect(446 + error() * 6, 138, 64, 40, blue);
      if (rescue) rect(446, 138, 64, 40, null, 0, green, 3);
      line(510, 105, 510, 183, white, 1, [3, 4]);
    }
    head(type() ? '跨上台阶' : '起跳穿过墙角', hit ? (rescue ? '修正成功' : '被挡住') : '等待接触');
    metrics(
      '实际校正',
      rescue + ' px',
      type() ? '向上抬脚' : '向左避开',
      '结果',
      hit ? (rescue ? '通过' : '受阻') : '未碰撞',
      '容许 ' + margin() + ' px'
    );
    say(
      hit
        ? rescue
          ? '只移动了刚够避开障碍的距离。'
          : '这次没有找到允许的空位，按原碰撞规则拦下。'
        : '调节参数后按试跳。右上角放大显示碰撞边缘。'
    );
  });
});
