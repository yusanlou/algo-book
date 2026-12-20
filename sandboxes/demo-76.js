(() => {
  'use strict';
  const get = id => document.getElementById('v76-' + id);
  const canvas = get('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const audioButton = get('audio'), breach = get('breach'), room = get('room');
  const refl = get('refl');
  const W = 720, H = 420, cx = W / 2, cy = H / 2;
  const source = { x: 172, y: cy, icon: '🔊', label: '声源', color: '#44ebfa' };
  const listener = { x: 548, y: cy, icon: '🎧', label: '听者', color: '#ffd395' };
  const actors = [source, listener];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let compact = false, open = false, left, top, gap, walls;
  let direct, echoes, cutoff, rt60, delayTime, sound, drag;
  let rubble = [], frame = 0, visible = false;

  function place(p, x, y) {
    p.x = clamp(x, left + 24, W - left - 24);
    p.y = clamp(y, top + 24, H - top - 24);
    if ((!open || Math.abs(p.y - cy) > gap - 18) && Math.abs(p.x - cx) < 26) {
      p.x = cx + (x < cx ? -26 : 26);
    }
  }

  function layout() {
    left = compact ? 145 : 24;
    top = compact ? 94 : 32;
    gap = compact ? 39 : 62;
    const right = W - left, bottom = H - top;
    walls = [
      [left, top, right, top], [right, top, right, bottom],
      [right, bottom, left, bottom], [left, bottom, left, top],
      [cx, top, cx, cy - gap], [cx, cy + gap, cx, bottom]
    ];
    if (!open) walls.push([cx, cy - gap, cx, cy + gap]);
    for (const p of actors) place(p, p.x, p.y);
    room.textContent = compact ? '🕳️ 切换空间：狭窄土洞' : '🏛️ 切换空间：空旷石殿';
    breach.textContent = open ? '🧱 修复隔音墙' : '💣 炸穿中间石墙';
    trace();
  }

  // Solve origin + t * direction = wallStart + u * wallVector.
  function hit(x, y, dx, dy, limit = Infinity) {
    let nearest = null;
    for (const [a, b, c, d] of walls) {
      const sx = c - a, sy = d - b, det = dx * sy - dy * sx;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((a - x) * sy - (b - y) * sx) / det;
      const u = ((a - x) * dy - (b - y) * dx) / det;
      if (t <= 1e-6 || t > limit || u < 0 || u > 1) continue;
      limit = t;
      nearest = { x: x + dx * t, y: y + dy * t, t, vertical: sx === 0 };
    }
    return nearest;
  }

  function trace() {
    const vx = listener.x - source.x, vy = listener.y - source.y;
    const angle = Math.atan2(vy, vx);
    direct = [-16, -8, 0, 8, 16].map(offset => {
      const x = source.x - Math.sin(angle) * offset;
      const y = source.y + Math.cos(angle) * offset;
      return { x, y, stop: hit(x, y, vx, vy, 1) };
    });
    const blocked = direct.filter(ray => ray.stop).length;
    const occlusion = blocked / direct.length;
    cutoff = 350 * Math.pow(50, 1 - occlusion);

    echoes = [];
    let distance = 0;
    for (let i = 0; i < 24; i++) {
      const theta = (i + 0.37) * Math.PI / 12;
      let dx = Math.cos(theta), dy = Math.sin(theta), p = source;
      for (let leg = 0; leg < 3; leg++) {
        const q = hit(p.x, p.y, dx, dy);
        if (!q) break;
        echoes.push({ p, q, leg });
        distance += q.t;
        if (q.vertical) dx = -dx;
        else dy = -dy;
        p = q;
      }
    }
    // 20 pixels per metre. Each collision retains a fraction of sound energy.
    const flight = distance / echoes.length / 20 / 343;
    const reflectivity = Number(refl.value);
    const retention = reflectivity * (compact ? 0.65 : 1);
    rt60 = flight * Math.log(1e-6) / Math.log(retention);
    delayTime = flight * 3;
    get('val-refl').textContent = reflectivity.toFixed(2);
    get('box-occ').className = 'metric-box ' + (blocked ? 'bad' : 'good');
    get('metric-occ').textContent = Math.round(occlusion * 100) + (blocked ? '% 闷声' : '% 清晰');
    get('metric-lpf').textContent = '低通截止：' + Math.round(cutoff) + ' Hz';
    get('metric-rev').textContent = rt60.toFixed(2) + ' s';
    get('metric-rays').textContent = '直达：' + (5 - blocked) + ' / 5 条 · 反射：24 条';
    if (sound) tune(sound);
  }

  function tune(s) {
    const now = s.ac.currentTime;
    s.filter.frequency.setTargetAtTime(cutoff, now, 0.06);
    s.delay.delayTime.setTargetAtTime(delayTime, now, 0.08);
    s.feedback.gain.setTargetAtTime(Math.pow(0.001, delayTime / rt60), now, 0.08);
    s.wet.gain.setTargetAtTime(0.55 * rt60 / (1 + rt60), now, 0.08);
  }

  function stopAudio() {
    if (!sound) return;
    const { ac, master } = sound;
    sound = null;
    master.gain.setTargetAtTime(0, ac.currentTime, 0.006);
    setTimeout(() => ac.close(), 45);
    audioButton.textContent = '🔊 开启实时声学试听';
  }

  audioButton.addEventListener('click', async () => {
    if (sound) return stopAudio();
    if (document.hidden || !visible) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    let ac;
    try {
      ac = new Audio();
      const filter = ac.createBiquadFilter(), delay = ac.createDelay();
      const feedback = ac.createGain(), wet = ac.createGain(), master = ac.createGain();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      filter.Q.value = -3;
      delay.delayTime.value = delayTime;
      feedback.gain.value = wet.gain.value = 0;
      master.gain.value = 0.35;
      filter.connect(master);
      filter.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(master);
      master.connect(ac.destination);
      const noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.14), ac.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      sound = { ac, filter, delay, feedback, wet, master, noise, beat: 0, next: ac.currentTime };
      tune(sound);
      audioButton.textContent = '🔇 关闭实时声学试听';
      await ac.resume();
    } catch {
      if (sound && sound.ac !== ac) return;
      if (sound) stopAudio();
      else if (ac && ac.state !== 'closed') ac.close();
      audioButton.textContent = '试听不可用，点击重试';
    }
  });

  function schedule(s) {
    const { ac, filter, noise } = s;
    if (ac.state !== 'running') return;
    const now = ac.currentTime;
    if (s.next > now + 0.1) return;
    const t = Math.max(now, s.next);
    function play(node, start, volume, duration) {
      const env = ac.createGain();
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(volume, start + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      node.connect(env).connect(filter);
      node.start(start);
      node.stop(start + duration);
    }
    const step = ac.createBufferSource();
    step.buffer = noise;
    play(step, t, s.beat % 2 ? 0.28 : 0.4, 0.14);
    const thump = ac.createOscillator();
    thump.frequency.setValueAtTime(145, t);
    thump.frequency.exponentialRampToValueAtTime(52, t + 0.11);
    play(thump, t, 0.48, 0.19);
    const note = ac.createOscillator();
    note.type = 'triangle';
    note.frequency.value = [330, 494, 659, 440, 392, 587, 494, 440][s.beat];
    play(note, t + 0.12, 0.32, 0.52);
    s.beat = (s.beat + 1) % 8;
    s.next = t + 0.43;
  }

  room.onclick = () => {
    compact = !compact;
    rubble = [];
    layout();
  };
  breach.onclick = () => {
    open = !open;
    rubble = [];
    if (open) {
      for (let i = 0; i < 56; i++) {
        rubble.push({ y: cy + (Math.random() * 2 - 1) * gap,
          vx: (Math.random() - 0.5) * 380, vy: Math.random() * 210 - 145,
          size: 2 + Math.random() * 6, born: performance.now() });
      }
    }
    layout();
  };
  refl.addEventListener('input', trace);

  canvas.style.touchAction = 'none';
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const [x, y] = point(e);
    const p = actors.find(a => Math.hypot(a.x - x, a.y - y) <= 30);
    if (!p) return;
    drag = { p, id: e.pointerId, dx: p.x - x, dy: p.y - y };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const [x, y] = point(e);
    place(drag.p, x + drag.dx, y + drag.dy);
    trace();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (drag && drag.id === e.pointerId) {
      drag = null;
      canvas.style.cursor = 'grab';
    }
  };

  function line(x, y, a, b, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  }

  function draw(now) {
    ctx.fillStyle = '#080f1d';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = compact ? '#281f22' : '#101e34';
    ctx.fillRect(left, top, W - left * 2, H - top * 2);
    for (let x = left; x < W - left; x += 30)
      line(x, top, x, H - top, '#cbeaff0d', 1);
    for (let y = top; y < H - top; y += 30)
      line(left, y, W - left, y, '#cbeaff0d', 1);

    for (const { p, q, leg } of echoes) {
      ctx.globalAlpha = (0.22 + Number(refl.value) * 0.28) * Math.pow(0.64, leg);
      line(p.x, p.y, q.x, q.y, '#ad90ff', 1.2);
    }
    ctx.globalAlpha = 1;
    for (const wall of walls) {
      line(...wall, '#253147', 15);
      line(...wall, compact ? '#91674a' : '#617592', 11);
      ctx.setLineDash([21, 2]);
      line(...wall, compact ? '#b98b65' : '#8da2ba', 7);
      ctx.setLineDash([]);
    }
    if (!open) {
      ctx.setLineDash([6, 4]);
      line(cx, cy - gap, cx, cy + gap, '#ffb35a', 12);
      ctx.setLineDash([]);
    }
    for (const { x, y, stop } of direct) {
      const a = x + listener.x - source.x, b = y + listener.y - source.y;
      if (stop) {
        ctx.setLineDash([6, 6]);
        line(x, y, stop.x, stop.y, '#ffb459aa', 1.7);
        line(stop.x, stop.y, a, b, '#ffb45952', 1.5);
        ctx.fillStyle = '#ffda92';
        ctx.fillRect(stop.x - 2, stop.y - 2, 4, 4);
        ctx.setLineDash([]);
      } else {
        ctx.shadowColor = '#00efff';
        ctx.shadowBlur = 9;
        line(x, y, a, b, '#68faff', 1.9);
        ctx.shadowBlur = 0;
      }
    }
    if (rubble.length) rubble = rubble.filter(r => {
      const t = (now - r.born) / 1000;
      if (t >= 0.85) return false;
      ctx.save();
      ctx.globalAlpha = 1 - t / 0.85;
      ctx.translate(cx + r.vx * t, r.y + r.vy * t + 135 * t * t);
      ctx.rotate(t * r.vx / 10);
      ctx.fillStyle = r.size > 5 ? '#a6afbf' : '#ffba61';
      ctx.fillRect(0, 0, r.size, r.size);
      ctx.restore();
      return true;
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of actors) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      if (p === source) {
        const phase = (now % 860) / 860;
        ctx.globalAlpha = 1 - phase;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22 + phase * 26, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#091626';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.font = '24px sans-serif';
      ctx.fillText(p.icon, p.x, p.y);
      const y = p.y + (p.y > H - top - 48 ? -36 : 36);
      ctx.fillRect(p.x - 21, y - 10, 42, 20);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = p.color;
      ctx.fillText(p.label, p.x, y);
    }
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }
  function tick(now) {
    if (sound) schedule(sound);
    draw(now);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (visible && !document.hidden) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      stopAudio();
    }
  }
  layout();
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting && entry.intersectionRatio > 0;
    sync();
  }).observe(canvas);
})();
