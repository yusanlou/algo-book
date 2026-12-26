(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v195-canvas');
  if (!canvas) return;
  const buttons = [get('v195-serve-spicy'), get('v195-serve-egg'), get('v195-serve-cilantro')];
  const auto = get('v195-auto-memo'), reset = get('v195-reset'), book = get('v195-notebook');
  const box = get('v195-box-rep'), rating = get('v195-metric-rep'), count = get('v195-metric-vip');
  const growth = get('v195-metric-k'), income = get('v195-metric-tip');
  const autoLabel = auto.textContent, intro = book.textContent.trim();
  const c = canvas.getContext('2d'), scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * scale);
  canvas.height = Math.round(420 * scale);
  c.scale(canvas.width / 720, canvas.height / 420);
  const gold = '#ffca6e', ivory = '#fff1cf', mint = '#67dfb4', red = '#ff776c';
  const ink = '#141d2c', muted = '#97adbf';
  const dishes = ['双倍辣', '溏心蛋', '香菜面'], icons = ['🌶️', '🥚', '🌿'];
  const bowls = [57, 158, 259];
  const town = [
    ['程序员阿伟', '阿伟', '👨🏻‍💻', 0, 2, '又要通宵，来点辣的提神！'],
    ['插画师小葵', '小葵', '👩🏻‍🎨', 1, 0, '想吃一颗会流心的小太阳。'],
    ['巡夜老警长', '老警长', '👮🏻‍♂️', 2, 1, '夜风凉，撒把香菜暖暖胃。'],
    ['毒舌美食家', '美食家', '🧐', 1, 2, '蛋黄多凝一分，我可尝得出。'],
    ['花店阿梨', '阿梨', '👩🏻‍🌾', 2, 0, '今天想闻香菜，不想闻花。'],
    ['消防员大勇', '大勇', '👨🏽‍🚒', 0, 1, '收工！这回让舌头着把火。'],
    ['护士圆圆', '圆圆', '👩🏻‍⚕️', 1, 0, '刚下夜班，清汤卧个蛋吧。'],
    ['船长老周', '老周', '🧔🏽', 0, 2, '海上十天，馋死那口辣了！'],
    ['吉他手阿哲', '阿哲', '👨🏻‍🎤', 2, 1, '香菜多到盖住面才够摇滚！'],
    ['邮差小满', '小满', '🧑🏽‍🦱', 1, 2, '跑遍全镇，就惦记那颗蛋。'],
    ['裁缝兰姨', '兰姨', '👩🏻‍🦳', 0, 1, '辣油红得像我新裁的裙子。'],
    ['园丁阿松', '阿松', '👨🏽‍🌾', 2, 0, '来把新鲜香菜，连梗也要。'],
    ['棋手石伯', '石伯', '👴🏻', 1, 0, '输了一盘，补颗溏心蛋吧。'],
    ['鼓手小夏', '小夏', '👩🏽‍🎤', 0, 2, '越辣越来劲，今晚还有场！'],
    ['老师安安', '安安', '👩🏻‍🏫', 2, 1, '作业批完啦，奖励一把香菜。'],
    ['厨师金叔', '金叔', '👨🏻‍🍳', 1, 2, '让我偷师一下你的溏心蛋。']
  ].map(([name, nick, face, fav, hate, clue], i) => ({
    name, nick, face, fav, hate, clue, friends: [],
    x: 371 + 91 * (i % 4) + (Math.floor(i / 4) % 2) * 18,
    y: 81 + 83 * Math.floor(i / 4)
  }));

  const edges = [];
  function link(a, b) {
    a.friends.push(b);
    b.friends.push(a);
    edges.push([a, b]);
  }
  town.forEach((p, i) => {
    if (i % 4) link(p, town[i - 1]);
    if (i >= 4) link(p, town[i - 4]);
    if ([5, 7, 9, 11, 14].includes(i)) link(p, town[i - 5]);
  });

  let guest, reaction, time, reputation, tips, referrals, orders, automatic, nextServe;
  let news, last, frame;
  const active = () => town.filter(p => p.unlocked);
  const prospect = p => p.friends.find(f => !f.unlocked);
  Object.assign(book.style, {whiteSpace: 'pre-line', maxHeight: '220px', overflowY: 'auto'});
  growth.title = '本店每碗面平均带来的新客数（含回流）';

  function update() {
    rating.textContent = reputation.toFixed(1) + ' ★';
    count.textContent = '已解锁熟客：' + active().length + ' / 16 人';
    box.classList.toggle('good', reputation >= 4);
    box.classList.toggle('bad', reputation < 3);
    growth.textContent = 'K = ' + (orders ? referrals / orders : 0).toFixed(2);
    income.textContent = '熟客感动打赏：¥' + tips;
    const entries = town.filter(p => p.visits).sort((a, b) => b.recent - a.recent);
    if (guest.visits) entries.unshift(...entries.splice(entries.indexOf(guest), 1));
    book.textContent = entries.map(p => {
      const fav = p.tried.has(p.fav) ? dishes[p.fav] : '？';
      const hate = p.tried.has(p.hate) ? dishes[p.hate] : '？';
      const neutral = [...p.tried].find(i => i !== p.fav && i !== p.hate);
      return (guest === p ? '▶ ' : '') + p.name + ' · ' + p.visits + ' 碗' +
        '\n✅ 喜爱 ' + fav + '　❌ 忌口 ' + hate + (neutral == null ? '' : '　一般 ' + dishes[neutral]);
    }).join('\n') || intro;
    book.scrollTop = 0;
  }

  function setAuto(on) {
    automatic = on;
    nextServe = time + 1.2;
    auto.textContent = on ? '⏸ 暂停自动上面' : autoLabel;
    auto.setAttribute('aria-pressed', String(on));
  }

  function serve(i) {
    if (reaction) return;
    const p = guest, result = i === p.fav ? 1 : i === p.hate ? -1 : 0;
    p.tried.add(i);
    p.visits++;
    p.recent = ++orders;
    p.affinity = Math.min(5, Math.max(0, p.affinity + result));
    reputation = Math.min(5, Math.max(0, reputation + (result > 0 ? 0.1 : result * 0.4)));
    const tip = result > 0 ? 10 + p.affinity * 2 : result < 0 ? 0 : 2;
    tips += tip;
    const friend = result > 0 ? prospect(p) : result < 0 && p.friends.find(f => f.unlocked);
    if (friend) {
      friend.unlocked = result > 0;
      if (friend.unlocked) referrals++;
      news = p.nick + (friend.unlocked ? ' 推荐了这家店给 ' : ' 劝退了 ') + friend.nick;
    } else {
      news = p.nick + [' 摇摇头，把碗推开了', ' 安静地吃完了面', ' 连汤都喝光了！'][result + 1];
    }
    reaction = {start: time, result, tip, friend, dish: i};
    buttons.forEach(b => b.disabled = true);
    nextServe = time + 1.2;
    update();
  }

  function seatNext() {
    const pool = active();
    // 自动演示优先让还能介绍新朋友的街坊入座。
    const frontier = automatic ? pool.filter(prospect) : [];
    const candidates = frontier.length ? frontier : pool;
    const weight = p => 1 + p.affinity * 2;
    let roll = Math.random() * candidates.reduce((n, p) => n + weight(p), 0);
    guest = candidates.find(p => (roll -= weight(p)) < 0) || candidates[0];
    reaction = null;
    buttons.forEach(b => b.disabled = false);
    update();
  }

  function rect(x, y, w, h, color, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function oval(x, y, w, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    c.fill();
  }
  function label(str, x, y, size, color = ivory, bold = false) {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = (bold ? 'bold ' : '') + size + 'px system-ui, sans-serif';
    c.fillText(str, x, y);
  }
  function glow(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    rect(x - radius, y - radius, radius * 2, radius * 2, g);
  }

  function bowl(x, i) {
    const hot = reaction && reaction.dish === i;
    const accent = [red, gold, mint][i];
    oval(x, 346, 42, 10, '#32161988');
    for (let j = 0; j < 9; j++) {
      const t = (time + j / 9) % 1;
      c.globalAlpha = (1 - t) * 0.45;
      oval(x + (j % 3 - 1) * 14 + Math.sin(t * 7) * 4, 306 - t * 33, 2 + t * 3, 6, ivory);
    }
    c.globalAlpha = 1;
    rect(x - 15, 339, 30, 9, ivory, 3);
    rect(x - 37, 309, 74, 34, hot ? gold : '#f7e1bc', [0, 0, 33, 33]);
    oval(x, 310, 37, 12, ivory);
    oval(x, 310, 33, 9, ['#bc4323', '#d99037', '#768c37'][i]);
    label(icons[i], x, 305, 28);
    label('◆  ◆  ◆', x, 331, 9, '#843c2d');
    rect(x - 39, 360, 78, 30, '#351f24', 15);
    label(dishes[i], x, 375, 14, accent, true);
  }

  function counter(t) {
    rect(0, 0, 316, 420, '#40252a');
    for (let x = 0; x < 316; x += 35) rect(x, 0, 31, 270, '#572f2c');
    rect(0, 154, 316, 101, '#221d26');
    for (let i = 0; i < 12; i++) {
      const x = 12 + i * 26, h = 25 + i * 17 % 29;
      rect(x - 4, 231 - h, 8, 20, '#986149', 2);
      rect(x - 9, 245 - h, 18, h, i % 2 ? '#465956' : '#814531', 5);
      rect(x - 7, 249 - h, 14, 16, '#d3ac77', 2);
    }
    rect(0, 245, 316, 9, '#ac663a');
    for (const x of [32, 284]) {
      glow(x, 37, 83, '#ff9320aa');
      rect(x - 11, 6, 22, 58, ink, 3);
      oval(x, 35, 21, 26, '#fa7336');
      oval(x, 35, 15, 25, '#ffba55');
      label('麺', x, 35, 19, '#932d22', true);
    }
    rect(67, 10, 182, 48, '#261c24', 6);
    label('深 夜 拉 面 屋', 158, 34, 21, gold, true);
    rect(18, 76, 280, 58, ivory, 15);
    oval(158, 133, 8, 8, ivory);
    const reply = reaction && ['这口我真吃不惯……', '嗯，挺暖和的。', '就是这个味儿！'][reaction.result + 1];
    label(reply || (guest.affinity >= 2 ? '老板，老样子！' : guest.clue), 158, 105, 16, '#592e25', true);
    glow(158, 201, 79, '#ffad4699');
    label(guest.face, 158, 187 + 2 * Math.sin(time * 3), 62);
    rect(39, 222, 238, 37, '#281c23', 10);
    label(guest.name, 104, 240, 15, ivory, true);
    for (let i = 0; i < 5; i++) label('♥', 169 + 20 * i, 240, 18, i < guest.affinity ? red : '#735058');
    rect(0, 265, 316, 155, '#995334');
    for (let y = 265; y < 420; y += 34) {
      rect(0, y, 316, 3, '#653428');
      rect(0, y + 3, 316, 2, '#c78248');
    }
    bowls.forEach(bowl);
    if (!reaction) return;
    if (reaction.result < 0) label('⛈️', 88, 178, 47);
    if (reaction.result > 0) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        label('♥', 158 + Math.cos(a) * (46 + t * 94), 191 + Math.sin(a) * 28 - t * 45, 20, red);
      }
    }
    if (reaction.tip) label('+¥' + reaction.tip, 246, 192 - t * 36, 20, gold, true);
  }

  function edge(a, b, color, width, t = 1) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const bend = x => 4 * x * (1 - x) * (Math.abs(dy) > 60 ? 12 : -14);
    const x = a.x + dx * t + (dy ? bend(t) : 0), y = a.y + dy * t + (dy ? 0 : bend(t));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(a.x + dx * t / 2 + (dy ? 24 * t : 0), a.y + dy * t / 2 - (dy ? 0 : 28 * t), x, y);
    c.stroke();
    if (width > 2) {
      glow(x, y, 24, color);
      oval(x, y, 5, 5, ivory);
    }
  }

  function network(t) {
    label('街 坊 口 碑 圈', 518, 27, 18, ivory, true);
    for (const [a, b] of edges) edge(a, b, a.unlocked && b.unlocked ? '#497f78' : '#344356', 1.6);
    const color = reaction && reaction.result < 0 ? red : gold;
    if (reaction && reaction.friend) {
      c.shadowBlur = 12;
      c.shadowColor = color;
      edge(guest, reaction.friend, color, 4, Math.min(1, t * 1.45));
      c.shadowBlur = 0;
    }
    for (const p of town) {
      const {x, y} = p, current = p === guest;
      const accent = current ? gold : mint;
      if (reaction && reaction.friend === p) glow(x, y, 45, color);
      if (p.unlocked) {
        glow(x, y, current ? 44 + 4 * Math.sin(time * 5) : 34, accent + '88');
        oval(x, y, current ? 25 : 22, current ? 25 : 22, accent);
        oval(x, y, 20, 20, '#253342');
        label(p.face, x, y, 26);
      } else {
        oval(x, y, 21, 21, '#253345');
        oval(x, y - 5, 7, 7, '#516073');
        oval(x, y + 9, 12, 6, '#516073');
      }
      rect(x - 25, y + 25, 50, 18, ink, 8);
      label(p.unlocked ? p.nick : '未识', x, y + 34, 12, p.unlocked ? accent : muted);
    }
    rect(335, 379, 366, 31, '#263448', 10);
    label(news, 518, 395, 14, color, true);
  }

  function draw() {
    rect(0, 0, 720, 420, ink);
    const t = reaction ? (time - reaction.start) / 0.8 : 0;
    counter(t);
    network(t);
  }
  function tick(now) {
    if (last != null) time += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (reaction && time - reaction.start >= 0.8) seatNext();
    if (automatic && time >= nextServe) serve(guest.fav);
    draw();
    frame = requestAnimationFrame(tick);
  }

  canvas.onclick = e => {
    const bounds = canvas.getBoundingClientRect();
    const x = (e.clientX - bounds.left) * 720 / bounds.width;
    const y = (e.clientY - bounds.top) * 420 / bounds.height;
    const i = bowls.findIndex(cx => Math.abs(cx - x) <= 43);
    if (i >= 0 && y >= 282 && y <= 394) serve(i);
  };
  buttons.forEach((b, i) => b.onclick = () => serve(i));
  auto.onclick = () => setAuto(!automatic);
  reset.onclick = () => {
    town.forEach((p, i) => Object.assign(p, {
      unlocked: i < 3, affinity: 0, visits: 0, tried: new Set(), recent: 0
    }));
    guest = town[0];
    reaction = null;
    news = '金色是当桌客人 · 绿色是熟客 · 灰色待结识';
    time = tips = orders = referrals = 0;
    reputation = 4.2;
    setAuto(false);
    buttons.forEach(b => b.disabled = false);
    update();
    draw();
  };
  function run(visible) {
    cancelAnimationFrame(frame);
    last = null;
    if (visible) frame = requestAnimationFrame(tick);
  }
  reset.onclick();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => run(entries[entries.length - 1].isIntersecting)).observe(canvas);
  } else run(true);
})();
