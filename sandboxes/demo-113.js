(() => {
  const get = id => document.getElementById(id);
  const canvas = get('v113-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const armor = get('v113-armor'), k = get('v113-k');
  const armorValue = get('v113-val-armor'), kValue = get('v113-val-k');
  const dr = get('v113-metric-dr'), take = get('v113-metric-take');
  const health = get('v113-metric-ehp'), gain = get('v113-metric-gain');
  const presets = [
    [get('v113-preset-100'), 100],
    [get('v113-preset-300'), 300],
    [get('v113-preset-600'), 600]
  ];

  const W = 720, H = 420, HP = 1000, hit = 500, max = +armor.max;
  const mint = '#53edbe', blue = '#67caff', red = '#ff7386', gold = '#ffd17a';
  const white = '#eff6ff', muted = '#a4b7cf', grid = '#30425b';
  const left = 62, right = 417, width = 271, top = 82, bottom = 240;
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
  const clamp = x => Math.max(0, Math.min(1, x));
  let A, K, multiplier, ehp, elapsed = 0;

  function label(str, x, y, color = white, size = 13, align = 'left', weight = 500) {
    ctx.font = weight + ' ' + size + 'px system-ui, "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function box(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (radius) ctx.roundRect(x, y, w, h, radius);
    else ctx.rect(x, y, w, h);
    ctx.fill();
  }

  function path(points, color, thickness = 0) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (thickness) {
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function dot(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  const reduction = a => a / (a + K);
  const effective = a => HP * (1 + a / K);
  function chart(isDR) {
    const origin = isDR ? left : right;
    const color = isDR ? mint : blue;
    const value = isDR ? reduction : effective;
    const ceiling = isDR ? 1 : Math.ceil(effective(max) / 2000) * 2000;
    const x = a => origin + width * a / max;
    const y = v => bottom - (bottom - top) * v / ceiling;
    const end = x(max);

    box(origin - 51, 10, 343, 280, '#142237', 13);
    label(isDR ? '减伤率' : '有效血量 EHP', origin - 34, 33, white, 17, 'left', 700);
    label(isDR ? dr.textContent : health.textContent, end + 5, 33, color, 20, 'right', 700);
    if (isDR) {
      label('双曲  A / (A + K)', 28, 59, mint);
      label('线性  A × 0.5%', end, 59, red, 13, 'right');
    } else {
      label('1000 × (1 + A / K)', 383, 59, blue);
      label('每点 +' + fmt(HP / K) + ' EHP', end, 59, gold, 13, 'right');
    }
    for (let i = 0; i <= 4; i++) {
      const v = ceiling * i / 4;
      path([[origin, y(v)], [end, y(v)]], grid, 1);
      label(isDR ? i * 25 + '%' : fmt(v), origin - 7, y(v), muted, 12, 'right');
    }
    for (let a = 0; a <= max; a += 100) {
      path([[x(a), top], [x(a), bottom]], grid, 1);
      label(a, x(a), 254, muted, 12, 'center');
    }
    if (isDR) {
      const threshold = x(200);
      box(threshold, top, end - threshold, 20, '#832d465e');
      path([[origin, bottom], [threshold, top], [end, top]], red, 2.5);
      label('≥ 200 护甲 · 线性无敌', (threshold + end) / 2, 93, '#ffabb5', 12, 'center', 700);
      dot(x(A), y(Math.min(1, A * 0.005)), 4, red);
    }
    const points = [];
    for (let a = 0; a <= max; a += 2) points.push([x(a), y(value(a))]);
    const fade = ctx.createLinearGradient(0, top, 0, bottom);
    fade.addColorStop(0, color + '42');
    fade.addColorStop(1, color + '04');
    path([...points, [end, bottom], [origin, bottom]], fade);
    path(points, color, 3);

    const px = x(A), py = y(value(A));
    ctx.setLineDash([4, 4]);
    path([[origin, py], [px, py], [px, bottom]], white, 1.2);
    ctx.setLineDash([]);
    dot(px, py, 11, color + '38');
    dot(px, py, 6, white);
    dot(px, py, 4, color);
    label('↔ 拖动护甲  ' + A, origin + width / 2, 276, color, 13, 'center', 600);
  }

  function knight(recoil) {
    ctx.save();
    ctx.translate(254 + recoil, 359);
    const steel = '#92aac8', shadow = '#445d82';
    path([[-9,-22],[18,-16],[35,33],[-4,25]], '#b94862');
    box(-15, 15, 13, 22, shadow, 3);
    box(5, 15, 13, 22, steel, 3);
    box(-20, 31, 18, 7, steel, 2);
    box(0, 31, 19, 7, white, 2);
    box(-15, -12, 31, 33, steel, 6);
    box(-14, 9, 30, 6, shadow);
    box(7, -13, 16, 13, white, 5);
    path([[-5,-31],[2,-42],[18,-42],[24,-32],[9,-36],[4,-28]], red);
    box(-19, -33, 34, 26, steel, 8);
    box(-20, -25, 25, 7, '#091426', 2);
    box(-17, -23, 8, 3, gold);
    box(-5, -33, 4, 26, white, 2);
    path([[-35,-10],[-19,-16],[-3,-10],[-5,12],[-19,24],[-33,12]], gold);
    path([[-32,-8],[-19,-13],[-6,-8],[-8,10],[-19,20],[-30,10]], '#2764a5');
    box(-21,-7,4,20,white);
    box(-27,-2,16,4,white);
    ctx.restore();
  }

  // Each shot starts from full HP. The lost EHP equals the raw damage.
  function attack() {
    const t = elapsed % 2600;
    const impact = t - 850;
    const progress = clamp(impact / 180);
    const damage = hit * multiplier;
    box(11, 300, 698, 110, '#142237', 13);
    label('单次攻击  ' + hit, 29, 323, gold, 14, 'left', 700);
    path([[28,398],[297,398]], grid, 2);
    knight(6 * (1 - clamp(Math.abs(impact) / 170)) * progress ** 0.2);
    if (impact < 0) {
      const x = 39 + 180 * t / 850;
      path([[x-29,359],[x,355],[x,363]], '#ff964b');
      dot(x,359,6,gold);
      dot(x,359,3,white);
    } else if (impact < 900) {
      const p = impact / 900;
      ctx.globalAlpha = 1 - p;
      for (let i = -3; i <= 3; i++) {
        const r = 9 + 50 * p;
        dot(219 - r * Math.cos(i * 0.5), 359 + r * Math.sin(i * 0.5), 2, gold);
      }
      label('−' + fmt(damage), 163, 360 - p * 32, red, 18, 'center', 700);
      ctx.globalAlpha = 1;
    }
    label('实际扣血  −' + fmt(damage) + ' HP', 320, 325, red, 16, 'left', 700);
    label('抵挡 ' + fmt(hit - damage), 689, 325, mint, 14, 'right');
    label('剩余 EHP', 320, 354, muted);
    label(fmt(ehp - hit * progress) + ' / ' + fmt(ehp), 689, 354, white, 15, 'right', 600);
    box(320, 369, 369, 15, '#77364c', 4);
    box(320, 369, 369 * (1 - hit * progress / ehp), 15, blue, 4);
    for (let v = HP; v < ehp; v += HP) box(320 + 369 * v / ehp, 369, 1, 15, '#142237');
  }

  function draw() {
    box(0, 0, W, H, '#0b1525');
    chart(true);
    chart(false);
    attack();
  }

  function sync() {
    A = +armor.value;
    K = +k.value;
    armorValue.textContent = A;
    kValue.textContent = K;
    multiplier = K / (K + A);
    ehp = effective(A);
    dr.textContent = (100 * reduction(A)).toFixed(1) + '%';
    take.textContent = '承伤倍率：' + multiplier.toFixed(2) + '×';
    health.textContent = fmt(ehp) + ' HP';
    gain.textContent = '每 +100 护甲增加 ' + fmt(100 * HP / K) + ' EHP';
    for (const [button, value] of presets) {
      const active = A === value && K === 100;
      button.classList.toggle('active-good', active);
      button.setAttribute('aria-pressed', String(active));
    }
    elapsed = 0;
    draw();
  }

  for (const [button, value] of presets) {
    button.addEventListener('click', () => {
      armor.value = value;
      k.value = 100;
      sync();
    });
  }
  armor.addEventListener('input', sync);
  k.addEventListener('input', sync);
  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'ew-resize';
  let drag = null;
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * W / rect.width;
    const next = Math.round(clamp((x - drag.origin) / width) * max / armor.step) * armor.step;
    if (next !== A) {
      armor.value = next;
      sync();
    }
  }
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    if (e.button !== 0 || drag || (e.clientY - rect.top) * H / rect.height > 290) return;
    drag = { id: e.pointerId, origin: e.clientX < rect.left + rect.width / 2 ? left : right };
    canvas.setPointerCapture(e.pointerId);
    move(e);
  });
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', e => {
    if (drag && e.pointerId === drag.id) drag = null;
  });

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineJoin = 'round';
    if (ehp) draw();
  }
  resize();
  window.addEventListener('resize', resize);
  sync();

  let frame = 0, last = null;
  function animate(now) {
    if (last !== null) elapsed += now - last;
    last = now;
    attack();
    frame = requestAnimationFrame(animate);
  }
  function visible(show) {
    cancelAnimationFrame(frame);
    last = null;
    if (show) frame = requestAnimationFrame(animate);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => visible(entries[entries.length - 1].isIntersecting)).observe(canvas);
  } else visible(true);
})();
