(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v120-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const open = byId('v120-open'), sl = byId('v120-sl'), change = byId('v120-seed');
  const box = byId('v120-box-sl'), info = byId('v120-seed-info');
  const globalResult = byId('v120-metric-global'), globalStat = byId('v120-metric-gstat');
  const streamResult = byId('v120-metric-stream'), streamStat = byId('v120-metric-sstat');
  const toolbarSeed = change.closest('.sandbox-toolbar').querySelector('code');
  const red = '#ff788a', mint = '#51e5bd', blue = '#77bdff', gold = '#ffd36a';
  const white = '#edf5ff', muted = '#a1b4cd', dark = '#0b1322';
  const domains = [
    ['Combat', '战斗', blue], ['Loot', '掉落', mint],
    ['Map', '地图', '#bfabff'], ['FX', '特效', gold]
  ];
  const actions = {
    Combat: { label: '挥空刀', x: 305 },
    Map: { label: '生成地图', x: 437 },
    FX: { label: '生成粒子', x: 569 }
  };
  let seed = 'DRAGON-777', day = 0, tapes, action, elapsed, duration;
  let visible = true, frame = 0, last = null, shown = -1;
  const step = 580;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function hash(str) {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  function mulberry32(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeTape(key) {
    const next = mulberry32(key);
    return Array.from({ length: 15 }, () => Math.floor(next() * 100));
  }

  function loadSeed() {
    tapes = {};
    let details = '<strong>主种子 ' + seed + '</strong>';
    for (const [id, name] of domains) {
      const key = hash(seed + ':' + (id === 'Loot' ? 'BOSS' : id.toUpperCase()));
      tapes[id] = makeTape(key);
      details += '<br>' + name + ' · ' + id + ' <code>' + key + '</code>';
      // 同一起点，排除初始种子不同造成的差异。
      if (id === 'Loot') tapes.Global = makeTape(key);
    }
    toolbarSeed.textContent = seed;
    info.previousElementSibling.textContent = '主种子派生的 4 条独立子流';
    info.innerHTML = details;
    replay(null);
  }

  function rarity(n) {
    if (n >= 90) return ['传说', gold];
    if (n >= 70) return ['史诗', '#c395ff'];
    if (n >= 40) return ['稀有', blue];
    return ['普通', '#c0cee1'];
  }

  const number = n => String(n).padStart(2, '0');
  const offset = () => action ? 1 : 0;
  const opened = () => Math.max(0, Math.floor(elapsed / step) - offset());

  function sync() {
    const count = opened();
    if (shown === count) return;
    shown = count;
    const result = (tape, start) => tape.slice(start, start + count)
      .map(n => rarity(n)[0]).join(' · ') || '等待开箱';
    globalResult.textContent = result(tapes.Global, offset());
    streamResult.textContent = result(tapes.Loot, 0);
    box.style.borderColor = action ? red : '';
    if (!action) {
      globalStat.textContent = '直接开箱 · 全局取第 1～3 个数';
      streamStat.textContent = '直接开箱 · 掉落取第 1～3 个数';
    } else {
      const changed = tapes.Loot.slice(0, count).filter((n, i) =>
        rarity(n)[0] !== rarity(tapes.Global[i + 1])[0]).length;
      globalStat.textContent = actions[action].label + '占用第 1 个数 · ' + changed + ' 箱变品质';
      streamStat.textContent = action + ' 独立取数 · 掉落与直接开箱一致';
    }
  }

  function rect(x, y, w, h, fill, stroke, r = 7) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function text(value, x, y, color = white, size = 13, align = 'left', weight = 600) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function badge(label, y, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    rect(550, y - 11, 144, 22, '#122035', color, 11);
    ctx.restore();
    text(label, 622, y, color, 13, 'center', 800);
  }

  function ribbon(tape, y, position, color) {
    const target = 139, pitch = 62;
    ctx.save();
    ctx.beginPath();
    ctx.rect(49, y - 15, 640, 30);
    ctx.clip();
    tape.forEach((n, i) => {
      const x = target + (i - position) * pitch;
      if (x < 20 || x > 720) return;
      const active = Math.abs(i - position) < 0.5;
      rect(x - 28, y - 14, 56, 28, active ? color + '30' : dark, active ? color : '#33445e', 5);
      text(number(n), x, y, active ? color : x < target ? '#617590' : white, 16, 'center', 750);
    });
    ctx.restore();
    text('下个', 26, y, muted, 11);
    text('▼', target, y - 21, color, 15, 'center');
    text('▲', target, y + 20, color, 13, 'center');
  }

  function chest(x, y, color, unlocked) {
    rect(x, y + 9, 34, 18, '#352c29', color, 3);
    rect(x, y + (unlocked ? -5 : 0), 34, 11, '#684733', color, 4);
    rect(x + 14, y + 9, 6, 9, color, null, 2);
    if (unlocked) text('✦', x + 17, y + 4, color, 16, 'center');
  }

  function cards(y, shared) {
    const tape = shared ? tapes.Global : tapes.Loot;
    for (let i = 0; i < 3; i++) {
      const index = i + (shared ? offset() : 0);
      const x = 26 + i * 224, done = opened() > i;
      const [name, color] = rarity(tape[index]);
      const tint = done ? color : '#667b97';
      rect(x, y, 216, 49, done ? tint + '10' : dark, tint + '88');
      chest(x + 12, y + 12, tint, done);
      text(i === 2 ? 'BOSS' : '宝箱 ' + (i + 1), x + 57, y + 15, muted, 12);
      text(done ? name : '待开启', x + 57, y + 34, tint, 15);
      text('第 ' + (index + 1) + ' 个数', x + 203, y + 15, muted, 12, 'right');
      const before = action && shared ? number(tapes.Loot[i]) + ' → ' : '';
      text(done ? before + number(tape[index]) : '—', x + 203, y + 34, tint, 15, 'right');
    }
  }

  function draw() {
    const t = elapsed / step;
    const progress = t % 1;
    const slide = Math.max(0, (progress - 0.45) / 0.55);
    const cursor = Math.floor(t) + slide * slide * (3 - 2 * slide);
    const lootCursor = Math.max(0, cursor - offset());
    const extra = action && t >= 1;
    rect(0, 0, 720, 420, dark, null, 0);
    text(seed, 19, 21, gold, 15);
    text('点击先消耗 1 次再开箱 →', 147, 21, muted, 12);
    for (const [id, { x, label }] of Object.entries(actions)) {
      const active = id === action;
      rect(x, 7, 124, 28, active ? '#233f61' : '#172538', active ? blue : '#40516b');
      text(label, x + 62, 21, active ? blue : white, 13, 'center');
    }

    rect(10, 43, 700, 151, '#211e30', '#663343', 12);
    text('01   单一全局流', 26, 64, red, 16);
    text(action ? actions[action].label + '取走 ' + number(tapes.Global[0]) + '，开箱从第 2 个数开始'
      : '全系统共用一条队列 · 直接开箱', 185, 64, white);
    badge(extra ? 'SL 篡改!' : '共享队列', 64, red);
    ribbon(tapes.Global, 100, cursor, red);
    cards(135, true);

    rect(10, 202, 700, 208, '#112735', '#24594f', 12);
    text('02   独立随机流', 26, 223, mint, 16);
    text(action ? '只消耗 ' + action + '，掉落仍从第 1 个数开始'
      : '每条流各自计数 · 下方展示掉落流', 185, 223);
    badge(extra ? '完全隔离免疫!' : '独立队列', 223, mint);
    domains.forEach(([id, name, color], i) => {
      const x = 26 + i * 168;
      const used = id === 'Loot' ? opened() : Number(id === action && extra);
      rect(x, 242, 160, 27, dark, id === action || id === 'Loot' ? color : '#33445e');
      text(name + ' ' + id, x + 9, 256, color, 12);
      text('下个 ' + number(tapes[id][used]), x + 151, 256, white, 12, 'right');
    });
    ribbon(tapes.Loot, 299, lootCursor, mint);
    cards(332, false);
    text('普通 00–39       稀有 40–69       史诗 70–89       传说 90–99', 360, 396, muted, 12, 'center');
    sync();
  }

  function tick(now) {
    frame = 0;
    if (last !== null) elapsed = Math.min(duration, elapsed + now - last);
    last = now;
    draw();
    if (elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function resume() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !document.hidden && elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function replay(id) {
    action = id;
    shown = -1;
    duration = (3 + offset()) * step;
    elapsed = reduced.matches ? duration : 0;
    open.classList.toggle('active-good', !action);
    draw();
    resume();
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * dpr);
    canvas.height = Math.round(420 * dpr);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    draw();
  }

  open.addEventListener('click', () => replay(null));
  sl.addEventListener('click', () => replay('Combat'));
  change.addEventListener('click', () => {
    seed = 'DRAGON-' + (100 + (677 + ++day * 137) % 900);
    loadSeed();
  });
  canvas.addEventListener('click', event => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * 720 / bounds.width;
    const y = (event.clientY - bounds.top) * 420 / bounds.height;
    if (y < 7 || y > 35) return;
    for (const [id, item] of Object.entries(actions)) {
      if (x >= item.x && x <= item.x + 124) replay(id);
    }
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', resume);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    }).observe(canvas);
  }
  loadSeed();
  resize();
})();
