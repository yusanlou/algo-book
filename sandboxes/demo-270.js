// 270 · 登上机械巨像
BookLab(270, (lab) => {
  const {
    green,
    red,
    blue,
    gold,
    white,
    muted,
    dark,
    tau,
    sin,
    cos,
    sqrt,
    hypot,
    max,
    clamp,
    mix,
    seq,
    mod,
    rect,
    disk,
    path,
    poly,
    line,
    txt,
    head,
    bar,
    diamond,
    scene,
    block,
    hero,
    titan,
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
  let hp = [60, 60],
    core = 120,
    age = 0,
    t = 0,
    active = 0,
    standing = -1,
    queued = false,
    flash = 0,
    beam = null,
    broken = 0,
    count = 0,
    msg = '等待第一只巨爪落地，绿色顶面可以站立。';
  const tempo = range('动作速度', 0.5, 1.5, 0.85, 0.05, ' 倍'),
    show = mode(['装甲外观', '显示关节']);
  const side = (i) => (i ? 1 : -1),
    clawX = (i) => 320 + side(i) * 188;
  function level(i) {
    if (!hp[i]) return 341;
    if (i !== active) return 188 + 8 * sin(2 * t + i);
    if (age < 0.7) return mix(185, 112, clamp(age / 0.7));
    if (age < 1) return mix(112, 297, ((age - 0.7) / 0.3) ** 2);
    if (age < 3) return 297;
    if (age < 4.25) return mix(297, 173, (age - 3) / 1.25);
    return 173;
  }
  const solid = (i) => !!hp[i] && i === active && age >= 1 && age < 4.65;
  function stepUp() {
    if (!core) return;
    if (!hp.some(Boolean)) {
      msg = '两臂都已断开，核心外壳松动。现在可从地面直接打出双倍伤害。';
      return;
    }
    if (standing >= 0) {
      standing = -1;
      queued = false;
      msg = '已跳回地面。';
      return;
    }
    if (solid(active)) {
      standing = active;
      queued = false;
      msg = '站上巨爪了！趁它抬起攻击核心。';
    } else {
      queued = !queued;
      msg = queued ? '已准备起跳，落地后会自动跳上巨爪。' : '取消等待。';
    }
  }
  const player = () => (standing === -1 ? [289, 351] : [clawX(standing), level(standing)]);
  function fire(i) {
    if (!core) return;
    const [x, y] = player();
    flash = 0.24;
    beam = { x, y: y - 24, i };
    if (i === 2) {
      const d = standing >= 0 || broken === 2 ? 40 : 20;
      core = max(0, core - d);
      msg =
        '核心受到 ' +
        d +
        ' 点伤害。' +
        (d === 40 ? '命中暴露的弱点！' : '踩上巨爪能打出双倍伤害。');
      if (!core) {
        msg = '核心熄灭，机械巨像停止行动。重置后可以换一种拆解顺序。';
        flash = 0;
        stop();
      }
      return;
    }
    if (!hp[i]) {
      msg = '这条手臂已经停用。';
      flash = 0;
      return;
    }
    hp[i] = max(0, hp[i] - 20);
    msg = (i ? '右' : '左') + '臂受到 20 点伤害。';
    if (!hp[i]) {
      broken++;
      if (standing === i) standing = -1;
      if (active === i) {
        active = 1 - i;
        age = 0;
      }
      if (broken === 2) queued = false;
      msg =
        broken === 2
          ? '双臂已停用，地面攻击也能命中弱点。'
          : (i ? '右爪重砸' : '左臂扫射') + '已移除，剩下的手臂会加快动作。';
    }
  }
  act('攻击左臂', () => fire(0));
  act('攻击右臂', () => fire(1));
  act('踩上巨爪', stepUp, 'btn-action');
  act('攻击核心', () => fire(2));
  touch((x, y) => {
    if (x < 211) fire(0);
    else if (x > 429) fire(1);
    else if (y < 262) fire(2);
    else stepUp();
  });
  animate(
    (dt) => {
      if (!core) {
        stop();
        return;
      }
      t += dt;
      flash = max(0, flash - dt);
      age += dt * tempo() * (broken === 1 ? 1.28 : 1);
      if (age >= 4.65 && standing >= 0) {
        standing = -1;
        msg = '巨爪收回，旅人回到地面。';
      }
      if (solid(active) && queued) stepUp();
      if (age >= 5.3) {
        age = 0;
        if (hp[1 - active]) active = 1 - active;
        count++;
      }
    },
    true,
    () => core > 0
  );
  function gear(x, y, r, c, a) {
    poly(
      seq(32, (j) => {
        const v = r * (j % 4 < 2 ? 1 : 0.84);
        return [x + v * cos(a + (j * tau) / 32), y + v * sin(a + (j * tau) / 32)];
      }),
      c,
      dark,
      2
    );
    disk(x, y, r * 0.66, '#18293f', muted, 2);
    disk(x, y, r * 0.25, gold);
  }
  draw(() => {
    scene();
    block(0, 351, 640, 49, muted);
    const bob = core ? 5 * sin(t * 1.6) : 30,
      h = 151 + bob,
      c = core ? red : muted;
    const hand = (i) => [clawX(i), level(i) + 17];
    for (let i = 0; i < 2; i++) {
      const d = side(i),
        sx = 320 + d * 72,
        sy = h + 26,
        [u, v] = hand(i),
        r = hypot(u - sx, v - sy);
      const l = sqrt(max(0, 116 ** 2 - (r * r) / 4)),
        ex = (sx + u) / 2 - (d * (v - sy) * l) / r,
        ey = (sy + v) / 2 + (d * (u - sx) * l) / r;
      if (!hp[i]) {
        gear(sx, sy, 24, muted, 0);
        seq(4, (k) => disk(sx + 9 * sin(t + k), sy - mod(t * 31 + 16 * k, 69), 5 + k, '#a5c4db72'));
        continue;
      }
      const arm = [
        [sx, sy],
        [ex, ey],
        [u, v],
      ];
      path(arm, '#0f1b2c', 36);
      path(arm, '#697f9e', 27);
      path(arm, '#b3c6d7', 8);
      gear(ex, ey, 25, '#91abc0', d * t);
      if (show()) {
        path(arm, gold, 3, [4, 4]);
        for (const a of arm) disk(...a, 6, white);
      }
      const hit = i === active && age > 0.65 && age < 1;
      if (hit) {
        rect(u - 59, v, 118, 351 - v, '#ff78893a');
        line(u - 55, 344, u + 55, 344, red, 4);
      }
      if (i === 0 && i === active && age < 0.65) {
        line(u + 20, v + 20, 312, 345, '#ff788977', age > 0.45 ? 6 : 2, [7, 5]);
      }
      rect(u - 53, v - 17, 106, 36, '#536c8b', 9, solid(i) ? green : hit ? red : '#cfdae6', 4);
      for (let k = -1; k <= 1; k++)
        poly(
          [
            [u + 31 * k - 12, v + 16],
            [u + 31 * k + 11, v + 16],
            [u + 31 * k + 7, v + 34],
          ],
          gold,
          dark,
          2
        );
      if (solid(i)) line(u - 50, v - 17, u + 50, v - 17, green, 6);
    }
    gear(320, h + 49, 85, '#476583', t * 0.45);
    titan(320, h + 62, c, 1.94);
    disk(320, h - 5, 25, dark, c, 4);
    diamond(320, h - 5, 19, core ? gold : muted);
    if (show()) rect(292, h - 34, 56, 57, null, 4, green, 2);
    const [px, py] = player();
    hero(px, py, green, 1, px < 320 ? 1 : -1);
    if (flash && beam) {
      const [u, v] = beam.i === 2 ? [320, h - 5] : hand(beam.i);
      line(beam.x, beam.y, u, v, gold, 3);
      disk(u, v, 15 + flash * 50, '#ffce7144', white, 2);
    }
    for (let i = 0; i < 2; i++) {
      const x = i ? 456 : 28;
      rect(x - 10, 55, 176, 49, '#09182ee8', 10);
      txt((i ? '右臂 ' : '左臂 ') + hp[i], x + 78, 71, white, 15);
      bar(x, 85, 156, 9, hp[i] / 60, hp[i] ? blue : muted);
    }
    head(
      '机械巨像 · 核心 ' + core + ' / 120',
      !core
        ? '战斗结束'
        : broken === 2
          ? '核心暴露'
          : solid(active)
            ? '支撑平台'
            : active
              ? '右爪重砸'
              : '左臂扫射'
    );
    txt(
      !core
        ? '巨像已停机'
        : standing >= 0
          ? '已站上巨爪 · 核心伤害 × 2'
          : queued
            ? '已准备起跳'
            : '地面 · 点击巨爪或核心攻击',
      320,
      377,
      white,
      17
    );
    metrics(
      '剩余核心',
      core + ' / 120',
      '摧毁 ' + broken + ' 条手臂',
      '可用招式',
      2 - broken + ' 种',
      [hp[0] ? '扫射' : '', hp[1] ? '重砸' : ''].filter(Boolean).join(' · ') || '双臂停用'
    );
    say(msg);
  });
});
