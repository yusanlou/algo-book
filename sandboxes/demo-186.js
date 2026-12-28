// 186 · 钥匙文件
BookLab(186, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    colors,
    floor,
    clamp,
    rect,
    txt,
    head,
    act,
    field,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const files = [
    ['说明.txt', '右侧需要 月光.key，内容是 蓝潮。'],
    ['港口.key', '蓝潮'],
    ['旧钥匙.key', '晚风'],
  ];
  let selected = 0,
    target = null,
    open = false,
    msg = '先读说明，找出应该复制的文件。';
  const name = field('右侧文件的新名字', '月光.key', rename);
  function copy() {
    target = files[selected].slice();
    open = false;
    msg = '已复制 ' + target[0] + '，原件保留在左侧。';
  }
  function rename() {
    if (!target) {
      msg = '请先复制一份文件到保险箱。';
      return;
    }
    const v = name.value.trim();
    if (!v || v.includes('/') || v.length > 16) {
      msg = '文件名要在 1 至 16 个字符内，不能含斜线。';
      return;
    }
    target[0] = v;
    open = false;
    msg = '已在模拟文件夹里改名。试着开锁。';
  }
  function verify() {
    open = !!target && target[0] === '月光.key' && target[1] === '蓝潮';
    msg = open
      ? '锁舌打开了，原来的钥匙依然在左侧。'
      : !target
        ? '保险箱里还没有文件。'
        : target[0] !== '月光.key'
          ? '文件名没有对上，请检查扩展名。'
          : '文件名正确，但里面的内容不对。';
  }
  act('复制到保险箱', copy);
  act('改名', rename);
  act('开锁', verify, 'btn-action');
  touch((x, y) => {
    if (x > 332) {
      verify();
      return;
    }
    selected = clamp(floor((y - 108) / 59), 0, 2);
    msg = '选中 ' + files[selected][0] + '。下方是它的内容。';
  });
  draw(() => {
    head('模拟文件夹', '仅在本页内存中操作');
    for (let i = 0; i < 2; i++) {
      const x = 21 + 311 * i;
      rect(x, 71, 286, 225, '#203550', 10, muted);
      txt(i ? '保险箱 /' : '收件箱 /', x + 17, 95, colors[i], 18, 'left');
    }
    files.forEach(([s], i) => {
      const y = 118 + 56 * i;
      rect(33, y, 261, 48, i === selected ? '#266056' : dark, 7);
      txt(s, 54, y + 24, white, 19, 'left');
    });
    txt(target ? target[0] : '等待复制', 475, 143, white, 19, 'center', 253);
    txt(target ? target[1] : '', 475, 176, muted, 16, 'center', 253);
    rect(452, 214, 46, 47, null, 12, open ? green : gold, 6);
    rect(437, 233, 76, 43, open ? green : gold, 5);
    if (open) rect(490, 209, 18, 24, '#203550');
    txt(open ? '已开' : '锁定', 475, 254, dark, 18);
    rect(21, 313, 597, 63, '#f3ead7', 9);
    txt(files[selected][1], 320, 345, dark, 19, 'center', 560);
    metrics(
      '左侧原件',
      '3 份',
      files[selected][0],
      '保险箱',
      open ? '已开锁' : '未开锁',
      target ? target[0] : '空'
    );
    say(msg);
  });
});
