(() => {
  const byId = id => document.getElementById(id);
  const canvas = byId('v111-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const draw = byId('v111-draw'), sim = byId('v111-sim'), reset = byId('v111-reset');
  const deck = byId('v111-N'), core = byId('v111-K'), size = byId('v111-n');
  const deckLabel = byId('v111-val-N'), coreLabel = byId('v111-val-K'), sizeLabel = byId('v111-val-n');
  const box = byId('v111-box-p1'), hit = byId('v111-metric-p1'), miss = byId('v111-metric-p0');
  const rounds = byId('v111-metric-sim'), observed = byId('v111-metric-obs');
  const maxCore = +core.max;
  const W = 720, H = 420, gold = '#ffda77', blue = '#67d8ff', muted = '#a2b8d1';
  let N, K, n, probabilities, counts, total, hand, hits, hover;
  let remaining, progress, frame = 0, last = null, visible = !('IntersectionObserver' in window);

  function comb(a, b) {
    if (b < 0 || b > a) return 0;
    let result = 1;
    for (let i = 1; i <= Math.min(b, a - b); i++) result = result * (a - i + 1) / i;
    return result;
  }

  function percent(p, digits = 1) {
    if (p === 0 || p === 1) return p * 100 + '%';
    const value = (100 * p).toFixed(digits);
    if (+value === 0) return '<' + (10 ** -digits).toFixed(digits) + '%';
    if (+value === 100) return '>' + (100 - 10 ** -digits).toFixed(digits) + '%';
    return value + '%';
  }

  function stats() {
    rounds.textContent = total.toLocaleString('zh-CN') + ' 局';
    observed.textContent = '实测至少 1 张：' + (total ? percent((total - counts[0]) / total) : '—');
    draw.disabled = sim.disabled = remaining > 0;
  }

  function configure() {
    N = +deck.value;
    core.max = Math.min(maxCore, N);
    K = Math.min(+core.value, N);
    core.value = K;
    n = +size.value;
    deckLabel.textContent = N + ' 张';
    coreLabel.textContent = K + ' 张';
    sizeLabel.textContent = n + ' 张';
    const ways = comb(N, n);
    probabilities = Array.from({ length: Math.min(K, n) + 1 }, (_, k) =>
      comb(K, k) * comb(N - K, n - k) / ways);
    counts = probabilities.map(() => 0);
    total = remaining = hits = 0;
    progress = 1;
    hover = -1;
    hand = Array(n).fill(null);
    hit.textContent = percent(1 - probabilities[0]);
    miss.textContent = '卡手(0张)风险：' + percent(probabilities[0]);
    box.classList.toggle('good', probabilities[0] <= 0.5);
    box.title = '至少一张核心牌的概率 = 1 − ' + percent(probabilities[0], 3);
    stats();
    requestPaint();
  }

  // Each card leaves the deck until the next hand.
  function deal() {
    hits = 0;
    for (let i = 0; i < n; i++) {
      hand[i] = Math.random() * (N - i) < K - hits;
      if (hand[i]) hits++;
    }
    counts[hits]++;
    total++;
  }

  function label(text, x, y, color = muted, px = 14, align = 'center') {
    ctx.font = '600 ' + px + 'px system-ui, "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function gradient(y, end, top, bottom) {
    const fill = ctx.createLinearGradient(0, y, 0, end);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    return fill;
  }

  function rect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function card(target, i) {
    const offset = i - (n - 1) / 2;
    const u = offset / Math.max(2, (n - 1) / 2);
    const t = Math.max(0, Math.min(1, progress * 1.35 - i * 0.35 / n));
    const ease = 1 - (1 - t) ** 3;
    const ink = target ? gold : '#a6c9ea';
    ctx.save();
    ctx.translate(360 + offset * Math.min(88, 640 / n) * ease, 116 + (19 * u * u - 22) * ease);
    ctx.rotate(u * 0.19 * ease);
    ctx.globalAlpha = 0.45 + 0.55 * ease;
    ctx.shadowColor = target ? '#ffbb42ad' : '#030914';
    ctx.shadowBlur = target ? 17 : 8;
    rect(-31, -44, 62, 88, 8, target ? gradient(-44, 44, '#995917', '#432509')
      : gradient(-44, 44, '#304d70', '#14243c'),  target ? gold : '#658bad');
    ctx.shadowBlur = 0;
    rect(-27, -40, 54, 80, 5, '#ffffff04', target ? '#ffd98599' : '#91b6de44');
    label('◆', -19, -30, ink, 9);
    label('◆', 19, 30, ink, 9);
    ctx.rotate(Math.PI / 4);
    rect(-15, -15, 30, 30, 4, '#0a152844', ink);
    ctx.rotate(-Math.PI / 4);
    label(target === null ? '?' : target ? '★' : '◇', 0, 0, ink, 22);
    label(target === null ? '待发' : target ? '核心' : '普通', 0, 30, ink, 11);
    ctx.restore();
  }

  const left = 61, width = 638, base = 372;
  function chart() {
    const step = width / counts.length;
    const freq = counts.map(c => total ? c / total : 0);
    const ceiling = Math.ceil(Math.max(...probabilities, ...freq) * 5) / 5;
    const y = p => base - 122 * p / ceiling;
    label('核心牌张数分布', 23, 201, '#eef6ff', 17, 'left');
    if (hover >= 0) {
      label(hover + ' 张   理论 ' + percent(probabilities[hover], 3) + '    实测 ' +
        (total ? percent(freq[hover], 2) + '（' + counts[hover] + ' 局）' : '—'), 697, 201, gold, 14, 'right');
    } else {
      label('▰  理论概率', 535, 201, blue);
      label('●  实测频率', 651, 201, gold);
    }
    for (let j = 0; j <= 4; j++) {
      const p = ceiling * j / 4;
      label(Math.round(p * 100) + '%', left - 10, y(p), muted, 12, 'right');
      ctx.fillStyle = j ? '#263c56' : '#47627f';
      ctx.fillRect(left, y(p), width, 1);
    }
    probabilities.forEach((p, k) => {
      const x = left + step * (k + 0.5), w = Math.min(84, step * 0.58);
      const active = hover === k || (hover < 0 && total && hits === k);
      if (active) rect(x - step * 0.47, 222, step * 0.94, 186, 8, '#82caff11');
      if (p) {
        ctx.shadowBlur = 11;
        ctx.shadowColor = '#26baff66';
        rect(x - w / 2, y(p), w, base - y(p), [5, 5, 0, 0],
          gradient(y(p), base, '#4bbfff', '#174b93'));
        ctx.shadowBlur = 0;
        ctx.fillStyle = blue;
        ctx.fillRect(x - w / 2 + 3, y(p), w - 6, Math.min(2, base - y(p)));
      }
      label(percent(p), x, Math.min(y(p), y(freq[k])) - 15, blue, step < 70 ? 12 : 14);
      label(k + ' 张', x, 394, active ? gold : muted, 14);
      if (total) {
        ctx.beginPath();
        ctx.arc(x, y(freq[k]), 5.5, 0, 2 * Math.PI);
        ctx.fillStyle = gold;
        ctx.shadowColor = '#ffbf31';
        ctx.shadowBlur = 9;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#603b0e';
        ctx.stroke();
      }
    });
  }

  function paint() {
    ctx.fillStyle = gradient(0, H, '#192e48', '#0a1425');
    ctx.fillRect(0, 0, W, H);
    label('起手牌   /   ' + n + ' 张', 23, 25, '#edf6ff', 17, 'left');
    label(remaining ? '模拟中   ' + (1000 - remaining) + ' / 1000' :
      total ? '本手抽中 ' + hits + ' 张核心牌' : '点击发牌，查看起手结果',
      697, 25, hits ? gold : muted, 15, 'right');
    hand.forEach(card);
    ctx.fillStyle = '#334b65';
    ctx.fillRect(20, 176, remaining ? 680 * (1 - remaining / 1000) : 680, 2);
    chart();
  }

  function requestPaint() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const dt = last === null ? 0 : Math.min(80, now - last);
    last = now;
    if (remaining && progress >= 1) {
      const batch = Math.min(50, remaining);
      for (let i = 0; i < batch; i++) deal();
      remaining -= batch;
      progress = 0;
      stats();
    }
    progress = Math.min(1, progress + dt / (remaining ? 125 : 430));
    paint();
    if (remaining || progress < 1) requestPaint();
    else last = null;
  }

  function resumeOrPause() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    requestPaint();
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    requestPaint();
  }

  draw.addEventListener('click', () => {
    deal();
    progress = 0;
    stats();
    requestPaint();
  });
  sim.addEventListener('click', () => {
    remaining = 1000;
    progress = 1;
    stats();
    requestPaint();
  });
  reset.addEventListener('click', configure);
  [deck, core, size].forEach(input => input.addEventListener('input', configure));
  canvas.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * W / bounds.width;
    const y = (event.clientY - bounds.top) * H / bounds.height;
    const k = x >= left && x < left + width && y >= 220 && y <= 410
      ? Math.floor((x - left) / width * counts.length) : -1;
    if (hover !== k) {
      hover = k;
      requestPaint();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    hover = -1;
    requestPaint();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      resumeOrPause();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', resumeOrPause);
  window.addEventListener('resize', resize);
  resize();
  configure();
})();
