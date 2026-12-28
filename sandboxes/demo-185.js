// 185 · 一日花园
BookLab(185, (lab) => {
  const {
    ctx,
    W,
    green,
    gold,
    white,
    muted,
    dark,
    colors,
    tau,
    sin,
    cos,
    PI,
    floor,
    round,
    clamp,
    seq,
    mod,
    rect,
    disk,
    line,
    head,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    animate,
    draw,
  } = lab;
  let minutes = 0;
  const local = mode(['跟随本机', '模拟时钟'], 0, (i) => {
    if (i) slider.set(minutes, false);
    sync();
  });
  const slider = range('模拟时间', 0, 23.75, 14, 0.25, ' 时', (v) => {
    local.set(1, false);
    minutes = v;
  });
  function sync() {
    if (!local()) {
      const d = new Date();
      minutes = d.getHours() + d.getMinutes() / 60;
    } else minutes = slider();
  }
  sync();
  act('清晨', () => slider.set(6.5));
  act('午后', () => slider.set(14));
  act('深夜', () => slider.set(23));
  touch((x) => slider.set((x / 640) * 24), true);
  animate(
    () => {
      const prev = minutes;
      sync();
      return minutes !== prev || minutes >= 20 || minutes < 5;
    },
    true,
    null,
    false
  );
  draw((t) => {
    const h = minutes,
      light = clamp((sin((PI * (h - 6)) / 12) + 0.15) * 1.1),
      night = h >= 20 || h < 5;
    const g = ctx.createLinearGradient(0, 50, 0, 330);
    g.addColorStop(0, 'hsl(215,58%,' + (13 + light * 45) + '%)');
    g.addColorStop(1, 'hsl(' + (28 + light * 161) + ',59%,' + (24 + light * 58) + '%)');
    rect(0, 40, 640, 330, g);
    for (let j = 0; j < 40; j++)
      if (light < 0.35)
        disk(mod(j * 173, 640), 72 + mod(j * j * 29, 151), (j % 3) * 0.6 + 0.75, white);
    const phase = mod(h - 6, 12) / 12;
    disk(58 + phase * 525, 232 - 130 * sin(phase * PI), 33, light > 0.15 ? gold : white);
    for (let i = 0; i < 9; i++)
      disk(i * 82, 340 + 39 * sin(i), 99, light > 0.2 ? '#477a65' : '#1a4452');
    rect(0, 309, W, 92, '#12343c');
    for (let i = 0; i < 8; i++) {
      const x = 40 + 80 * i,
        y = 262 + 20 * sin(4 * i);
      line(x, y, x, 338, green, 3);
      const r = night ? 4 : 9 + light * 6;
      seq(6, (k) =>
        disk(x + r * cos((k * tau) / 6), y + r * sin((k * tau) / 6), r * 0.72, colors[i])
      );
      disk(x, y, 6, gold);
    }
    if (night)
      seq(5, (i) => {
        const x = 100 + i * 111 + 29 * sin(2 * t + i),
          y = 167 + 31 * sin(t + i * 4);
        for (let j of [-1, 1]) disk(x + j * (5 + 3 * sin(t * 9)), y, 7, '#f5eed1');
        disk(x, y, 4, dark);
      });
    line(23, 369, 617, 369, muted);
    disk(23 + (h / 24) * 594, 369, 8, gold);
    head(local() ? '模拟时钟' : '本机时间', '夜蛾在晚间出现');
    const n = round(h * 60),
      time = String(floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
    metrics(
      '园中时刻',
      time,
      local() ? '可拖动修改' : '取自本机时钟',
      '夜蛾',
      night ? '出现' : '休息',
      '20:00 至次日 05:00'
    );
    say(
      night ? '现在是夜蛾活动时间，花朵已经收拢。' : '把时间拖过晚上八点，看看花丛上方发生了什么。'
    );
  });
});
