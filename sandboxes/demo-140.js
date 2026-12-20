(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const canvas = $('v140-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const fail = $('v140-demo-fail'), save = $('v140-demo-save'), reset = $('v140-reset');
  const box = $('v140-box-world'), world = $('v140-metric-world');
  const divergence = $('v140-metric-div'), cuts = $('v140-metric-cuts');
  const affected = $('v140-metric-affected'), log = $('v140-log');
  const red = '#ff697e', violet = '#c19aff', cyan = '#61deff';
  const mint = '#5af2bf', muted = '#8ba2bc', white = '#eff8ff';
  const alpha = '☠️ α 末日线', beta = '🌟 β 黄金未来';

  // 年份严格递增，父事件总在子事件之前。末日节点的真值代表文明终结。
  function event(id, year, name, x, y, parents = [], gate = '') {
    return { id, year, name, x, y, parents, gate, w: id === 'end' ? 126 : 108, h: 70 };
  }
  const nodes = [
    event('ai', 2026, 'AI 算力泄露', 68, 100),
    event('atom', 2029, '核电失控', 68, 232),
    event('hack', 2038, '电网遭入侵', 212, 100, ['ai']),
    event('trip', 2042, '机组停摆', 212, 232, ['atom']),
    event('peace', 2048, '海洋公园开放', 212, 354),
    event('grid', 2055, '全球停电', 355, 124, ['hack', 'trip'], 'OR'),
    event('backup', 2061, '备用电源失效', 355, 257),
    event('collapse', 2080, '生命维持中断', 498, 190, ['grid', 'backup'], 'AND'),
    event('end', 2099, '文明终结', 645, 190, ['collapse'])
  ];
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edges = nodes.flatMap(to => to.parents.map(id => ({ from: byId[id], to })));
  const state = {};
  let locked = new Set(), hover = null;
  let waves = new Map(), elapsed = 0, duration = 0;
  let visible = true, frame = null, previous = null;

  function evaluate(n) {
    if (locked.has(n.id)) return false;
    if (n.gate === 'OR') return n.parents.some(id => state[id]);
    // 无父节点的事件默认发生，单输入节点直接继承父事件。
    return n.parents.every(id => state[id]);
  }

  function explain(action, changed) {
    const lines = [action];
    const active = byId.grid.parents.filter(id => state[id]).map(id => byId[id].name);
    if (locked.has('grid')) lines.push('OR 门已锁定，两条入边均被剪断。');
    else if (active.length) {
      lines.push('OR 门：' + active.join('、') + '足以引发全球停电。');
    } else lines.push('OR 门：两条事故链都已中断，电网正常。');

    if (locked.has('collapse')) lines.push('AND 门已锁定，强制阻止生命维持中断。');
    else if (state.collapse) lines.push('AND 门：停电且备用电源失效，生命维持中断。');
    else lines.push('AND 门：' + (!state.grid ? '主电网仍供电' : '备用电源接管') + '，生命维持正常。');

    if (locked.has('end')) lines.push('直接阻止了文明终结，上游事件仍按原有因果发生。');
    lines.push(world.textContent + (state.end ? ' · 世界线收束' : ' · 末日已避免'));
    lines.push('独立支线：海洋公园' + (state.peace ? '如期开园' : '被阻止开放') + '，不影响结局。');
    lines.push('与原初相比，' + changed + ' / ' + nodes.length + ' 个事件改变。');
    log.replaceChildren();
    for (const line of lines) {
      const row = document.createElement('div');
      row.textContent = line;
      log.appendChild(row);
    }
    log.scrollTop = 0;
  }

  function apply(next, action, initial = false) {
    const edited = nodes.filter(n => initial || locked.has(n.id) !== next.has(n.id));
    locked = next;
    const depth = new Map(edited.map(n => [n.id, 0]));
    waves = new Map();
    duration = elapsed = 0;
    previous = null;
    // 只沿仍然连通的边传播。汇合点等待最远的受影响父节点。
    for (const n of nodes) {
      if (!locked.has(n.id)) {
        for (const p of n.parents) {
          if (!depth.has(p)) continue;
          const level = depth.get(p);
          depth.set(n.id, Math.max(depth.get(n.id) || 0, level + 1));
          if (!initial) {
            waves.set(p + ':' + n.id, level * 310);
            duration = Math.max(duration, (level + 1) * 310);
          }
        }
      }
      if (depth.has(n.id)) state[n.id] = evaluate(n);
    }
    const changed = nodes.filter(n => !state[n.id]).length;
    world.textContent = state.end ? alpha : beta;
    box.classList.toggle('bad', state.end);
    box.classList.toggle('good', !state.end);
    divergence.textContent = '世界线变动率：' + (100 * changed / nodes.length).toFixed(3) + '%';
    cuts.textContent = locked.size + ' 处';
    affected.textContent = '下游重算节点：' + (depth.size - edited.length) + ' 个';
    explain(action, changed);
    draw();
    sync();
  }

  function label(str, x, y, color, size = 12, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
  }

  function line(x, y, u, v, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }

  function background() {
    const bg = ctx.createLinearGradient(0, 0, 720, 420);
    bg.addColorStop(0, '#10223b');
    bg.addColorStop(1, '#060e1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 420);
    for (let x = 0; x < 720; x += 24) line(x, 0, x, 420, '#749ad40c');
    for (let y = 0; y < 420; y += 24) line(0, y, 720, y, '#749ad40c');
    label('◈  世界线观测站   /   2026 → 2099', 18, 25, cyan, 14, 'left');
    label('OR  任一发生', 454, 25, red);
    label('AND  同时发生', 570, 25, violet);
    label('✂ 已阻止', 672, 25, red);
    line(16, 46, 704, 46, '#28405a');
    line(16, 308, 704, 308, '#28405a');
    label('独立支线', 68, 345, mint, 14);
    label('无因果连线', 68, 366, muted);
    label('点击事件剪断入边，再点一次恢复', 300, 342, white, 14, 'left');
    label('亮线表示原因成立，灰线表示原因未发生', 300, 370, muted, 13, 'left');
  }

  function edge({ from, to }) {
    const cut = locked.has(to.id);
    const color = cut ? red : state[from.id] ? cyan : '#465a74';
    const x = from.x + from.w / 2 + 2, u = to.x - to.w / 2 - 3;
    const y = from.y, v = to.y + Math.sign(y - to.y) * 16;
    // 两端保持水平，方便辨认汇入同一扇门的箭头。
    const mid = (x + u) / 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(mid, y, mid, v, u, v);
    ctx.setLineDash(cut ? [4, 4] : []);
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.setLineDash([]);
    line(u - 6, v - 4, u, v, color, 2);
    line(u - 6, v + 4, u, v, color, 2);
    if (cut) label('×', mid, (y + v) / 2, red, 21);

    const start = waves.get(from.id + ':' + to.id);
    if (start === undefined) return;
    const t = (elapsed - start) / 310;
    if (t < 0 || t >= 1) return;
    const s = 1 - t;
    const px = s ** 3 * x + 3 * s * t * mid + t ** 3 * u;
    const py = y + (v - y) * t * t * (3 - 2 * t);
    ctx.save();
    ctx.shadowBlur = 13;
    ctx.shadowColor = state[from.id] ? cyan : mint;
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  function card(n) {
    const { id, x, y, w, h, gate } = n;
    const on = state[id], cut = locked.has(id), end = id === 'end';
    const accent = gate === 'OR' ? red : gate === 'AND' ? violet :
      end ? (on ? red : mint) : id === 'peace' ? mint : cyan;
    const border = cut ? red : on || end ? accent : '#465a74';
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fillStyle = cut ? '#351b2d' : end ? (on ? '#38192b' : '#08342f') : '#102239';
    ctx.fill();
    ctx.shadowBlur = hover === n ? 16 : end || cut ? 9 : 0;
    ctx.shadowColor = border;
    ctx.strokeStyle = hover === n ? white : border;
    ctx.lineWidth = hover === n || cut ? 2 : 1.3;
    ctx.stroke();
    ctx.shadowBlur = 0;
    label(n.year + (gate ? '  /  ' + gate : ''), 0, -20, accent);
    label(end ? world.textContent : n.name, 0, 1, end ? accent : on ? white : muted, 14);
    const status = cut ? '✂ 已锁定' : end ? '最终世界线' : on ? '● 已发生' : '○ 未发生';
    label(status, 0, 22, cut ? red : end || on ? accent : muted, 11);
    ctx.restore();
  }

  function draw() {
    background();
    edges.forEach(edge);
    nodes.forEach(card);
  }

  function tick(now) {
    frame = null;
    if (previous !== null) elapsed = Math.min(duration, elapsed + now - previous);
    previous = now;
    draw();
    sync();
  }

  function sync() {
    if (!visible || document.hidden || elapsed >= duration) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = previous = null;
    } else if (frame === null) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    ctx.textBaseline = 'middle';
    ctx.lineCap = 'round';
    draw();
  }

  function hit(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * 720 / rect.width;
    const y = (e.clientY - rect.top) * 420 / rect.height;
    return nodes.find(n => Math.abs(n.x - x) <= n.w / 2 && Math.abs(n.y - y) <= n.h / 2);
  }

  canvas.addEventListener('pointermove', e => {
    const n = hit(e);
    if (hover === n) return;
    hover = n;
    canvas.style.cursor = n ? 'pointer' : 'default';
    draw();
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
    draw();
  });
  canvas.addEventListener('click', e => {
    const n = hit(e);
    if (!n) return;
    const next = new Set(locked);
    const restore = next.delete(n.id);
    if (!restore) next.add(n.id);
    apply(next, n.year + ' · ' + (restore ? '解除干预：' : '✂ do(阻止) ') + n.name);
  });
  fail.addEventListener('click', () => apply(new Set(['ai']), '仅阻止 AI 算力泄露，核电事故仍会发生。'));
  save.addEventListener('click', () => apply(new Set(['ai', 'atom']), '同时阻止 AI 算力泄露与核电失控。'));
  reset.addEventListener('click', () => apply(new Set(), '解除全部干预，恢复原初世界线。'));
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }
  resize();
  apply(new Set(), '原初世界线：两场事故分别威胁电网。', true);
})();
