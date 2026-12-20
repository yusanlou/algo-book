(() => {
  'use strict';
  const get = id => document.getElementById('v78-' + id);
  const canvas = get('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const start = get('start'), hit = get('hit'), quant = get('quant');
  const win = get('win'), value = get('val-win'), rank = get('box-rank');
  const judge = get('metric-judge'), error = get('metric-err');
  const chain = get('metric-combo'), saved = get('metric-snap');
  const beat = 500, tau = Math.PI * 2;
  const ink = '#080b20', cyan = '#49faff', gold = '#ffda45', red = '#ff4169';
  const white = '#f5ffff', green = '#42ffc0';
  let epoch = performance.now(), audio, bus, noise, audioEpoch, nextBeat;
  let visible = false, running = false, enabled = false, frame = 0;
  let combo = 0, saves = 0, presses = [], impacts = [], sparks = [];
  const now = () => bus ? (audio.currentTime - audioEpoch) * 1000 : performance.now() - epoch;
  const radius = () => quant.checked ? Number(win.value) : 30;

  // Schedule envelopes on the audio clock. A new output bus isolates each playback session.
  function voice(at, type, hz, endHz, length, volume) {
    const gain = audio.createGain();
    const src = type === 'noise' ? audio.createBufferSource() : audio.createOscillator();
    if (type === 'noise') {
      src.buffer = noise;
    } else {
      src.type = type;
      src.frequency.setValueAtTime(hz, at);
      src.frequency.exponentialRampToValueAtTime(endHz, at + length * .65);
    }
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + .004);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    src.connect(gain);
    gain.connect(bus);
    src.start(at);
    src.stop(at + length);
  }

  function drums(t) {
    nextBeat = Math.max(nextBeat, Math.floor(t / beat));
    while (nextBeat * beat <= t + 140) {
      const n = nextBeat++, at = audioEpoch + n * .5;
      if (n % 2 === 0) {
        voice(at, 'sine', 165, 39, .31, .65);
        voice(at, 'noise', 0, 0, .028, .13);
      } else {
        voice(at, 'triangle', 220, 116, .16, .25);
        voice(at, 'noise', 0, 0, .17, .31);
        voice(at + .019, 'noise', 0, 0, .11, .15);
      }
      const bass = [55, 55, 82.41, 73.42][n % 4];
      voice(at, 'triangle', bass, bass, .42, .33);
      voice(at + .25, 'noise', 0, 0, .055, .055);
    }
  }

  function syncAudio() {
    if (!audio) return;
    if (!running || !enabled) {
      if (bus) {
        epoch = performance.now() - now();
        bus.disconnect();
        bus = null;
      }
      audio.suspend().catch(() => {});
      return;
    }
    audio.resume().then(() => {
      if (!enabled || !running || bus) return;
      const t = now();
      audioEpoch = audio.currentTime - t / 1000;
      bus = audio.createGain();
      bus.gain.value = .56;
      bus.connect(audio.destination);
      nextBeat = Math.ceil(t / beat);
      drums(t);
    }).catch(unavailable);
  }

  function unavailable() {
    enabled = false;
    start.textContent = '声音不可用 · 视觉节拍运行中';
    start.setAttribute('aria-pressed', 'false');
  }

  const originalLabel = start.textContent;
  start.setAttribute('aria-pressed', 'false');
  start.addEventListener('click', () => {
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .2), audio.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      enabled = !enabled;
      start.textContent = enabled ? '🔇 静音 · 120 BPM' : originalLabel;
      start.setAttribute('aria-pressed', String(enabled));
      syncAudio();
    } catch { unavailable(); }
    canvas.focus({ preventScroll: true });
  });

  function strike() {
    if (!running) return;
    const t = now(), nearest = Math.round(t / beat) * beat;
    const errMs = t - nearest, ok = Math.abs(errMs) <= radius() + 1e-7;
    const snap = ok && quant.checked;
    const due = snap ? Math.max(t, nearest) : t;
    const side = errMs < 0 ? 'EARLY' : errMs > 0 ? 'LATE' : 'ON BEAT';
    combo = ok ? combo + 1 : 0;
    if (snap) saves++;
    rank.classList.toggle('good', ok);
    rank.classList.toggle('bad', !ok);
    judge.textContent = snap ? '⚡ ' + side + ' → PERFECT SNAP!' : ok ? '⚡ PERFECT!' : '❌ MISS / 走拍';
    judge.style.fontSize = snap ? '16px' : '';
    judge.style.color = ok ? '' : red;
    error.textContent = '原始误差：' + (errMs > 0 ? '+' : '') + errMs.toFixed(1) + ' ms';
    chain.textContent = combo + ' 连击';
    saved.textContent = '量化已救场：' + saves + ' 次';
    const p = { t, due, errMs, ok, snap, fired: false };
    presses.push(p);
    if (bus) {
      const at = audioEpoch + due / 1000;
      if (ok) {
        for (const hz of [110, 164.81, 220, 329.63]) voice(at, 'sawtooth', hz, hz, .36, .104);
        voice(at, 'noise', 0, 0, .09, .16);
      } else {
        voice(at, 'square', 157, 63, .14, .11);
        voice(at, 'triangle', 427, 210, .095, .16);
      }
    }
    draw(t);
  }

  win.addEventListener('input', () => { value.textContent = win.value + ' ms'; });
  value.textContent = win.value + ' ms';
  // Judge on contact so holding the button cannot shift a hit to a later beat.
  hit.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) strike();
  });
  hit.addEventListener('click', e => {
    if (!e.detail || !window.PointerEvent) strike();
  });
  for (const el of [canvas, hit]) {
    el.addEventListener('keydown', e => {
      if (e.code !== 'Space' || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (!e.repeat) strike();
    });
  }
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));

  function burst(p) {
    p.fired = true;
    impacts.push(p);
    for (let i = 0; i < (p.ok ? 34 : 9); i++) {
      const a = Math.random() * tau, speed = 85 + Math.random() * 390;
      sparks.push({ t: p.due, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 90,
        color: p.ok ? [gold, white, cyan][i % 3] : red, life: .2 + Math.random() * .36 });
    }
  }

  function path(fill, stroke, width) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function poly(points, fill, stroke = ink, width = 3) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    if (fill) c.closePath();
    path(fill, stroke, width);
  }
  const line = (points, color, width = 2) => poly(points, null, color, width);
  function circle(x, y, r, fill, stroke, width = 2) {
    c.beginPath(); c.arc(x, y, r, 0, tau); path(fill, stroke, width);
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color; c.fillRect(x, y, w, h);
  }
  function label(str, x, y, size, color, outline = 0) {
    c.font = '900 ' + size + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    if (outline) { c.lineWidth = outline; c.strokeStyle = ink; c.strokeText(str, x, y); }
    c.fillStyle = color; c.fillText(str, x, y);
  }
  function glow(color, blur = 12) { c.shadowColor = color; c.shadowBlur = blur; }

  function arena(t, pulse) {
    const sky = c.createLinearGradient(0, 0, 0, 285);
    sky.addColorStop(0, '#100e30'); sky.addColorStop(.78, '#542178'); sky.addColorStop(1, ink);
    rect(-10, -10, 740, 316, sky);
    circle(360, 143, 91, '#ff497e');
    for (let i = 0; i < 9; i++) rect(267, 137 + i * 11, 186, 2 + i * .75, '#522060');
    for (let i = 0; i < 32; i++) {
      const x = i * 24 - 10, y = 220 - (i * 71 % 109);
      rect(x, y, 24, 245 - y, '#201642');
      rect(x + 3, y + 5, 4, 13, '#9753a9');
    }
    for (const x of [80, 640]) {
      rect(x - 12, 42, 24, 206, ink);
      rect(x - 7, 45, 3, 190, '#d73171');
      for (let y = 65; y < 231; y += 25) line([x + 15, y, x + 29, y - 10], '#fd548d', 4);
    }
    poly([14, 35, 170, 51, 550, 51, 706, 35, 685, 58, 535, 68, 185, 68, 35, 58], ink);
    line([0, 91, 720, 91], ink, 10);
    rect(-10, 243, 740, 70, '#141433');
    for (let i = -9; i <= 9; i++) line([360 + i * 45, 243, 360 + i * 86, 305], '#483570');
    for (const y of [244, 254, 273, 300]) line([-10, y, 730, y], '#604080');
    c.save();
    c.globalAlpha = pulse * .72;
    circle(360, 164, 54 + (t % beat) * .84, null, cyan, 4);
    rect(0, 242, 720, 3, cyan);
    c.restore();
  }

  function hero(x, bob, wind, attack) {
    c.save(); c.translate(x, 267);
    const blue = '#275ad4';
    poly([-17,-55, 13,-51, -36,-5, -31,0, -68,0], ink, cyan, 2);
    poly([0,-53, 42,-35, 50,-9, 66,0, 31,0, 20,-22, -21,-25], blue);
    c.translate(0, bob + wind * 7);
    c.rotate(.15 + attack * .32 - wind * .51);
    poly([-14,-91, -85,-106-bob, -130,-85, -104,-86, -115,-72, -73,-89, -11,-77], red);
    poly([-29,-83, 12,-87, 27,-51, -32,-36, -16,-60], blue);
    line([-24,-51, 23,-61], gold, 7);
    poly([-24,-111, -8,-131, 19,-124, 29,-102, 18,-84, -15,-88], ink, cyan, 2);
    poly([-35,-103, -12,-129, 9,-132, 35,-111], blue);
    poly([-12,-115, -28,-144, 3,-122, 28,-146, 16,-114], gold);
    line([5,-102, 25,-105], cyan, 5);
    line([-26,-84, 18,-89], red, 10);
    line([-13,-73, 5,-60, 37,-70], ink, 18);
    line([-13,-75, 5,-62, 37,-72], blue, 10);
    c.translate(37,-70);
    c.rotate(-.72 - wind * 1.24 + attack * .91);
    line([-24,0, 16,0], ink, 10);
    line([12,-13, 12,13], gold, 6);
    glow(cyan);
    poly([17,-4, 119,-9, 144,-19, 124,-2, 17,4], white, cyan, 2);
    c.restore();
  }

  function dummy(pulse, recoil) {
    c.save(); c.translate(507 + recoil * 51, 260 - recoil * 15);
    c.rotate(recoil * .48);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      poly([9,-38, 27,-38, 38,-10, 45,0, 11,0], '#83749f');
      line([17,-13, 34,-13], red, 5);
      c.restore();
    }
    c.translate(0, pulse * 6);
    poly([-42,-83, -23,-99, 35,-93, 43,-54, 20,-31, -23,-34], '#d8d5ff', ink, 5);
    for (const x of [-45,45]) {
      circle(x,-73,17,'#78679c',ink,4);
      circle(x,-55-pulse*9,16,red,ink,4);
    }
    poly([-36,-129, 19,-129, 31,-119, 28,-94, -30,-92, -41,-103], white, ink, 5);
    rect(-39,-118, 59,17,ink);
    line([-33,-110, -8,-110], red, 6);
    circle(-4,-65,24,ink);
    glow(red);
    circle(-4,-65,13 + pulse * 4,null,red,4);
    circle(-4,-65,6,gold);
    c.restore();
  }

  function slash(age) {
    c.save(); c.translate(393, 189); c.rotate(-.56 + age * .002);
    c.globalAlpha = 1 - age / 285;
    for (const color of [cyan, gold, white]) {
      glow(color, 16);
      c.beginPath(); c.moveTo(-170, 12);
      c.bezierCurveTo(-42, 80, 226, 46, 151, -95);
      c.bezierCurveTo(299, 54, -73, 121, -170, 12);
      path(color);
      c.rotate(-.105);
    }
    c.restore();
  }

  function timeline(t, pulse) {
    const scale = .35, half = radius() * scale, zone = quant.checked ? green : gold;
    rect(0, 302, 720, 118, ink);
    rect(0, 302, 720, 2, '#594884');
    label(quant.checked ? '吸附 ON' : '裸判 OFF', 58, 326, 14, zone);
    label('提前  EARLY', 218, 326, 13, cyan);
    label('±' + radius() + ' ms', 360, 326, 15, zone);
    label('LATE  滞后', 502, 326, 13, cyan);
    label('120 BPM', 662, 326, 14, white);
    rect(0,337,720,44,'#191d3d');
    rect(360-half,337,half*2,44,zone+'40');
    for (const x of [360-half,360+half]) rect(x-1,337,2,44,zone);
    line([0,359,720,359],'#646890');
    c.save(); glow(cyan);
    for (let i = -2; i <= 3; i++) {
      const x = 360 + (i * beat - t % beat) * scale;
      rect(x-3,343,6,32,cyan);
      rect(x+86,354,2,10,'#7e87ba');
    }
    const r = 14 + pulse * 6;
    poly([360-r,359,360,359-r,360+r,359,360,359+r], '#10163399', white);
    c.restore();
    for (const p of presses) {
      const x = 360 + p.errMs * scale;
      c.save(); c.globalAlpha = Math.min(1,(1500 - t + p.t)/600);
      if (p.snap) {
        const progress = p.fired ? 1 : (t-p.t)/(p.due-p.t);
        const target = x + (360-x)*progress;
        line([x,370,target,359],gold,3);
        circle(target,359,6,gold,ink);
      }
      poly([x-7,380,x,368,x+7,380],p.ok ? white : red,ink,2);
      c.restore();
    }
    label('▲ 原始按键', 208, 405, 13, white);
    label('● 吸附落点', 357, 405, 13, gold);
    label('SPACE  挥刀', 508, 405, 13, cyan);
  }

  function draw(t) {
    presses = presses.filter(p => t-p.t < 1500);
    for (const p of presses) if (!p.fired && t >= p.due) burst(p);
    impacts = impacts.filter(p => t-p.due < 580);
    sparks = sparks.filter(s => t-s.t < s.life*1000);
    const last = impacts[impacts.length-1], age = last ? t-last.due : Infinity;
    const pulse = Math.exp(-(t % beat)/110);
    const attack = Math.max(0,1-age/260);
    const recoil = last && last.ok ? attack : 0;
    const wind = presses.some(p => !p.fired) ? 1 : 0;
    c.save();
    c.beginPath(); c.rect(0,0,720,302); c.clip();
    c.translate(Math.sin(age === Infinity ? 0 : age*.2)*recoil**3*7,0);
    arena(t,pulse);
    dummy(pulse,recoil);
    hero(218 + attack*105 - wind*19, pulse*5, wind, attack);
    if (last && last.ok && age < 285) slash(age);
    if (age < 75) rect(-10,0,740,302,last.ok ? '#ffea7040' : '#ff203540');
    for (const s of sparks) {
      const a = (t-s.t)/1000, x = 502+s.vx*a, y = 192+s.vy*a+380*a*a;
      line([x,y,x-s.vx*.045,y-s.vy*.045],s.color,4*(1-a/s.life));
    }
    c.restore();
    label('斩  /  DOJO', 81, 28, 18, cyan);
    label(combo + '  COMBO', 629, 28, 18, gold);
    for (let i=0; i<4; i++) {
      const active = Math.floor(t/beat)%4 === i;
      circle(306+i*36,21,active ? 10+pulse*3 : 6,active ? gold : '#665990');
    }
    if (last) {
      c.save();
      c.translate(411,125-age*.083); c.rotate(-.105);
      c.globalAlpha = Math.min(1,(580-age)/170);
      c.transform(1,0,-.18,1,0,0);
      label(last.snap ? 'PERFECT SNAP!' : last.ok ? 'PERFECT!' : 'MISS / 走拍',
        0,0,32+attack**3*10,last.ok ? gold : red,8);
      c.restore();
    }
    timeline(t,pulse);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(720*dpr);
    canvas.height = Math.round(420*dpr);
    c.setTransform(canvas.width/720,0,0,canvas.height/420,0,0);
    c.lineJoin = 'round';
    if (running) draw(now());
  }
  function tick() {
    if (!running) return;
    const t = now();
    if (bus) drums(t);
    draw(t);
    frame = requestAnimationFrame(tick);
  }
  function visibility() {
    const active = visible && !document.hidden;
    if (active === running) return;
    running = active;
    syncAudio();
    if (running) tick();
    else {
      cancelAnimationFrame(frame);
      presses = []; impacts = []; sparks = [];
    }
  }
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);
  new IntersectionObserver(entries => {
    visible = entries[entries.length-1].isIntersecting;
    visibility();
  }).observe(canvas);
})();
