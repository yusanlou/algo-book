(() => {
  'use strict';
  const canvas = document.getElementById('v06-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2,
    random = Math.random;
  function label(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const alpha = document.getElementById('v06-alpha'),
    beta = document.getElementById('v06-beta'),
    gamma = document.getElementById('v06-gamma'),
    cap = document.getElementById('v06-opt-cap');
  const prey = document.getElementById('v06-metric-prey'),
    pred = document.getElementById('v06-metric-pred');
  let x = 60,
    y = 20,
    time = 0,
    elapsed = 0;
  const history = [[x, y]],
    rabbits = [],
    wolves = [];
  const field = document.createElement('canvas');
  field.width = 720;
  field.height = 225;
  const g = field.getContext('2d'),
    gradient = g.createLinearGradient(0, 0, 120, 225);
  gradient.addColorStop(0, '#10534a');
  gradient.addColorStop(1, '#318750');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 720, 225);
  for (let i = 0; i < 1300; i++) {
    const u = random() * 720,
      v = random() * 225;
    g.strokeStyle = i % 2 ? '#bafb8138' : '#08382f38';
    g.beginPath();
    g.moveTo(u - 2, v - 3);
    g.lineTo(u, v);
    g.lineTo(u + 2, v - 5);
    g.stroke();
  }
  function record() {
    history.push([x, y]);
    if (history.length > 330) history.shift();
  }
  function integrate(h) {
    // 密集投放或捕猎后，按最快的种群变化率细分 RK4 步长。
    if (h * (+beta.value * (y + 0.45 * x)) > 0.5) {
      integrate(h / 2);
      integrate(h / 2);
      return;
    }
    const a = +alpha.value,
      b = +beta.value,
      c = +gamma.value,
      delta = b * 0.45;
    function rate(u, v) {
      return [
        u * (a * (cap.checked ? 1 - u / 220 : 1) - b * v),
        v * (delta * u - c),
      ];
    }
    const [i, j] = rate(x, y),
      [k, l] = rate(x + (h * i) / 2, y + (h * j) / 2),
      [m, n] = rate(x + (h * k) / 2, y + (h * l) / 2),
      [p, q] = rate(x + h * m, y + h * n);
    x = Math.min(1e5, Math.max(0, x + (h * (i + 2 * k + 2 * m + p)) / 6));
    y = Math.min(1e5, Math.max(0, y + (h * (j + 2 * l + 2 * n + q)) / 6));
  }
  function move(group, number, hunter, dt) {
    const count = Math.min(1200, Math.round(number));
    if (group.length > count) group.length = count;
    while (group.length < count)
      group.push({
        u: 8 + 704 * random(),
        v: 10 + 207 * random(),
        a: random() * tau,
        phase: random() * tau,
      });
    for (const animal of group) {
      let angle = animal.a,
        speed = 24;
      if (hunter) {
        speed = 43;
        let best = 150 ** 2;
        for (const r of rabbits) {
          const dx = r.u - animal.u,
            dy = r.v - animal.v,
            d = dx * dx + dy * dy;
          if (d < best && d > 100) {
            angle = Math.atan2(dy, dx);
            best = d;
          }
        }
      } else speed *= 1 + Math.cos(time * 9 + animal.phase);
      animal.a +=
        dt *
        (5 * Math.sin(angle - animal.a) +
          1.6 * Math.sin(time * 3 + animal.phase));
      animal.u += dt * speed * Math.cos(animal.a);
      animal.v += dt * speed * Math.sin(animal.a);
      if (animal.u < 7 || animal.u > 713) animal.a = Math.PI - animal.a;
      if (animal.v < 11 || animal.v > 218) animal.a = -animal.a;
      animal.u = Math.max(7, Math.min(713, animal.u));
      animal.v = Math.max(11, Math.min(218, animal.v));
    }
  }
  function populate(dt) {
    // 大种群共用同一显示比例，保留两者的数量关系。
    const scale = Math.min(1, 1200 / Math.max(1, x, y));
    move(rabbits, x * scale, false, dt);
    move(wolves, y * scale, true, dt);
  }
  function advance(dt) {
    time += dt;
    elapsed += dt;
    while (elapsed >= 1 / 60) {
      integrate(0.025);
      integrate(0.025);
      elapsed -= 1 / 60;
      if (Math.floor((time - elapsed) * 60 + 1e-5) % 3 === 0) record();
    }
    populate(dt);
  }
  function draw() {
    label(prey, Math.round(x));
    label(pred, Math.round(y));
    ctx.drawImage(field, 0, 0);
    for (const r of rabbits) {
      const v = r.v - 3 * Math.max(0, Math.sin(time * 9 + r.phase));
      circle(r.u, r.v + 2, 3.6, '#06332f77');
      circle(r.u, v, 3.2, '#efffe0');
      ctx.fillRect(r.u - 2.5, v - 6, 1.6, 5);
      ctx.fillRect(r.u + 0.7, v - 6, 1.6, 5);
    }
    for (const w of wolves) {
      ctx.save();
      ctx.translate(w.u, w.v);
      ctx.rotate(w.a);
      ctx.beginPath();
      // 俯视的尖耳、长吻和摆动的尾巴。
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-10, 2 * Math.sin(time * 14 + w.phase));
      ctx.lineTo(-3, 2);
      ctx.fillStyle = '#394354';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-1, 0, 5, 3.5, 0, 0, tau);
      ctx.fillStyle = '#283345';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(1, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(1, 5);
      ctx.closePath();
      ctx.fillStyle = '#c2ced8';
      ctx.fill();
      circle(4, -1.5, 1, '#ff502e');
      circle(4, 1.5, 1, '#ff502e');
      ctx.restore();
    }
    ctx.fillStyle = '#0b1625';
    ctx.fillRect(0, 225, 720, 195);
    const max = Math.ceil(Math.max(80, x, y, ...history.flat()) / 40) * 40;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const v = 402 - i * 34;
      ctx.fillStyle = '#253448';
      ctx.fillRect(47, v, 657, 1);
      ctx.fillStyle = '#92abc0';
      ctx.fillText((max * i) / 4, 41, v + 4);
    }
    ctx.textAlign = 'left';
    ['#65efaa', '#ff725f'].forEach((color, j) => {
      const pos = 52 + j * 86;
      circle(pos, 246, 4, color);
      ctx.fillText(j ? '狼群' : '兔群', pos + 10, 250);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      history.forEach((pair, i) =>
        ctx.lineTo(
          704 - (history.length - 1 - i) * 2,
          402 - (136 * pair[j]) / max,
        ),
      );
      ctx.stroke();
      circle(704, 402 - (136 * (j ? y : x)) / max, 3.6, color);
    });
    ctx.fillStyle = '#92abc0';
    ctx.fillText('时间 →', 658, 250);
  }
  function change(u, v) {
    x = u;
    y = v;
    record();
    populate(0);
    draw();
  }
  document.getElementById('v06-hunt-wolves').onclick = () => change(x, y * 0.4);
  document.getElementById('v06-hunt-rabbits').onclick = () =>
    change(x * 0.5, y);
  document.getElementById('v06-add-wolves').onclick = () => change(x, y + 15);
  document.getElementById('v06-add-rabbits').onclick = () => change(x + 30, y);
  function values() {
    label(document.getElementById('v06-val-alpha'), (+alpha.value).toFixed(2));
    label(document.getElementById('v06-val-beta'), (+beta.value).toFixed(3));
    label(document.getElementById('v06-val-gamma'), (+gamma.value).toFixed(2));
  }
  for (const s of [alpha, beta, gamma]) s.oninput = values;
  document.getElementById('v06-reset').onclick = () => {
    for (const s of [alpha, beta, gamma]) s.value = s.defaultValue;
    cap.checked = true;
    history.length = time = elapsed = 0;
    values();
    change(60, 20);
  };
  values();
  populate(0);

  const pause = document.getElementById('v06-pause');
  let visible = false,
    paused = false,
    frame = 0,
    last = null;
  function animate(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    if (advance(dt) !== false) draw();
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused) frame = requestAnimationFrame(animate);
  }
  pause.onclick = () => {
    paused = !paused;
    label(pause, paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
  draw();
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
