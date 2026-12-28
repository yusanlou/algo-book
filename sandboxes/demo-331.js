// 331 · 用同一个包络驱动音量曲线和实际播放的背景声
BookLab(331, (L) => {
  const {
    act,
    mode,
    range,
    metrics,
    say,
    head,
    txt,
    rect,
    line,
    path,
    spark,
    seq,
    clamp,
    sin,
    tau,
    round,
    muted,
    gold,
    blue,
    green,
    white,
    silence,
  } = L;
  const sr = 24000,
    seconds = 3;
  let failed = false,
    cache;
  const style = mode(['直通', '侧链'], 1, changed, '混音方式');
  const depth = range('压低幅度', 3, 24, 15, 1, ' dB', changed);
  const release = range('恢复时间', 50, 1100, 480, 10, ' ms', changed);
  const bursts = range('警报间距', 280, 1000, 620, 20, ' ms', changed);
  function changed() {
    cache = null;
    silence();
  }
  function make() {
    if (cache) return cache;
    let g = 1,
      bass = 0,
      seed = 7331,
      duck = 10 ** (-depth() / 20);
    let data = new Float32Array(seconds * sr),
      gains = [],
      levels = [],
      alerts = [];
    const down = 1 - Math.exp(-3 / (sr * 0.022)),
      up = 1 - Math.exp(-3 / ((sr * release()) / 1000));
    let peak = 0,
      dip = 1;
    for (let i = 0; i < data.length; i++) {
      let t = i / sr,
        phase = t - 0.38;
      let n = Math.floor((phase + 0.000001) / (bursts() / 1000)),
        v = phase - (n * bursts()) / 1000;
      const a = n >= 0 && n < 3 ? clamp(Math.min(v, 0.17 - v) * 90) : 0;
      const target = style() && a > 0.18 ? duck : 1;
      g += (target - g) * (target < g ? down : up);
      dip = Math.min(g, dip);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      bass = 0.92 * bass + 0.08 * (seed / 2147483648 - 1);
      const engine = 0.42 * bass + 0.055 * sin(tau * t * 117);
      data[i] = clamp(Math.min(t, seconds - t) * 30) * (engine * g + 0.06 * a * sin(tau * t * 860));
      peak = Math.max(peak, Math.abs(engine * g));
      if (i % 240 === 239) {
        gains.push(g);
        levels.push(peak);
        alerts.push(a);
        peak = 0;
      }
    }
    cache = { data, gains, levels, alerts, dip };
    return cache;
  }
  act(
    '试听 3 秒',
    () => {
      failed = !L.preview(make().data, sr);
    },
    'btn-action'
  );
  act('停声', silence);
  L.draw(() => {
    const { gains, levels, alerts, dip } = make();
    head('一声警报，让背景退后', L.listening() ? '正在试听' : '同一段引擎声 · 三次警报');
    for (let i = 0; i <= 6; i++) {
      let x = 42 + i * 93;
      line(x, 78, x, 346, '#30465c', 1);
      txt((i / 2).toFixed(1) + 's', x, 370, muted, 15);
    }
    txt('警报', 35, 72, gold, 16, 'left');
    spark(alerts, 42, 91, 558, 42, 0, 1, gold);
    txt('背景音量', 35, 155, green, 16, 'left');
    spark(gains, 42, 178, 558, 70, 0, 1, green, 3);
    txt('实际背景波形峰值', 35, 267, blue, 16, 'left');
    levels.forEach((v, i) => {
      let x = 42 + (i * 558) / 299,
        h = Math.min(v * 170, 35);
      line(x, 311 - h, x, 311 + h, blue, 1.4);
    });
    metrics(
      '最低音量',
      round(dip * 100) + '%',
      '相对原始幅度',
      '末尾音量',
      round(gains[299] * 100) + '%',
      style() ? '恢复至原幅度的比例' : '直通，没有压低'
    );
    say(
      failed
        ? '未能播放音频，仍可比较音量曲线。'
        : '请从较低音量试听。把恢复时间调得比警报间距长，看背景声在下一次警报前能恢复多少。'
    );
  });
});
