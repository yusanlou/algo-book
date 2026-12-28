// 307 · 最后一刀在哪一帧
BookLab(307, (lab) => {
  const {
    head,
    scene,
    hero,
    titan,
    rect,
    bar,
    line,
    disk,
    txt,
    green,
    gold,
    white,
    muted,
    red,
    blue,
    mode,
    range,
    act,
    animate,
    play,
    stop,
    draw,
    metrics,
    say,
    seq,
    ceil,
    max,
    min,
  } = lab;
  let frame = 0,
    live = false;
  function reset() {
    stop();
    live = false;
    frame = 0;
  }
  const damage = range('单击伤害', 10, 60, 33, 1, ' 点', reset),
    hp = range('对手生命', 60, 180, 100, 5, ' 点', reset),
    cd = range('冷却时长', 80, 500, 175, 5, ' ms', reset),
    keep = mode(['每刀清零', '保留余数'], 1, reset);
  function attacks(carry) {
    const k = cd() * 60;
    return seq(ceil(hp() / damage()), (i) => (carry ? ceil((i * k) / 1000) : i * ceil(k / 1000)));
  }
  act(
    '逐刀回放',
    () => {
      frame = 0;
      live = true;
      play();
    },
    'btn-action'
  );
  act('33 ↔ 34', () => damage.set(damage() === 33 ? 34 : 33));
  animate(
    (dt) => {
      frame += dt * 35;
      const last = attacks(keep()).at(-1);
      if (frame >= last) {
        frame = last;
        live = false;
        stop();
      }
    },
    false,
    () => live
  );
  draw(() => {
    const rows = [attacks(0), attacks(1)],
      a = rows[keep()],
      last = a.at(-1),
      end = max(1, rows[0].at(-1)),
      x = (f) => 133 + (457 * f) / end,
      shown = live || frame > 0 ? frame : last,
      hits = a.filter((f) => f <= shown).length,
      left = max(0, hp() - hits * damage());
    scene();
    head('首击立即命中', '60 帧 / 秒  ·  ' + (keep() ? '保留余数' : '每刀清零'));
    rect(14, 59, 612, 148, '#0d203ad9', 15);
    hero(62, 180, green, 1.4);
    titan(570, 179, left ? red : muted, 1, -1);
    txt('剩余生命 ' + left + ' / ' + hp(), 315, 82, white, 17);
    bar(135, 100, 360, 12, left / hp(), red);
    let y = 125;
    for (let i = 0; i < a.length; i++) {
      const u = 135 + (360 * i) / a.length,
        v = 135 + (360 * (i + 1)) / a.length;
      const z = 125 + 61 * min(1, ((i + 1) * damage()) / hp());
      line(u, y, u, z, i < hits ? gold : muted, 3);
      line(u, z, v, z, i < hits ? gold : muted, 3);
      y = z;
    }
    rect(0, 219, 640, 181, '#0c1a2deb');
    rows.forEach((frames, j) => {
      const top = 262 + 75 * j,
        c = j === keep() ? green : muted;
      txt(j ? '保留余数' : '每刀清零', 62, top, c, 17);
      line(x(0), top, 590, top, '#42607d', 3);
      frames.forEach((f, i) => {
        disk(x(f), top, 6, (!live && frame === 0) || f <= shown ? c : '#18324d', c, 2);
        if (frames.length <= 10 || !i || i === frames.length - 1) txt(f, x(f), top + 21, c, 15);
      });
      txt('第 ' + frames.at(-1) + ' 帧', 591, top - 22, c, 15, 'right');
    });
    line(x(shown), 231, x(shown), 358, blue, 1.5, [3, 4]);
    txt('每刀理论间隔 ' + (cd() * 0.06).toFixed(2) + ' 帧', 320, 383, muted, 15);
    metrics(
      '击杀刀数',
      a.length + ' 刀',
      '等待 ' + (a.length - 1) + ' 个间隔',
      '击杀用时',
      (last / 60).toFixed(3) + ' 秒',
      '第 ' + last + ' 帧命中'
    );
    const gap = rows[0].at(-1) - rows[1].at(-1);
    say(
      last === 0
        ? '第一刀就能结束，无需等冷却。'
        : gap
          ? '同样的攻击间隔，保留余数能早 ' + gap + ' 帧打出最后一刀。'
          : '这套数值下，两种计时方式在同一帧结束。'
    );
  });
});
