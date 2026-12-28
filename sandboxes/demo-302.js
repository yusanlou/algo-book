// 302 · 谁来值哪一班
BookLab(302, (lab) => {
  const {
    seq,
    head,
    draw,
    touch,
    act,
    rect,
    txt,
    disk,
    line,
    metrics,
    say,
    green,
    gold,
    muted,
    white,
    dark,
    blue,
    red,
  } = lab;
  const rows = [
      [0, 3],
      [0, 4],
      [1, 3],
      [1, 4],
      [1, 5],
      [2, 4],
      [2, 5],
    ],
    cols = ['甲', '乙', '丙', '早', '中', '晚'];
  let chosen = [],
    note = '';
  const name = (i) => rows[i].map((c) => cols[c]).join(' · ');
  function state(ids) {
    const used = ids.flatMap((i) => rows[i]),
      open = seq(6).filter((c) => !used.includes(c));
    const allowed = seq(rows.length).filter((i) => rows[i].every((c) => open.includes(c)));
    const by = (c) => allowed.filter((i) => rows[i].includes(c));
    const col = open.sort((a, b) => by(a).length - by(b).length)[0];
    return { conflict: new Set(used).size < used.length, open, allowed, col, candidates: by(col) };
  }
  function solve(ids) {
    const s = state(ids);
    if (s.conflict) return 0;
    if (!s.open.length) return 1;
    return lab.sum(s.candidates.map((i) => solve([...ids, i])));
  }
  function pick(i) {
    if (chosen.includes(i)) chosen = chosen.filter((k) => k !== i);
    else chosen.push(i);
    note = '';
  }
  touch((x, y) => {
    if (x > 445 || x < 18 || y < 108) return;
    const i = Math.floor((y - 108) / 36);
    if (i < rows.length) pick(i);
  });
  act(
    '试下一行',
    () => {
      const s = state(chosen);
      if (s.conflict || !s.candidates.length) {
        note =
          s.conflict || s.open.length ? '这里无解，请撤回一步换条分支。' : '六个要求都已满足。';
        return;
      }
      pick(s.candidates[0]);
    },
    'btn-action'
  );
  act('撤回一步', () => {
    chosen.pop();
    note = '';
  });
  act('清空选择', () => {
    chosen = [];
    note = '';
  });
  draw(() => {
    const s = state(chosen),
      count = solve(chosen);
    head('点一行锁定，再点一次取消', '每人一次  ·  每班一人');
    const x = (c) => 131 + c * 55,
      y = (i) => 126 + 36 * i;
    if (s.col != null && !s.conflict) rect(x(s.col) - 24, 64, 48, 298, '#ffce7112', 7, gold);
    cols.forEach((label, c) => {
      const hits = chosen.filter((i) => rows[i].includes(c)).length;
      txt(label, x(c), 86, hits > 1 ? red : hits ? green : c === s.col ? gold : white, 17);
      txt(
        hits ? '✓'.repeat(hits) : s.allowed.filter((i) => rows[i].includes(c)).length + ' 可选',
        x(c),
        378,
        hits > 1 ? red : hits ? green : muted,
        12
      );
    });
    line(268, 73, 268, 356, '#526a85', 1);
    rows.forEach((r, i) => {
      const lock = chosen.includes(i),
        conflict = lock && r.some((c) => chosen.filter((j) => rows[j].includes(c)).length > 1),
        ok = s.allowed.includes(i);
      const c = conflict ? red : lock ? green : ok ? white : '#65768b';
      rect(18, y(i) - 16, 415, 32, lock ? c + '28' : ok ? '#38659744' : '#0a182755', 5);
      txt(name(i), 61, y(i), c, 16);
      cols.forEach((_, j) =>
        disk(x(j), y(i), r.includes(j) ? 7 : 2, r.includes(j) ? c : '#425472')
      );
      if (!lock && !ok) line(28, y(i), 423, y(i), '#67778a', 1);
    });
    rect(455, 67, 166, 312, '#101e32', 10, '#304962');
    txt('剩余排法', 538, 97, muted, 17);
    txt(count + ' 种', 538, 141, count ? green : red, 31);
    line(472, 176, 604, 176, '#324a61');
    txt('已经选中', 538, 200, white, 16);
    if (!chosen.length) txt('尚未选人', 538, 246, muted, 15);
    chosen.forEach((i, j) => txt(name(i), 538, 230 + j * 20, s.conflict ? red : green, 15));
    metrics(
      '可行排班',
      count + ' 种',
      count === 1 ? '唯一解' : count ? '还有多解' : '无解',
      '未满足',
      s.open.length + ' 列',
      s.conflict ? '已有重复' : s.col != null ? '先试「' + cols[s.col] + '」列' : '全部满足'
    );
    say(
      note ||
        (s.conflict
          ? '红色行重复用了同一个人或班次。点灰行也能强行锁定，用来验证冲突。'
          : !count
            ? '有要求已无法满足，撤回一步。'
            : !s.open.length
              ? '这张表中每人、每班都只用了一次。'
              : '选项越少的列越先试。也可以直接点灰行，验证为什么它已被排除。')
    );
  });
});
