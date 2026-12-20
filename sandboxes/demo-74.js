(() => {
  'use strict';
  const get = id => document.getElementById('v74-' + id);
  const canvas = get('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const box = get('box-res'), spell = get('metric-spell'), grade = get('metric-grade');
  const dist = get('metric-dist'), pts = get('metric-pts');
  const N = 32, TAU = Math.PI * 2, gold = '#ffd578', ink = '#9af7ff';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const point = (x, y) => ({ x, y });
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const curve = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const project = (p, x, y, scale) => point(x + p.x * scale, y + p.y * scale);

  function resample(line, count = N) {
    const arc = [0];
    for (let i = 1; i < line.length; i++) arc.push(arc[i - 1] + length(line[i], line[i - 1]));
    const total = arc[arc.length - 1];
    if (!total) return [];
    let k = 1;
    return curve(count - 1, t => {
      const s = total * t;
      while (k < arc.length - 1 && arc[k] < s) k++;
      const f = (s - arc[k - 1]) / (arc[k] - arc[k - 1] || 1);
      const a = line[k - 1], b = line[k];
      return point(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
    });
  }

  function normalize(samples) {
    const mean = key => samples.reduce((sum, p) => sum + p[key], 0) / samples.length;
    const x = mean('x'), y = mean('y');
    const scale = Math.max(...samples.map(p => Math.max(Math.abs(p.x - x), Math.abs(p.y - y))));
    return { x, y, scale, points: samples.map(p => point((p.x - x) / scale, (p.y - y) / scale)) };
  }

  const runes = [
    { name: '⚡ 落雷符', color: '#ffce70', line: [point(-.85,-1), point(.85,-1), point(-.85,1), point(.85,1)] },
    { name: '🔺 烈焰符', color: '#ff9279', closed: true, line: [point(0,-1), point(1,.8), point(-1,.8), point(0,-1)] },
    { name: '⭕ 圣盾符', color: '#83d6ff', closed: true, line: curve(124, t => point(Math.cos(TAU*t), Math.sin(TAU*t))) },
    { name: '➰ 疾风符', color: '#abedcb', line: curve(100, t => point(2*t-1, -.46*Math.sin(TAU*t))) }
  ];
  for (const rune of runes) {
    const base = resample(rune.line);
    const variants = [base];
    // 闭合符可从任意位置起笔。循环移动后再补回终点，保持 32 点。
    if (rune.closed) {
      for (let k = 1; k < N - 1; k++) variants.push(base.slice(k, -1).concat(base.slice(0, k + 1)));
    }
    if (rune === runes[3]) variants.push(base.map(p => point(p.x, -p.y)));
    rune.tracks = variants.flatMap(v => {
      const forward = normalize(v).points;
      return [forward, forward.slice().reverse()];
    });
  }

  const dp = Array.from({ length: N + 1 }, () => new Float64Array(N + 1).fill(Infinity));
  dp[0][0] = 0;
  function dtw(a, b) {
    for (let i = 1; i <= N; i++) {
      for (let j = 1; j <= N; j++) {
        dp[i][j] = length(a[i-1], b[j-1]) + Math.min(dp[i-1][j-1], dp[i-1][j], dp[i][j-1]);
      }
    }
    return dp[N][N];
  }

  function recognize(samples) {
    const player = normalize(samples);
    const scores = runes.map(rune => {
      let cost = Infinity, track;
      for (const candidate of rune.tracks) {
        const d = dtw(player.points, candidate);
        if (d < cost) { cost = d; track = candidate; }
      }
      const rank = cost < 3 ? 'S' : cost < 6 ? 'A' : cost < 10 ? 'B' : 'C';
      return { rune, cost, track, rank };
    });
    const best = scores.reduce((a, b) => a.cost <= b.cost ? a : b);
    // 矩阵由所有候选共用，先恢复获胜模板的矩阵，再沿最小前驱回溯。
    dtw(player.points, best.track);
    const path = [];
    let i = N, j = N;
    while (i && j) {
      path.push([i-1, j-1]);
      const diagonal = dp[i-1][j-1], up = dp[i-1][j], left = dp[i][j-1];
      if (diagonal <= Math.min(up, left)) { i--; j--; }
      else if (up < left) i--;
      else j--;
    }
    // 将标准符略微缩小，避免完美重合时看不见金线。
    const { x, y, scale } = player;
    const size = Math.min(scale * .78, x-19, 417-x, y-41, 397-y);
    const ghost = best.track.map(p => project(p, x, y, size));
    return { scores, best, samples, path: path.reverse(), ghost, x, y };
  }

  let line = [], result = null, pointer = null, demo = null, elapsed = 0;
  let visible = true, frame = 0, previous = null;
  const sparks = Array.from({ length: 78 }, () => ({
    angle: Math.random()*TAU, radius: 45 + Math.random()*180, size: 1 + Math.random()*3
  }));

  function metrics(label) {
    const best = result?.best;
    spell.textContent = best ? best.rune.name : label;
    grade.textContent = '工整度评级：' + (best?.rank || '—');
    dist.textContent = best ? best.cost.toFixed(3) : '—';
    pts.textContent = result ? '已重采样至 32 点 · ' + result.path.length + ' 对连线' : '采集 ' + line.length + ' 点 · 目标 32 点';
    box.classList.toggle('good', !!best && best.rank !== 'C');
    box.classList.toggle('bad', best?.rank === 'C');
  }

  function reset(label = '等待画符') {
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = demo = result = previous = null;
    elapsed = 0;
    line = [];
    metrics(label);
    request();
  }

  function finish() {
    pointer = demo = previous = null;
    elapsed = 0;
    const samples = resample(line);
    if (samples.length && normalize(samples).scale >= 6) result = recognize(samples);
    metrics('请画大一些');
    request();
  }

  function position(e) {
    const rect = canvas.getBoundingClientRect();
    return point((e.clientX - rect.left)*720/rect.width, (e.clientY - rect.top)*420/rect.height);
  }
  function append(e) {
    const p = position(e);
    p.x = clamp(p.x, 21, 415);
    p.y = clamp(p.y, 43, 395);
    if (!line.length || length(p, line[line.length-1]) >= .7) line.push(p);
    metrics('运笔中…');
    request();
  }
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    const p = position(e);
    if (pointer !== null || e.button !== 0 || p.x < 16 || p.x > 420 || p.y < 38 || p.y > 400) return;
    reset('运笔中…');
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    append(e);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === pointer) append(e);
  });
  canvas.addEventListener('pointerup', e => {
    if (e.pointerId === pointer) { append(e); finish(); }
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => { if (e.pointerId === pointer) reset(); });
  }
  get('clear').addEventListener('click', () => reset());
  ['demo-bolt', 'demo-tri', 'demo-circle'].forEach((id, index) => {
    get(id).addEventListener('click', () => {
      reset('演示中…');
      demo = resample(runes[index].line, 181).map((p, i) => {
        const t = i / 180;
        return point(216 + 130*p.x + 22*p.y + 9*Math.sin(15*t) + 3*Math.sin(55*t),
          219 + 114*p.y + 12*Math.sin(9*t) + 4*Math.cos(42*t));
      });
    });
  });

  function stroke(points, color, width) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function dot(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function panel(x, y, w, h, fill, border) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  function text(str, x, y, size, color, align = 'left', family = 'sans-serif') {
    ctx.font = '600 ' + size + 'px ' + family;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function paper() {
    const wash = ctx.createRadialGradient(218,219,12,218,219,260);
    wash.addColorStop(0, '#213438');
    wash.addColorStop(1, '#0b1019');
    panel(16,38,404,362,wash,'#947951');
    for (let i = 1; i <= 1700; i++) {
      ctx.fillStyle = i%2 ? '#ffedbc0b' : '#00000019';
      ctx.fillRect(22 + i*137.51%390, 44 + i*i*1.618%348, i%6+1, 1);
    }
    ctx.save();
    ctx.translate(218,219);
    for (const r of [115,139,144]) {
      ctx.beginPath();
      ctx.arc(0,0,r,0,TAU);
      ctx.strokeStyle = '#e7c58429';
      ctx.stroke();
    }
    for (let i = 0; i < 48; i++) {
      ctx.rotate(TAU/48);
      stroke([point(0,143),point(0,i%6 ? 149 : 159)],'#dfbf7c54',1);
    }
    for (const x of [-1,1]) for (const y of [-1,1]) {
      stroke([point(x*162,y*170),point(x*191,y*170),point(x*191,y*141)],'#c49c61',1.5);
      dot(x*185,y*164,2,gold);
    }
    ctx.restore();
    if (!line.length) {
      text('符',218,222,74,'#e9ce96','center','serif');
      text('在此一笔画符',218,263,18,'#fbebcb','center');
      text('松手施法 · 正反皆可',218,287,13,'#9ab8bc','center');
    }
  }

  function drawInk() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(17,39,402,360);
    ctx.clip();
    if (result) {
      const { samples, ghost, path, x, y, best } = result;
      stroke(ghost, '#ffce7438', 10);
      ctx.setLineDash([5,4]);
      stroke(ghost, '#ffe5adbb', 2);
      ctx.setLineDash([]);
      for (const [i,j] of path) {
        stroke([samples[i],ghost[j]], '#ffd473cf', 1.3);
        dot(ghost[j].x,ghost[j].y,2,gold);
      }
      if (elapsed < 950) {
        const t = elapsed/950;
        ctx.globalAlpha = (1-t)**1.6;
        for (const s of sparks) {
          const r = s.radius*(1-(1-t)**3);
          const dx = Math.cos(s.angle), dy = Math.sin(s.angle);
          const head = point(x+r*dx, y+r*dy+40*t*t);
          stroke([head,point(head.x-12*dx,head.y-12*dy)],best.rune.color,s.size);
          dot(head.x,head.y,s.size*.65,'#fff7bb');
        }
        ctx.globalAlpha = 1;
      }
    }
    if (line.length) {
      ctx.shadowColor = '#45edff';
      ctx.shadowBlur = 13;
      stroke(line,'#52dce574',9);
      ctx.shadowBlur = 0;
      for (let i = 1; i < line.length; i++) {
        const width = 1.2 + 5*Math.sin(Math.PI*i/line.length)**.6 + .6*Math.sin(i*.4);
        stroke([line[i-1],line[i]], ink, width);
      }
      stroke(line,'#f1ffff',1.2);
      if (result) {
        for (const p of result.samples) dot(p.x,p.y,2.2,'#fff7cc');
      } else {
        const tip = line[line.length-1];
        dot(tip.x,tip.y,5,'white');
      }
    }
    ctx.restore();
  }

  function cards() {
    runes.forEach((rune, i) => {
      const y = 38 + i*93, score = result?.scores[i];
      const win = result && result.best === score;
      const accent = win ? '#79ffc0' : rune.color;
      panel(438,y,266,83,win ? '#153c35' : '#18232e',win ? accent : '#36404a');
      dot(477,y+41,27,'#0c1721');
      ctx.shadowBlur = 8;
      ctx.shadowColor = accent;
      stroke(rune.line.map(p => project(p,477,y+41,18)),accent,3);
      ctx.shadowBlur = 0;
      text(rune.name,514,y+26,16,win ? accent : '#eee4cf');
      text(score?.rank || '—',683,y+29,23,accent,'right','serif');
      text(score ? 'DTW  ' + score.cost.toFixed(3) : 'DTW  —',515,y+49,13,'#bad1d9');
      if (win) text('命中',685,y+49,12,accent,'right');
      ctx.fillStyle = '#09141d';
      ctx.fillRect(515,y+60,170,6);
      if (score) {
        ctx.fillStyle = win ? accent : '#748ba0';
        ctx.fillRect(515,y+60,170*Math.min(1,score.cost/40),6);
      }
    });
  }

  function draw() {
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fillStyle = '#0d151f';
    ctx.fillRect(0,0,720,420);
    text('◆  灵墨符纸',17,25,16,gold);
    text(result ? '青色笔迹   ·   金线对齐标准符' : '一笔成符',418,24,13,result ? gold : ink,'right');
    text('符咒图鉴',439,25,16,gold);
    text('距离越短越相似',703,24,13,'#acbdc7','right');
    paper();
    drawInk();
    cards();
  }

  function tick(now) {
    frame = 0;
    if (previous !== null) elapsed += now - previous;
    previous = now;
    if (demo) {
      const t = Math.min(1,elapsed/1650);
      line = demo.slice(0,1 + Math.floor((demo.length-1)*t**1.85));
      if (t === 1) finish();
      else metrics('演示中…');
    }
    draw();
    if (demo || (result && elapsed < 950)) request();
  }
  function request() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function visibility() {
    previous = null;
    if (visible && !document.hidden) request();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', visibility);
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(720*dpr);
    canvas.height = Math.round(420*dpr);
    ctx.setTransform(canvas.width/720,0,0,canvas.height/420,0,0);
    request();
  }
  window.addEventListener('resize', resize);
  resize();
  reset();
})();
