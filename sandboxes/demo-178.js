// 178 · 对焦过河
BookLab(178, (lab) => {
  const {
    ctx,
    green,
    gold,
    white,
    colors,
    min,
    mix,
    seq,
    nearest,
    line,
    txt,
    head,
    diamond,
    scene,
    block,
    hero,
    act,
    mode,
    metrics,
    say,
    touch,
    animate,
    play,
    stop,
    draw,
  } = lab;
  const levels = [0, 2, 1, 0, 2, 0],
    names = ['近景', '中景', '远景'],
    pts = seq(6, (i) => [62 + 103 * i, 309 - 74 * levels[i]]);
  let k = 0,
    x = 62,
    y = 309,
    progress = 0,
    jumping = false,
    miss = 0,
    msg = '目标是最右边的水晶。先对准远景。';
  const focus = mode(names, 0, () => {
    if (!jumping) msg = '现在只有' + names[focus()] + '的石柱可以接住你。';
  });
  function jump() {
    if (jumping || k === 5) return;
    jumping = true;
    progress = 0;
    play();
  }
  act('向前跳', jump, 'btn-action');
  touch((u, v) => {
    const i = nearest(pts, u, v);
    focus.set(levels[i]);
  });
  animate(
    (dt) => {
      if (!jumping) {
        stop();
        return;
      }
      progress += dt * 1.65;
      const t = min(1, progress),
        ok = levels[k + 1] === focus();
      x = mix(pts[k][0], pts[k + 1][0], t);
      y = mix(pts[k][1], pts[k + 1][1], t) - 270 * t * (1 - t) + (ok ? 0 : 220 * t ** 5);
      if (progress >= 1) {
        jumping = false;
        if (ok) {
          k++;
          msg = k === 5 ? '水晶到手！' : '落稳了。下一跳对准' + names[levels[k + 1]] + '。';
        } else {
          miss++;
          msg = '穿过了虚焦的石柱。调整焦点再跳。';
        }
        [x, y] = pts[k];
        stop();
      }
    },
    false,
    () => jumping
  );
  draw(() => {
    scene();
    head('对焦过河', '清晰的石台有碰撞');
    for (let i = 2; i >= 0; i--) {
      let v = 309 - i * 74;
      line(0, v, 640, v, '#8ca3bb', 1, [5, 8]);
      pts.forEach(([u, y], j) => {
        if (levels[j] !== i) return;
        ctx.save();
        if (focus() !== i && k !== j) {
          ctx.globalAlpha = 0.46;
          ctx.filter = 'blur(4px)';
        }
        block(u - 40, y, 80, 400 - y, colors[i]);
        ctx.restore();
        txt(names[i], u, y + 28, white, 16);
      });
    }
    if (k < 5) diamond(577, 277, 15, gold);
    hero(x, y, green, 1);
    metrics(
      '已跨越',
      k + ' / 5',
      '失足 ' + miss + ' 次',
      '焦点',
      names[focus()],
      k === 5 ? '抵达终点' : '下一根在' + names[levels[k + 1]]
    );
    say(msg);
  });
});
