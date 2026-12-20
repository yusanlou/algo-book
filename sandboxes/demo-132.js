(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v132-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const step = get('v132-step'), auto = get('v132-auto'), reset = get('v132-reset');
  const gen = get('v132-metric-gen'), best = get('v132-metric-best');
  const nodes = get('v132-metric-nodes'), mut = get('v132-metric-mut');
  const code = get('v132-code'), autoLabel = auto.textContent;
  const cyan = '#55eaff', green = '#70ffb6', red = '#ff577c', gold = '#ffda74';
  const violet = '#be9aff', muted = '#92a9c5', white = '#edf8ff';
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const many = (n, fn) => Array.from({length: n}, (_, i) => fn(i));
  const actions = ['MOVE', 'DODGE', 'SHOOT'];
  const names = {MOVE: '追能量豆', DODGE: '侧身闪避', SHOOT: '射击红雷'};
  const colors = {MOVE: green, DODGE: cyan, SHOOT: gold, IF: violet, DIST: red};
  const goal = {x: 342, y: 118}, ticks = 90;
  const mines = [[105, 148], [114, 285], [185, 210], [232, 108], [268, 252], [300, 165]];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const field = many(ticks + 1, t => mines.map(([x, y], i) => ({
    x: x + 11 * Math.cos(t / 13 + i), y: y + 34 * Math.sin(t / 11 + i * 3)
  })));
  let population, history, generation, remaining, particles, elapsed;
  let visible = !('IntersectionObserver' in window), frame, previous;

  // IF has one typed distance test and two executable branches.
  const sensor = () => ({op: 'DIST', limit: pick([26, 34, 42, 55, 68, 84])});
  const leaf = () => ({op: pick(actions)});
  function randomTree(depth = 0) {
    if (depth === 2 || (depth && Math.random() < .62)) return leaf();
    return {op: 'IF', test: sensor(), yes: randomTree(depth + 1), no: randomTree(depth + 1)};
  }
  function flatten(n) {
    return n.test ? [n, n.test, ...flatten(n.yes), ...flatten(n.no)] : [n];
  }
  function describe(n, pad = '') {
    if (!n.test) return pad + names[n.op];
    return [pad + 'IF 红雷距离 < ' + n.test.limit, describe(n.yes, pad + '  '),
      pad + 'ELSE', describe(n.no, pad + '  ')].join('\n');
  }
  function decide(n, d, path) {
    if (path) path.push(n);
    if (!n.test) return n.op;
    if (path) path.push(n.test);
    return decide(d < n.test.limit ? n.yes : n.no, d, path);
  }

  // Score every genome from the same six starts. Save one trial per bot for playback.
  function trial(tree, lane, replay) {
    const p = {x: 38, y: 86 + lane * 54};
    const start = distance(p, goal), disabled = new Set();
    let hits = 0, cooldown = 0, hurt = 0, reached = 0, beam;
    for (let t = 0; t <= ticks; t++) {
      let d = Infinity, target;
      field[t].forEach((m, i) => {
        if (disabled.has(i)) return;
        const r = distance(p, m);
        if (r < d) { d = r; target = i; }
      });
      const mine = field[t][target], path = replay && [];
      const act = decide(tree, d, path);
      if (!reached && d < 17 && hurt <= 0) { hits++; hurt = 10; }
      if (!reached && act === 'SHOOT' && d < 72 && cooldown <= 0) {
        disabled.add(target);
        beam = mine;
        cooldown = 16;
      }
      if (replay) replay.push({...p, path, act, reached, hurt, hits, beam: cooldown > 12 && beam,
        mask: [...disabled]});
      if (reached || t === ticks) continue;
      const a = Math.atan2(goal.y - p.y, goal.x - p.x);
      let angle = a, speed = act === 'MOVE' ? 4.9 : 1.8;
      if (act === 'DODGE' && mine) {
        const side = (mine.y - p.y) * Math.cos(a) - (mine.x - p.x) * Math.sin(a);
        angle += side > 0 ? -1.12 : 1.12;
        speed = 5.6;
      }
      if (hurt > 6) speed *= .25;
      p.x = Math.min(356, Math.max(26, p.x + speed * Math.cos(angle)));
      p.y = Math.min(374, Math.max(58, p.y + speed * Math.sin(angle)));
      if (distance(p, goal) < 13) reached = t + 1;
      cooldown--; hurt--;
    }
    return start - distance(p, goal) + (reached ? 250 - reached * 2 : 0)
      + disabled.size * 18 - hits * 105;
  }
  function evaluate(tree, index) {
    const replay = [], size = flatten(tree).length;
    let total = 0;
    for (let i = 0; i < 6; i++) total += trial(tree, i, i === index % 6 ? replay : null);
    return {tree, replay, size, score: total / 6 - size * .5};
  }

  // Copy along the edited path only. Shared subtrees remain immutable.
  function offspring(parents) {
    const base = pick(parents), donor = pick(parents.filter(p => p !== base));
    const cut = Math.random() < .7 ? pick(flatten(base.tree).slice(1)) : null;
    function splice(n, depth) {
      if (n === cut) {
        const compatible = flatten(donor.tree).filter(m => n.op === 'DIST'
          ? m.op === 'DIST' : m.op !== 'DIST' && (!m.test || (depth < 2 && !m.yes.test && !m.no.test)));
        n = pick(compatible);
      }
      if (Math.random() < .15) {
        if (n.op === 'DIST') return sensor();
        if (depth) return randomTree(depth);
        return {...n, yes: n.no, no: n.yes};
      }
      if (!n.test) return n;
      return {op: 'IF', test: splice(n.test, depth + 1),
        yes: splice(n.yes, depth + 1), no: splice(n.no, depth + 1)};
    }
    return splice(base.tree, 0);
  }
  function evolve(fresh = false) {
    if (fresh) { generation = 0; history = []; remaining = 0; }
    const elite = fresh ? [] : population.slice(0, 4);
    const trees = many(24, i => fresh ? randomTree() : i < 4 ? elite[i].tree : offspring(elite));
    population = trees.map(evaluate).sort((a, b) => b.score - a.score);
    const champ = population[0];
    history.push(champ.score);
    if (history.length > 60) history.shift();
    elapsed = 0;
    particles = fresh ? [] : many(58, () => ({
      x: pick([466, 552, 638]), dx: Math.random() * 240 - 120,
      dy: Math.random() * 320 - 160, color: pick([violet, cyan, gold])
    }));
    gen.textContent = '第 ' + (++generation) + ' 代';
    best.textContent = '冠军适应度：' + champ.score.toFixed(1) + ' 分';
    nodes.textContent = champ.size + ' 节点';
    mut.textContent = '交叉率 70% · 变异率 15%';
    code.style.whiteSpace = 'pre-wrap';
    code.textContent = describe(champ.tree);
    auto.textContent = remaining ? '停止自动进化（余 ' + remaining + ' 代）' : autoLabel;
    draw();
  }

  function label(s, x, y, color = white, size = 11, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  }
  function line(x, y, u, v, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u, v); ctx.stroke();
  }
  function dot(x, y, r, color, glow = 0) {
    ctx.shadowBlur = glow;
    ctx.shadowColor = ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  function arena(t, hero) {
    label('实战演练   /   24 只机甲', 18, 28, white, 14);
    label('GEN  ' + generation, 360, 28, cyan, 13, 'right');
    ctx.fillStyle = '#101f33';
    ctx.fillRect(14, 44, 354, 342);
    for (let x = 24; x < 368; x += 24) line(x, 44, x, 386, '#203149');
    for (let y = 60; y < 386; y += 24) line(14, y, 368, y, '#203149');
    const pulse = Math.sin(t * .22);
    dot(goal.x, goal.y, 18 + pulse * 3, '#54ffad35');
    dot(goal.x, goal.y, 10, green, 18);
    dot(goal.x, goal.y, 5, white);
    field[t].forEach(({x, y}, i) => {
      ctx.globalAlpha = hero.mask.includes(i) ? .19 : 1;
      dot(x, y, 17, '#ff44662e');
      dot(x, y, 9, red, 11);
      label('×', x, y + 5, white, 15, 'center');
    });
    for (let i = population.length - 1; i >= 0; i--) {
      const track = population[i].replay, p = track[t];
      const color = p.reached ? green : p.hurt > 0 ? red : i ? cyan : gold;
      ctx.globalAlpha = i ? .46 : 1;
      for (let j = Math.max(1, t - 9); j <= t; j++) {
        line(track[j-1].x, track[j-1].y, track[j].x, track[j].y, color, i ? 1 : 2);
      }
      if (p.beam) line(p.x, p.y, p.beam.x, p.beam.y, gold, 2);
      dot(p.x, p.y, i ? 6 : 9, color, i ? 0 : 12);
      for (const offset of [-2, 3]) dot(p.x + offset, p.y - 1, 1.4, '#091523');
      if (!i) label('♛', p.x, p.y - 10, gold, 15, 'center');
    }
    label('冠军  /  ' + (hero.reached ? '已抵达' : names[hero.act]), 17, 406, gold);
    label('触雷 ' + hero.hits + ' 次    ' + (t / 30).toFixed(1) + ' s', 360, 406, muted, 11, 'right');
  }

  function tree(n, x, y, span, path) {
    const active = path.includes(n), color = colors[n.op];
    if (n.test) {
      const next = path[path.indexOf(n) + 2];
      line(x, y, x, y + 33, active ? violet : muted);
      tree(n.test, x, y + 33, 0, path);
      [n.yes, n.no].forEach((child, i) => {
        const u = x + (i ? span : -span), lit = active && child === next;
        line(x, y + 44, u, y + 72, lit ? cyan : '#415575', lit ? 2 : 1);
        label(i ? '否' : '是', u, y + 55, lit ? cyan : muted, 10, 'center');
        tree(child, u, y + 83, span / 2, path);
      });
    }
    const w = n.limit ? 74 : 60;
    ctx.shadowColor = color;
    ctx.shadowBlur = active ? 10 : 0;
    ctx.fillStyle = active ? color : '#1b2b43';
    ctx.fillRect(x - w/2, y - 11, w, 22);
    ctx.shadowBlur = 0;
    label(n.limit ? 'DIST < ' + n.limit : n.op, x, y + 4, active ? '#091525' : color, 11, 'center');
  }
  function draw() {
    const t = Math.min(ticks, Math.floor(elapsed * 30)), champ = population[0];
    const hero = champ.replay[t];
    ctx.fillStyle = '#0a1323';
    ctx.fillRect(0, 0, 720, 420);
    arena(t, hero);
    line(381, 16, 381, 404, '#2c415a');
    label('冠军行为树   /   AST', 398, 28, white, 14);
    label(remaining ? '自动进化 × ' + remaining : '亮色为执行路径', 703, 28, cyan, 11, 'right');
    tree(champ.tree, 551, 59, 81, hero.path);
    if (elapsed < .65) {
      ctx.globalAlpha = 1 - elapsed / .65;
      for (const s of particles) dot(s.x + s.dx * elapsed, 142 + s.dy * elapsed, 2, s.color, 6);
      ctx.globalAlpha = 1;
      if (particles.length) label('子树交叉  ×  节点变异', 551, 257, gold, 12, 'center');
    }
    label('冠军适应度', 398, 288, white, 13);
    label(champ.score.toFixed(1) + ' 分', 702, 288, green, 13, 'right');
    const low = Math.min(...history) - 5, high = Math.max(...history) + 5;
    const X = i => 403 + i * 292 / Math.max(14, history.length - 1);
    const Y = i => 380 - (history[i] - low) * 73 / (high - low);
    for (let y = 307; y <= 382; y += 25) line(402, y, 700, y, '#243853');
    history.forEach((_, i) => {
      if (i) line(X(i-1), Y(i-1), X(i), Y(i), green, 2);
      dot(X(i), Y(i), i === history.length - 1 ? 4 : 2, green, 6);
    });
    label('第 ' + (generation - history.length + 1) + ' 代', 400, 403, muted);
    label('第 ' + (generation + Math.max(0, 15 - history.length)) + ' 代', 700, 403, muted, 11, 'right');
  }

  function tick(now) {
    elapsed += Math.min(.1, (now - (previous ?? now)) / 1000) * (remaining ? 3 : 1);
    previous = now;
    if (remaining && elapsed >= 3.25) { remaining--; evolve(); }
    else { elapsed %= 3.4; draw(); }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = null;
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * ratio);
    canvas.height = Math.round(420 * ratio);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    if (population) draw();
  }
  step.onclick = () => { remaining = 0; evolve(); };
  reset.onclick = () => evolve(true);
  auto.onclick = () => {
    remaining = remaining ? 0 : 15;
    auto.textContent = remaining ? '停止自动进化（余 15 代）' : autoLabel;
  };
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  resize();
  evolve(true);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  } else sync();
})();
