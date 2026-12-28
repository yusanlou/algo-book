// 330 · 两个声源独立合成，幅度差和频差可分别验证
BookLab(330, (L) => {
  const {
    txt,
    rect,
    line,
    head,
    range,
    act,
    mode,
    green,
    red,
    white,
    muted,
    gold,
    blue,
    disk,
    metrics,
    say,
    sin,
    tau,
    round,
    clamp,
    silence,
  } = L;
  const rate = 24000,
    f = 920;
  let failure = false;
  const select = mode(['双声', '只听提示', '只听干扰'], 0, silence, '声源');
  const strong = range('干扰声频率', 300, 1680, 960, 10, ' Hz', silence);
  const gap = range('提示声低于干扰', 6, 38, 24, 1, ' dB', silence);
  function test() {
    const data = new Float32Array(2 * rate);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const gate = clamp(Math.min(t - 0.42, 1.58 - t) * 28);
      const fade = clamp(Math.min(t, 2 - t) * 28);
      data[i] =
        0.108 *
        ((select() !== 1 ? sin(tau * t * strong()) * fade : 0) +
          (select() !== 2 ? sin(tau * t * f) * 10 ** (-gap() / 20) * gate : 0));
    }
    failure = !L.preview(data, rate);
  }
  act('试听 2 秒', test, 'btn-action');
  act('停声', silence);
  act('拉开频率', () => strong.set(1480));
  L.touch((x, y) => strong.set(300 + 1380 * clamp((x - 70) / 512)), true);
  L.draw(() => {
    head(
      '能听到中途加入的提示声吗？',
      L.listening() ? '试听中 · 低音量开始' : '拖动频谱改变干扰频率'
    );
    const sx = (a) => 70 + ((a - 300) / 1380) * 512;
    const py = (db) => 103 + db * 4.3;
    for (let d = 0; d <= 40; d += 10) {
      line(70, py(d), 582, py(d), '#39506a', 1, [5, 5]);
      txt(-d + '', 47, py(d), muted, 14);
    }
    for (let h = 300; h <= 1600; h += 250) txt(h, sx(h), 303, muted, 14);
    txt('Hz', 599, 303, muted, 15);
    txt('相对电平 dB', 29, 73, muted, 15, 'left');
    const spike = (h, d, c) => {
      line(sx(h), 282, sx(h), py(d), c, 5);
      disk(sx(h), py(d), 6, c, L.dark, 1);
    };
    if (select() !== 1) spike(strong(), 0, gold);
    if (select() !== 2) spike(f, gap(), green);
    txt('提示 920 Hz', 220, 73, green, 16);
    txt('干扰 ' + strong() + ' Hz', 466, 73, gold, 16);
    for (let i = 0; i < 2; i++) {
      const y = 337 + i * 32;
      txt(i ? '提示' : '干扰', 65, y, white, 16);
      rect(110, y - 6, 470, 12, '#283b50', 5);
      if (select() !== i + 1) rect(110 + i * 99, y - 6, 470 - i * 198, 12, i ? green : gold, 5);
    }
    metrics(
      '频差',
      Math.abs(f - strong()) + ' Hz',
      '侧向拖动试试',
      '提示电平',
      '−' + gap() + ' dB',
      '相对干扰声'
    );
    say(
      failure
        ? '当前环境无法播放，请检查浏览器声音权限。'
        : strong() === f
          ? '两音同频，声音叠在一起。图上画的是各自输入的电平。'
          : '先调低设备音量，再点试听。上方画两路输入，下方画各自出现的时段。切换声源后请重新试听。'
    );
  });
});
