// 177 · 切片造塔
BookLab(177, (lab) => {
  const {
    ctx,
    canvas,
    W,
    blue,
    tau,
    PI,
    abs,
    hypot,
    floor,
    round,
    seq,
    mod,
    rect,
    txt,
    head,
    grid,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    stop,
    draw,
  } = lab;
  const layers = 32,
    tiles = seq(layers, (z) => {
      const o = document.createElement('canvas');
      o.width = o.height = 23;
      const c = o.getContext('2d');
      for (let i = -11; i <= 11; i++)
        for (let j = -11; j <= 11; j++) {
          const d = hypot(i, j),
            r = z < 3 ? 10 : z < 20 ? 8 - 0.17 * z : z < 22 ? 8 : z < 28 ? 4 : 6 - (z - 28) * 1.5;
          if (d > r) continue;
          c.fillStyle =
            z < 3
              ? '#425778'
              : z === 21 || z === 20
                ? '#183452'
                : z >= 28 || (z < 20 && floor(z / 4) % 2)
                  ? '#e05e57'
                  : z >= 22
                    ? abs(i) % 4 === 3
                      ? '#72563b'
                      : '#ffda6d'
                    : '#e2ebed';
          if (z > 4 && z < 11 && abs(i) < 2 && j > 3) c.fillStyle = '#233a53';
          c.fillRect(i + 11, j + 11, 1, 1);
          if (i + j > 2) {
            c.fillStyle = '#1f2c4345';
            c.fillRect(i + 11, j + 11, 1, 1);
          }
        }
      return o;
    });
  let angle = 0.4;
  const show = mode(['整座灯塔', '单层剖面']),
    offset = range('切片间距', 0, 8, 6, 0.5, ' px'),
    level = range('剖面层号', 1, layers, 23, 1, ' 层');
  animate((dt) => (angle += dt * 0.45));
  touch((x) => {
    stop();
    angle = (x / W) * tau;
  }, true);
  act('展开切片', () => {
    offset.set(8);
    show.set(0);
  });
  function slice(z, x, y, s, sy, a) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    ctx.scale(s, sy);
    ctx.rotate(a);
    ctx.drawImage(tiles[z], -11.5, -11.5);
    ctx.restore();
  }
  draw(() => {
    head('灯塔 · 32 张切片', '拖动画面手动转动');
    grid(16, 66, 367, 315, 35, '#213954');
    if (!show()) {
      for (let i = 0; i < layers; i++) slice(i, 203, 321 - i * offset(), 11, 5.3, angle);
    } else slice(level() - 1, 203, 208, 14, 14, angle);
    rect(409, 95, 205, 205, '#1e3650', 9, '#43647c');
    slice(level() - 1, 511, 197, 9, 9, 0);
    txt('第 ' + level() + ' 层 · 原图', 511, 336, blue, 19);
    metrics(
      '绘制切片',
      show() ? 1 : layers,
      '每张 23 × 23 像素',
      '总高度',
      show() ? 0 : (layers - 1) * offset() + ' px',
      '角度 ' + round((mod(angle, tau) * 180) / PI) + '°'
    );
    say(
      offset() === 0
        ? '所有切片现在重合了，塔身几乎看不见。'
        : '右侧是不旋转的原图。调节层号可以从底座一直看到塔尖。'
    );
  });
});
