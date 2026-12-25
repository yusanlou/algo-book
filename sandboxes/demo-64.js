(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v64-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const depth = get('v64-slider-depth'), depthLabel = get('v64-val-depth');
  const priceBox = get('v64-box-price'), priceLabel = get('v64-metric-price');
  const slipLabel = get('v64-metric-slip'), poolLabel = get('v64-metric-pool');
  const kLabel = get('v64-metric-k');
  const gold = '#ffcf68', iron = '#94caff', mint = '#59e4bd', red = '#ff8b82';
  const white = '#eff5ff', muted = '#9bafc6', grid = '#2b4057';
  const left = 60, right = 458, top = 79, bottom = 335;
  const fmt = n => Number(n.toFixed(2)).toLocaleString('en-US');
  const spot = stock => k / stock ** 2;
  let base, k, x, history, order, drag, motion, maxX, maxY;
  let visible = true, frame = 0, previous = null;
  const X = stock => left + (right - left) * stock / maxX;
  const Y = cash => bottom - (bottom - top) * cash / maxY;

  function label(value, px, py, color = muted, size = 12, align = 'left', width = 430) {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, px, py, width);
  }

  function box(px, py, w, h, color, radius = 8) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(px, py, w, h, radius);
    ctx.fill();
  }

  function line(points, color, width = 1, dash = []) {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function orb(px, py, radius, color) {
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function chart() {
    const px = X(x), py = Y(k / x), p = spot(x);
    box(10, 10, 464, 400, '#111f31');
    label('精铁交易所', 25, 34, white, 17);
    label('x × y = ' + fmt(k), 457, 34, gold, 15, 'right');
    label('城池资金池 y（金）', 25, 60);
    label('切线斜率 −P  ·  P = y / x = ' + fmt(p), 457, 60, mint, 12, 'right', 290);
    for (let i = 0; i <= 4; i++) {
      const sx = maxX * i / 4, sy = maxY * i / 4;
      line([[X(sx), top], [X(sx), bottom]], grid);
      line([[left, Y(sy)], [right, Y(sy)]], grid);
      label(fmt(Math.round(sy)), left - 7, Y(sy), muted, 11, 'right', 42);
      label(fmt(sx), X(sx), bottom + 14, muted, 11, 'center', 47);
    }
    line([[left, top], [left, bottom], [right, bottom]], '#59718b');
    label('城池精铁库存 x（吨）', right, 370, white, 12, 'right');
    label('左右拖动金球调节库存', 25, 370);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    const curve = [];
    for (let i = 1; i <= 500; i++) {
      const stock = maxX * i / 500;
      curve.push([X(stock), Y(k / stock)]);
    }
    ctx.shadowColor = gold;
    ctx.shadowBlur = 9;
    line(curve, gold, 2.5);
    ctx.shadowBlur = 0;
    if (order && order.from !== x) {
      // Difference between the initial spot quote and the actual settlement.
      const a = order.from, start = [X(a), Y(k / a)];
      const quote = [px, Y(k / a - spot(a) * (x - a))];
      const color = x < a ? red : mint;
      line([start, quote, [px, py], start], color, 1.5, [5, 4]);
      ctx.fillStyle = color + '38';
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const stock = a + (x - a) * i / 12;
        orb(X(stock), Y(k / stock), i ? 2.5 : 6, '#ffefbcc0');
      }
    }
    line([[left, py], [px, py], [px, bottom]], '#b7c7dc99', 1, [3, 4]);
    line([[left, Y(2 * k / x)], [right, Y(k / x - p * (maxX - x))]], mint, 1.6, [7, 4]);
    ctx.restore();
    ctx.save();
    ctx.shadowBlur = 18;
    ctx.shadowColor = gold;
    orb(px, py, 10, gold);
    orb(px - 2, py - 2, 4, '#fff9de');
    ctx.restore();
    const tx = Math.min(right - 137, Math.max(left, px - 68));
    const ty = py < top + 43 ? py + 26 : py - 27;
    box(tx, ty - 12, 137, 24, '#07111fea');
    label('(' + fmt(x) + ', ' + fmt(k / x) + ')', tx + 68, ty, gold, 12, 'center', 127);

    const amount = order ? order.from - x : 0;
    let note = '均衡价 10 金/吨  ·  买入减少库存，卖出增加库存';
    if (order && order.arb) note = motion ? 'NPC 行商正在套利，价格逐渐回到 10 金/吨' : '套利完成  ·  已回到均衡价';
    else if (amount) {
      const avg = k / (order.from * x);
      note = (amount > 0 ? '买入 ' : '卖出 ') + fmt(Math.abs(amount)) + ' 吨  ·  均价 ' +
        fmt(avg) + ' 金/吨  ·  阴影差价 ' + fmt(Math.abs(amount * (avg - spot(order.from)))) + ' 金';
    } else if (drag) note = '向左买入，向右卖出';
    else if (order) note = '库存已到下限，无法继续买入';
    label(note, 25, 394, gold, 13);
  }

  function tank(cx, value, norm, coins) {
    const color = coins ? gold : iron;
    label(coins ? '金币库' : '精铁堆', cx, 60, color, 14, 'center');
    box(cx - 41, 78, 82, 120, grid);
    box(cx - 39, 80, 78, 116, '#091524');
    const rows = 12 * value / (value + norm);
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 38, 195 - rows * 9, 76, rows * 9);
    ctx.clip();
    for (let row = 0; row < 12; row++) {
      for (let column = -1; column <= 1; column++) {
        const bx = cx + column * 24 - 11, by = 187 - row * 9;
        box(bx, by, 22, 8, coins ? '#ba7626' : '#547697', coins ? 4 : 2);
        box(bx + 1, by, 20, 5, color, coins ? 3 : 1);
      }
    }
    ctx.restore();
    line([[cx - 39, 141], [cx + 39, 141]], '#ffffff88', 1, [3, 4]);
    label(fmt(value) + (coins ? ' 金' : ' 吨'), cx, 216, white, 13, 'center', 94);
  }

  function ticker() {
    const p = spot(x), color = p > 10.000001 ? red : p < 9.999999 ? mint : gold;
    box(484, 10, 226, 225, '#152538');
    label('城池储备', 499, 32, white, 15);
    label('虚线为均衡量', 695, 32, muted, 11, 'right');
    tank(545, x, base, false);
    tank(649, k / x, base * 10, true);
    box(484, 245, 226, 165, '#152538');
    label('现货走势', 499, 268, white, 15);
    label(fmt(p) + ' 金/吨', 695, 268, color, 14, 'right', 122);
    const low = Math.min(9, ...history), high = Math.max(11, ...history);
    const height = v => 373 - 76 * (v - low) / (high - low);
    line([[500, height(10)], [694, height(10)]], muted, 1, [4, 4]);
    const points = history.map((v, i) => [500 + 194 * i / (history.length - 1), height(v)]);
    line(points, color, 2.3);
    orb(694, height(p), 4, color);
    label('低 ' + fmt(Math.min(...history)), 500, 392, mint, 12, 'left', 92);
    label('高 ' + fmt(Math.max(...history)), 695, 392, red, 12, 'right', 92);
    priceBox.style.borderColor = priceLabel.style.color = color;
  }

  function render() {
    ctx.fillStyle = '#081321';
    ctx.fillRect(0, 0, 720, 420);
    chart();
    ticker();
    priceLabel.textContent = fmt(spot(x)) + ' 金/吨';
    poolLabel.textContent = fmt(x) + '吨 × ' + fmt(k / x) + '金';
    const slip = order && !order.arb ? Math.abs(order.from / x - 1) * 100 : 0;
    slipLabel.textContent = '上笔交易滑点：' + slip.toFixed(1) + '%';
  }

  function update(stock) {
    x = stock;
    history.push(spot(x));
    history.shift();
    render();
  }

  function schedule() {
    if (!visible || document.hidden || !motion) {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
    } else if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const m = motion;
    m.elapsed += previous === null ? 0 : now - previous;
    previous = now;
    const t = Math.min(1, m.elapsed / m.duration);
    const progress = order.arb ? 1 - (1 - t) ** 4 : t * t * (3 - 2 * t);
    if (t === 1) motion = null;
    if (order.arb) scale(order.from + (base - order.from) * progress, base);
    update(t === 1 ? m.to : order.from + (m.to - order.from) * progress);
    schedule();
  }

  function scale(a, b) {
    maxX = Math.max(2 * base, 1.15 * Math.max(a, b));
    maxY = Math.max(20 * base, 1.15 * k / Math.min(a, b));
  }

  function trade(quantity) {
    drag = null;
    // Settle rapid clicks in sequence. NPC arbitrage can be interrupted.
    if (motion && !order.arb) update(motion.to);
    const arb = quantity === 0;
    const to = arb ? base : Math.max(base / 20, x - quantity);
    order = { from: x, arb };
    scale(x, to);
    previous = null;
    motion = { to, elapsed: 0, duration: arb ? 1900 : 520 };
    schedule();
  }

  function reset() {
    motion = order = drag = null;
    schedule();
    const d = Number(depth.value);
    k = Math.round(100000 * d);
    base = x = Math.sqrt(k / 10);
    history = Array(96).fill(10);
    scale(x, x);
    depthLabel.textContent = (d < 0.8 ? '偏远小渔村' : d < 2 ? '中型港' : '帝国首都') +
      ' (' + d.toFixed(1) + '×)';
    kLabel.textContent = '恒定乘积 k = ' + fmt(k);
    render();
  }

  get('v64-buy-small').addEventListener('click', () => trade(10));
  get('v64-buy-whale').addEventListener('click', () => trade(45));
  get('v64-sell-dump').addEventListener('click', () => trade(-60));
  get('v64-arb').addEventListener('click', () => trade(0));
  get('v64-reset').addEventListener('click', reset);
  depth.addEventListener('input', reset);

  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * 720 / rect.width;
    const py = (e.clientY - rect.top) * 420 / rect.height;
    if (drag || e.button !== 0 || Math.hypot(px - X(x), py - Y(k / x)) > 28) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, start: e.clientX };
    motion = null;
    schedule();
    order = { from: x, arb: false };
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const delta = (e.clientX - drag.start) * 720 / canvas.getBoundingClientRect().width;
    const stock = Math.max(base / 20, Math.min(maxX * 0.97, order.from + delta * maxX / (right - left)));
    maxY = Math.max(20 * base, 1.15 * k / Math.min(stock, order.from));
    update(stock);
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (drag && drag.id === e.pointerId) drag = null;
  });

  function resize() {
    const ratio = Math.max(1, canvas.getBoundingClientRect().width / 720) * (window.devicePixelRatio || 1);
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    render();
  }

  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  reset();
  resize();
})();
