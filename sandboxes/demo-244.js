// 244 · 发热与帧率
BookLab(244, (lab) => {
  const {
    green,
    red,
    muted,
    min,
    max,
    round,
    seq,
    line,
    txt,
    head,
    spark,
    act,
    mode,
    range,
    metrics,
    say,
    draw,
  } = lab;
  let elapsed = 180;
  const adaptive = mode(['固定画质', '主动调节'], 1),
    load = range('场景负载', 40, 160, 110, 5, '%'),
    cool = range('相对散热能力', 50, 150, 92, 2, '%'),
    target = range('目标帧率', 30, 120, 60, 15, ' fps');
  function run(auto) {
    let heat = 29,
      quality = 1,
      throttled = false,
      stable = 0;
    return seq(elapsed, () => {
      if (heat >= 44) throttled = true;
      else if (heat <= 40) throttled = false;
      const cost = ((13 * load()) / 100) * quality * (throttled ? 2 : 1);
      const fps = min(target(), 1000 / cost);
      const power = ((cost * fps) / 1000) * (throttled ? 0.54 : 1);
      heat += power * 0.27 - ((heat - 25) * 0.0105 * cool()) / 100;
      if (auto) {
        if (heat > 40 || fps < target() * 0.92) {
          quality = max(0.5, quality - 0.025);
          stable = 0;
        } else if (heat < 37 && ++stable >= 12) {
          quality = min(1, quality + 0.025);
          stable = 0;
        }
      }
      return { heat, fps, quality, throttled };
    });
  }
  act('再跑一分钟', () => (elapsed = min(900, elapsed + 60)));
  act('看十分钟', () => (elapsed = 600));
  act('从第一分钟看', () => (elapsed = 60));
  draw(() => {
    const b = run(false),
      a = adaptive() ? run(true) : b,
      now = a.at(-1);
    head('模拟运行 ' + elapsed / 60 + ' 分钟', '灰色对照 · 彩色当前方案');
    [
      ['机身温度', 'heat', 25, 60, 44, red],
      ['帧率', 'fps', 0, 125, target(), green],
    ].forEach(([name, key, lo, hi, limit, c], j) => {
      const y = 92 + j * 156;
      txt(name, 28, y - 18, muted, 16, 'left');
      txt(limit + (j ? ' fps' : ' °C'), 609, y - 18, c, 16, 'right');
      const v = y + 104 * (1 - (limit - lo) / (hi - lo));
      line(28, v, 610, v, c, 1.5, [5, 5]);
      line(28, y + 104, 610, y + 104, '#375065', 1);
      for (const data of [b, a])
        spark(
          data.map((o) => o[key]),
          28,
          y,
          582,
          104,
          lo,
          hi,
          data === b && a !== b ? muted : c,
          2.5
        );
    });
    txt('0', 31, 373, muted, 14);
    txt(elapsed / 60 + ' 分钟', 575, 373, muted, 14);
    metrics(
      '模拟温度',
      now.heat.toFixed(1) + ' °C',
      '限频 ' + a.filter((o) => o.throttled).length + ' 秒',
      '模拟帧率',
      round(now.fps) + ' fps',
      '画质 ' + round(100 * now.quality) + '%'
    );
    say(
      '假设环境为 25 °C，44 °C 触发降频，40 °C 恢复。' +
        (adaptive()
          ? '提前调节会降低画质，尽量让帧率保持稳定。'
          : '固定画质下，只有达到限频条件才主动降低算力。')
    );
  });
});
