(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const canvas = el('v118-canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const trim = el('v118-trim'), bloat = el('v118-bloat');
  const turn = el('v118-turn'), reset = el('v118-reset');
  const slider = el('v118-d'), value = el('v118-val-d');
  const box = el('v118-box-cyc'), period = el('v118-metric-cyc');
  const size = el('v118-metric-size'), dps = el('v118-metric-dps');
  const turns = el('v118-metric-turns');
  const gold = '#ffd477', mint = '#69e4c6', ink = '#101924';
  const pale = '#ebf3ff', gray = '#a2b4ca', line = '#314256';
  const source = [60, 156], waste = [391, 156], ash = [391, 52];
  let n, removed, draw, discard, hand, cycle, history, hits, damage;
  let phase, elapsed, frame, last, visible = true;
  const count = () => Math.min(n, Number(slider.value));
  const expected = k => Math.min(k, Number(slider.value)) * (6 + 88 / k);
  const slot = i => [225 + (i - (count() - 1) / 2) * 53, 317];
  const clamp = x => Math.max(0, Math.min(1, x));

  // A card is either a core (1) or a strike (0). Held cards stay out of a reshuffle.
  function shuffle(cards) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    draw = cards;
    cycle = cards.slice();
  }

  function sync() {
    const d = count();
    value.textContent = slider.value + ' 张';
    period.textContent = (n / d).toFixed(1) + ' 回合/轮';
    size.textContent = '牌库 ' + n + ' 张 · 核心 2 张 · 实抽 ' + d + ' 张';
    dps.textContent = expected(n).toFixed(1) + ' /回合';
    turns.textContent = '已演练 ' + history.length + ' 回合 · 摸神卡 ' + hits + ' 次';
    box.classList.toggle('good', n <= 3 * d);
    trim.disabled = n <= 2;
    turn.disabled = !!phase;
  }

  function rebuild(total, exhausted, edit) {
    cancelAnimationFrame(frame);
    frame = last = phase = null;
    n = total;
    removed = exhausted;
    shuffle([1, 1, ...Array(n - 2).fill(0)]);
    discard = [];
    hand = [];
    history = [];
    damage = hits = 0;
    if (edit) start(edit);
    sync();
    paint();
  }

  function start(kind) {
    elapsed = 0;
    const duration = { clear: 350, shuffle: 520, trim: 330, add: 330 };
    phase = { kind, duration: duration[kind] };
    if (kind === 'deal') {
      phase.offset = hand.length;
      phase.cards = draw.splice(0, count() - hand.length);
      phase.duration = 240 + 65 * (phase.cards.length - 1);
    }
    resume();
  }

  function advance() {
    const { kind, cards } = phase;
    phase = null;
    if (kind === 'clear') {
      discard.push(...hand);
      hand = [];
      start(draw.length ? 'deal' : 'shuffle');
    } else if (kind === 'shuffle') {
      shuffle(discard);
      discard = [];
      start('deal');
    } else if (kind === 'deal') {
      hand.push(...cards);
      if (hand.length < count()) return start('shuffle');
      const core = hand.reduce((a, b) => a + b, 0);
      const dmg = hand.length * 6 + core * 44;
      history.push({ core, dmg });
      hits += core;
      damage += dmg;
    }
    sync();
  }

  function rect(x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  function label(str, x, y, color = pale, px = 13, align = 'center') {
    c.fillStyle = color;
    c.font = '600 ' + px + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y);
  }

  function card(type, x, y, angle = 0, scale = 1) {
    const back = type === -1, core = type === 1;
    const edge = back ? mint : core ? gold : '#92a3b7';
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    c.shadowColor = core ? '#ffaf3677' : '#020811aa';
    c.shadowBlur = core ? 13 : 5;
    c.shadowOffsetY = 3;
    rect(-22, -32, 44, 64, 6, core ? '#754119' : back ? '#164047' : '#364457', edge);
    c.shadowColor = 'transparent';
    rect(-19, -29, 38, 58, 4, core ? '#432618' : ink, edge + '77');
    label(back ? '◇' : core ? '✦' : '⚔', 0, back ? 0 : -8, edge, 25);
    if (!back) label(core ? '50' : '6', 0, 16, core ? gold : pale, 15);
    c.restore();
  }

  function pile([x, y], name, total, type) {
    rect(x - 21, y - 29, 42, 58, 6, '#0c1521', line);
    for (let i = Math.min(total, 4) - 1; i >= 0; i--) {
      card(type, x - i * 1.5, y + i * 2, 0, 0.84);
    }
    label(name + '  ' + total, x, y + 44, total ? pale : gray);
  }

  function wheel() {
    c.save();
    c.translate(225, 138);
    const step = 2 * Math.PI / cycle.length;
    const waiting = phase?.kind === 'deal' ? phase.cards.length : 0;
    const used = cycle.length - draw.length - waiting;
    for (let i = 0; i < cycle.length; i++) {
      c.save();
      c.rotate(i * step);
      c.globalAlpha = i < used ? 0.23 : 1;
      const w = Math.min(22, 78 * step * 0.76);
      rect(-w / 2, -99, w, 22, Math.min(3, w / 2), cycle[i] ? gold : '#70849b');
      if (i === used) label('◆', 0, -108, mint, 10);
      c.restore();
    }
    const playing = ['clear', 'deal', 'shuffle'].includes(phase?.kind);
    label('第 ' + (history.length + Number(playing)) + ' 回合', 0, -35, gray);
    label((n / count()).toFixed(1), 0, -3, mint, 34);
    label('回合 / 轮', 0, 25, pale);
    label(phase?.kind === 'shuffle' ? '重新洗牌' : '核心 × 2', 0, 47, gold, 12);
    c.restore();
  }

  function chart() {
    const left = 492, bottom = 163, max = Math.max(35, n);
    const x = k => left + (k - 2) * 190 / (max - 2);
    const y = k => bottom - expected(k) * 99 / expected(count());
    label('期望伤害 / 回合', 475, 28, pale, 15, 'left');
    label(expected(n).toFixed(1), 693, 28, mint, 19, 'right');
    for (let i = 0; i <= 3; i++) rect(left, bottom - i * 33, 190, 1, 0, line);
    c.beginPath();
    for (let k = 2; k <= max; k++) c.lineTo(x(k), y(k));
    c.strokeStyle = mint;
    c.lineWidth = 2;
    c.stroke();
    c.lineWidth = 1;
    rect(x(n) - 1, y(n), 2, bottom - y(n), 0, '#ffd47766');
    rect(x(n) - 5, y(n) - 5, 10, 10, 5, gold);
    label('2 张', left, 180, gray, 12);
    label('N = ' + n, 587, 180, gold);
    label(max + ' 张', 682, 180, gray, 12);
    rect(474, 200, 221, 1, 0, line);
    label('最近 12 回合 · 核心命中', 475, 224, pale, 14, 'left');
    history.slice(-12).forEach(({ core }, i) => {
      const h = 8 + core * 20;
      rect(476 + i * 18, 306 - h, 13, h, 3, core ? gold : line);
      label(core, 483 + i * 18, 295 - h, core ? gold : gray, 12);
    });
    if (!history.length) label('点击「推进 1 回合」开始', 584, 275, gray);
    rect(474, 309, 221, 1, 0, line);
    label('累计核心伤害', 475, 340, gray, 13, 'left');
    label(hits * 50, 693, 340, gold, 19, 'right');
    label('累计总伤害', 475, 379, gray, 13, 'left');
    label(damage, 693, 379, pale, 21, 'right');
  }

  function animate() {
    const t = elapsed / phase.duration;
    function fly(type, from, to, p) {
      const u = p * p * (3 - 2 * p), lift = Math.sin(Math.PI * u);
      card(type, from[0] + (to[0] - from[0]) * u,
        from[1] + (to[1] - from[1]) * u - 49 * lift, 0.32 * lift, 1 + lift * 0.14);
    }
    switch (phase.kind) {
      case 'clear':
        hand.forEach((v, i) => fly(v, slot(i), waste, clamp(1.35 * t - i * 0.05)));
        break;
      case 'deal':
        phase.cards.forEach((v, i) => {
          const p = clamp((elapsed - i * 65) / 240);
          if (p) fly(v, source, slot(i + phase.offset), p);
        });
        break;
      case 'shuffle':
        for (let i = 0; i < Math.min(discard.length, 6); i++)
          fly(-1, waste, source, clamp(1.5 * t - i * 0.1));
        for (let i = 0; i < 20; i++) {
          const a = i * 2.4, r = 85 * t;
          rect(60 + Math.cos(a) * r, 156 + Math.sin(a) * r, 4, 4, 2, i % 2 ? mint : gold);
        }
        break;
      case 'trim': fly(0, source, ash, t); break;
      case 'add':
        for (let i = 0; i < 2; i++) fly(0, slot(i), source, clamp(t * 1.2 - i * 0.2));
    }
  }

  function paint() {
    rect(0, 0, 720, 420, 0, '#162232');
    rect(453, 0, 267, 420, 0, ink);
    rect(14, 254, 423, 150, 13, '#101b29', line);
    wheel();
    chart();
    pile(source, '抽牌堆', draw.length, -1);
    pile(waste, '弃牌堆', discard.length, discard.at(-1));
    pile(ash, '消耗堆', removed, 0);
    label('手牌', 30, 270, gray, 13, 'left');
    label('✦ 核心 50     ⚔ 打击 6', 418, 270, gold, 12, 'right');
    for (let i = 0; i < count(); i++) rect(slot(i)[0] - 22, 285, 44, 64, 6, ink, line);
    if (phase?.kind !== 'clear') hand.forEach((v, i) => card(v, ...slot(i)));
    const result = history.at(-1);
    label(result ? '第 ' + history.length + ' 回合   ·   命中 ' + result.core + ' 张核心   ·   ' + result.dmg + ' 伤害'
      : '调整牌库或抽牌数后，重新统计', 225, 378, result?.core ? gold : gray, 14);
    if (phase) animate();
  }

  function tick(now) {
    frame = null;
    elapsed += last === null ? 0 : Math.min(now - last, 60);
    last = now;
    if (elapsed >= phase.duration) advance();
    paint();
    resume();
  }

  function resume() {
    if (!visible || document.hidden || !phase) {
      cancelAnimationFrame(frame);
      frame = last = null;
    } else if (frame === null) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    c.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    paint();
  }

  turn.addEventListener('click', () => {
    if (phase) return;
    start(hand.length ? 'clear' : 'deal');
    sync();
  });
  trim.addEventListener('click', () => rebuild(n - 1, removed + 1, 'trim'));
  bloat.addEventListener('click', () => rebuild(n + 2, removed, 'add'));
  slider.addEventListener('input', () => rebuild(n, removed));
  reset.addEventListener('click', () => {
    slider.value = '5';
    rebuild(15, 0);
  });
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    }).observe(canvas);
  }
  rebuild(15, 0);
  resize();
})();
