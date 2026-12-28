// 250 · 混音台上的取舍
BookLab(250, (lab) => {
  const {
    red,
    blue,
    white,
    muted,
    min,
    floor,
    seq,
    rand,
    txt,
    head,
    bar,
    act,
    mode,
    range,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  let voices = [],
    dropped = 0,
    replaced = 0,
    serial = 0;
  const priority = mode(['先来先播', '按优先级抢占'], 1, init),
    stream = mode(['整段解码', '分包流式'], 1),
    limit = range('最大声道', 2, 12, 6, 1, ' 路', init),
    buffer = range('解码缓冲', 0.5, 5, 2, 0.5, ' 秒');
  function send(high = false) {
    const d = high ? 2 : floor(rand() * 60) + 5,
      volume = high ? 1 : 0.5 + rand() * 0.48;
    const v = {
      name: high ? '警报' : '爆炸',
      score: ((high ? 3 : 1) * volume) / (1 + d / 18),
      d,
      id: ++serial,
      left: high ? 5 : 3 + rand() * 6,
      high,
    };
    if (voices.length < limit()) voices.push(v);
    else {
      const weakest = voices.slice().sort((a, b) => a.score - b.score)[0];
      if (priority() && v.score > weakest.score) {
        voices[voices.indexOf(weakest)] = v;
        replaced++;
      } else dropped++;
    }
  }
  function burst() {
    seq(12, () => send());
  }
  function init() {
    voices = [];
    dropped = replaced = serial = 0;
    burst();
  }
  init();
  act('爆炸群', burst);
  act('加入警报', () => send(true), 'btn-action');
  act('经过一秒', () => (voices = voices.filter((v) => --v.left > 0)));
  touch((x, y) => {
    if (y > 76 && y < 365) {
      const i = floor((y - 76) / (285 / limit()));
      if (voices[i]) voices.splice(i, 1);
    }
  });
  draw(() => {
    head('声道分配 · 静音演示', '点任一声道可释放');
    const h = 285 / limit();
    seq(limit(), (i) => {
      const v = voices[i],
        y = 76 + h * (i + 0.5);
      txt(i + 1, 36, y, muted, 15);
      bar(132, y - 7, 279, 14, v ? min(1, v.score / 2.75) : 0, v?.high ? red : blue);
      if (v) {
        txt(v.name, 88, y, v.high ? red : white, 16);
        txt(v.d + ' m', 458, y, muted, 15);
        txt(v.score.toFixed(2) + ' 分', 563, y, white, 16);
      } else txt('空闲', 88, y, muted, 15);
    });
    txt(
      '替换 ' +
        replaced +
        ' 路　忽略 ' +
        dropped +
        ' 路　警报 ' +
        voices.filter((v) => v.high).length +
        ' 路',
      320,
      381,
      muted,
      16
    );
    metrics(
      '使用声道',
      voices.length + ' / ' + limit(),
      '共触发 ' + serial + ' 次',
      '长音频解码',
      (0.192 * (stream() ? buffer() : 180)).toFixed(2) + ' MB',
      '估算首包 ' + (stream() ? 2 : 8) + ' MB'
    );
    say(
      '首屏资源 2 MB，后续关卡音频压缩文件 6 MB。' +
        (stream()
          ? '后者按需获取，解码时只保留一个缓冲区。'
          : '先下载全部文件，再把整段解码到内存。')
    );
  });
});
