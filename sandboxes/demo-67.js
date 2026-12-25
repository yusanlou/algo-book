(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v67-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const ab = get('v67-run-ab'), full = get('v67-run-full');
  const order = get('v67-order-best'), shuffle = get('v67-shuffle');
  const slider = get('v67-slider-spd'), speed = get('v67-val-spd');
  const box = get('v67-box-prune'), rate = get('v67-metric-prune');
  const count = get('v67-metric-nodes'), score = get('v67-metric-score');
  const move = get('v67-metric-move'), log = get('v67-log');
  const mint = '#50e3c2', blue = '#89bfff', red = '#ff5974', gold = '#ffcf62';
  const white = '#eef6ff', slate = '#94a8c0', dark = '#0f192b';
  const bound = v => Number.isFinite(v) ? v : v < 0 ? '−∞' : '+∞';
  const percent = n => (100 * n / 27).toFixed(1).replace(/\.0$/, '') + '%';
  let root, nodes, ordered, pruning, steps, index, visited, skipped, reference;
  let active, path, elapsed, previous, frame = 0, visible = true;
  log.style.maxHeight = '155px';
  log.style.overflowY = 'auto';

  // Each leaf has a rough strength rank and a small random score adjustment.
  // Non-overlapping score bands make the heuristic ideal for this example.
  function build(ranks, parent = null, id = '') {
    const depth = id.length, max = depth % 2 === 0;
    const n = { parent, id, depth, max, children: [], size: 1 };
    if (depth === 3) {
      n.rank = ranks.pop();
      n.score = 3 * n.rank + 1 + Math.floor(Math.random() * 3);
    } else {
      n.children = [...(depth ? '123' : 'ABC')].map(c => build(ranks, n, id + c));
      n.size = 3 ** (3 - depth);
      n.rank = (max ? Math.max : Math.min)(...n.children.map(c => c.rank));
    }
    return n;
  }

  function layout(n, first = 0) {
    nodes.push(n);
    n.x = 10 + (first + n.size / 2) * 700 / 27;
    n.y = [48, 146, 248, 347][n.depth];
    n.children.forEach((c, i) => layout(c, first + i * c.size));
  }

  // Record immutable window values. Playback alone changes the displayed state.
  function search(useAB) {
    const trace = [];
    let leaves = 0;
    function visit(n, a, b) {
      if (!n.children.length) {
        leaves++;
        trace.push({ kind: 'leaf', n, value: n.score });
        return n.score;
      }
      trace.push({ kind: 'enter', n, a, b });
      let value = n.max ? -Infinity : Infinity, best;
      for (const [i, child] of n.children.entries()) {
        const v = visit(child, a, b);
        if (n.max ? v > value : v < value) {
          value = v;
          best = child;
        }
        if (useAB) {
          if (n.max) a = Math.max(a, value);
          else b = Math.min(b, value);
        }
        trace.push({ kind: 'return', n, child, a, b, value, best });
        if (useAB && b <= a && i < n.children.length - 1) {
          trace.push({ kind: 'cut', n, a, b, rest: n.children.slice(i + 1) });
          break;
        }
      }
      return value;
    }
    const result = visit(root, -Infinity, Infinity);
    return { result, leaves, trace };
  }

  function newTree() {
    // Pick a teaching example with 13–14 visits before ordering.
    const ranks = Array.from({ length: 27 }, (_, i) => i);
    for (let attempt = 0; attempt < 80; attempt++) {
      for (let i = 26; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
      }
      root = build(ranks.slice());
      const { leaves } = search(true);
      if (leaves === 13 || leaves === 14) break;
      if (attempt === 79) {
        root = build([13,8,2, 4,19,6, 7,22,10, 1,9,5, 23,11,15,
          24,17,16, 12,0,3, 14,20,18, 21,25,26].reverse());
      }
    }
    ordered = false;
    nodes = [];
    layout(root);
    reset();
    log.textContent = '从 A、B、C 中选一步。先播放剪枝，再试好棋排前，比较两次实际查看的叶子数。';
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = elapsed = visited = skipped = 0;
    previous = active = null;
    steps = [];
    index = -1;
    path = new Set();
    for (const n of nodes) n.state = {};
    log.textContent = '';
    order.classList.toggle('active-good', ordered);
    metrics();
    draw();
  }

  function start(useAB) {
    reset();
    pruning = useAB;
    ab.classList.toggle('active-good', useAB);
    full.classList.toggle('active-good', !useAB);
    const baseline = search(false);
    reference = baseline.result;
    steps = (useAB ? search(true) : baseline).trace;
    note((useAB ? 'Alpha-Beta' : '全搜 Minimax') +
      (ordered ? ' · 按预估分排序，保留原首步编号。' : ' · 按原顺序搜索。'));
    advance();
    resume();
  }

  function note(message) {
    const row = document.createElement('div');
    row.textContent = message;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function metrics() {
    rate.textContent = percent(skipped);
    box.classList.toggle('good', skipped > 0);
    count.textContent = '已评估叶节点：' + visited + ' / 27 · 剪掉 ' + skipped;
    const s = root.state;
    score.textContent = s.value ?? (active ? '搜索中' : '待搜索');
    move.textContent = (active ? '暂定首步：' : 'AI 最佳首步：') + (s.best?.id ?? '--');
  }

  function omit(n) {
    n.state.skipped = index;
    for (const c of n.children) omit(c);
  }

  function advance() {
    const event = steps[++index];
    if (!event) {
      active = null;
      for (let n = root; n; n = n.state.best) path.add(n);
      const equal = root.state.value === reference;
      note(pruning ? '剪枝得分 ' + root.state.value + '，全搜得分 ' + reference +
        (equal ? '，结果完全一致。' : '，结果异常！') : '全搜完成，已查看全部 27 个叶子。');
      note('最佳首步 ' + root.state.best.id + '，跳过 ' + skipped + ' 个叶子（' + percent(skipped) + '）。');
      if (ordered && pruning) note('最佳排序仍需查看 5 + 3 + 3 = 11 个叶子，最多剪掉 16 个。');
    } else {
      const { kind, n, a, b, rest } = event;
      active = n;
      if (kind === 'cut') {
        let saved = 0;
        for (const c of rest) {
          omit(c);
          c.state.cut = true;
          saved += c.size;
        }
        skipped += saved;
        n.state.limit = n.max ? '≥' : '≤';
        note('✂ ' + n.id + '：β=' + b + ' ≤ α=' + a + '。' +
          (n.max ? '我方至少能拿 ' + a + ' 分，对手已有更低或相同的选择。'
            : '对手能把分数压到 ' + b + ' 分，我方已有更高或相同的选择。') +
          '跳过 ' + rest.map(c => c.id).join('、') + '，省下 ' + saved + ' 个叶子。');
      } else {
        if (kind === 'leaf') visited++;
        n.state = { seen: true, a, b, value: event.value, best: event.best };
      }
    }
    metrics();
    draw();
  }

  function label(text, x, y, color, size = 12) {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function rect(x, y, w, h, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(720 * dpr), h = Math.round(420 * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / 720, 0, 0, h / 420, 0, 0);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 720, 420);
    const beam = new Set();
    for (let n = active; n; n = n.parent) beam.add(n);
    const progress = Math.min(1, elapsed / duration());
    const badges = [];
    for (const n of nodes) {
      const p = n.parent, s = n.state;
      if (!p) continue;
      ctx.save();
      const lit = path.has(n) || beam.has(n);
      ctx.lineWidth = lit ? 3 : 1.4;
      ctx.strokeStyle = path.has(n) ? gold : beam.has(n) ? mint :
        s.cut ? red : s.skipped ? slate : s.seen ? '#537cad' : '#30435d';
      if (s.skipped) {
        ctx.setLineDash([4, 5]);
        ctx.globalAlpha = s.skipped === index ? 1 - progress * .6 : .4;
      }
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 14);
      ctx.lineTo(n.x, n.y - 14);
      ctx.stroke();
      const step = steps[index];
      if (step && step.kind !== 'cut' && n === (step.child || active)) {
        const t = step.child ? 1 - progress : progress;
        ctx.fillStyle = white;
        ctx.beginPath();
        ctx.arc(p.x + (n.x - p.x) * t, p.y + 14 + (n.y - p.y - 28) * t, 3, 0, 7);
        ctx.fill();
      }
      ctx.restore();
      if (s.cut) badges.push(n);
    }
    for (const n of nodes) {
      const { x, y, state: s } = n;
      const leaf = n.depth === 3, hot = beam.has(n);
      const color = path.has(n) ? gold : hot ? white : n.max ? mint : blue;
      ctx.save();
      if (s.skipped) {
        ctx.globalAlpha = s.skipped === index ? 1 - .65 * progress : .35;
        ctx.setLineDash([3, 3]);
      }
      ctx.lineWidth = hot || path.has(n) ? 2 : 1;
      rect(x, y, leaf ? 22 : n.depth === 2 ? 60 : 100, leaf ? 28 : 32,
        path.has(n) ? '#49371e' : hot ? '#155566' : '#1c2c42',
        s.skipped ? red : leaf && !s.seen ? '#455870' : color);
      const prefix = ['▲ MAX ', n.id + ' ▼ MIN ', '▲ ', ''][n.depth];
      label(prefix + (s.limit || '') + (n.score ?? s.value ?? '?'), x, y,
        leaf && !path.has(n) ? hot ? white : s.seen ? mint : slate : color, leaf ? 13 : 14);
      if (hot && !leaf && pruning) {
        rect(x, y - 30, 74, 20, dark, '#36566c');
        label('[' + bound(s.a) + ', ' + bound(s.b) + ']', x, y - 30, mint);
      }
      ctx.restore();
    }
    for (const n of badges) {
      const x = n.x * .72 + n.parent.x * .28, y = n.y - 34;
      ctx.save();
      if (n.state.skipped === index) {
        ctx.shadowColor = red;
        ctx.shadowBlur = 12 + 10 * Math.sin(progress * Math.PI * 4);
      }
      rect(x, y, 18, 18, '#991b3c', red);
      label('✂️', x, y, white, 12);
      ctx.restore();
    }
    label('▲ MAX 选大', 77, 28, mint, 14);
    label('▼ MIN 选小', 641, 28, blue, 14);
    const event = steps[index];
    const status = path.size ? '最优路线  ·  ' + [...path].map(n => n.id || '根').join(' → ') +
      '  ·  得分 ' + root.state.value : !event ? '27 个叶子  ·  从左向右搜索' :
      ({ enter: '进入', leaf: '评估', return: '回传至', cut: '剪枝' })[event.kind] +
      ' ' + (active.id || '根节点') + (pruning ? '    [α 下界, β 上界]' : '    全搜 Minimax');
    label(status, 360, 391, path.size ? gold : event?.kind === 'cut' ? red : white, 14);
  }

  function duration() {
    return steps[index]?.kind === 'cut' ? 1250 : 260;
  }

  function tick(now) {
    frame = 0;
    elapsed += Math.min(100, now - (previous ?? now)) * Number(slider.value);
    previous = now;
    if (elapsed >= duration()) {
      elapsed -= duration();
      advance();
    } else draw();
    resume();
  }

  function resume() {
    if (visible && active && !frame) frame = requestAnimationFrame(tick);
  }

  ab.onclick = () => start(true);
  full.onclick = () => start(false);
  order.onclick = () => {
    for (const n of nodes) n.children.sort((a, b) => n.max ? b.rank - a.rank : a.rank - b.rank);
    nodes = [];
    layout(root);
    ordered = true;
    start(true);
  };
  shuffle.onclick = newTree;
  slider.oninput = () => { speed.textContent = Number(slider.value).toFixed(1) + '×'; };
  slider.oninput();
  newTree();
  window.addEventListener('resize', draw);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      previous = null;
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else resume();
    }).observe(canvas);
  }
})();
