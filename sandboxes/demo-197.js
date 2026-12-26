(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v197-canvas');
  if (!canvas) return;
  const buy = get('v197-buy'), sell = get('v197-sell');
  const hype = get('v197-hype'), item = get('v197-item');
  const speed = get('v197-slider-spd'), amplitude = get('v197-slider-amp');
  const speedLabel = get('v197-val-spd'), ampLabel = get('v197-val-amp');
  const assets = get('v197-metric-cash'), box = get('v197-box-cash');
  const inventory = get('v197-metric-stock'), season = get('v197-metric-season');
  const price = get('v197-metric-price');
  const c = canvas.getContext('2d'), ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * ratio);
  canvas.height = Math.round(420 * ratio);
  c.scale(canvas.width / 720, canvas.height / 420);
  c.lineJoin = 'round';

  const year = 365, tau = 2 * Math.PI, base = 2500; // All accounting in cents.
  const mint = '#54f2bc', orange = '#ff9a52', gold = '#ffd064';
  const white = '#f4f9ff', muted = '#a7b9cf', blue = '#72dfff';
  const seasons = [['🌸 春', '#ffa5c6'], ['☀️ 夏', '#ffdc76'],
    ['🍁 秋', '#ff995b'], ['❄️ 冬', '#90cbff']];
  const products = [
    { name: '🍧 夏日刨冰', peak: 180, hint: '听说王妃最近迷上了冰凉甜品…',
      tip: '酷暑将至，刨冰需求看涨…', firstEvent: 26 },
    { name: '🧥 鹅绒冬袄', peak: 0, hint: '听说王子正为北境之行挑选冬袄…',
      tip: '寒潮将至，冬袄需求看涨…', firstEvent: 62 }
  ];
  let day = 70, cash = 100000, active = 0, popup = null;
  const date = d => ((d % year) + year) % year;
  const quarter = d => Math.floor(date(d - 45) * 4 / year);
  const money = cents => '¥' + (cents / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  const total = () => products[0].qty + products[1].qty;
  const fee = p => p.qty * 4;
  const current = p => p.history.get(day);

  function quote(p, d, center) {
    const annual = +amplitude.value / 100 * Math.cos(tau * (d - p.peak) / year);
    const weekly = 0.15 * Math.cos(tau * d / 7);
    const viral = 3.6 * Math.exp(-Math.pow((d - center) / 5, 2));
    const value = Math.round(base * Math.max(0.1, 1 + annual + weekly + viral));
    return { annual, weekly, viral, value };
  }

  function reset() {
    cash = 100000;
    for (const p of products) {
      p.qty = p.cost = 0;
      p.history = new Map();
      p.trades = [];
      p.center = -Infinity;
      p.next = day + p.firstEvent;
      // Seed the preceding year with historical quotes, never with player trades.
      for (let d = day - 350; d <= day; d++) {
        const center = p.next - 8 - 95 * Math.max(1, Math.round((p.next - 8 - d) / 95));
        p.history.set(d, quote(p, d, center));
      }
    }
  }

  function trigger(p) {
    p.center = day + 8;
    p.next = day + 85 + Math.floor(Math.random() * 31);
    p.history.set(day, quote(p, day, p.center));
  }

  function advance() {
    day++;
    for (const p of products) {
      cash -= fee(p);
      p.cost += fee(p);
      if (day === p.next) trigger(p);
      else p.history.set(day, quote(p, day, p.center));
      p.history.delete(day - 351);
      p.trades = p.trades.filter(t => t.day >= day - 350);
    }
  }

  function rumor(p) {
    const left = p.center - day;
    if (left > 0) return `📱 突发：王城网红带火同款，未来 ${left} 天价格冲顶！`;
    if (left === 0) return '🔥 网红热度今天见顶！仓库里的货准备好了吗？';
    if (left >= -9) return '📰 酒馆风声：客人散了，热度正在消退，小心压货！';
    if (p.next - day <= 5) return '📰 酒馆风声：' + p.hint;
    const until = date(p.peak - day);
    if (until <= 65) return '📰 酒馆风声：' + p.tip;
    if (current(p).annual < -0.2) return '📰 酒馆风声：淡季货便宜，囤货可别忘了算仓储费。';
    return '📰 酒馆风声：周末集市人多，逢高出货能多赚几枚金币。';
  }

  const buyText = buy.textContent;
  const broke = () => !total() && cash < 5000;
  function refresh() {
    const p = products[active], q = current(p);
    const wealth = products.reduce((sum, a) => sum + a.qty * current(a).value, cash);
    assets.textContent = money(wealth);
    box.classList.toggle('good', wealth >= 100000);
    box.classList.toggle('bad', wealth < 100000);
    inventory.textContent = `共 ${total()}/100 件（仓储费 ${money(total() * 4)}/天）`;
    const trend = q.viral > 0.35 ? '爆红' : q.annual > .18 ? '旺季' : q.annual < -.18 ? '淡季' : '平淡';
    season.textContent = seasons[quarter(day)][0] + '季 · ' + trend;
    price.textContent = `${p.name} · ${money(q.value)} / 件`;
    speedLabel.textContent = (+speed.value).toFixed(2).replace(/0$/, '') + '×';
    ampLabel.textContent = amplitude.value + '%';
    item.textContent = '🔄 切换至 ' + products[1 - active].name;
    buy.textContent = broke() ? '重新开店 · ¥1,000' : buyText;
    hype.disabled = day <= p.center + 9;
    draw();
  }

  function notify(message, color) {
    popup = { message, color, age: 0 };
    refresh();
    start();
  }

  function trade(isBuy) {
    const p = products[active], value = current(p).value;
    if (isBuy && broke()) {
      reset();
      return notify('重新开张！', mint);
    }
    if (isBuy && total() + 20 > 100) return notify('仓库已满，先卖出一些货', orange);
    if (isBuy && cash < value * 20) return notify('现金不足，等低价或卖货回款', orange);
    if (!isBuy && !p.qty) return notify('这件商品还没有库存', orange);
    const units = isBuy ? 20 : p.qty;
    const amount = units * value, gain = amount - p.cost;
    cash += isBuy ? -amount : amount;
    p.qty = isBuy ? p.qty + units : 0;
    p.cost = isBuy ? p.cost + amount : 0;
    p.trades.push({ day, value, isBuy });
    if (isBuy) notify('进货 +20 件   −' + money(amount), mint);
    else notify((gain >= 0 ? '净赚 +' : '亏损 −') + money(Math.abs(gain)), gain >= 0 ? gold : orange);
  }

  buy.onclick = () => trade(true);
  sell.onclick = () => trade(false);
  item.onclick = () => { active = 1 - active; popup = null; refresh(); };
  hype.onclick = () => { trigger(products[active]); refresh(); };
  speed.oninput = () => { refresh(); start(); };
  amplitude.oninput = () => {
    for (const p of products) p.history.set(day, quote(p, day, p.center));
    refresh();
  };

  const left = 45, right = 702, top = 105, bottom = 339;
  const x = d => right - (day + 15 - d) * (right - left) / year;
  const y = v => bottom - v / 15000 * (bottom - top);
  function label(text, px, py, color = white, size = 12, align = 'left', weight = 500) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(text, px, py);
  }

  function line(points, color, width = 1, dash = []) {
    c.beginPath();
    for (const [px, py] of points) c.lineTo(px, py);
    c.setLineDash(dash);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
    c.setLineDash([]);
  }

  function calendar() {
    for (let d = day - 350; d < day + 15;) {
      const index = quarter(d), [name, tint] = seasons[index];
      let end = d + 1;
      while (end < day + 15 && quarter(end) === index) end++;
      c.fillStyle = tint + '13';
      c.fillRect(x(d), top - 25, x(end) - x(d), bottom - top + 25);
      const limit = Math.min(x(end), right - 80);
      if (limit - x(d) > 50) label(name, (x(d) + limit) / 2, 93, tint, 13, 'center');
      d = end;
    }
    for (let v = 0; v <= 150; v += 25) {
      const py = y(v * 100);
      line([[left, py], [right, py]], '#ffffff20');
      label('¥' + v, left - 7, py, muted, 11, 'right');
    }
    for (let d = day - 350; d < day - 12; d++) {
      if (date(d) % 45 || date(d) === 360) continue;
      line([[x(d), top], [x(d), bottom]], '#ffffff12');
      label('D' + date(d), x(d), 354, muted, 11, 'center');
    }
  }

  function forecast(p) {
    const upper = [], lower = [], mid = [];
    for (let i = 0; i <= 15; i++) {
      const d = day + i, value = quote(p, d, p.center).value;
      const spread = 420 * Math.sqrt(i);
      upper.push([x(d), y(value + spread)]);
      lower.push([x(d), y(Math.max(0, value - spread))]);
      mid.push([x(d), y(value)]);
    }
    c.save();
    c.shadowBlur = 7;
    c.shadowColor = '#ffffff88';
    c.beginPath();
    for (const point of upper.concat(lower.slice().reverse())) c.lineTo(...point);
    c.fillStyle = '#ffffff29';
    c.fill();
    for (const path of [upper, lower, mid]) line(path, '#ffffffbc', 1, [3, 3]);
    c.restore();
    label('+15天', right, 354, white, 10, 'right');
  }

  function chart(p) {
    const annual = [], weekly = [], viral = [], market = [];
    for (const [d, q] of p.history) {
      annual.push([x(d), y(base * (1 + q.annual))]);
      weekly.push([x(d), y(base * (1 + q.weekly))]);
      viral.push([x(d), y(base * (1 + q.viral))]);
      market.push([x(d), y(q.value)]);
    }
    line(annual, '#c09affad', 1.6);
    line(weekly, '#64eab85c');
    line(viral, '#ffd06477', 1.5);
    line(market, blue, 2.2);
    for (let i = 1; i < market.length; i++) {
      if (viral[i][1] < y(base * 1.2)) line([market[i - 1], market[i]], gold, 2.7);
    }
    forecast(p);
    const now = x(day), py = y(current(p).value);
    c.save();
    c.shadowColor = blue;
    c.shadowBlur = 9;
    line([[now, top], [now, bottom]], white, 1.6);
    c.fillStyle = white;
    c.beginPath();
    c.arc(now, py, 4, 0, tau);
    c.fill();
    c.restore();
    label('今日 Today', right - 3, 93, white, 12, 'right', 700);
    for (const t of p.trades) {
      const px = x(t.day), ty = y(t.value), dir = t.isBuy ? 1 : -1;
      c.fillStyle = t.isBuy ? mint : orange;
      c.beginPath();
      c.moveTo(px, ty);
      c.lineTo(px - 6, ty + dir * 11);
      c.lineTo(px + 6, ty + dir * 11);
      c.closePath();
      c.fill();
      c.strokeStyle = '#0b172b';
      c.lineWidth = 1;
      c.stroke();
    }
  }

  function draw() {
    const p = products[active];
    c.fillStyle = '#0e1729';
    c.fillRect(0, 0, 720, 420);
    label(p.name, 16, 23, white, 18, 'left', 750);
    label('D' + date(day) + ' · ' + money(current(p).value), 151, 23, blue, 16, 'left', 700);
    label(`现金 ${money(cash)}    🍧 ${products[0].qty} 件    🧥 ${products[1].qty} 件`, right, 23, white, 14, 'right');
    c.fillStyle = '#20304a';
    c.fillRect(14, 44, 692, 30);
    label(rumor(p), 24, 59, gold, 14);
    calendar();
    chart(p);
    label('━ 市价 / 需求', 27, 390, blue);
    label('─ 季节', 148, 390, '#c09aff');
    label('─ 周末', 226, 390, mint);
    label('─ 爆款', 306, 390, gold);
    label('┄ 15 天预测', 384, 390);
    label('▲ 进货', 505, 390, mint);
    label('▼ 清仓', 586, 390, orange);
    if (popup) {
      c.save();
      c.globalAlpha = Math.min(1, (2 - popup.age) * 2);
      const py = 188 - popup.age * 22;
      c.fillStyle = '#081120ed';
      c.fillRect(179, py - 26, 362, 52);
      label(popup.message, 360, py, popup.color, 24, 'center', 800);
      c.restore();
    }
  }

  let visible = false, frame = null, last = null, elapsed = 0;
  function start() {
    if (visible && frame === null && (+speed.value || popup)) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    frame = null;
    const dt = last === null ? 0 : Math.min((time - last) / 1000, .25);
    last = time;
    elapsed += dt * +speed.value * 3;
    const animating = !!popup;
    if (popup && (popup.age += dt) >= 2) popup = null;
    if (elapsed >= 1) {
      while (elapsed >= 1) { advance(); elapsed--; }
      refresh();
    } else if (animating) draw();
    start();
    if (frame === null) last = null;
  }
  function run(on) {
    visible = on;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = last = null;
    start();
  }
  reset();
  refresh();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => run(entries[entries.length - 1].isIntersecting)).observe(canvas);
  } else run(true);
})();
