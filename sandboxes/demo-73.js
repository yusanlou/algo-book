(() => {
  'use strict';

  const id = name => document.getElementById(name);
  const canvas = id('v73-canvas');
  if (!canvas) return;
  const g = canvas.getContext('2d');
  const play = id('v73-play'), style = id('v73-style'), kick = id('v73-kick');
  const slider = id('v73-thresh'), value = id('v73-val-thresh');
  const box = id('v73-box-beat'), status = id('v73-metric-beat');
  const count = id('v73-metric-count'), bands = id('v73-metric-bands');
  const fft = id('v73-metric-fft');
  const startLabel = play.textContent;
  const tracks = [
    { name: '赛博重低音', bpm: 124, roots: [33, 33, 29, 31], arp: [0, 7, 12, 15, 12, 7, 3, 7] },
    { name: '迷幻合成波', bpm: 110, roots: [38, 34, 41, 36], arp: [12, 7, 3, 10, 7, 15, 19, 10] }
  ];
  const tau = 2 * Math.PI, sin = Math.sin, exp = Math.exp;
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  let audio, analyser, source, drum, activeKick, track = 0, playing = false;
  let visible = false, frame = 0, previous = 0, clock = 0;
  let threshold, bassAvg = 42, hits = 0, lastBeat = -Infinity, manual = -Infinity;
  const bins = new Uint8Array(128), levels = new Float32Array(32);
  const peaks = new Float32Array(32), history = new Float32Array(168);
  const sparks = [];
  let mid = 0, high = 0, bassNow = 0;

  // Render four bars once. Wrap note tails around the loop for a seamless repeat.
  function synth(trackInfo) {
    const rate = audio.sampleRate, step = 15 / trackInfo.bpm;
    const buffer = audio.createBuffer(1, Math.round(64 * step * rate), rate);
    const out = buffer.getChannelData(0), beat = drum.getChannelData(0);
    const dreamy = trackInfo.bpm === 110;
    function mix(at, duration, sample) {
      const start = Math.round(at * step * rate);
      for (let i = 0; i < duration * rate; i++) {
        out[(start + i) % out.length] += sample(i / rate, i);
      }
    }
    for (let n = 0; n < 64; n++) {
      const root = trackInfo.roots[n >> 4];
      if (n % 4 === 0 || n % 16 === (dreamy ? 11 : 14)) {
        mix(n, beat.length / rate, (_, i) => beat[i] || 0);
      }
      if (n % 4 === 2 || (!dreamy && n % 8 === 7)) {
        const w = tau * hz(root + (n % 8 === 7 ? 12 : 0));
        mix(n, step * 1.6, t => 0.2 * (1 - exp(-350*t)) * exp(-18*t) *
          (sin(w*t) + 0.42*sin(2*w*t) + 0.18*sin(3*w*t)));
      }
      if (dreamy || n % 2) {
        const w = tau * hz(root + 24 + trackInfo.arp[n % 8]);
        const voice = t => 0.072 * (1 - exp(-240*t)) * exp(-(dreamy ? 10 : 18)*t) *
          (sin(w*t) + 0.54*sin(2.008*w*t) + 0.3*sin(4*w*t) + 0.16*sin(6*w*t));
        mix(n, 0.55, voice);
        if (dreamy) mix(n + 3, 0.55, t => 0.38 * voice(t));
      }
      if (n % 2 === 0 || n % 8 === 7) {
        let prev = 0;
        mix(n, 0.14, t => {
          const noise = Math.random() * 2 - 1;
          const hat = (noise - prev) * exp(-(n % 4 === 2 ? 45 : 110)*t);
          prev = noise;
          return 0.072 * hat + 0.042 * sin(tau*4750*t) * exp(-65*t);
        });
      }
    }
    return buffer;
  }

  function unlock() {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audio.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.38;
      analyser.minDecibels = -68;
      analyser.maxDecibels = -10;
      const gain = audio.createGain();
      gain.gain.value = 0.48;
      analyser.connect(gain).connect(audio.destination);
      drum = audio.createBuffer(1, Math.round(audio.sampleRate * 0.36), audio.sampleRate);
      const samples = drum.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / audio.sampleRate;
        const phase = tau * (49*t + 3.8*(1 - exp(-55*t)));
        samples[i] = 0.85*sin(phase)*exp(-15*t) + 0.13*sin(phase*3)*exp(-42*t)
          + 0.18*(Math.random()*2 - 1)*exp(-160*t);
      }
    }
    if (visible) audio.resume().catch(stop);
  }

  function start() {
    try {
      unlock();
      const song = tracks[track];
      song.buffer ||= synth(song);
      source?.stop();
      source = audio.createBufferSource();
      source.buffer = song.buffer;
      source.loop = true;
      source.connect(analyser);
      source.start();
      bassAvg = 64;
      playing = true;
      play.textContent = '⏹ 停止电音';
    } catch {
      stop();
      play.textContent = '音频不可用 · 重试';
    }
  }

  function stop() {
    source?.stop();
    source = null;
    playing = false;
    bassAvg = 42;
    play.textContent = startLabel;
    audio?.suspend();
  }

  play.onclick = () => playing ? stop() : start();
  style.onclick = () => {
    track = 1 - track;
    style.textContent = '🎛️ 切歌：' + tracks[track].name;
    if (playing) start();
  };
  slider.oninput = () => {
    threshold = Number(slider.value);
    value.textContent = threshold.toFixed(2) + '×';
  };
  slider.oninput();

  function detect(now) {
    if (bassNow <= bassAvg * threshold || now - lastBeat < 180) return;
    lastBeat = now;
    count.textContent = '已捕获重鼓点：' + (++hits) + ' 次';
    for (let i = 0; i < 36; i++) {
      const a = Math.random()*tau, speed = 60 + Math.random()*215;
      sparks.push({ born: now, dx: Math.cos(a)*speed, dy: sin(a)*speed*0.48 });
    }
  }

  kick.onclick = () => {
    manual = performance.now();
    bassNow = 255;
    detect(manual);
    if (!audio || !visible) return;
    audio.resume().catch(() => {});
    activeKick?.stop();
    const hit = activeKick = audio.createBufferSource();
    hit.buffer = drum;
    hit.connect(analyser);
    hit.onended = () => {
      if (activeKick !== hit) return;
      activeKick = null;
      if (!playing) audio.suspend();
    };
    hit.start();
  };

  function mean(first, end) {
    let sum = 0;
    for (let i = first; i < end; i++) sum += bins[i];
    return sum / (end - first);
  }

  function analyse(now, dt) {
    if (playing) analyser.getByteFrequencyData(bins);
    else {
      for (let i = 0; i < 32; i++) {
        bins[i] = 38 + 12*sin(i*1.8 + clock*2) + 9*sin(i*0.55 - clock*3) + 7*sin(i*3.8 + clock);
      }
    }
    const spike = 255 * exp(-Math.max(0, now - manual)/58);
    for (let i = 0; i < 5; i++) bins[i] = Math.max(bins[i], spike);
    bassNow = mean(0, 5);
    mid = mean(5, 17);
    high = mean(17, 32);
    if (playing || now - manual < 100) detect(now);
    bassAvg += (bassNow - bassAvg) * (1 - exp(-dt));
    history.copyWithin(0, 1);
    history[history.length - 1] = bassNow;
    for (let i = 0; i < 32; i++) {
      levels[i] += (bins[i] - levels[i]) * (1 - (bins[i] > levels[i] ? 0.4 : 0.88) ** (60*dt));
      peaks[i] = Math.max(levels[i], peaks[i] - dt*92);
    }
    const hot = now - lastBeat < 180;
    box.classList.toggle('bad', hot);
    box.classList.toggle('good', !hot);
    status.textContent = hot ? '💥 BEAT!' : playing ? '实时监听' : '待机监听';
    bands.textContent = 'L' + Math.round(bassNow) + ' · M' + Math.round(mid) + ' · H' + Math.round(high);
    fft.textContent = 'FFT 256 点 · 128 bins · ' + (playing ? tracks[track].bpm + ' BPM' : '模拟待机');
  }

  const colors = ['#ff455d', '#ffc145', '#36daff'];
  function label(str, x, y, color, size = 12, align = 'left') {
    g.fillStyle = color;
    g.font = 'bold ' + size + 'px monospace';
    g.textAlign = align;
    g.fillText(str, x, y);
  }
  function path(points, color, width = 1, fill = false) {
    g.beginPath();
    for (const [x,y] of points) g.lineTo(x,y);
    if (fill) {
      g.fillStyle = color;
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    }
  }

  function highway(now, pulse) {
    g.save();
    g.beginPath();
    g.rect(0, 34, 720, 151);
    g.clip();
    const sky = g.createRadialGradient(360, 69, 4, 360, 69, 245);
    sky.addColorStop(0, '#fe608f');
    sky.addColorStop(0.24, '#662ca5');
    sky.addColorStop(1, '#0b1030');
    g.fillStyle = sky;
    g.fillRect(0,34,720,151);
    for (let i = 1; i <= 88; i++) {
      g.fillStyle = i % 3 ? '#8fafff' : '#fff';
      g.fillRect(i*173 % 719, 35 + (i*41 % 64), 1 + high/65, 1);
    }
    for (const side of [-1,1]) {
      for (let i = 0; i < 32; i++) {
        const x = 360 + side*(33 + i*11);
        const h = (12 + (i*23 % 37) + mid*0.18) * Math.min(1, i/10);
        g.fillStyle = '#131336';
        g.fillRect(x, 102-h, 10, h);
        g.fillStyle = '#795af5';
        g.fillRect(x, 102-h, 10, 1.5);
      }
    }
    path([[332,78],[388,78],[657,185],[63,185]], '#100e31', 1, true);
    for (let i = -4; i <= 4; i++) {
      const edge = Math.abs(i) === 4;
      path([[360+i*7,78],[360+i*74,185]], edge ? '#49ebff' : '#5042aa', edge ? 3 : 1);
    }
    for (let i = 0; i < 13; i++) {
      const z = ((i/13 + clock*0.54) % 1) ** 2;
      const w = 28 + z*268, y = 78 + z*107;
      path([[360-w,y],[360+w,y]], '#865eff99', 0.5 + z*1.5);
    }
    if (pulse) {
      g.strokeStyle = 'rgba(96,247,255,' + pulse + ')';
      g.lineWidth = 4*pulse;
      g.beginPath();
      g.ellipse(360,144,260*(1-pulse),58*(1-pulse),0,0,tau);
      g.stroke();
    }
    for (let i = sparks.length-1; i >= 0; i--) {
      const p = sparks[i], t = (now-p.born)/1000;
      if (t > 0.55) { sparks.splice(i,1); continue; }
      g.globalAlpha = 1-t/0.55;
      path([[360+p.dx*t,134+p.dy*t],[360+p.dx*(t+0.04),134+p.dy*(t+0.04)]], colors[i%3], 2);
    }
    g.globalAlpha = 1;
    g.translate(360 + 6*sin(clock*2), 138 - 38*sin(Math.PI*pulse) + 2*sin(clock*4));
    g.shadowBlur = 14;
    g.shadowColor = '#31eaff';
    for (let i = 0; i < 2; i++) {
      g.scale(-1,1);
      path([[5,6],[10,28+pulse*24+bassNow/14],[16,7]], '#41edff',1,true);
      path([[0,-24],[12,-2],[39,12],[14,9],[0,12]], '#edfaff',1,true);
      path([[0,-16],[8,6],[0,10]], '#342888',1,true);
      path([[13,1],[31,10],[12,6]], '#ff397f',1,true);
    }
    g.restore();
  }

  function draw(now) {
    const pulse = Math.max(0, 1-(now-lastBeat)/400);
    g.fillStyle = '#070b1d';
    g.fillRect(0,0,720,420);
    highway(now,pulse);
    label('● ' + (playing ? 'LIVE FFT' : 'DEMO') + '   /   ' + tracks[track].name, 21,22,'#70eaff',14);
    label(tracks[track].bpm + ' BPM',360,22,'#fff',14,'center');
    label('BASS  ' + Math.round(bassNow) + '   /   阈值 ' + Math.round(bassAvg*threshold),699,22,'#ff919e',13,'right');
    const y = v => 182 - v*0.55;
    const wave = Array.from(history, (v,i) => [i*720/167,y(v)]);
    path([...wave,[720,185],[0,185]], '#ff21432c',1,true);
    g.shadowBlur = 8;
    g.shadowColor = '#ff2444';
    path(wave,'#ff435c',2.4);
    g.shadowBlur = 0;
    g.setLineDash([6,5]);
    const line = Math.max(35,y(bassAvg*threshold));
    path([[0,line],[720,line]],'#ffffffdc',1.4);
    g.setLineDash([]);
    if (pulse) {
      g.globalAlpha = Math.min(1,pulse*2);
      g.fillStyle = '#de2454';
      g.fillRect(574,44,126,34);
      label('💥 BEAT!',637,68,'white',16+4*pulse,'center');
      g.globalAlpha = 1;
    }
    for (let j = 0; j <= 4; j++) {
      const row = 388-j*40;
      path([[20,row],[700,row]],'#202947');
    }
    const names = ['LOW  00–04','MID  05–16','HIGH  17–31'];
    [0,5,17].forEach((i,b) => {
      const x = 20+i*21.25;
      label(names[b],x,212,colors[b]);
      if (i) path([[x-1,201],[x-1,389]],'#2a3253');
    });
    for (let i = 0; i < 32; i++) {
      const b = i < 5 ? 0 : i < 17 ? 1 : 2;
      const x = Math.round(22+i*21.25), h = 2+levels[i]*0.61;
      const gradient = g.createLinearGradient(0,388,0,388-h);
      gradient.addColorStop(0, ['#8d123e','#a84d13','#1541ba'][b]);
      gradient.addColorStop(0.78,colors[b]);
      gradient.addColorStop(1,['#ff9150','#ffef88','#97ffff'][b]);
      g.fillStyle = gradient;
      g.shadowColor = colors[b];
      g.shadowBlur = 7;
      g.fillRect(x,388-h,16,h);
      g.shadowBlur = 0;
      g.fillStyle = colors[b];
      g.fillRect(x,381-peaks[i]*0.61,16,2);
      if (i%2 === 0) label(String(i).padStart(2,'0'),x+8,408,'#8295bc',11,'center');
    }
  }

  function tick(now) {
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(720*dpr) || canvas.height !== Math.round(420*dpr)) {
      canvas.width = Math.round(720*dpr);
      canvas.height = Math.round(420*dpr);
    }
    g.setTransform(dpr,0,0,dpr,0,0);
    const dt = previous ? Math.min(0.1,(now-previous)/1000) : 1/60;
    previous = now;
    clock += dt;
    analyse(now,dt);
    draw(now);
    frame = requestAnimationFrame(tick);
  }

  let inView = false;
  function visibility() {
    const next = inView && !document.hidden;
    if (visible === next) return;
    visible = next;
    if (visible) {
      if (playing) audio.resume().catch(stop);
      previous = 0;
      frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      activeKick?.stop();
      audio?.suspend();
    }
  }
  document.addEventListener('visibilitychange', visibility);
  new IntersectionObserver(entries => {
    inView = entries[entries.length-1].isIntersecting;
    visibility();
  }).observe(canvas);
})();
