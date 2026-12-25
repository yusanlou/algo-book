(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('v61-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const step = byId('v61-step'), auto = byId('v61-auto');
  const fair = byId('v61-preset-fair'), storm = byId('v61-preset-noise');
  const reset = byId('v61-reset'), box = byId('v61-box-win');
  const noise = byId('v61-slider-noise'), tempt = byId('v61-slider-tempt');
  const noiseText = byId('v61-val-noise'), temptText = byId('v61-val-tempt');
  const winner = byId('v61-metric-win'), gen = byId('v61-metric-gen');
  const trust = byId('v61-metric-trust'), coins = byId('v61-metric-coins');
  const [TFT, COOP, CHEAT, GENEROUS] = [0, 1, 2, 3];
  const names = ['复读机', '无脑老好人', '黑心背刺鬼', '宽容复读机'];
  const colors = ['#62b4ff', '#ff96c9', '#ff5b64', '#47e3ad'];
  const ink = '#0c1526', white = '#eef6ff', muted = '#a1b5cf', gold = '#ffd267';
  const size = 24, rounds = 10, tau = 2 * Math.PI;
  const seats = Array.from({ length: size }, (_, i) => {
    const a = i * tau / size - Math.PI / 2;
    return { x: 207 + 165 * Math.cos(a), y: 210 + 165 * Math.sin(a) };
  });
  let types, generation, history, match, elapsed, automatic;
  let visible = true, frame = null, previous = null;
  const autoLabel = auto.textContent;
  const clamp = x => Math.min(1, Math.max(0, x));

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function cooperate(type, strikes, error) {
    const willing = type === COOP || (type === TFT && strikes === 0) ||
      (type === GENEROUS && strikes < 2);
    return willing && Math.random() >= error;
  }

  function tournament() {
    const error = Number(noise.value) / 100, bonus = Number(tempt.value);
    const scores = Array(size).fill(0), trades = [];
    let actions = 0;
    for (let i = 0; i < size; i++) {
      for (let j = i + 1; j < size; j++) {
        let againstI = 0, againstJ = 0;
        const mutual = [];
        for (let r = 0; r < rounds; r++) {
          const a = cooperate(types[i], againstI, error);
          const b = cooperate(types[j], againstJ, error);
          scores[i] += a ? (b ? 2 : -1) : (b ? bonus : 0);
          scores[j] += b ? (a ? 2 : -1) : (a ? bonus : 0);
          actions += Number(a) + Number(b);
          mutual.push(a && b);
          againstI = b ? 0 : againstI + 1;
          againstJ = a ? 0 : againstJ + 1;
        }
        trades.push({ from: seats[i], to: seats[j], mutual });
      }
    }
    // Shuffle before sorting so tied players get an equal chance at each seat.
    const rank = shuffle(types.map((_, i) => i)).sort((a, b) => scores[b] - scores[a]);
    return { scores, edits: new Map(), trades: shuffle(trades), top: rank.slice(0, 4), bottom: rank.slice(-4),
      total: scores.reduce((a, b) => a + b), rate: actions / (size * (size - 1) * rounds) };
  }

  function update(result) {
    const counts = names.map((_, t) => types.filter(type => type === t).length);
    history[history.length - 1] = counts;
    const max = Math.max(...counts);
    const leader = counts.indexOf(max) === counts.lastIndexOf(max) ? counts.indexOf(max) : -1;
    winner.textContent = names[leader] ?? '均衡混居';
    winner.style.color = box.style.borderColor = colors[leader] ?? muted;
    gen.textContent = '已演化：第 ' + generation + ' 代';
    trust.textContent = result ? Math.round(result.rate * 100) + '%' : '—';
    coins.textContent = '本代总产出：' + (result?.total ?? 0) + ' 金币';
  }

  function setAuto(on) {
    automatic = on;
    auto.textContent = on ? '⏸ 暂停自动演化' : autoLabel;
    auto.setAttribute('aria-pressed', String(on));
  }

  function start(counts, percent) {
    setAuto(false);
    types = shuffle(counts.flatMap((n, t) => Array(n).fill(t)));
    noise.value = percent;
    tempt.value = 3;
    sliders();
    generation = elapsed = 0;
    history = [null];
    match = null;
    step.disabled = false;
    update();
    schedule();
  }

  function begin() {
    if (match) return;
    match = tournament();
    elapsed = 0;
    step.disabled = true;
    schedule();
  }

  function finish() {
    match.bottom.forEach((seat, i) => { types[seat] = types[match.top[i]]; });
    match.edits.forEach((type, seat) => { types[seat] = type; });
    generation++;
    history.push(null);
    if (history.length > 61) history.shift();
    update(match);
    match = null;
    step.disabled = false;
  }

  function disk(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(str, x, y, px, color = white, align = 'center') {
    ctx.font = '600 ' + px + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function character(i) {
    const { x, y } = seats[i];
    const lost = match?.bottom.indexOf(i) ?? -1;
    const won = match?.top.includes(i) && elapsed >= 850;
    const born = lost >= 0 && elapsed >= 1400;
    const t = born ? types[match.top[lost]] : types[i];
    const fade = lost < 0 ? 1 : born ? clamp((elapsed - 1400) / 300)
      : 1 - clamp((elapsed - 1100) / 300);
    const scale = fade + (born ? 0.32 : 0.16) * Math.sin(fade * Math.PI);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = fade;
    ctx.scale(scale, scale);
    disk(0, 1, 18, won ? gold : '#060e1b');
    disk(0, 0, 15, colors[t]);
    disk(-6, -8, 3, '#ffffff55');
    ctx.lineWidth = 2;
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      disk(side * 5, -2, 1.9, ink);
      if (t === TFT) ctx.strokeRect(side * 5 - 4, -6, 8, 8);
      if (t === CHEAT) {
        ctx.beginPath();
        ctx.moveTo(side * 3, -5);
        ctx.lineTo(side * 9, -9);
        ctx.stroke();
      }
      if (t === COOP || t === GENEROUS) disk(side * 9, 3, 2.4, '#fff7');
    }
    ctx.beginPath();
    ctx.arc(0, 3, t === COOP ? 6 : 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    if (t === GENEROUS) label('♥', 0, -12, 10, ink);
    if (won) label('♛', 0, -23, 17, gold);
    if (match && !born) {
      ctx.fillStyle = ink;
      ctx.fillRect(-17, 12, 34, 13);
      label(Math.round(match.scores[i] * clamp(elapsed / 850) * 2) / 2, 0, 19, 10, gold);
    }
    ctx.restore();
    if (match?.edits.has(i)) {
      disk(x + 13, y - 11, 7, white);
      disk(x + 13, y - 11, 5, colors[match.edits.get(i)]);
    }
  }

  function beams() {
    const tick = elapsed / 85;
    ctx.save();
    ctx.shadowBlur = 9;
    for (let k = 0; k < 12; k++) {
      const r = Math.floor(tick), p = tick - r;
      const { from, to, mutual } = match.trades[r * 12 + k];
      const color = mutual[r] ? gold : '#ff3359';
      ctx.shadowColor = ctx.strokeStyle = color;
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      disk(from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p, 3, color);
    }
    ctx.restore();
  }

  function chart() {
    const counts = history[history.length - 1];
    const left = 448, width = 246, bottom = 220, height = 144;
    label('种群演化', left, 39, 18, white, 'left');
    label('第 ' + generation + ' 代', 694, 39, 14, gold, 'right');
    ctx.fillStyle = '#24334a';
    ctx.fillRect(left, bottom - height, width, height);
    const bar = width / Math.max(12, history.length);
    history.forEach((row, i) => {
      let y = bottom;
      row.forEach((n, t) => {
        const h = n * height / size;
        ctx.fillStyle = colors[t];
        ctx.fillRect(left + i * bar, y - h, bar + 0.3, h);
        y -= h;
      });
    });
    for (const n of [0, 12, 24]) {
      const y = bottom - n * height / size;
      ctx.fillStyle = '#ffffff24';
      ctx.fillRect(left, y, width, 1);
      label(n, left - 7, y, 10, muted, 'right');
    }
    label('第 ' + (generation + 1 - history.length) + ' 代起', left, 236, 11, muted, 'left');
    label('每列一代 · 共 24 席', 694, 236, 11, muted, 'right');
    names.forEach((name, t) => {
      const y = 273 + t * 35;
      disk(left + 6, y, 6, colors[t]);
      label(name, left + 22, y, 14, white, 'left');
      label(counts[t] + ' 人', 694, y, 14, colors[t], 'right');
    });
  }

  function draw() {
    ctx.fillStyle = '#111c30';
    ctx.fillRect(0, 0, 720, 420);
    disk(207, 210, 166, '#435471');
    disk(207, 210, 164, '#192941');
    if (match && elapsed < 850) beams();
    disk(207, 210, 78, '#0b1428ed');
    const phase = elapsed < 850 ? '交手第 ' + (1 + Math.floor(elapsed / 85)) + ' 轮'
      : elapsed < 1100 ? '前四名加冕' : elapsed < 1400 ? '末四名退场' : '赢家复制';
    label(match ? phase : '第 ' + generation + ' 代', 207, 192, 19, gold);
    label(match ? Math.round(match.total * clamp(elapsed / 850) * 2) / 2 + ' 金币'
      : '24 人 · 每对 10 轮', 207, 219, 14);
    label(match ? '金色合作 · 红色背刺' : '点击角色换性格', 207, 242, 11, muted);
    seats.forEach((_, i) => character(i));
    chart();
  }

  function animate(now) {
    frame = null;
    if (previous !== null) elapsed += Math.min(80, now - previous);
    previous = now;
    if (match && elapsed >= 1750) finish();
    if (!match && automatic && elapsed >= 2100) return begin();
    draw();
    if (match || automatic) frame = requestAnimationFrame(animate);
  }

  function schedule() {
    if (frame !== null) cancelAnimationFrame(frame);
    previous = frame = null;
    if (visible && !document.hidden) frame = requestAnimationFrame(animate);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * dpr);
    canvas.height = Math.round(420 * dpr);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    schedule();
  }

  function sliders() {
    noiseText.textContent = noise.value + '%';
    temptText.textContent = '+' + tempt.value + ' 金';
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 720 / rect.width;
    const y = (event.clientY - rect.top) * 420 / rect.height;
    const i = seats.findIndex(p => Math.hypot(p.x - x, p.y - y) <= 19);
    if (i < 0) return;
    // Keep this generation's scores intact. A colored badge previews the next seat.
    if (match) {
      const lost = match.bottom.indexOf(i);
      const next = lost < 0 ? types[i] : types[match.top[lost]];
      match.edits.set(i, ((match.edits.get(i) ?? next) + 1) % names.length);
      return;
    }
    types[i] = (types[i] + 1) % names.length;
    update();
    schedule();
  });
  step.addEventListener('click', () => { setAuto(false); begin(); });
  auto.addEventListener('click', () => {
    setAuto(!automatic);
    if (automatic && !match) begin();
    else schedule();
  });
  fair.addEventListener('click', () => start([6, 12, 6, 0], 0));
  storm.addEventListener('click', () => start([12, 0, 3, 9], 10));
  reset.addEventListener('click', () => start([6, 6, 6, 6], 0));
  noise.addEventListener('input', sliders);
  tempt.addEventListener('input', sliders);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  start([6, 6, 6, 6], 0);
  resize();
})();
