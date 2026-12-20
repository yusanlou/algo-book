(() => {
  const canvas = document.getElementById('v112-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const score = document.getElementById('v112-score');
  const additive = document.getElementById('v112-pre-add');
  const master = document.getElementById('v112-pre-mul');
  const slider = document.getElementById('v112-chips');
  const chipsLabel = document.getElementById('v112-val-chips');
  const total = document.getElementById('v112-metric-total');
  const formula = document.getElementById('v112-metric-formula');
  const ratio = document.getElementById('v112-metric-ratio');
  const order = document.getElementById('v112-metric-order');

  const W = 720, H = 420, step = 300;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas.style.touchAction = 'none';

  const blue = '#66dfff', pink = '#ff829e', gold = '#ffce60', mint = '#62ffca';
  const chips = { label: '+80', name: '筹码', color: blue, rank: 0 };
  const add = { label: '+15', name: '倍率', color: pink, rank: 1 };
  const mul = { label: '×2.5', name: '叠乘', color: gold, rank: 2, factor: 2.5 };
  const triple = { ...mul, label: '×3', factor: 3 };
  const pure = Array(5).fill(add);
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 5 });
  const center = i => 88 + i * 136;
  let cards = [chips, mul, add, add, mul];
  let stages, comparisons, baseline, drag = null, hover = -1;
  let elapsed = 0, index = 5, playing = false, particles = [];
  let visible = true, frame = 0, last = null, audio;

  function calculate(hand) {
    let c = Number(slider.value), m = 4;
    const results = [{ c, m, value: c * m }];
    for (const card of hand) {
      if (card === chips) c += 80;
      else if (card === add) m += 15;
      else m *= card.factor;
      results.push({ c, m, value: c * m });
    }
    return results;
  }

  function metrics() {
    const { c, m, value } = stages[index];
    total.textContent = fmt(value);
    formula.textContent = fmt(c) + ' 筹码 × ' + fmt(m) + ' 倍率';
    ratio.textContent = (value / baseline).toFixed(2) + '×';
    const gap = comparisons[1].value - stages[5].value;
    order.textContent = index < 5 ? '结算中 ' + index + ' / 5'
      : comparisons[0].value === comparisons[1].value ? '这手牌换序不影响分数'
      : gap ? '先加后乘可多得 ' + fmt(gap) + ' 分' : '已是最佳顺序 · 先加后乘';
  }

  function refresh(hand, animate = false) {
    cards = hand;
    drag = null;
    particles = [];
    elapsed = 0;
    last = null;
    playing = animate;
    index = animate ? 0 : 5;
    chipsLabel.textContent = slider.value;
    stages = calculate(cards);
    baseline = calculate(pure)[5].value;
    comparisons = [-1, 1].map(direction => {
      const sorted = [...cards].sort((a, b) => direction * (a.rank - b.rank));
      return { hand: sorted, value: calculate(sorted)[5].value };
    });
    metrics();
    draw();
    schedule();
  }

  function box(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function text(value, x, y, size, color, align = 'center', width = W) {
    ctx.font = '800 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, width);
  }

  function dot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  const felt = ctx.createRadialGradient(360, 164, 20, 360, 164, 410);
  felt.addColorStop(0, '#125248');
  felt.addColorStop(1, '#061321');

  function joker(i, x, y, lifted, bounce) {
    const { label, name, color } = cards[i];
    ctx.save();
    ctx.translate(x, y - bounce * 13 - (lifted ? 6 : 0));
    if (drag?.moving && drag.i === i) ctx.rotate(0.07);
    ctx.shadowColor = lifted || bounce ? color : '#0009';
    ctx.shadowBlur = lifted || bounce ? 18 : 8;
    ctx.shadowOffsetY = 5;
    box(-58, -77, 116, 154, 12, color);
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    box(-55, -74, 110, 148, 10, '#101529');
    box(-51, -70, 102, 140, 8, color + '19', color + '80');
    text('J', -39, -57, 16, color);
    text('0' + (i + 1), 36, -56, 12, color);
    // Three bells and a two-tone fool's cap.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-20, -26);
    ctx.quadraticCurveTo(-24, -44, -36, -40);
    ctx.quadraticCurveTo(-22, -56, -10, -43);
    ctx.lineTo(0, -62);
    ctx.lineTo(10, -43);
    ctx.quadraticCurveTo(22, -56, 36, -40);
    ctx.quadraticCurveTo(24, -44, 20, -26);
    ctx.fill();
    for (const dx of [-36, 0, 36]) dot(dx, dx ? -40 : -62, 3, '#fff4c6');
    text('◆', 0, -40, 15, '#101529');
    box(-20, -27, 40, 22, 11, '#fff4da');
    for (const dx of [-9, 9]) dot(dx, -18, 3, '#101529');
    text('⌣', 0, -14, 14, '#101529');
    text(label, 0, 19, 35, color);
    box(-42, 41, 84, 23, 6, color);
    text(name, 0, 53, 15, '#101529');
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = felt;
    ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 24)
      for (let y = 0; y < H; y += 24) dot(x, y, 1, '#ffffff10');
    const current = stages[index];
    const age = elapsed - index * step;
    const pulse = playing && index && age < 250 ? Math.sin(Math.PI * age / 250) : 0;
    box(18, 12, 684, 58, 14, '#071421', '#34635f');
    text(playing && index < 5 ? '结算 ' + index + '/5' : '本手得分', 36, 41, 17, mint, 'left');
    text(fmt(current.c), 176, 41, 27, blue);
    text('×', 230, 41, 22, '#a4b5cc');
    text(fmt(current.m), 337, 41, 26, pink, 'center', 170);
    text('=', 446, 41, 24, '#a4b5cc');
    for (const p of particles) {
      ctx.globalAlpha = p.life;
      dot(p.x, p.y, p.r * p.life, p.color);
    }
    ctx.globalAlpha = 1;
    text(fmt(current.value), 577, 41, 34 + pulse * 5, gold, 'center', 210);
    const moving = drag?.moving;
    for (let i = 0; i < 5; i++) {
      const x = center(i);
      if (moving && drag.i === i) {
        box(x - 58, 106, 116, 154, 12, '#0005', mint);
        continue;
      }
      joker(i, x, 183, hover === i, i === index - 1 ? pulse : 0);
    }
    if (moving) joker(drag.i, drag.x, drag.y, true, 0);
    if (playing) {
      const x = Math.max(18, center(Math.min(4, elapsed / step - 1)));
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = mint;
      box(18, 267, x - 18, 3, 1, mint);
      dot(x, 268, 5, '#fff');
      if (index && age < step) {
        ctx.globalAlpha = 1 - age / step;
        const cx = center(index - 1);
        box(cx - 57, 105, 114, 153, 12, '#fff4');
        text('+' + fmt(current.value - stages[index - 1].value), cx, 96 - age / 16, 21, '#fff', 'center', 130);
      }
      ctx.restore();
    }
    text('点牌换效果 · 拖动交换 · 点下方方案排序', 28, 288, 15, '#dbfff2', 'left');
    text('纯叠加（5 张 +15） ' + fmt(baseline), 691, 288, 16, pink, 'right');
    comparisons.forEach(({ hand, value }, i) => {
      const x = 19 + 347 * i, color = i ? mint : pink;
      box(x, 307, 335, 98, 13, '#081524', color);
      text(i ? '先加后乘' : '先乘后加', x + 16, 337, 18, color, 'left');
      text(fmt(value), x + 319, 337, 26, '#fff', 'right', 199);
      hand.forEach((card, j) => {
        const cx = x + 42 + j * 63;
        box(cx - 27, 361, 54, 30, 6, card.color + '22');
        text(card.label, cx, 376, 16, card.color);
      });
    });
  }

  function trigger() {
    if (audio?.state === 'running') {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const t = audio.currentTime;
      osc.frequency.value = 220 * 2 ** (index / 5);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
    if (stages[index].value < baseline * 3 && stages[index].value < 10000) return;
    for (let i = 0; i < 65; i++) {
      particles.push({
        x: 490 + Math.random() * 175, y: 70 + Math.random() * 26,
        vx: Math.random() * 0.09 - 0.045, vy: 0.06 + Math.random() * 0.15,
        life: 1, r: 2 + Math.random() * 7, color: ['#ff4530', '#ff922e', gold][i % 3]
      });
    }
  }

  function schedule() {
    if (!frame && visible && playing) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!visible || !playing) return;
    const dt = last === null ? 0 : Math.min(now - last, 80);
    last = now;
    elapsed += dt;
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y -= p.vy * dt;
      p.life -= dt / 580;
    }
    particles = particles.filter(p => p.life > 0);
    if (index < 5 && elapsed >= (index + 1) * step) {
      index++;
      metrics();
      trigger();
    }
    playing = elapsed < step * 5 + 600;
    draw();
    schedule();
  }

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * W / rect.width;
    const y = (e.clientY - rect.top) * H / rect.height;
    const slot = Math.round((x - 88) / 136);
    const i = slot >= 0 && slot < 5 && Math.abs(x - center(slot)) <= 58 && y >= 93 && y <= 260 ? slot : -1;
    const panel = y >= 307 && y <= 405 ? (x >= 19 && x <= 354 ? 0 : x >= 366 && x <= 701 ? 1 : -1) : -1;
    return { x, y, i, panel };
  }

  canvas.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    const p = point(e);
    if (p.i < 0 && p.panel < 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { ...p, id: e.pointerId, startX: p.x, startY: p.y };
  });
  canvas.addEventListener('pointermove', e => {
    if (drag && drag.id !== e.pointerId) return;
    const p = point(e);
    hover = p.i;
    if (drag && drag.i >= 0) {
      drag.moving ||= Math.hypot(p.x - drag.startX, p.y - drag.startY) > 6;
      drag.x = p.x;
      drag.y = p.y;
    }
    canvas.style.cursor = drag?.moving ? 'grabbing' : hover >= 0 ? 'grab' : p.panel >= 0 ? 'pointer' : 'default';
    draw();
  });
  canvas.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { i, panel, moving } = drag;
    const p = point(e);
    drag = null;
    hover = -1;
    canvas.style.cursor = 'pointer';
    if (panel >= 0 && panel === p.panel) return refresh(comparisons[panel].hand, true);
    if (i < 0 || p.i < 0 || (moving && i === p.i)) return draw();
    const hand = [...cards];
    if (i !== p.i) [hand[i], hand[p.i]] = [hand[p.i], hand[i]];
    else hand[i] = hand[i] === chips ? add : hand[i] === add ? mul : chips;
    refresh(hand);
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (drag?.id === e.pointerId) {
      drag = null;
      hover = -1;
      draw();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    hover = -1;
    draw();
  });
  score.addEventListener('click', () => {
    if (window.AudioContext) {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    }
    refresh(cards, true);
  });
  additive.addEventListener('click', () => refresh(pure));
  master.addEventListener('click', () => refresh([chips, add, triple, triple, triple]));
  slider.addEventListener('input', () => refresh(cards));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = null;
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    }).observe(canvas);
  }
  refresh(cards);
})();
