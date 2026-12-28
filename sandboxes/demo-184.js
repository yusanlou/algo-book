// 184 · 修复错位画面
BookLab(184, (lab) => {
  const {
    ctx,
    canvas,
    W,
    H,
    green,
    red,
    gold,
    white,
    colors,
    abs,
    floor,
    round,
    clamp,
    seq,
    rand,
    rect,
    poly,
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
    draw,
  } = lab;
  let shifts = [0, 0, 0, 0, 0, 0],
    active = -1,
    px = 0,
    origin = 0;
  const view = mode(['当前画面', '原图对照']),
    amount = range('最大错位', 10, 135, 85, 5, ' px');
  const source = document.createElement('canvas'),
    p = source.getContext('2d');
  source.width = W;
  source.height = H;
  function glitch() {
    shifts = shifts.map((_, i) => round((i % 2 ? -1 : 1) * (0.45 + rand() * 0.55) * amount()));
    view.set(0);
  }
  act('触发故障', glitch, 'btn-action');
  act('修好一条', () => {
    const i = shifts.findIndex(Boolean);
    if (i >= 0) shifts[i] = 0;
    view.set(0);
  });
  act('立即恢复', () => shifts.fill(0));
  touch((x, y, first) => {
    if (first) {
      active = clamp(floor((y - 52) / 56), 0, 5);
      px = x;
      origin = shifts[active];
      view.set(0);
    }
    const u = clamp(round(origin + x - px), -150, 150);
    shifts[active] = abs(u) < 10 ? 0 : u;
  }, true);
  glitch();
  draw(() => {
    scene();
    block(0, 324, 640, 90);
    poly(
      [
        [280, 324],
        [304, 121],
        [344, 121],
        [370, 324],
      ],
      white
    );
    seq(3, (i) => rect(298 - i * 6, 142 + 59 * i, 53 + i * 12, 24, red));
    rect(291, 96, 66, 37, gold);
    poly(
      [
        [284, 99],
        [324, 63],
        [363, 99],
      ],
      red
    );
    hero(226, 324, green, 1.55);
    txt('港 口  07', 320, 358, white, 23);
    p.drawImage(canvas, 0, 0, W, H);
    if (!view())
      shifts.forEach((d, i) => {
        if (!d) return;
        const y = 52 + i * 56;
        for (let j = -1; j <= 1; j++) ctx.drawImage(source, 0, y, W, 56, d + j * W, y, W, 56);
        rect(0, y, 640, 56, colors[i] + '17');
        txt(d > 0 ? '←' : '→', d > 0 ? 601 : 39, y + 28, gold, 27);
      });
    head('画面修复台', '横向拖动条带');
    const left = shifts.filter(Boolean).length;
    metrics('错位条带', left + ' / 6', '容许误差 9 px', '角色坐标', '226, 324', '逻辑位置不变');
    say(
      view()
        ? '正在查看原图，切回当前画面继续修复。'
        : left
          ? '顺着箭头横向拖动，接近正确位置会自动吸附。'
          : '画面已经复原。调大错位幅度，再试一次。'
    );
  });
});
