(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v198-canvas');
  if (!canvas) return;
  const unbox = get('v198-unbox'), tidy = get('v198-tidy');
  const prank = get('v198-prank'), reset = get('v198-reset');
  const doneBox = get('v198-box-done'), errorBox = get('v198-box-err');
  const done = get('v198-metric-done'), left = get('v198-metric-box');
  const errors = get('v198-metric-err'), hint = get('v198-metric-story');
  const story = get('v198-story'), welcome = story.textContent.trim();
  const c = canvas.getContext('2d'), ratio = window.devicePixelRatio || 1;
  const W = 720, H = 420, size = 46, half = size / 2;
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  c.scale(canvas.width / W, canvas.height / H);
  canvas.style.touchAction = 'none';
  story.setAttribute('aria-live', 'polite');

  const zones = [
    ['BED', '🛏️ 柔软床铺', 16, 46, 211, 260, '#f6c3b9'],
    ['SHELF', '📚 墙上展示架', 239, 46, 224, 124, '#f4d5a6'],
    ['DESK', '💻 书桌台面', 239, 182, 224, 124, '#ebbf99'],
    ['KITCHEN', '🍳 厨房料理台', 475, 46, 229, 124, '#b9ded0'],
    ['BATH', '🚿 卫浴洗漱台', 475, 182, 229, 124, '#bdddef']
  ].map(([tag, label, x, y, w, h, color]) => ({ tag, label, x, y, w, h, color }));
  const box = { x: 565, y: 323, w: 139, h: 84 };
  const luggage = [
    ['🧸', '童年旧泰迪熊', ['BED', 'SHELF'], 76, 122,
      '左耳有一圈歪歪扭扭的蓝线。七岁那年，爸爸第一次拿起了针。'],
    ['📜', '装裱大学毕业证', ['SHELF', 'DESK'], 306, 123,
      '相框背面夹着两张硬座票。爸妈坐了一夜的车，只为看我上台那十秒。'],
    ['🍳', '铸铁平底锅', ['KITCHEN'], 539, 120,
      '锅柄上那道小缺口还在。搬走前的早晨，外婆用它煎了两个溏心蛋。'],
    ['💻', '贴满贴纸的笔记本', ['DESK'], 337, 260,
      '贴纸底下藏着一道划痕。第一份工作发来录用邮件时，我激动得碰翻了台灯。'],
    ['🧴', '薰衣草洗发水', ['BATH'], 514, 259,
      '拧开盖子，又闻到了宿舍的味道。那时四个人轮流洗头，最后一个总得兑点水。'],
    ['☕', '手冲咖啡壶', ['KITCHEN', 'DESK'], 644, 121,
      '壶身上有两道小刻度。认识你以后，水就一直加到上面那道。'],
    ['🪴', '多肉小盆栽', ['SHELF', 'DESK'], 411, 122,
      '从老家阳台捡回来的那片小叶子，跟着我搬了三次家。今天又冒出一颗芽。'],
    ['🪥', '情侣漱口杯', ['BATH'], 657, 260,
      '两只杯底各画了半颗心。今晚终于能把它们挨在一起了。']
  ].map(([icon, name, allowed, x, y, memory]) => ({ icon, name, allowed, x, y, memory }));
  const victory = '✨ 新家整理完毕！';
  let items = [], drag = null, won = false, audio;
  let visible = true, frame = 0;
  const inside = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const near = (a, b, d) => Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d;
  const zoneAt = p => zones.find(z => inside(z, p));
  const hit = p => items.slice().reverse().find(i => near(i, p, half));
  const title = i => i.icon + ' ' + i.name;

  function roast(i) {
    if (!i.zone) return '地板先借你歇歇脚，今晚可不能在这儿露营呀！';
    if (i.allowed.includes(i.zone.tag)) return '这里已经有住户啦！挪开一点，给彼此留点空间吧。';
    const jokes = {
      '🍳BED': '把平底锅放在枕头上睡觉会做噩梦吧！',
      '🧴KITCHEN': '灶上这瓶薰衣草调料，炒出来的菜会冒泡吧！',
      '📜BATH': '毕业证泡进洗手池，学位要缩水啦！',
      BED: '也要盖被子吗？枕头可没答应！',
      SHELF: '来书架冒充文学名著啦？',
      DESK: '要替我加班写周报吗？',
      KITCHEN: '可不在今晚的菜单上呀！',
      BATH: '也来排队洗澡啦？'
    };
    return jokes[i.icon + i.zone.tag] || i.name + jokes[i.zone.tag];
  }

  function update(message, focus) {
    // Recheck both sides of every collision, including the item left behind.
    for (const i of items) {
      i.zone = zoneAt(i);
      i.valid = !!i.zone && i.allowed.includes(i.zone.tag) &&
        !items.some(other => other !== i && near(i, other, size));
    }
    const count = items.filter(i => i.valid).length;
    const bad = items.filter(i => !i.valid && !i.waiting);
    const remaining = luggage.length - items.length;
    won = count === luggage.length;
    unbox.disabled = remaining === 0;
    done.textContent = count + ' / 8 件';
    left.textContent = '纸箱剩余行李：' + remaining + ' 件';
    errors.textContent = bad.length + ' 件';
    doneBox.classList.toggle('good', count > 0 || !items.length);
    errorBox.classList.toggle('bad', bad.length > 0);
    hint.textContent = won ? victory : bad.length ? bad.map(i => i.icon).join(' ') + ' 想换个位置' :
      items.length ? (remaining ? '还有回忆藏在箱子里' : '把地毯上的行李安顿好吧') : '等待拆开第一件回忆...';
    if (focus && !focus.waiting) {
      message = focus.valid ? '💚 ' + title(focus) + ' · ' + focus.memory : '⚠️ ' + roast(focus);
    }
    story.textContent = won ? victory + ' 灯亮了，今晚就在这里睡个好觉吧。' : message;
    schedule();
  }

  function clickSound() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      audio ||= new Context();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const note = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
      note.frequency.setValueAtTime(1150, t);
      note.frequency.exponentialRampToValueAtTime(540, t + 0.07);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      note.connect(gain).connect(audio.destination);
      note.start(t);
      note.stop(t + 0.12);
    } catch { /* Sound is optional in restricted local viewers. */ }
  }

  function unpack() {
    if (drag || items.length === luggage.length) return;
    const i = { ...luggage[items.length], waiting: true, born: performance.now(), y: 370 };
    for (let x = 506; x >= 51; x -= 65) {
      i.x = x;
      if (!items.some(other => near(i, other, size))) break;
    }
    items.push(i);
    update(title(i) + ' · ' + i.memory);
  }

  function arrange(mode) {
    drag = null;
    canvas.style.cursor = 'grab';
    items = mode === 'reset' ? [] : luggage.map(i => ({ ...i }));
    if (mode === 'prank') {
      Object.assign(items[2], { x: 169, y: 122 });
      Object.assign(items[4], { x: 539, y: 120 });
      Object.assign(items[1], { x: 585, y: 260 });
    }
    update(welcome);
    if (mode === 'prank') story.textContent = '⚠️ ' + [2, 4, 1].map(n => roast(items[n])).join(' ');
    if (won) clickSound();
  }
  unbox.onclick = unpack;
  tidy.onclick = () => arrange('tidy');
  prank.onclick = () => arrange('prank');
  reset.onclick = () => arrange('reset');

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const p = point(e), i = hit(p);
    if (!i) {
      if (inside(box, p)) unpack();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = { i, id: e.pointerId, x: i.x, y: i.y, dx: p.x - i.x, dy: p.y - i.y };
    items.splice(items.indexOf(i), 1);
    items.push(i);
    i.born = null;
    canvas.style.cursor = 'grabbing';
    story.textContent = title(i) + ' · ' + i.memory;
    schedule();
  };
  function move(e) {
    const p = point(e);
    if (!drag) {
      canvas.style.cursor = hit(p) ? 'grab' : inside(box, p) ? 'pointer' : 'default';
    } else if (drag.id === e.pointerId) {
      drag.i.x = Math.max(half, Math.min(W - half, p.x - drag.dx));
      drag.i.y = Math.max(half, Math.min(H - half, p.y - drag.dy));
      schedule();
    }
  }
  canvas.onpointermove = move;
  canvas.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return;
    move(e);
    const { i } = drag;
    drag = null;
    i.waiting = false;
    canvas.style.cursor = 'grab';
    update('', i);
    if (i.valid) clickSound();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const { i, x, y } = drag;
    Object.assign(i, { x, y });
    drag = null;
    canvas.style.cursor = 'grab';
    update(title(i) + ' · ' + i.memory, i);
  };

  const ink = '#394253', cream = '#fff6df';
  function rect(x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = 2;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function text(s, x, y, px, color = ink) {
    c.font = '600 ' + px + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  function furniture(z) {
    const { x, y, w, h, tag } = z;
    c.save();
    c.translate(x, y);
    rect(0, 5, w, h, 13, '#252e4099');
    rect(0, 0, w, h, 13, z.color, drag?.i.allowed.includes(tag) ? '#65f2ba' : '#fff2dc99');
    rect(6, 6, w - 12, 27, 9, '#fffaf0cc');
    text(z.label + ' (' + tag + ')', w / 2, 20, 13);
    if (tag === 'BED') {
      for (const a of [12, 109]) rect(a, 45, 90, 62, 16, cream, '#e7a798');
      rect(7, 104, w - 14, 148, 13, '#d99094');
      rect(7, 104, w - 14, 25, 10, '#ffe2cd');
      for (let a = 29; a < w; a += 38)
        for (let b = 148; b < 250; b += 34) text('✿', a, b, 15, '#f9bcb4');
    } else if (tag === 'SHELF') {
      rect(6, 106, w - 12, 12, 4, '#b57756');
      ['#9ba7c9', '#ce7970', '#74a498'].forEach((color, n) =>
        rect(13 + 12 * n, 55 + n * 5, 11, 51 - n * 5, 2, color));
    } else if (tag === 'DESK') {
      rect(40, 44, 144, 69, 9, '#c89779', '#ffdaaf');
      text('💡', 21, 62, 24);
      text('✎', 202, 94, 29);
    } else if (tag === 'KITCHEN') {
      rect(16, 42, 98, 72, 10, '#65757a');
      text('◎', 65, 76, 57, '#a1b2ae');
      rect(134, 48, 78, 60, 13, '#f0cb97', cream);
    } else {
      rect(54, 46, 121, 68, 30, '#f7fcff', '#93b6d3');
      rect(65, 56, 99, 48, 24, '#d8edfa');
      rect(108, 39, 13, 27, 5, '#819ab1');
      text('◉', 115, 85, 14, '#91aec7');
    }
    c.restore();
  }

  function drawItem(i, t) {
    const held = drag?.i === i, bad = !held && !i.valid && !i.waiting;
    const u = i.born == null ? 1 : Math.min(1, Math.max(0, (t - i.born) / 480));
    const bounce = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u);
    c.save();
    c.translate(i.x + (bad ? 2 * Math.sin(t / 48) : 0), i.y - 25 * bounce);
    if (held) c.rotate(-0.09);
    const edge = held || i.waiting ? '#ffcf78' : bad ? `hsl(353 82% ${54 + 10 * Math.sin(t / 140)}%)` : '#1ab786';
    c.shadowColor = edge;
    c.shadowBlur = (bad ? 9 + 7 * Math.sin(t / 140) : 10) * ratio;
    rect(-half, -half, size, size, 12, bad ? '#ffe0dc' : i.valid ? '#e1fff0' : cream, edge);
    c.shadowBlur = 0;
    text(i.icon, 0, 1, 30);
    c.restore();
    return u < 1 || bad;
  }

  function draw(t) {
    frame = 0;
    rect(0, 0, W, H, 0, '#48546c');
    for (let x = 8; x < W; x += 24) rect(x, 0, 2, H, 0, '#ffffff08');
    text('☀  搬家日记   ·   第一间小公寓', 136, 23, 16, cream);
    text(drag ? title(drag.i) : won ? victory : '点纸箱拆包，拖动物品找个家', 539, 23, 15, '#ffda91');
    zones.forEach(furniture);
    rect(16, 326, 528, 80, 28, '#8887a6');
    c.setLineDash([5, 6]);
    rect(23, 333, 514, 66, 22, '#928fac', '#d9c5cd');
    c.setLineDash([]);
    if (!items.length) text('点右边的纸箱，拆出第一件宝贝  →', 280, 367, 15, cream);
    rect(569, 334, 131, 73, 8, '#bc8054');
    rect(565, 323, 139, 23, 6, '#f7c686');
    rect(623, 323, 23, 23, 1, '#ffdfac');
    text('📦 搬家纸箱', 635, 362, 16, cream);
    text('剩余 ' + (luggage.length - items.length) + ' 件', 635, 387, 14, cream);
    let animate = won && !drag;
    if (animate) {
      for (let n = 0; n < 26; n++) {
        text('✦', 22 + n * 137 % 680, 58 + n * 73 % 330, 15 + 6 * Math.sin(t / 320 + n), '#ffdf72');
      }
    }
    for (const i of items) if (drawItem(i, t)) animate = true;
    if (animate) schedule();
  }
  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }).observe(canvas);
  }
  update(welcome);
})();
