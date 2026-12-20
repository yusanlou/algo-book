(() => {
  const byId = id => document.getElementById(id);
  const canvas = byId('v116-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dig = byId('v116-dig'), cash = byId('v116-cash'), reset = byId('v116-reset');
  const slider = byId('v116-mul'), multiplier = byId('v116-val-mul');
  const box = byId('v116-box-pot'), loot = byId('v116-metric-pot');
  const danger = byId('v116-metric-risk'), savings = byId('v116-metric-bank');
  const ev = byId('v116-metric-ev');
  const gold = '#ffcf64', white = '#f7f3df', muted = '#a3b6ce';
  const red = '#ff655e', mint = '#58e6bb';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 720 * dpr;
  canvas.height = 420 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Match the panel's initial 12% risk and +40.8 G, then add 10 points per dig.
  const risk = k => Math.min(85, 12 + 10 * k) / 100;
  const gain = k => (1 - risk(k)) * mult - 1;
  const money = n => Number(n.toFixed(1)).toLocaleString('en-US') + ' G';
  const signed = n => (n > 0 ? '+' : '') + n.toFixed(1);
  let mult, best, curve, pot, depth = 0, bank = 0, state = 'play';
  let time = 0, eventTime = -10, particles = [], hover = false;

  function update() {
    mult = Number(slider.value);
    pot = 100 * mult ** depth;
    best = 0;
    while (gain(best) > 1e-10) best++;
    // Expected payout for a fixed exit depth, including all preceding risks.
    curve = [100];
    for (let k = 0; k < Math.max(8, depth + 1); k++) {
      curve.push(curve[k] * (1 + gain(k)));
    }
    const done = state !== 'play';
    dig.disabled = cash.disabled = slider.disabled = done;
    multiplier.textContent = mult.toFixed(2) + '×';
    dig.textContent = '⛏️ 再往下挖一层！（倍率 ×' + mult.toFixed(2) + '）';
    loot.textContent = money(done ? 0 : pot);
    savings.textContent = money(bank);
    danger.textContent = done ? (state === 'bust' ? '塌方！损失 ' : '已存入 ') + money(pot)
      : '下层塌方归零概率：' + Math.round(risk(depth) * 100) + '%';
    ev.textContent = done ? '重开新矿井，存款保留' : '再挖一步期望 EV：' + signed(pot * gain(depth)) + ' G';
    ev.style.color = done ? '' : depth >= best ? red : mint;
    box.classList.toggle('good', state === 'cash' || (!done && depth < best));
    box.style.borderColor = state === 'bust' || (!done && depth >= best) ? red : '';
    canvas.style.cursor = hover && !done ? 'pointer' : '';
  }

  function act(action) {
    if (state !== 'play') return;
    if (action === 'cash') {
      bank = Math.round((bank + pot) * 10) / 10;
      state = 'cash';
    } else if (Math.random() < risk(depth)) state = 'bust';
    else depth++;
    eventTime = time;
    const bust = state === 'bust';
    const count = bust ? 95 : state === 'play' ? 22 : depth === best ? 155 : 65;
    particles = Array.from({ length: count }, (_, i) => {
      const a = Math.random() * Math.PI * 2, speed = 80 + Math.random() * 340;
      return {
        vx: Math.cos(a) * speed, vy: bust ? Math.sin(a) * speed : -speed,
        color: (bust ? [red, '#ff3521', '#ff993b'] : [gold, white, '#ffa526'])[i % 3]
      };
    });
    update();
  }
  dig.addEventListener('click', () => act('dig'));
  cash.addEventListener('click', () => act('cash'));
  reset.addEventListener('click', () => {
    depth = 0;
    state = 'play';
    eventTime = -10;
    particles = [];
    update();
  });
  slider.addEventListener('input', update);
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * 720 / r.width;
    const y = (e.clientY - r.top) * 420 / r.height;
    return state === 'play' && x >= 73 && x <= 247 && y >= 115 && y <= 279;
  }
  canvas.addEventListener('pointermove', e => {
    hover = hit(e);
    canvas.style.cursor = hover ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => { hover = false; canvas.style.cursor = ''; });
  canvas.addEventListener('click', e => { if (hit(e)) act('dig'); });

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function label(text, x, y, size, color = white, align = 'left') {
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  function oval(x, y, w, h, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function glow(x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    rect(x - radius, y - radius, radius * 2, radius * 2, g);
  }
  function mine(age) {
    const bust = state === 'bust', playing = state === 'play';
    const pulse = Math.sin(time * (3 + 6 * risk(depth)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 320, 420);
    ctx.clip();
    rect(0, 0, 320, 420, '#0c1321');
    const shake = bust ? 15 * Math.max(0, 1 - age * 1.8) : 0;
    ctx.translate(shake * Math.sin(age * 115), shake * Math.cos(age * 83));
    const slide = playing ? 85 * Math.max(0, 1 - age * 3) ** 2 : 0;
    for (let i = -2; i < 8; i++) {
      for (let j = -1; j <= 4; j++) {
        rect(j * 88 + (i % 2) * 44, 45 + i * 36 + slide, 85, 33, i % 2 ? '#182333' : '#1c283a');
      }
    }
    for (const x of [20, 289]) {
      rect(x, 40, 11, 245, '#354355');
      rect(x, 40, 3, 245, '#586374');
      for (let y = 65; y < 275; y += 44) oval(x + 6, y, 3, 3, '#111929');
      glow(x + 5, 100, 85, 'rgba(255,43,24,' + (bust ? 0.9 : risk(depth) * (0.7 + pulse * 0.3)) + ')');
      oval(x + 5, 100, 6, 9, red);
    }
    rect(0, 278, 320, 8, '#6c5844');
    rect(0, 286, 320, 144, '#101927');
    oval(160, 264, 124, 15, '#080f19');
    if (playing) {
      glow(160, 182, 165, 'rgba(255,175,36,' + Math.min(1, 0.42 + depth * 0.1 + pulse * 0.12) + ')');
      ctx.save();
      ctx.translate(160, 218 + pulse * 3 - (hover ? 5 : 0));
      const bounce = age < 0.4 ? Math.sin(age * 16) * (1 - age / 0.4) : 0;
      ctx.scale(1 - bounce * 0.09, 1 + bounce * 0.17);
      rect(-79, -55, 158, 96, '#442116');
      rect(-78, -58, 156, 86, '#bb6a21');
      for (let y = -48; y < 25; y += 18) rect(-73, y, 146, 14, '#83411e');
      rect(-80, -62, 160, 35, gold);
      rect(-76, -58, 152, 27, '#a65521');
      rect(-78, -26, 156, 6, '#fff5ad');
      for (const x of [-68, 53]) {
        rect(x, -62, 15, 94, '#eb9e31');
        rect(x, -62, 4, 94, gold);
        for (const y of [-51, -11, 18]) oval(x + 8, y, 3, 3, '#784421');
      }
      rect(-78, 26, 156, 7, gold);
      rect(-17, -37, 34, 36, gold);
      oval(0, -24, 6, 6, '#492511');
      rect(-3, -23, 6, 14, '#492511');
      glow(0, -27, 68, '#ffdc6355');
      ctx.restore();
      for (let i = 0; i < Math.min(100, 12 + depth * 13); i++) {
        const x = 53 + i * 73 % 215, y = 273 - Math.floor(i / 12) * 5 - i * 17 % 11;
        oval(x, y, 10, 5, '#bd6818');
        oval(x, y - 3, 10, 4, gold);
        oval(x, y - 4, 6, 2, '#fff39d');
      }
      for (let i = 0; i < 14 + depth * 2; i++) {
        const x = 52 + i * 97 % 217, y = 242 - (time * 36 + i * 47) % 155;
        const s = 2 + 2 * Math.sin(time * 4 + i);
        rect(x - s, y, s * 2, 1, gold);
        rect(x, y - s, 1, s * 2, white);
      }
    } else {
      glow(160, 175, 180, bust ? '#bf2727' : '#997519');
      label(bust ? '塌方！' : depth === best ? '最佳撤离！' : '安全撤离', 160, 165, 31, white, 'center');
      label((bust ? '−' : '+') + money(pot), 160, 211, 25, bust ? '#ffb9a4' : gold, 'center');
    }
    rect(0, 0, 320, 53, '#101927');
    label('矿井  B' + String(depth).padStart(2, '0'), 18, 34, 18);
    label(playing ? money(pot) : '已结算', 300, 35, 22, gold, 'right');
    label(playing ? '点击宝箱  ·  下层 ' + money(pot * mult) : '重开新矿井再试一次', 160, 318, 17, gold, 'center');
    label(playing ? '下层塌方风险' : bust ? '塌方时的风险' : '避开的风险', 20, 360, 15, muted);
    label(Math.round(risk(depth) * 100) + '%', 300, 361, 23, red, 'right');
    rect(20, 377, 280, 11, '#303d51');
    rect(20, 377, 280 * risk(depth), 11, red);
    for (let i = 1; i < 20; i++) rect(20 + 14 * i, 377, 2, 11, '#101927');
    ctx.restore();
  }

  function chart() {
    const end = curve.length - 1, peak = curve[best];
    const x = k => 353 + k * 334 / end;
    const y = k => 191 - 97 * curve[k] / peak;
    label('各层撤离期望', 344, 35, 18);
    label('峰值 ' + money(peak), 696, 35, 16, gold, 'right');
    for (const h of [94, 143, 191, 293]) rect(353, h, 334, 1, '#324257');
    rect(x(best) - 1, 80, 2, 259, '#ffcc5555');
    label('k* = ' + best, x(best), 72, 16, gold, 'center');
    const fill = ctx.createLinearGradient(0, 92, 0, 191);
    fill.addColorStop(0, '#ffbf414d');
    fill.addColorStop(1, '#ffbf4100');
    ctx.beginPath();
    curve.forEach((_, k) => ctx.lineTo(x(k), y(k)));
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.lineTo(x(end), 191);
    ctx.lineTo(x(0), 191);
    ctx.fillStyle = fill;
    ctx.fill();
    label('再挖一步的期望增量 / 背包价值', 344, 244, 15, muted);
    const dy = k => 293 - gain(k) * 46;
    for (let k = 0; k <= end; k++) {
      oval(x(k), y(k), 4, 4, gold);
      label(String(k), x(k), 212, 14, k === depth ? white : muted, 'center');
      const color = k < best ? mint : red;
      if (k < end) {
        ctx.beginPath();
        ctx.moveTo(x(k), dy(k));
        ctx.lineTo(x(k + 1), dy(k + 1));
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      oval(x(k), dy(k), 3.5, 3.5, color);
    }
    label('0', 343, 298, 12, muted, 'right');
    glow(x(best), y(best), 24, '#ffcc5588');
    oval(x(best), y(best), 7, 7, gold);
    for (const h of [y(depth), dy(depth)]) {
      const r = 9 + Math.sin(time * 4);
      oval(x(depth), h, r, r, white);
      oval(x(depth), h, 5, 5, '#142034');
    }
    rect(340, 352, 360, 50, '#1c293c');
    const guide = depth < best ? '继续下挖' : depth === best ? '到达最佳撤离层' : '建议立即撤离';
    label(state === 'play' ? guide : '最佳撤离层  B' + best, 354, 383, 16, white);
    label(signed(gain(depth) * 100) + '%', 685, 384, 20, depth < best ? mint : red, 'right');
  }

  function draw() {
    const age = time - eventTime;
    rect(0, 0, 720, 420, '#101927');
    mine(age);
    rect(320, 0, 1, 420, '#445068');
    chart();
    if (state === 'bust' && age < 0.45) {
      glow(160, 196, 160 + age * 600, 'rgba(255,34,0,' + (1 - age / 0.45) + ')');
    }
    if (age < 1.6) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1.6 - age) * 2);
      for (const p of particles) {
        ctx.save();
        ctx.translate(160 + p.vx * age, 196 + p.vy * age + 330 * age * age);
        ctx.rotate(age * 9 + p.vx);
        rect(-3, -5, 6, 10, p.color);
        ctx.restore();
      }
      ctx.restore();
    } else particles = [];
  }

  let frameId = null, last = null;
  function frame(now) {
    if (last !== null) time += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw();
    frameId = requestAnimationFrame(frame);
  }
  function run(visible) {
    if (visible && frameId === null) frameId = requestAnimationFrame(frame);
    if (!visible && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = last = null;
    }
  }
  update();
  draw();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => run(entries[entries.length - 1].isIntersecting)).observe(canvas);
  } else run(true);
})();
