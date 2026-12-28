// 249 · 不同远近的影子
BookLab(249, (lab) => {
  const {
    ctx,
    W,
    green,
    red,
    gold,
    purple,
    white,
    tau,
    sin,
    abs,
    round,
    clamp,
    rect,
    disk,
    poly,
    line,
    txt,
    head,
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
  let frame = 0,
    tick = 0,
    sun = 0.65,
    frozen = [sun, sun, sun],
    cost = 0,
    manual = false;
  const cache = mode(['全部重画', '分级缓存'], 1, init),
    contact = mode(['无接触影', '补脚底影'], 1),
    far = range('远景刷新周期', 2, 16, 8, 1, ' 帧', init);
  function init() {
    cost = frame = 0;
    frozen.fill(sun);
  }
  function step() {
    frame++;
    if (!manual) sun = sin(frame * 0.065);
    for (let i = 0; i < 3; i++)
      if (!cache() || frame % [1, 2, far()][i] === 0 || frame === 1) {
        frozen[i] = sun;
        cost++;
      }
  }
  act('推进一帧', () => {
    stop();
    step();
  });
  act('恢复日照运动', () => {
    manual = false;
    play();
  });
  act('立即刷新', () => {
    frozen.fill(sun);
    cost += 3;
  });
  touch((x) => {
    manual = true;
    sun = clamp((x - 320) / 245, -1, 1);
    step();
  }, true);
  animate(
    (dt) => {
      tick += dt;
      if (tick > 0.16) {
        tick = 0;
        step();
      } else return false;
    },
    true,
    null,
    false
  );
  draw(() => {
    head('三层投影 · 第 ' + frame + ' 帧', '虚线为当前光向');
    disk(320 + 245 * sun, 86, 23, gold);
    for (let i = 2; i >= 0; i--) {
      const y = 346 - i * 88,
        x = [261 + 36 * sin(frame * 0.085), 396, 265][i],
        d = [88, 110, 123][i];
      rect(0, y - 18, W, 70, ['#6f927f', '#638690', '#526e83'][i]);
      poly(
        [
          [x - 15, y],
          [x + 14, y],
          [x + 12 - frozen[i] * d, y + 30],
          [x - 18 - frozen[i] * d, y + 30],
        ],
        '#091832a8'
      );
      line(x, y, x - sun * d, y + 30, white, 1.5, [4, 5]);
      if (i) {
        rect(x - 19, y - 53, 38, 53, '#aabacb');
        poly(
          [
            [x - 29, y - 53],
            [x, y - 79],
            [x + 29, y - 53],
          ],
          i === 1 ? red : purple
        );
        rect(x - 5, y - 36, 10, 16, gold);
      } else {
        if (contact()) {
          ctx.beginPath();
          ctx.ellipse(x, y, 28, 7, 0, 0, tau);
          ctx.fillStyle = '#0c182b';
          ctx.fill();
        }
        hero(x, y, green, 1.4);
      }
      txt(['近景', '中景', '远景'][i], 44, y + 6, white, 17);
      txt(
        !cache() ? '每帧' : i === 0 ? '每帧' : '每 ' + [1, 2, far()][i] + ' 帧',
        574,
        y + 6,
        white,
        16
      );
    }
    metrics(
      '重画层次',
      cost + ' 次',
      '全刷新 ' + frame * 3 + ' 次',
      '远景影尖偏移',
      round(abs(frozen[2] - sun) * 123) + ' px',
      '只计横向差距'
    );
    say('大幅拖动太阳后，远影可能暂时指向旧方向。按「立即刷新」让三个层次同时追上。');
  });
});
