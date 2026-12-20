(() => {
  const $ = id => document.getElementById('v82-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'), tau = Math.PI * 2;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const hero = { x: 360, y: 119, hp: 100, angle: 0 };
  const distance = p => Math.hypot(p.x - hero.x, p.y - hero.y);
  const phases = {
    BuildUp: ['蓄力攀升', '逐步提高刷怪强度', '#ffc35a'],
    Peak: ['高潮维持', '尸潮压境，集中火力', '#ff6477'],
    PeakFade: ['高潮回落', '停止增援，清理残敌', '#c299ff'],
    Relax: ['喘息恢复', '停刷怪，空投补给', '#46e6ac']
  };
  const names = { classic: '经典名导', gentle: '温柔导师', randy: '疯狂 Randy' };
  const enemies = [], drops = [], effects = [], samples = [];
  let mode = 'classic', phase = 'BuildUp', time = 0, age = 0, stress = 24;
  let threshold = +$('peak').value, spawnIn = 0, supplyIn = 3, burstDuration = 0;
  let shotIn = 0, immunity = 0, boosted = 0, flash = 0, sampleIn = 0;
  let target = null, paused = false, visible = false, frame = 0, last = 0;

  const log = $('log');
  log.textContent = '';
  function say(message) {
    const line = document.createElement('div');
    line.textContent = Math.floor(time) + 's · ' + message;
    log.appendChild(line);
    while (log.childElementCount > 3) log.firstElementChild.remove();
  }
  function metrics() {
    const [label, action] = phases[phase];
    const danger = phase === 'Peak' || phase === 'PeakFade';
    $('box-phase').classList.toggle('good', !danger);
    $('box-phase').classList.toggle('bad', danger);
    $('metric-phase').textContent = label;
    $('metric-act').textContent = mode === 'randy' && phase === 'BuildUp' ? '随机决定下次突袭' : action;
    $('metric-stress').textContent = Math.round(stress) + '%';
    $('metric-hp').textContent = '玩家血量：' + hero.hp + '%';
    $('val-peak').textContent = threshold + '%';
  }
  function effect(kind, x, y, color, duration, extra = {}) {
    effects.push({ kind, x, y, color, duration, life: duration, ...extra });
  }
  function number(p, value, color) {
    effect('text', p.x, p.y - 12, color, .78, { value });
  }
  function wave(count, tanks = 0, ambush = false) {
    for (let i = 0; i < count && enemies.length < 36; i++) {
      const tank = i < tanks, left = Math.random() < .5;
      const x = ambush ? hero.x + (i % 2 ? 1 : -1) * rand(60, 110) : left ? -10 : 730;
      enemies.push({ x: clamp(x, -10, 730), y: rand(53, 191), tank,
        hp: tank ? 96 : 24, speed: tank ? 42 : rand(66, 96), hit: 0 });
    }
  }
  function supply(med) {
    if (drops.length >= 3) drops.shift();
    const x = hero.x + (hero.x > 360 ? -1 : 1) * rand(65, 118);
    drops.push({ x, y: rand(68, 179), med, life: 8 });
    say(med ? '前方投放医疗包。' : '弹药送达，拾取后加速射击。');
    supplyIn = mode === 'gentle' ? 3.5 : 6;
  }
  function enter(next) {
    phase = next;
    age = 0;
    spawnIn = 0;
    if (next === 'BuildUp') {
      say(names[mode] + '开场，小股敌人试探。');
      wave(4);
      supplyIn = 2.5;
    } else if (next === 'Peak') {
      burstDuration = mode === 'classic' ? 4 : mode === 'gentle' ? 2 : rand(1.5, 5);
      say(mode === 'randy' ? '随机突袭！重甲怪入场。' : '压力触线，尸潮出动！');
      wave(mode === 'gentle' ? 3 : 6, mode === 'randy' ? 2 : 1);
    } else if (next === 'PeakFade') {
      say('撤掉增援，给玩家收尾时间。');
    } else {
      say('进入喘息期，残敌撤离。');
      for (const e of enemies) e.retreat = true;
      if (mode === 'randy') burstDuration = rand(2, 6);
      supply(hero.hp < 100);
    }
    metrics();
  }
  function direct(dt) {
    age += dt;
    spawnIn -= dt;
    supplyIn -= dt;
    if (phase === 'BuildUp') {
      if (mode !== 'randy' && stress >= threshold) return enter('Peak');
      if (spawnIn <= 0) {
        if (mode === 'randy') {
          if (Math.random() < .46 || age > 6) return enter('Peak');
          wave(5);
          spawnIn = rand(.6, 3);
        } else {
          wave(2, age > 5 && Math.random() < .24 ? 1 : 0);
          spawnIn = Math.max(.46, 1.25 - age * .09) * (mode === 'gentle' ? 1.55 : 1);
        }
      }
    } else if (phase === 'Peak') {
      if (age >= burstDuration) return enter('PeakFade');
      if (spawnIn <= 0) {
        wave(mode === 'gentle' ? 1 : 2);
        spawnIn = mode === 'gentle' ? .75 : rand(.35, .62);
      }
    } else if (phase === 'PeakFade') {
      if (age > 1.6) return enter('Relax');
    } else if (mode === 'randy') {
      if (age >= burstDuration) return enter('BuildUp');
    } else if (age > (mode === 'gentle' ? 9 : 6) && stress < 28) {
      return enter('BuildUp');
    }
    if (supplyIn <= 0 && (phase === 'Relax' || phase === 'BuildUp')) {
      supply(hero.hp < 90 || (hero.hp < 100 && mode === 'gentle'));
    }
  }
  function hurt(amount) {
    hero.hp = Math.max(0, hero.hp - amount);
    number(hero, '−' + amount, '#ff8390');
    stress = Math.min(100, stress + amount * 1.35);
    immunity = .65;
    flash = .24;
    if (!hero.hp) {
      say('幸存者倒下，救援队接手。');
      enemies.length = drops.length = 0;
      hero.hp = 60;
      number(hero, '+60', '#56ffc1');
      enter('Relax');
    }
  }
  function move(dt) {
    const goal = target || drops.find(d => d.life < 7.55) ||
      { x: 360 + 126 * Math.sin(time * .76), y: 120 + 51 * Math.sin(time * 1.7) };
    const scale = Math.min(3, 136 / Math.max(1, distance(goal)));
    let vx = (goal.x - hero.x) * scale, vy = (goal.y - hero.y) * scale;
    if (!target) for (const e of enemies) {
      const d = Math.max(1, distance(e));
      const repel = Math.max(0, 88 - d) * 1.7 / d;
      vx += (hero.x - e.x) * repel;
      vy += (hero.y - e.y) * repel;
    }
    const step = dt * Math.min(1, 150 / Math.max(1, Math.hypot(vx, vy)));
    hero.x = clamp(hero.x + vx * step, 25, 695);
    hero.y = clamp(hero.y + vy * step, 51, 193);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life -= dt;
      if (distance(d) < 21 && d.life < 7.55) {
        if (d.med) {
          const heal = Math.min(100 - hero.hp, 35);
          hero.hp += heal;
          number(hero, '+' + heal, '#66ffbd');
        } else {
          boosted = 3;
          number(hero, '速射 3s', '#66ffbd');
        }
        drops.splice(i, 1);
      } else if (d.life <= 0) drops.splice(i, 1);
    }
  }
  function combat(dt) {
    shotIn -= dt;
    immunity -= dt;
    boosted -= dt;
    flash -= dt;
    let nearest = null, range = 265, close = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.retreat) {
        e.x += (e.x < hero.x ? -1 : 1) * dt * 320;
        if (e.x < -16 || e.x > 736) enemies.splice(i, 1);
        continue;
      }
      e.hit -= dt;
      const d = Math.max(1, distance(e));
      const speed = e.speed * dt / d;
      e.x += (hero.x - e.x) * speed;
      e.y += (hero.y - e.y) * speed;
      if (d < 105) close++;
      if (d < (e.tank ? 24 : 17) && immunity <= 0) {
        hurt(e.tank ? 12 : 6);
        if (!enemies.length) return;
        e.x += (e.x - hero.x) * 40 / d;
        e.y += (e.y - hero.y) * 40 / d;
      }
      if (d < range) { nearest = e; range = d; }
    }
    if (nearest) {
      const e = nearest;
      hero.angle = Math.atan2(e.y - hero.y, e.x - hero.x);
      if (shotIn <= 0) {
        shotIn = boosted > 0 ? .095 : .21;
        e.hp -= 12;
        e.hit = .08;
        stress += mode === 'gentle' ? .65 : 1.1;
        effect('shot', hero.x + 18 * Math.cos(hero.angle), hero.y + 18 * Math.sin(hero.angle),
          '#fff5af', .09, { endX: e.x, endY: e.y });
        for (let j = 0; j < 6; j++) effect('spark', e.x, e.y, '#ffcd71', .25, { angle: rand(0, tau) });
        number(e, '−12', '#ffe4ad');
        if (e.hp <= 0) enemies.splice(enemies.indexOf(e), 1);
      }
    }
    const pressure = phase === 'Relax' ? 0 : Math.min(12, enemies.length * .65 + close * 2);
    const decay = phase === 'Relax' ? 15 : phase === 'PeakFade' ? 21 : enemies.length ? 1 : 4;
    stress = clamp(stress + dt * (pressure - decay), 5, 100);
  }
  function record() {
    if (samples.length && samples[samples.length - 1].time === time) samples.pop();
    samples.push({ time, stress, phase });
    while (samples.length > 1 && samples[1].time < time - 30) samples.shift();
    sampleIn = .1;
    metrics();
  }
  function update(dt) {
    time += dt;
    for (let i = effects.length - 1; i >= 0; i--) {
      if ((effects[i].life -= dt) <= 0) effects.splice(i, 1);
    }
    move(dt);
    combat(dt);
    direct(dt);
    sampleIn -= dt;
    if (sampleIn <= 0) record();
  }

  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function line(x, y, u, v, color, width = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function dot(x, y, r, color, glow = 0) {
    c.shadowColor = c.fillStyle = color;
    c.shadowBlur = glow;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
    c.shadowBlur = 0;
  }
  function label(text, x, y, color, size = 12, align = 'left') {
    c.fillStyle = color;
    c.font = '600 ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(text, x, y);
  }
  function arena() {
    c.save();
    c.beginPath();
    c.rect(0, 0, 720, 215);
    c.clip();
    const floor = c.createRadialGradient(360, 110, 20, 360, 110, 380);
    floor.addColorStop(0, '#1b3544');
    floor.addColorStop(1, '#0d1829');
    rect(0, 0, 720, 215, floor);
    for (let x = 0; x < 720; x += 30) line(x, 0, x, 215, '#95dfff0e');
    for (let y = 0; y < 215; y += 30) line(0, y, 720, y, '#95dfff0e');
    for (const x of [12, 708]) {
      for (let y = 47; y < 207; y += 16) line(x - 4, y + 6, x + 4, y, '#ffa56375', 4);
    }
    for (const d of drops) {
      const y = d.y - Math.max(0, d.life - 7.55) * 340;
      dot(d.x, d.y, 14, '#35fa9638', 12);
      rect(d.x - 10, y - 8, 20, 16, '#62f7aa');
      rect(d.x - 8, y - 6, 16, 12, '#09604a');
      if (d.med) {
        rect(d.x - 2, y - 5, 4, 10, 'white');
        rect(d.x - 5, y - 2, 10, 4, 'white');
      } else for (const dx of [-5, -1, 3]) rect(d.x + dx, y - 4, 2, 8, '#fbef95');
    }
    for (const e of enemies) {
      c.save();
      c.translate(e.x, e.y);
      c.rotate(Math.atan2(hero.y - e.y, hero.x - e.x));
      const tint = e.hit > 0 ? 'white' : e.tank ? '#f37848' : '#df4664';
      if (e.tank) {
        rect(-11, -13, 20, 26, tint);
        rect(-7, -8, 15, 16, '#702b38');
        for (const y of [-15, 8]) rect(0, y, 13, 7, '#ffb167');
        rect(4, -5, 6, 10, '#ffe4a0');
      } else {
        const stride = 3 * Math.sin(time * 16 + e.x);
        for (const s of [-1, 1]) line(-5, s * 3, 8 + stride * s, s * 7, tint, 3);
        dot(0, 0, 6, tint);
        rect(2, -3, 3, 6, '#ffe4c5');
      }
      c.restore();
      if (e.tank) rect(e.x - 12, e.y - 19, e.hp / 4, 2, '#ffb167');
    }
    c.save();
    c.translate(hero.x, hero.y);
    c.rotate(hero.angle);
    dot(0, 0, 13, '#47eaff55', 16);
    dot(0, 0, 9, '#66ecff', 12);
    dot(0, 0, 6, '#154260');
    rect(2, -5, 4, 10, 'white');
    rect(7, -2, 12, 4, boosted > 0 ? '#ffe687' : '#a4faff');
    c.restore();
    for (const f of effects) {
      const p = 1 - f.life / f.duration;
      c.globalAlpha = 1 - p * p;
      if (f.kind === 'text') label(f.value, f.x, Math.max(42, f.y - p * 28), f.color, 12, 'center');
      if (f.kind === 'shot') {
        line(f.x, f.y, f.endX, f.endY, f.color, 1.6);
        dot(f.x, f.y, 5, f.color, 14);
      }
      if (f.kind === 'spark') {
        const dx = Math.cos(f.angle), dy = Math.sin(f.angle);
        line(f.x + dx * p * 24, f.y + dy * p * 24,
          f.x + dx * (p * 24 + 5), f.y + dy * (p * 24 + 5), f.color, 2);
      }
      if (f.kind === 'blast') {
        c.beginPath();
        c.arc(f.x, f.y, 10 + p * 550, 0, tau);
        c.strokeStyle = f.color;
        c.lineWidth = 8;
        c.stroke();
        c.fillStyle = '#6effff22';
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (flash > 0) rect(0, 0, 720, 215, 'rgba(255,44,65,' + flash + ')');
    rect(0, 0, 720, 32, '#091320ed');
    label('HP', 16, 16, '#daefff');
    rect(42, 13, 118, 7, '#354053');
    rect(42, 13, 1.18 * hero.hp, 7, hero.hp < 35 ? '#ff6477' : '#4ae3ad');
    label(hero.hp + '%', 168, 16, 'white');
    label(names[mode] + '  /  敌人 ' + enemies.length, 360, 16, '#edf7ff', 13, 'center');
    label(target ? '松开恢复自动走位' : '按住拖动走位 · 自动开火', 702, 16, '#a5bdcf', 12, 'right');
    if (paused) {
      rect(0, 32, 720, 183, '#06101cbc');
      label('Ⅱ   已暂停', 360, 120, 'white', 20, 'center');
    }
    c.restore();
  }
  function chart() {
    const x = t => 650 - (time - t) * 20;
    const y = value => 389 - value * 1.26;
    const color = phases[phase][2];
    rect(0, 215, 720, 205, '#0a1220');
    label('压力曲线', 16, 238, '#ecf6ff', 15);
    Object.entries(phases).forEach(([key, info], i) => {
      const left = 115 + i * 97;
      dot(left, 238, 4, info[2]);
      label(key, left + 10, 238, info[2]);
    });
    rect(520, 224, 181, 27, color + '22');
    label(phases[phase][0] + '  ·  ' + Math.round(stress) + '%', 610, 238, color, 14, 'center');
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i], a = Math.max(50, x(s.time));
      const b = samples[i + 1] ? x(samples[i + 1].time) : 650;
      rect(a, 263, b - a + .3, 126, phases[s.phase][2] + '30');
    }
    for (let n = 0; n <= 100; n += 25) {
      line(50, y(n), 650, y(n), '#c2d4fa26');
      label(n + '%', 42, y(n), '#9db2cb', 11, 'right');
    }
    for (let n = 0; n <= 30; n += 5) {
      const left = 650 - n * 20;
      line(left, 263, left, 389, '#a3c6e532');
      label(n ? '−' + n + 's' : '现在', left, 404, '#9db2cb', 11, 'center');
    }
    c.setLineDash([6, 5]);
    line(50, y(threshold), 650, y(threshold), '#ff8294', 1.5);
    c.setLineDash([]);
    label(threshold + '%', 659, y(threshold), '#ff92a2');
    c.beginPath();
    for (const s of samples) c.lineTo(x(s.time), y(s.stress));
    c.lineTo(650, y(stress));
    c.strokeStyle = '#b7f8ff';
    c.lineWidth = 2.5;
    c.lineJoin = 'round';
    c.shadowColor = '#48cdff';
    c.shadowBlur = 5;
    c.stroke();
    dot(650, y(stress), 5, color, 12);
    dot(650, y(stress), 2, 'white');
  }
  function draw() {
    arena();
    chart();
  }
  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    c.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    draw();
  }
  function select(key) {
    mode = key;
    for (const name of Object.keys(names)) {
      const btn = $('dir-' + name);
      btn.classList.toggle('active-good', name === mode && name !== 'randy');
      btn.classList.toggle('active-bad', name === mode && name === 'randy');
      btn.setAttribute('aria-pressed', String(name === mode));
    }
    enemies.length = drops.length = effects.length = 0;
    hero.hp = 100;
    stress = 24;
    boosted = shotIn = immunity = flash = 0;
    enter('BuildUp');
    record();
    draw();
  }
  for (const key of Object.keys(names)) $('dir-' + key).onclick = () => select(key);
  $('act-hurt').onclick = () => {
    say('侧翼遇袭！压力骤升。');
    wave(6, 1, true);
    hurt(25);
    if (phase === 'BuildUp') direct(0);
    record();
    draw();
  };
  $('act-clear').onclick = () => {
    enemies.length = 0;
    effect('blast', hero.x, hero.y, '#82faff', .65);
    stress = Math.max(0, stress - 48);
    say('手雷清场，解除包围！');
    enter('Relax');
    record();
    draw();
  };
  $('peak').oninput = () => {
    threshold = +$('peak').value;
    if (phase === 'BuildUp' && mode !== 'randy' && stress >= threshold) enter('Peak');
    metrics();
    draw();
  };
  canvas.style.touchAction = 'none';
  function steer(e) {
    const box = canvas.getBoundingClientRect();
    target = { x: (e.clientX - box.left) * 720 / box.width, y: (e.clientY - box.top) * 420 / box.height };
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || (e.clientY - canvas.getBoundingClientRect().top) > canvas.getBoundingClientRect().height * 215 / 420) return;
    canvas.setPointerCapture(e.pointerId);
    steer(e);
  };
  canvas.onpointermove = e => { if (target && e.isPrimary) steer(e); };
  canvas.onlostpointercapture = () => { target = null; };

  function tick(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    update(dt);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = frame = 0;
    if (visible && !document.hidden && !paused) frame = requestAnimationFrame(tick);
  }
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    sync();
    draw();
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  select('classic');
  resize();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
})();
