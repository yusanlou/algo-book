(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v191-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const box = get('v191-box-rev'), revenue = get('v191-metric-rev');
  const multiplier = get('v191-metric-mult'), combos = get('v191-metric-combos');
  const bad = get('v191-metric-bad'), log = get('v191-log');
  const tools = {
    B: get('v191-tool-bath'), R: get('v191-tool-ramen'), S: get('v191-tool-sakura'),
    A: get('v191-tool-arcade'), W: get('v191-tool-wc'), '.': get('v191-tool-erase')
  };
  const names = { B: '露天温泉', R: '豚骨拉面', S: '樱花灯庭', A: '街机游艺', W: '公共厕所', '.': '拆除' };
  const prices = { B: 150, R: 120, S: 0, A: 90, W: 0, '.': 0 };
  const pairs = {
    BS: ['花见名汤', 50], BR: ['汤后暖胃', 45],
    AR: ['夜市吃玩', 40], RS: ['樱下夜宵', 30],
    RR: ['拉面抢客', -15], AA: ['街机抢客', -15],
    BW: ['温泉飘臭', -60], RW: ['拉面串味', -60]
  };
  const trio = '✨ 三星专柜：名汤赏樱美食街 ×2.0!';
  const grid = Array(30).fill('.');
  const cells = grid.map((_, i) => ({ x: 75 + i % 6 * 114, y: 75 + Math.floor(i / 6) * 70 }));
  const neighbors = cells.map(a => cells.flatMap((b, i) =>
    a !== b && Math.abs(a.x - b.x) <= 114 && Math.abs(a.y - b.y) <= 70 ? [i] : []));
  const signed = n => (n >= 0 ? '+' : '') + n + '%';
  let active = 'B', hover = -1, rank, routes, edges, stars, triangles = new Set();
  let clock = 0, popup = '', until = 0;

  function evaluate(notice = '') {
    const bonus = grid.map(() => 100), counts = {};
    const previous = triangles;
    triangles = new Set();
    stars = new Set();
    edges = [];
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === '.') continue;
      for (const j of neighbors[i]) {
        if (j <= i) continue; // Each unordered pair and triangle is counted once.
        const key = [grid[i], grid[j]].sort().join('');
        if (!pairs[key]) continue;
        const [, value] = pairs[key];
        bonus[i] += value;
        bonus[j] += value;
        counts[key] = (counts[key] || 0) + 1;
        const a = cells[i], b = cells[j];
        const bend = a.x === b.x ? 36 : 0;
        edges.push({ a, b, value, cx: (a.x + b.x) / 2 + bend, cy: (a.y + b.y) / 2 - (bend ? 0 : 32) });
        for (const k of neighbors[i]) {
          if (k <= j || !neighbors[j].includes(k)) continue;
          if ([grid[i], grid[j], grid[k]].sort().join('') !== 'BRS') continue;
          triangles.add([i, j, k, grid[i], grid[j], grid[k]].join('-'));
          for (const id of [i, j, k]) stars.add(id);
        }
      }
    }
    routes = edges.filter(e => e.value > 0);
    const conflicts = edges.length - routes.length;
    const comfort = grid.includes('W');
    // Overlapping trios double each member only once.
    const base = grid.reduce((sum, type) => sum + prices[type], 0);
    const total = grid.reduce((sum, type, i) =>
      sum + prices[type] * Math.max(0, bonus[i]) / 100 * (stars.has(i) ? 2 : 1), 0);
    const income = Math.round(total * (comfort ? 1.2 : 1));
    rank = comfort && !conflicts && triangles.size >= 3 ? 'S' : triangles.size ? 'A' : routes.length ? 'B' : 'C';
    revenue.textContent = '¥' + income.toLocaleString('zh-CN');
    multiplier.textContent = '相性总加成：' + signed(base ? Math.round(100 * income / base - 100) : 0);
    combos.textContent = (routes.length + triangles.size) + ' 组专柜';
    bad.textContent = '负相性冲突：' + conflicts + ' 处';
    box.classList.toggle('good', !conflicts);
    box.classList.toggle('bad', !!conflicts);
    const lines = [comfort ? '🚻 全馆舒适度 +20%（只计一次）' : '🚻 设公厕可让全馆营收 +20%'];
    if (triangles.size) lines.push('👑 名汤赏樱美食街 ×2.0 · ' + triangles.size + ' 组（每店限一次）');
    for (const [key, [name, amount]] of Object.entries(pairs)) {
      if (counts[key]) lines.push((amount > 0 ? '✨ ' : '💢 ') + name + ' ' + signed(amount) + ' · ' + counts[key] + ' 处');
    }
    if (!triangles.size) lines.push('把温泉、拉面和樱花摆在同一个 2×2 方格的三个角。');
    if (counts.BW || counts.RW) lines.push('公厕和温泉、拉面之间要隔一格，斜角也算相邻哦！');
    log.style.whiteSpace = 'pre-line';
    log.textContent = lines.join('\n');
    const unlocked = [...triangles].some(key => !previous.has(key));
    popup = unlocked ? trio : notice;
    until = clock + (unlocked ? 2.6 : 1.1);
  }

  function select(type) {
    active = type;
    for (const [key, button] of Object.entries(tools)) {
      button.classList.toggle('active-good', key === type);
      button.setAttribute('aria-pressed', String(key === type));
    }
  }
  for (const [key, button] of Object.entries(tools)) button.onclick = () => select(key);
  get('v191-preset-god').onclick = () => {
    grid.splice(0, 30, ...['RBRBSW', 'BSBSSA', 'RBRBRB', 'BSBSBS', 'RBRBRB'].join(''));
    evaluate('🏆 S 级旅馆开张！');
  };
  get('v191-clear').onclick = () => {
    grid.fill('.');
    evaluate('地皮已清空');
  };
  function hit(event) {
    const r = canvas.getBoundingClientRect();
    const col = Math.floor(((event.clientX - r.left) * 720 / r.width - 18) / 114);
    const row = Math.floor(((event.clientY - r.top) * 420 / r.height - 40) / 70);
    return col >= 0 && col < 6 && row >= 0 && row < 5 ? row * 6 + col : -1;
  }
  canvas.onpointermove = event => { hover = hit(event); };
  canvas.onpointerleave = () => { hover = -1; };
  canvas.onclick = event => {
    const i = hit(event);
    if (i < 0 || grid[i] === active) return;
    grid[i] = active;
    evaluate(active === '.' ? '已拆除' : names[active] + ' · 建成');
  };

  const ink = '#382934', gold = '#ffdc75';
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function label(str, x, y, size, color, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function dot(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Little timber shops, cedar tubs and blossom lanterns.
  function building(type, t) {
    rect(-25, 11, 51, 5, '#583e4166');
    if (type === 'B') {
      rect(-26, -6, 52, 18, '#794636');
      rect(-28, -8, 56, 13, '#ffc481');
      rect(-24, -5, 48, 8, '#42bdbb');
      for (let x = -20; x < 24; x += 9) rect(x, 6, 2, 6, '#bf7442');
      for (let j = 0; j < 3; j++) {
        const p = (t * .65 + j / 3) % 1;
        rect(j * 14 - 19, -3, 8, 2, '#befaf0');
        dot(j * 13 - 13 + Math.sin(7 * p) * 3, -7 - p * 18, 3 + p * 3, 'rgba(255,255,246,' + (.9 - p * .9) + ')');
      }
    } else if (type === 'S') {
      rect(-8, -10, 7, 24, '#804637');
      for (const [x, y] of [[-18,-9],[5,-10],[-7,-19],[-6,-6]]) {
        rect(x - 9, y - 6, 19, 16, '#c45377');
        rect(x - 11, y - 7, 22, 13, '#ff99b0');
        rect(x - 6, y - 9, 10, 5, '#ffdad2');
      }
      rect(18, -4, 4, 18, ink);
      rect(13, -9, 14, 11, '#fff1a0');
      rect(11, -12, 18, 4, ink);
      rect(-25 + 6 * Math.sin(t * 3), -6 + (t * 12) % 22, 4, 3, '#fff0ed');
    } else {
      const color = { R: '#b54036', A: '#62479d', W: '#396480' }[type];
      rect(-22, -13, 44, 27, '#724239');
      rect(-19, -10, 38, 22, '#ffd994');
      rect(-24, -22, 48, 9, ink);
      rect(-28, -16, 56, 6, ink);
      rect(-24, -19, 48, 5, color);
      rect(-14, -10, 28, 23, color);
      label({ R: '麺', A: '★', W: 'WC' }[type], 0, 1, 14, '#fff5cc');
      for (const x of [-23, 17]) rect(x, -7, 6, 11, type === 'A' && Math.sin(t * 5) > 0 ? '#7cfff5' : '#ff8954');
    }
  }

  function arc({ a, b, cx, cy, value }, index) {
    const stink = value === -60, good = value > 0;
    const color = good ? '#ffe779' : stink ? '#ac65ee' : '#f47857';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(cx, cy, b.x, b.y);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 7;
    ctx.lineWidth = good ? 2 : 4;
    ctx.stroke();
    ctx.shadowBlur = 0;
    const p = (clock * .56 + index * .381) % 1, q = 1 - p;
    const x = q*q*a.x + 2*p*q*cx + p*p*b.x, y = q*q*a.y + 2*p*q*cy + p*p*b.y;
    if (stink) {
      for (let j = -1; j <= 1; j++) dot(x + j * 7, y - Math.cos(j + clock * 5) * 4, 7, '#9140b5bc');
    } else if (good) {
      rect(x - 4, y, 10, 2, '#fffbe2');
      rect(x, y - 4, 2, 10, '#fffbe2');
    }
    if (!good) label(value + '%', (a.x + 2*cx + b.x)/4, (a.y + 2*cy + b.y)/4, 12, ink);
  }

  function guest(index) {
    const step = clock * .38 + index * 1.73;
    const { a, b } = routes[Math.floor(index * routes.length / Math.min(7, routes.length))];
    const phase = step % 1, p = 1 - Math.abs(step % 2 - 1);
    const x = a.x + (b.x - a.x) * p + 32, y = a.y + (b.y - a.y) * p + 10;
    const foot = Math.floor(clock * 8) % 2;
    rect(x - 6, y, 14, 3, '#42273355');
    rect(x - 4, y - 3, 3, 4 + foot, ink);
    rect(x + 2, y - 3, 3, 5 - foot, ink);
    rect(x - 5, y - 11, 11, 9, ['#297582','#df5e57','#6957ae'][index % 3]);
    rect(x - 5, y - 6, 11, 2, gold);
    rect(x - 6, y - 21 + foot, 13, 10, ink);
    rect(x - 4, y - 17 + foot, 10, 7, '#ffcd9a');
    rect(x - 2, y - 15 + foot, 2, 2, ink);
    rect(x + 3, y - 15 + foot, 2, 2, ink);
    rect(x - 4, y - 23 + foot, 9, 4, '#fffaee');
    if (phase > .68) {
      const top = y - 32 - (phase - .68) * 61;
      dot(x, top, 9, '#ba6c26');
      dot(x, top - 1, 8, gold);
      label('¥', x, top, 12, ink);
    }
  }

  function draw() {
    rect(0, 0, 720, 420, '#34303b');
    label('♨  花见汤宿', 20, 20, 19, gold, 'left');
    label('建造中  ·  ' + names[active], 360, 20, 14, '#ffe8cd');
    label('旅馆评级  ' + rank, 697, 20, 16, gold, 'right');
    rect(13, 35, 694, 360, '#9b6749');
    cells.forEach(({ x, y }, i) => {
      rect(x - 56, y - 34, 112, 68, i === hover ? '#fff1ba' : (i + Math.floor(i/6)) % 2 ? '#dec28c' : '#ebd19c');
      for (let j = -29; j < 33; j += 4) rect(x - 53, y + j, 106, 1, '#89683f20');
      for (const dx of [-54, 51]) rect(x + dx, y - 33, 3, 66, '#70836a');
      if (grid[i] === '.') label(i === hover && active !== '.' ? names[active] : '＋', x, y, 16, '#977547');
    });
    edges.forEach(arc);
    cells.forEach(({ x, y }, i) => {
      if (grid[i] === '.') return;
      ctx.save();
      ctx.translate(x, y);
      if (stars.has(i)) {
        const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 40);
        glow.addColorStop(0, '#ffed54');
        glow.addColorStop(1, '#ffce2800');
        dot(0, 0, 40, glow);
        label('👑', -38, -21 + Math.sin(clock * 3), 16, gold);
      }
      building(grid[i], clock + i);
      rect(-30, 16, 60, 16, ink);
      label(names[grid[i]], 0, 24, 12, stars.has(i) ? gold : '#fff4de');
      ctx.restore();
    });
    for (let i = 0; i < Math.min(7, routes.length); i++) guest(i);
    label('S 级条件   ·   3 组三星专柜   /   设有公厕   /   零冲突', 360, 407, 13, '#f9dfb6');
    if (popup && clock < until) {
      const y = 81 + (until - clock) * 13;
      rect(178, y - 21, 364, 42, gold);
      rect(181, y - 18, 358, 36, ink);
      label(popup, 360, y, 18, gold);
    }
  }

  let frame, last;
  function tick(now) {
    clock += last == null ? 0 : Math.min(.1, (now - last) / 1000);
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    draw();
  }
  select('B');
  evaluate();
  resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = null;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
