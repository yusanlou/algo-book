// 290 · 月牙不该被填满
BookLab(290, (lab) => {
  const {
    act,
    mode,
    draw,
    head,
    poly,
    path,
    disk,
    txt,
    touch,
    dist,
    metrics,
    say,
    sum,
    abs,
    green,
    gold,
    red,
    blue,
    colors,
    white,
  } = lab;
  let P = [
      [438, 77],
      [291, 69],
      [196, 111],
      [147, 204],
      [174, 295],
      [267, 365],
      [429, 356],
      [324, 301],
      [284, 236],
      [292, 161],
      [343, 116],
    ],
    left = [],
    cut = [],
    editing = false,
    msg = '';
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const whole = () => sum(P.map((p, i) => area([0, 0], p, P[(i + 1) % P.length])));
  const tri = (t) => area(...t.map((i) => P[i]));
  function reset() {
    left = lab.seq(P.length);
    cut = [];
    msg = '';
  }
  reset();
  function ear() {
    for (let k = 0; k < left.length; k++) {
      const n = left.length,
        t = [left[(k + n - 1) % n], left[k], left[(k + 1) % n]],
        sign = Math.sign(whole());
      if (sign * tri(t) <= 0) continue;
      const blocked = left.some(
        (i) => !t.includes(i) && t.every((v, j) => sign * tri([v, t[(j + 1) % 3], i]) >= 0)
      );
      if (!blocked) return t;
    }
  }
  const view = mode(['耳切法', '扇形连线']);
  function step() {
    if (editing) return (msg = '先闭合你的轮廓。');
    view.set(0);
    const t = ear();
    if (t) {
      cut.push(t);
      left.splice(left.indexOf(t[1]), 1);
    }
  }
  act('剪下一角', step, 'btn-action');
  act('全部剪完', () => {
    if (editing) return step();
    while (left.length >= 3) {
      const n = left.length;
      step();
      if (n === left.length) break;
    }
  });
  act('重新剪', () => {
    reset();
    view.set(0);
  });
  act('自己画', () => {
    editing = true;
    P = [];
    reset();
    view.set(0);
  });
  act('撤回一点', () => {
    if (editing) {
      P.pop();
      msg = '';
    } else if (cut.length) {
      const n = cut.length - 1;
      reset();
      for (let i = 0; i < n; i++) step();
    }
  });
  act('闭合', () => {
    if (!editing) return;
    const n = P.length;
    if (n < 3 || abs(whole()) < 10) return (msg = '至少画三个不在一条直线上的点。');
    for (let i = 0; i < n; i++) {
      if (abs(tri([i, (i + 1) % n, (i + 2) % n])) < 0.01)
        return (msg = '三个相邻点在同一直线上，请撤回重画。');
      for (let j = i + 2; j < n; j++) {
        const a = i,
          b = i + 1,
          c = j,
          d = (j + 1) % n;
        if (a === d) continue;
        if (tri([a, b, c]) * tri([a, b, d]) <= 0 && tri([c, d, a]) * tri([c, d, b]) <= 0) {
          const overlap = [0, 1].every(
            (k) =>
              Math.max(Math.min(P[a][k], P[b][k]), Math.min(P[c][k], P[d][k])) <=
              Math.min(Math.max(P[a][k], P[b][k]), Math.max(P[c][k], P[d][k]))
          );
          if (overlap) return (msg = '边界相交了。请撤回后改画。');
        }
      }
    }
    editing = false;
    reset();
    view.set(0);
  });
  touch((x, y) => {
    if (editing && y >= 60 && y < 389 && x >= 12 && x <= 628) {
      if (P.length >= 30) return (msg = '最多画 30 个点。');
      if (P.some((p) => dist(p, [x, y]) < 10)) return (msg = '点靠得太近，请换个位置。');
      P.push([x, y]);
      msg = '';
    }
  });
  draw(() => {
    const fan = !editing && view(),
      ts = editing ? [] : fan ? lab.seq(P.length - 2, (i) => [0, i + 1, i + 2]) : cut;
    const over = fan ? (sum(ts.map((t) => abs(tri(t)))) - abs(whole())) / 2 : 0;
    head(
      editing ? '逐点画轮廓，最后点闭合' : fan ? '从金点连向其他顶点' : '逐步取下凸角',
      editing ? P.length + ' 个点' : fan ? '红色面反向翻折' : '金色是下一刀'
    );
    if (!editing) poly(P, '#265064');
    ts.forEach((t, i) =>
      poly(
        t.map((j) => P[j]),
        fan && tri(t) * whole() < 0 ? red + 'af' : colors[i % 8] + '76',
        white,
        1.6
      )
    );
    if (!editing && !fan && left.length >= 3) {
      const t = ear();
      if (t)
        poly(
          t.map((i) => P[i]),
          gold + '91',
          gold,
          3
        );
    }
    if (editing) path(P, blue);
    else poly(P, null, white, 2.5);
    P.forEach((p, i) => disk(...p, i ? 4 : 8, i ? white : gold, lab.dark));
    metrics(
      '三角形',
      ts.length + ' 个',
      editing ? '等待闭合' : '目标 ' + (P.length - 2) + ' 个',
      fan ? '面积多出' : '轮廓面积',
      editing ? '—' : Math.round(fan ? over : abs(whole()) / 2) + ' px²',
      fan ? '各面面积之和减原面积' : '按边界计算'
    );
    say(
      msg ||
        (editing
          ? '依次点击顶点，轮廓不能交叉。'
          : fan
            ? over > 0.01
              ? '凹口被盖住了。多出的面积包括重复计入的部分。'
              : '从该起点连线没有造成额外面积。'
            : left.length < 3
              ? '轮廓已分完，试试扇形连线。'
              : '金角内没有其他顶点，剪下后边界仍然完整。')
    );
  });
});
