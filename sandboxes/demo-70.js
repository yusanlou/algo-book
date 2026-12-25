(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v70-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dutch = get('v70-mode-dutch'), sealed = get('v70-mode-vickrey');
  const start = get('v70-start'), grab = get('v70-grab');
  const slider = get('v70-slider-bid'), bidLabel = get('v70-val-bid');
  const valueBox = get('v70-box-val'), profitBox = get('v70-box-profit');
  const valuation = get('v70-metric-val'), hint = get('v70-metric-hint');
  const profit = get('v70-metric-profit'), record = get('v70-metric-record');
  const log = get('v70-log');
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * scale);
  canvas.height = Math.round(420 * scale);
  ctx.scale(canvas.width / 720, canvas.height / 420);

  const relics = [['🔮','虚空魔方'], ['🗡️','龙魂断剑'], ['👑','黄金圣冠'], ['📜','禁咒残卷']];
  const names = ['你', '狂赌土豪', '冷血精算师', '手抖胆小鬼', '抬杠收藏家'];
  const faces = ['🧐','🤑','😎','😰','🤨'];
  const risk = [0, .92, .75, .89, .83];
  const gold = '#ffda82', green = '#69ffc0', red = '#ff797e', pale = '#e6e5f2';
  const random = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const money = n => n + ' 金';
  const signed = n => (n >= 0 ? '+' : '') + money(n);
  const speed = 150, cx = 498, cy = 149, radius = 125;
  let blind = false, phase, lot = -1, bidders, leader, ranking;
  let time = 0, elapsed, price, winner, gain, ended;
  let total = 0, wins = 0, losses = 0;

  function controls() {
    const ready = phase === 'ready', live = phase === 'live';
    const flipping = phase === 'opening';
    dutch.classList.toggle('active-good', !blind);
    sealed.classList.toggle('active-good', blind);
    dutch.disabled = sealed.disabled = live || flipping;
    start.disabled = live || flipping;
    start.textContent = !ready ? '🔔 下一件黑市遗物' : blind ? '✉️ 同时开标' : '🔔 开拍！启动降价钟';
    grab.textContent = blind ? '✉️ 提交报价并开标' : '🔨 我拍了！（立刻成交）';
    grab.disabled = blind ? !ready : !live;
    slider.disabled = !blind || !ready;
    canvas.style.cursor = live ? 'pointer' : 'default';
    bidLabel.textContent = money(+slider.value);
    valuation.textContent = money(bidders[0].value);
    profit.textContent = signed(total);
    profitBox.classList.toggle('good', total >= 0);
    profitBox.classList.toggle('bad', total < 0);
    record.textContent = `战绩：${wins} 胜 · ${losses} 被截胡`;
    hint.textContent = blind ? '最高报价得标，只付第二高价' : '钟价低于真值时拍下就赚钱';
    valueBox.classList.toggle('good', !blind && price < bidders[0].value);
  }

  function prepare(isBlind, next) {
    blind = isBlind;
    phase = 'ready';
    price = 1000;
    elapsed = 0;
    winner = ranking = null;
    if (next) {
      lot++;
      const base = random(45, 82) * 10;
      bidders = names.map((name, i) => {
        const value = i ? base + random(-190, 130) : base;
        return { name, i, value, trigger: Math.floor(value * risk[i]) };
      });
      leader = bidders.slice(1).sort((a, b) => b.trigger - a.trigger)[0];
    }
    slider.value = bidders[0].value;
    log.textContent = blind ? '拖动滑块改变报价。五封暗标同时拆开，同价按座位从左到右优先。'
      : '点击开拍，每秒降 150 金。对手一举牌，你只剩约 0.6 秒！点大钟或红按钮抢拍。';
    controls();
  }

  function finish(person, paid) {
    phase = 'done';
    ended = time;
    winner = person;
    price = paid;
    gain = person.i === 0 ? person.value - paid : 0;
    total += gain;
    if (person.i === 0) wins++;
    else losses++;
    controls();
  }

  function openBids() {
    ranking = bidders.map(b => ({ ...b, bid: b.i ? b.value : +slider.value }))
      .sort((a, b) => b.bid - a.bid || a.i - b.i);
    phase = 'opening';
    elapsed = 0;
    log.textContent = '五封暗标已锁定，正在同时拆封……';
    controls();
  }

  function settleBids() {
    const [first, second] = ranking;
    finish(first, second.bid);
    const me = ranking.find(b => !b.i);
    // Ties favor seat zero, so a truthful win costs the highest rival offer.
    const rival = ranking.find(b => b.i);
    const honest = Math.max(0, me.value - rival.bid);
    const kind = me.bid > me.value ? '高报' : me.bid < me.value ? '低报' : '如实报价';
    const effect = honest > gain
      ? kind + (gain < 0 ? '让你多亏了' : '让你少赚了') + money(honest - gain)
      : kind === '如实报价' ? '如实报价已取得最优收益' : kind + '这次没让你吃亏，也没多赚';
    log.textContent = `${first.name} 报 ${money(first.bid)} 中标，支付第二名${second.name}的报价 ${money(price)}。` +
      `你报 ${money(me.bid)}，净收益 ${signed(gain)}。若按真值 ${money(me.value)} 报价，净收益 ${signed(honest)}。${effect}。`;
  }

  function strike(person) {
    finish(person, person.i ? person.trigger : price);
    log.textContent = person.i ? `${person.name} 抢先以 ${money(price)} 成交！` +
      (price < bidders[0].value ? '你错过了约 ' + money(bidders[0].value - price) + ' 的利润。' : '这个价你买了也赚不到。')
      : `你以 ${money(price)} 拍下${relics[lot % 4][1]}，真值 ${money(person.value)}。` +
        (gain < 0 ? '冤大头亏损！' : gain ? '捡漏成功！' : '刚好回本。') + signed(gain);
  }

  function advance(dt) {
    time += dt;
    elapsed += dt;
    if (phase === 'opening' && elapsed >= .55) settleBids();
    if (phase !== 'live') return;
    price = Math.max(100, 1000 - Math.floor(elapsed * speed));
    valueBox.classList.toggle('good', price < bidders[0].value);
    if (price <= leader.trigger) strike(leader);
  }

  function label(str, x, y, size, color = pale) {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function shape(fill, stroke) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function panel(x, y, w, h, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    shape(fill, stroke);
  }

  function disc(x, y, r, fill, stroke, ratio = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * ratio, 0, 0, Math.PI * 2);
    shape(fill, stroke);
  }

  function stage() {
    const glow = ctx.createRadialGradient(166, 126, 4, 166, 126, 218);
    glow.addColorStop(0, '#85619a');
    glow.addColorStop(.5, '#362740');
    glow.addColorStop(1, '#101521');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 720, 420);
    panel(7, 7, 706, 406, null, '#89683f');
    label(`◆  地下黑市   /   LOT ${String(lot + 1).padStart(2, '0')}  ◆`, 166, 34, 14, gold);
    for (let i = 0; i < 32; i++) {
      const y = 188 - (i * 37 + time * 22) % 132;
      disc(62 + i * 71 % 212, y, 1 + Math.sin(i + time * 3), gold);
    }
    disc(166, 193, 98, '#17101f', '#b48748', .17);
    panel(93, 168, 146, 26, '#4e2838', gold);
    disc(166, 168, 83, '#916244', gold, .18);
    disc(166, 166, 74, '#351c31', gold, .16);
    const [icon, name] = relics[lot % relics.length];
    ctx.shadowColor = gold;
    ctx.shadowBlur = 18;
    label(icon, 166, 111 + Math.sin(time * 3) * 5, 70);
    ctx.shadowBlur = 0;
    label(name, 166, 226, 23, gold);
    label('你的真值  ' + money(bidders[0].value), 166, 255, 16);
  }

  function clock() {
    const fraction = (price - 100) / 900;
    const color = price < bidders[0].value ? green : gold;
    ctx.save();
    ctx.translate(cx, cy);
    disc(0, 0, radius, '#302637', gold);
    disc(0, 0, 116, '#0c1120', '#866444');
    for (let i = 0; i <= 60; i++) {
      ctx.save();
      ctx.rotate((i / 60 - .5) * Math.PI * 1.5);
      ctx.fillStyle = i <= fraction * 60 ? color : '#403a4b';
      ctx.fillRect(-1.5, -110, 3, i % 5 ? 7 : 15);
      ctx.restore();
    }
    ctx.save();
    ctx.rotate((fraction - .5) * Math.PI * 1.5);
    ctx.beginPath();
    ctx.moveTo(0, -115); ctx.lineTo(8, -84); ctx.lineTo(-8, -84);
    shape(red);
    ctx.restore();
    label(winner ? '成交价' : '荷兰降价钟', 0, -51, 16, gold);
    label(money(price), 0, 0, 39, color);
    label(winner ? winner.name + ' 得标' : phase === 'live' ? '点击抢拍！' : '等待开拍', 0, 45, 16);
    label('100', -60, 82, 12);
    label('1000', 60, 82, 12);
    label('◆', 0, 99, 14, gold);
    ctx.restore();
  }

  function envelopes() {
    label(winner ? '第一名得标  ·  第二名定价' : '维克里  /  五封暗标', 500, 34, 17, gold);
    const t = winner ? 1 : ranking ? Math.max(0, (elapsed - .25) / .30) : 0;
    bidders.forEach(b => {
      const rank = ranking ? ranking.findIndex(r => r.i === b.i) : b.i;
      const y = 72 + 43 * (b.i + (rank - b.i) * t);
      const color = winner && rank < 2 ? (rank ? green : gold) : pale;
      panel(322, y - 18, 358, 36, '#242439', color);
      const opened = ranking && elapsed >= .14;
      label(opened ? '📨' : '✉️', 350, y, 21);
      label(b.name, 435, y, 15, color);
      label(opened ? money(ranking[rank].bid) : b.i ? '已密封' : bidLabel.textContent, 549, y, 16, color);
      label(winner ? ['#1 得标','#2 实付'][rank] || '#' + (rank + 1) : '◆', 638, y, 13, color);
    });
  }

  function card(b) {
    const x = 84 + b.i * 138;
    const alert = b.i && phase === 'live' && price - b.trigger <= speed * .6;
    const won = winner && winner.i === b.i;
    const color = alert ? red : won ? gold : b.i ? '#9998b4' : green;
    panel(x - 65, 308, 130, 95, won ? '#483222' : '#212438', color);
    label(won ? '🥳' : alert ? '😬' : faces[b.i], x, 334, 32);
    label(b.name, x, 365, 15);
    label(won ? '得标！' : alert ? '要出手了！' : !b.i ? money(b.value) : blind ? '暗标' : '观望', x, 387, 13, color);
    if (!alert && !won) return;
    const px = x + 37 + (alert ? Math.sin(time * 70) * 3 : 0);
    const py = 322 + (alert ? Math.cos(time * 54) * 4 : 0);
    ctx.fillStyle = gold;
    ctx.fillRect(px - 2, py, 4, 24);
    disc(px, py, 13, '#962b40', gold);
    label(b.i + 1, px, py, 14);
    if (alert) label('💦', x - 24, 325 + time * 50 % 14, 17);
  }

  function result() {
    const color = winner.i ? gold : gain < 0 ? red : green;
    const msg = winner.i ? winner.name + ' 截胡！' : gain < 0 ? '冤大头亏损！' : gain ? '捡漏成功！' : '刚好回本';
    panel(169, 268, 382, 34, '#111522', color);
    label(`${msg}  ·  成交 ${money(price)}  ·  你 ${signed(gain)}`, 360, 285, 16, color);
    const age = time - ended;
    if (gain <= 0 || age > 1) return;
    ctx.globalAlpha = 1 - age;
    for (let i = 0; i < 48; i++) {
      const r = age * (90 + i * 47 % 165);
      disc(166 + Math.cos(i * 2.4) * r, 144 + Math.sin(i * 2.4) * r + 82 * age ** 2, 3, i % 2 ? green : gold);
    }
    label(signed(gain), 166, 143 - age * 82, 32, green);
    ctx.globalAlpha = 1;
  }

  let visible = true, frame, last;
  function sync() {
    const now = performance.now();
    if (visible && !document.hidden) advance((now - last) / 1000);
    last = now;
  }
  function render() {
    sync();
    stage();
    if (blind) envelopes(); else clock();
    bidders.forEach(card);
    if (winner) result();
    frame = requestAnimationFrame(render);
  }
  function resume() {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (visible && !document.hidden) render();
  }
  function act() {
    sync();
    if (blind && phase === 'ready') openBids();
    else if (phase === 'live') strike(bidders[0]);
  }
  start.onclick = () => {
    if (phase === 'done') return prepare(blind, true);
    if (phase !== 'ready') return;
    if (blind) return act();
    sync();
    phase = 'live';
    elapsed = 0;
    log.textContent = '降价中！盯紧举牌的对手，点钟抢拍。';
    controls();
  };
  grab.onclick = act;
  canvas.onclick = e => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * 720 / rect.width;
    const y = (e.clientY - rect.top) * 420 / rect.height;
    if (phase === 'live' && Math.hypot(x - cx, y - cy) <= radius) act();
  };
  slider.oninput = () => { bidLabel.textContent = money(+slider.value); };
  dutch.onclick = () => { if (blind) prepare(false, !!winner); };
  sealed.onclick = () => { if (!blind) prepare(true, !!winner); };
  prepare(false, true);
  document.addEventListener('visibilitychange', resume);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    }).observe(canvas);
  }
  resume();
})();
