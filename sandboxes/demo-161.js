// 161 · 最后一滴血
BookLab(161, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    colors,
    min,
    max,
    rect,
    disk,
    line,
    txt,
    head,
    bar,
    hero,
    act,
    mode,
    range,
    metrics,
    say,
    animate,
    play,
    stop,
    draw,
  } = lab;
  let raw = 100,
    hp = 100,
    grace = 0,
    spent = false,
    n = 0,
    msg = '两人各有 100 点生命。试试先点重击。';
  const shield = mode(['仅减伤', '减伤加护盾'], 1),
    threshold = range('减伤起点', 5, 40, 15, 5, '%'),
    factor = range('低血量防御', 1, 4, 3, 0.5, ' 倍'),
    duration = range('无敌时长', 0.1, 2, 0.5, 0.1, ' 秒');
  function hit(d) {
    if (!hp) {
      msg = '两人都已倒下，重置可以重新试。';
      return;
    }
    raw = max(0, raw - d);
    n++;
    if (grace > 0) {
      msg = '护盾还在，本次伤害被挡住。';
      return;
    }
    const full = min(d, max(0, hp - threshold()));
    hp = max(0, hp - full - (d - full) / factor());
    if (hp <= 0 && shield() && !spent) {
      spent = true;
      hp = 1;
      grace = duration();
      play();
      msg = '首次受到致命伤害，护盾保住了最后一点生命。';
    } else
      msg = hp
        ? '本次原始伤害为 ' + d + '，低血量区间只承受 ' + (100 / factor()).toFixed(0) + '%。'
        : '护盾没有再次触发。';
  }
  act('轻击 −10', () => hit(10));
  act('重击 −45', () => hit(45));
  act('必杀 −160', () => hit(160), 'btn-action');
  animate(
    (dt) => {
      grace = max(0, grace - dt);
      if (grace === 0) {
        stop();
        msg = '保护时间结束。继续攻击，可以验证护盾是否会重复触发。';
      }
    },
    false,
    () => grace > 0
  );
  draw(() => {
    head('同步受击', '第 ' + n + ' 次攻击');
    [raw, hp].forEach((v, i) => {
      let y = 126 + i * 132;
      rect(23, y - 51, 594, 103, '#1a3049', 14);
      hero(78, y + 23, v ? colors[i] : muted, 1.2);
      if (i && grace) disk(78, y, 41, '#69c8ff22', blue, 3);
      txt(i ? '残血减伤' : '普通扣血', 128, y - 19, white, 19, 'left');
      txt(v ? v.toFixed(1) + ' / 100' : '倒下', 582, y - 19, v ? green : red, 18, 'right');
      bar(128, y + 5, 454, 21, v / 100, i ? green : red);
      if (i) line(128 + 4.54 * threshold(), y + 1, 128 + 4.54 * threshold(), y + 31, gold, 3);
    });
    txt('保护时间', 80, 351, muted, 17);
    bar(145, 344, 351, 14, grace / duration(), blue);
    txt(grace.toFixed(2) + ' 秒', 557, 351, blue, 17);
    metrics(
      '多保留生命',
      (hp - raw).toFixed(1),
      '相同伤害序列',
      '护盾',
      grace ? '生效中' : spent ? '已消耗' : shield() ? '可触发' : '未开启',
      '每局最多一次'
    );
    say(msg);
  });
});
