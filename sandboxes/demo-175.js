// 175 · 镜中灯塔
BookLab(175, (lab) => {
  const {
    ctx,
    W,
    H,
    green,
    red,
    gold,
    white,
    dark,
    tau,
    sin,
    cos,
    PI,
    abs,
    hypot,
    max,
    floor,
    seq,
    mod,
    rand,
    rect,
    disk,
    poly,
    line,
    head,
    scene,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let mx = 289,
    my = 218,
    star = [155, 139],
    found = 0;
  const shape = mode(['圆镜', '方镜']),
    size = range('镜面半径', 55, 155, 112, 1, ' px');
  const inside = (x, y) =>
    shape() ? max(abs(x - mx), abs(y - my)) <= size() : hypot(x - mx, y - my) <= size();
  function shift() {
    star = [100 + floor(rand() * 435), 106 + floor(rand() * 152)];
  }
  act('换位置', shift);
  act('对准星星', () => {
    mx = W - star[0];
    my = star[1];
  });
  touch((x, y, first) => {
    if (first && inside(x, y) && hypot(W - x - star[0], y - star[1]) <= 25) {
      found++;
      shift();
      return;
    }
    mx = x;
    my = max(65, y);
  }, true);
  function coast(mirror) {
    scene();
    rect(0, 309, W, 91, mirror ? '#305879' : '#1d4453');
    for (let i = 0; i < 18; i++)
      line(mod(i * 139, 584), 321 + i * 4, mod(i * 139, 584) + 55, 321 + i * 4, '#99d4ee66', 2);
    poly(
      [
        [82, 306],
        [148, 251],
        [212, 273],
        [248, 313],
      ],
      '#233140'
    );
    poly(
      [
        [133, 268],
        [144, 147],
        [171, 147],
        [184, 268],
      ],
      white
    );
    rect(136, 146, 43, 47, red);
    rect(130, 127, 54, 24, mirror ? gold : dark);
    poly(
      [
        [121, 127],
        [157, 99],
        [192, 127],
      ],
      red
    );
    rect(148, 230, 20, 38, dark, 4);
    if (mirror) {
      const [x, y] = star;
      disk(x, y, 30, '#ffce7130');
      poly(
        seq(10, (i) => [
          x + sin((i * PI) / 5) * (i % 2 ? 8 : 21),
          y - cos((i * PI) / 5) * (i % 2 ? 8 : 21),
        ]),
        gold,
        white
      );
    }
  }
  draw(() => {
    coast(false);
    ctx.save();
    ctx.beginPath();
    if (shape()) ctx.rect(mx - size(), my - size(), size() * 2, size() * 2);
    else ctx.arc(mx, my, size(), 0, tau);
    ctx.clip();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    coast(true);
    rect(0, 0, W, H, '#62cafa14');
    ctx.restore();
    if (shape()) rect(mx - size(), my - size(), 2 * size(), 2 * size(), null, 0, green, 5);
    else disk(mx, my, size(), null, green, 5);
    head('镜中寻星', '镜内是左右翻转的另一层');
    let x = W - star[0],
      y = star[1],
      visible = inside(x, y);
    metrics(
      '找到星星',
      found + ' 颗',
      '镜内点击才算数',
      '星星中心',
      visible ? '在镜中' : '镜外',
      shape() ? '方形裁剪' : '圆形裁剪'
    );
    say(
      visible
        ? '看到金星了吗？点中它，星星会换个位置。'
        : '把镜子向' + (x < mx ? '左' : '右') + (y < my ? '上' : '下') + '方移。镜外的星星点不到。'
    );
  });
});
