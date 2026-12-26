(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v193-canvas');
  if (!canvas) return;
  const mess = get('v193-preset-mess'), cozy = get('v193-preset-cozy');
  const rays = get('v193-rays'), add = get('v193-add-plant');
  const grade = get('v193-metric-grade'), mood = get('v193-metric-mood');
  const light = get('v193-metric-light'), space = get('v193-metric-space');
  const box = get('v193-box-grade'), diag = get('v193-diag');
  const ctx = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  ctx.scale(canvas.width / 720, canvas.height / 420);
  canvas.style.touchAction = 'none';

  const W = 9, H = 6, T = 56, door = 3 * W, windows = [1, 5];
  const cells = Array.from({length: W * H}, (_, i) => i);
  const col = i => i % W, row = i => Math.floor(i / W);
  const X = x => 108 + T * x, Y = y => 42 + T * y;
  const types = {
    bed: [2, 3, '🛏️', '原木床', '#8ab8b3'],
    desk: [3, 2, '💻', '书桌', '#e6ae72'],
    closet: [2, 3, '🚪', '高大衣柜', '#aa6743'],
    plant: [1, 1, '🪴', '龟背竹绿植', '#638e63'],
    server: [1, 1, '🖥️', '轰鸣机箱', '#405164'],
    crate: [1, 1, '📦', '杂物箱', '#ae7952']
  };
  let items, grid, bed, desk, closet, server, beams, paths, rank;
  let drag = null, overlay = true, frame, celebration = 0;
  function place(kind, x, y) {
    const [w, h, icon, name, color] = types[kind];
    const item = {kind, x, y, w, h, icon, name, color};
    items.push(item);
    for (const i of footprint(item)) grid[i] = item;
    return item;
  }
  function footprint(p, x = p.x, y = p.y) {
    return cells.filter(i => col(i) >= x && col(i) < x + p.w && row(i) >= y && row(i) < y + p.h);
  }
  function preset(bad) {
    finishDrag();
    grid = cells.map(() => null);
    items = [];
    bed = place('bed', 0, 0);
    desk = place('desk', bad ? 4 : 5, bad ? 0 : 4);
    closet = place('closet', bad ? 5 : 7, bad ? 3 : 0);
    server = place('server', bad ? 2 : 8, bad ? 1 : 5);
    place('plant', bad ? 2 : 6, bad ? 5 : 2);
    place('plant', 3, 0);
    place('plant', 0, 5);
    place('plant', 8, 3);
    if (bad) {
      const gaps = [7, 8, 16, 17, 20, 21, 29, 30, 39, 40];
      for (const i of cells) if (!grid[i] && !gaps.includes(i)) place('crate', col(i), row(i));
    }
    mess.classList.toggle('active-good', bad);
    cozy.classList.toggle('active-good', !bad);
    rank = '';
    evaluate();
  }

  // One BFS tree serves both destinations. Only free interaction tiles count.
  function routes() {
    const parent = new Map(), queue = [];
    if (!grid[door]) {
      parent.set(door, -1);
      queue.push(door);
    }
    for (const i of queue) {
      for (const j of [i + 1, i - 1, i + W, i - W]) {
        if (j < 0 || j >= cells.length || Math.abs(col(j) - col(i)) > 1) continue;
        if (!grid[j] && !parent.has(j)) {
          parent.set(j, i);
          queue.push(j);
        }
      }
    }
    function path(test) {
      let i = queue.find(test);
      const result = [];
      while (i >= 0) {
        result.push(i);
        i = parent.get(i);
      }
      return result.reverse();
    }
    return [
      path(i => Math.abs(col(i) - bed.x - .5) === 1.5 && row(i) >= bed.y && row(i) < bed.y + bed.h),
      path(i => col(i) >= desk.x && col(i) < desk.x + desk.w &&
        (row(i) === desk.y - 1 || row(i) === desk.y + desk.h))
    ];
  }

  function evaluate() {
    const sunny = new Set(), blockers = new Set();
    beams = [];
    for (const start of windows) {
      for (const x of [start, start + 1]) {
        let y = H - 1;
        for (; y >= 0; y--) {
          const p = grid[y * W + x];
          if (!p) continue;
          if (p === closet || p.kind === 'crate') {
            blockers.add(p);
            break;
          }
          sunny.add(p);
        }
        beams.push({x, end: y + 1});
      }
    }
    const exposure = beams.reduce((n, b) => n + H - b.end, 0) / (H * beams.length);
    const plants = items.filter(p => p.kind === 'plant');
    const lit = plants.filter(p => sunny.has(p)).length;
    const distance = Math.min(...footprint(bed).map(i => Math.hypot(col(i) - server.x, row(i) - server.y)));
    const noisy = distance <= 2.5;
    paths = routes();
    const blocked = paths.filter(p => !p.length).length;
    const open = grid.filter(p => !p).length / cells.length;
    const deviation = Math.max(0, Math.abs(open - .5) - .08);
    const breathing = open < .2 ? -40 : 25 * Math.max(0, 1 - (deviation / .22) ** 2);
    const wood = closet.y === 0 && !blockers.has(closet);
    const daylight = exposure * 15 + (sunny.has(desk) ? 10 : 0);
    const decor = (wood ? 10 : 4) + Math.min(5, plants.length * 1.25) + Math.min(5, lit * 5);
    const score = Math.max(0, Math.round(daylight + decor + breathing + 30 - blocked * 20 - (noisy ? 25 : 0)));
    const next = score >= 92 ? 'S' : score >= 80 ? 'A' : score >= 60 ? 'B' : 'C';
    if (next === 'S' && rank !== 'S') celebration = performance.now();
    rank = next;
    grade.textContent = (rank === 'S' ? '✨ ' : '') + rank + ' 级 (' + score + '分)';
    mood.textContent = '住客心情加成：' + ({S: '+35% 灵感', A: '+20% 舒心', B: '+5% 平静', C: '−20% 烦躁'})[rank];
    box.classList.toggle('good', score >= 80);
    box.classList.toggle('bad', score < 60);
    light.textContent = '采光 ' + Math.round(exposure * 100) + '%';
    space.textContent = '留白率 ' + Math.round(open * 100) + '%（' +
      (!deviation ? '黄金呼吸区' : open > .5 ? '偏空' : '过挤') + '）';
    const lines = [];
    if (blockers.has(closet)) lines.push('⚠️ 衣柜遮挡窗户阳光');
    if ([...blockers].some(p => p.kind === 'crate')) lines.push('⚠️ 杂物箱挡住南窗光线');
    lines.push(sunny.has(desk) ? '✅ 书桌 +向阳增益' : '⚠️ 把书桌移到阳光下');
    lines.push(lit ? '✅ ' + lit + ' 盆绿植 +向阳增益' : '⚠️ 绿植缺少直射光');
    lines.push(noisy ? '⚠️ 床边机箱太吵，睡眠 −25 分' : '✅ 机箱远离床铺，睡眠安静');
    paths.forEach((p, i) => lines.push((p.length ? '✅ ' : '⚠️ ') + '门口 → ' +
      (i ? '桌前' : '床侧') + (p.length ? ' 畅通' : ' 堵塞，−20 分')));
    lines.push(wood ? '✅ 原木套装协调，衣柜靠北墙' : '⚠️ 原木衣柜宜靠北墙并避开光束');
    lines.push(!deviation ? '✅ 留白舒适' : open < .2 ? '⚠️ 已成仓库，留白项 −40 分' :
      open < .5 ? '⚠️ 过于拥挤，减少摆件' : '⚠️ 房间偏空，可以添绿植');
    diag.style.whiteSpace = 'pre-line';
    diag.textContent = lines.join('\n');
    add.disabled = !grid.includes(null);
  }

  function rect(x, y, w, h, fill, r = 0) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function label(str, x, y, size, color = '#fff3d8') {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function furniture(p) {
    const x = X(p.x) + 4, y = Y(p.y) + 3, w = T * p.w - 8, h = T * p.h - 10;
    rect(x, y + 5, w, h, '#573528', 8);
    rect(x, y, w, h, p.color, 8);
    rect(x + 4, y + 2, w - 8, 3, '#ffffff55', 2);
    if (p === bed) {
      rect(x + 5, y + 6, w - 10, 43, '#e1ccac', 8);
      for (const dx of [9, 54]) rect(x + dx, y + 10, 40, 29, '#fff3db', 7);
      rect(x, y + 45, w, 13, '#cbe4d7', 4);
    } else if (p === closet) {
      for (const dx of [6, 54]) rect(x + dx, y + 7, 44, h - 14, '#c48758', 4);
      for (const dx of [40, 58]) rect(x + dx, y + 65, 6, 17, '#ffe396', 3);
    } else if (p === desk) {
      rect(x + 12, y + 12, 45, 57, '#ffe6ba', 4);
      label('☕', x + w - 26, y + 28, 22);
    } else if (p === server) {
      rect(x + 7, y + 39, 34, 3, '#ff8066', 1);
    }
    label(p.icon, x + w / 2, y + (p === closet ? 38 : p === desk ? 36 : h / 2), p.w > 1 ? 34 : 28);
    if (p.w > 1) {
      rect(x + w / 2 - 42, y + h - 30, 84, 23, '#263442d9', 9);
      label(p.name, x + w / 2, y + h - 18, 13);
    }
  }
  function draw(t) {
    rect(0, 0, 720, 420, '#1c2935');
    rect(98, 32, 524, 356, '#784e39', 10);
    rect(102, 36, 516, 348, '#f3c795', 6);
    for (const i of cells) {
      const x = X(col(i)), y = Y(row(i));
      for (let j = 0; j < 3; j++) {
        const top = y + j * T / 3;
        rect(x, top, T, 19, ['#bc8258', '#c99061', '#d59c6b', '#ce9463'][(i * 7 + j) % 4]);
        rect(x + 5 + i * j % 12, top + 7, 24 + i % 10, 1, '#88512c40');
      }
      rect(x, y, T, 1, '#653b2944');
      rect(x, y, 1, T, '#653b2944');
    }
    rect(94, Y(3), 14, T, '#73cfac', 3);
    label('入口 →', 54, Y(3.5), 15, '#9af2cd');
    for (const x of windows) {
      rect(X(x), 375, 112, 13, '#fff3b4', 3);
      rect(X(x) + 54, 375, 4, 13, '#9f7257');
      label('☀ 南窗', X(x + 1), 403, 13, '#ffda83');
    }
    label('北  ·  原木小屋', 360, 17, 14);
    label('🖥️', 669, 116, 26);
    label('噪音源', 669, 146, 13, '#ffa091');
    label('半径 2.5 格', 669, 167, 12);
    label('🪴', 669, 243, 26);
    label('龟背竹', 669, 273, 13, '#aee6bb');
    label(drag ? drag.p.name : '按住拖动', 53, 112, 13);
    label(drag && !drag.valid ? '此处放不下' : '自动吸附', 53, 135, 12, '#ffd897');
    for (const p of items) furniture(p);
    ctx.save();
    ctx.beginPath();
    ctx.rect(X(0), Y(0), W * T, H * T);
    ctx.clip();
    if (overlay) {
      const gold = ctx.createLinearGradient(0, Y(H), 0, Y(0));
      gold.addColorStop(0, '#fff29b88');
      gold.addColorStop(1, '#ffde671a');
      for (const b of beams) {
        rect(X(b.x), Y(b.end), T, T * (H - b.end), gold);
        rect(X(b.x) + 8, Y(b.end), 3, T * (H - b.end), '#fff8bb66');
      }
      for (let i = 0; i < 4; i++) {
        const phase = i === 3 ? 1 : (i + t / 900 % 1) / 3;
        ctx.beginPath();
        ctx.arc(X(server.x + .5), Y(server.y + .5), 2.5 * T * phase, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,65,55,' + (1 - phase * .65) + ')';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.shadowColor = '#24fc94';
    ctx.shadowBlur = 9;
    for (const path of paths) path.forEach((i, j) => {
      const x = X(col(i) + .5), y = Y(row(i) + .5);
      const color = Math.floor(t / 240) % path.length === j ? '#fffed1' : '#66ffaf';
      rect(x - 9, y - 10, 7, 13, color, 4);
      rect(x + 2, y - 3, 7, 13, color, 4);
    });
    ctx.shadowColor = '#ffc134';
    const age = (t - celebration) / 1000;
    if (rank === 'S' && age < 2.4) {
      for (let i = 0; i < 32; i++) label('✦', X(0) + i * 137 % 504,
        Y(0) + (i * 53 + age * 89) % 336, (2.4 - age) * (5 + i % 7), '#fff49d');
    }
    ctx.restore();
    if (drag) rect(X(drag.x), Y(drag.y), T * drag.p.w, T * drag.p.h,
      drag.valid ? '#a5ffc844' : '#ff443f88', 7);
    frame = requestAnimationFrame(draw);
  }

  function pointer(e) {
    const r = canvas.getBoundingClientRect();
    return {x: (720 * (e.clientX - r.left) / r.width - X(0)) / T,
      y: (420 * (e.clientY - r.top) / r.height - Y(0)) / T};
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const {x, y} = pointer(e);
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const p = grid[Math.floor(y) * W + Math.floor(x)];
    if (!p) return;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    drag = {p, id: e.pointerId, dx: x - p.x, dy: y - p.y, x: p.x, y: p.y, valid: true};
  };
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const pos = pointer(e), {p, dx, dy} = drag;
    const x = drag.x = Math.max(0, Math.min(W - p.w, Math.round(pos.x - dx)));
    const y = drag.y = Math.max(0, Math.min(H - p.h, Math.round(pos.y - dy)));
    const target = footprint(p, x, y);
    drag.valid = target.every(i => !grid[i] || grid[i] === p);
    if (!drag.valid || (x === p.x && y === p.y)) return;
    for (const i of footprint(p)) grid[i] = null;
    p.x = x;
    p.y = y;
    for (const i of target) grid[i] = p;
    evaluate();
  };
  function finishDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag = null;
    canvas.style.cursor = 'grab';
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finishDrag;
  mess.onclick = () => preset(true);
  cozy.onclick = () => preset(false);
  function showRays(value) {
    overlay = value;
    rays.setAttribute('aria-pressed', String(value));
    rays.classList.toggle('active-good', value);
  }
  rays.onclick = () => showRays(!overlay);
  add.onclick = () => {
    const i = cells.find(i => !grid[i] && i !== door && !paths.some(p => p.includes(i))) ??
      cells.find(i => !grid[i]);
    if (i === undefined) return;
    place('plant', col(i), row(i));
    evaluate();
  };
  preset(false);
  showRays(true);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    }).observe(canvas);
  } else frame = requestAnimationFrame(draw);
})();
