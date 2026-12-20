(() => {
  const $ = (id) => document.getElementById('v43-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  let mode = 'quad'; // 'quad' | 'brute'
  let capacity = 6, showTree = true, showQuery = true;
  let paused = false, isVisible = true, rafId = 0;
  const mouse = { x: W * 0.5, y: H * 0.5, active: true };
  const queryHalf = 68;
  let balls = [];

  function spawnBalls(n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 1.9;
      balls.push({
        x: 20 + Math.random() * (W - 40),
        y: 20 + Math.random() * (H - 40),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 4.5 + Math.random() * 2.0,
        hit: 0,
        queried: false
      });
    }
  }

  function resetBalls() {
    balls = [];
    spawnBalls(240);
  }

  class QuadTree {
    constructor(x, y, w, h, depth = 0) {
      this.x = x; this.y = y; this.w = w; this.h = h;
      this.depth = depth;
      this.items = [];
      this.divided = false;
      this.children = null;
    }
    contains(b) {
      return b.x >= this.x && b.x < this.x + this.w && b.y >= this.y && b.y < this.y + this.h;
    }
    intersects(rx, ry, rw, rh) {
      return !(rx > this.x + this.w || rx + rw < this.x || ry > this.y + this.h || ry + rh < this.y);
    }
    subdivide() {
      const hw = this.w * 0.5, hh = this.h * 0.5, d = this.depth + 1;
      this.children = [
        new QuadTree(this.x, this.y, hw, hh, d),
        new QuadTree(this.x + hw, this.y, hw, hh, d),
        new QuadTree(this.x, this.y + hh, hw, hh, d),
        new QuadTree(this.x + hw, this.y + hh, hw, hh, d)
      ];
      this.divided = true;
    }
    insert(b) {
      if (!this.contains(b)) return false;
      if (this.items.length < capacity || this.depth >= 6) {
        this.items.push(b);
        return true;
      }
      if (!this.divided) this.subdivide();
      for (let i = 0; i < 4; i++) {
        if (this.children[i].insert(b)) return true;
      }
      this.items.push(b);
      return true;
    }
    query(rx, ry, rw, rh, out, touchedNodes) {
      if (!this.intersects(rx, ry, rw, rh)) return;
      if (touchedNodes) touchedNodes.push(this);
      for (let i = 0; i < this.items.length; i++) {
        const b = this.items[i];
        if (b.x >= rx && b.x <= rx + rw && b.y >= ry && b.y <= ry + rh) out.push(b);
      }
      if (this.divided) {
        for (let i = 0; i < 4; i++) this.children[i].query(rx, ry, rw, rh, out, touchedNodes);
      }
    }
    countNodes() {
      if (!this.divided) return 1;
      let s = 1;
      for (let i = 0; i < 4; i++) s += this.children[i].countNodes();
      return s;
    }
    draw(c) {
      c.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      c.lineWidth = 1;
      c.strokeRect(this.x + 0.5, this.y + 0.5, this.w - 1, this.h - 1);
      if (this.divided) for (let i = 0; i < 4; i++) this.children[i].draw(c);
    }
  }

  let qt = null, checks = 0, nodeCount = 1, queriedCount = 0;
  let touchedNodes = [];

  function resolvePair(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const minD = a.r + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 > 0.001 && d2 < minD * minD) {
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (minD - d) * 0.5;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        a.vx += vn * nx; a.vy += vn * ny;
        b.vx -= vn * nx; b.vy -= vn * ny;
      }
      a.hit = 1; b.hit = 1;
    }
  }

  function step() {
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      b.x += b.vx; b.y += b.vy;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
      else if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy); }
      b.hit *= 0.86;
      b.queried = false;
    }

    qt = new QuadTree(0, 0, W, H, 0);
    for (let i = 0; i < balls.length; i++) qt.insert(balls[i]);
    nodeCount = qt.countNodes();

    checks = 0;
    if (mode === 'brute') {
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          checks++;
          resolvePair(balls[i], balls[j]);
        }
      }
    } else {
      const found = [];
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        found.length = 0;
        const pad = a.r * 2 + 4;
        qt.query(a.x - pad, a.y - pad, pad * 2, pad * 2, found);
        for (let k = 0; k < found.length; k++) {
          const b = found[k];
          if (b === a) continue;
          checks++;
          resolvePair(a, b);
        }
      }
    }

    // Range query under mouse cursor
    touchedNodes = [];
    queriedCount = 0;
    if (showQuery) {
      const hits = [];
      qt.query(mouse.x - queryHalf, mouse.y - queryHalf, queryHalf * 2, queryHalf * 2, hits, touchedNodes);
      for (const h of hits) h.queried = true;
      queriedCount = hits.length;
    }

    const n = balls.length;
    const bruteRef = Math.max(1, (n * (n - 1)) / 2);
    const saved = Math.max(0, (1 - checks / bruteRef) * 100);
    $('metric-checks').textContent = checks.toLocaleString() + ' 次';
    $('metric-saved').textContent = mode === 'brute'
      ? 'O(N²) 无剪枝：0% 节省'
      : `比暴力少算 ${saved.toFixed(1)}%！`;
    $('box-checks').className = 'metric-box ' + (mode === 'brute' ? 'bad' : 'good');
    $('metric-nodes').textContent = `${n} / ${nodeCount}`;
    $('metric-hit').textContent = `鼠标框命中：${queriedCount} 颗`;
  }

  function draw() {
    ctx.fillStyle = '#0e141d'; ctx.fillRect(0, 0, W, H);

    if (showTree && qt && mode === 'quad') {
      qt.draw(ctx);
      if (showQuery) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.12)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.lineWidth = 1.4;
        for (const tn of touchedNodes) {
          ctx.fillRect(tn.x, tn.y, tn.w, tn.h);
          ctx.strokeRect(tn.x + 0.5, tn.y + 0.5, tn.w - 1, tn.h - 1);
        }
      }
    }

    // Balls
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      if (b.queried) {
        ctx.fillStyle = '#4ade80';
      } else if (b.hit > 0.25) {
        ctx.fillStyle = `rgba(251, 191, 36, ${0.55 + b.hit * 0.45})`;
      } else {
        ctx.fillStyle = mode === 'brute' ? '#f87171' : '#60a5fa';
      }
      ctx.fill();
    }

    // Mouse AOE query box
    if (showQuery) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(mouse.x - queryHalf, mouse.y - queryHalf, queryHalf * 2, queryHalf * 2);
      ctx.restore();
    }

    // HUD pill
    ctx.fillStyle = mode === 'quad' ? 'rgba(27,127,86,0.9)' : 'rgba(201,59,59,0.9)';
    ctx.beginPath(); ctx.roundRect(10, 10, 310, 28, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(
      mode === 'quad'
        ? `🟢 动态四叉树：只查邻近抽屉（${checks.toLocaleString()} 次/帧）`
        : `🔴 暴力两两全查：每帧硬算 ${checks.toLocaleString()} 次！`,
      20, 24
    );
  }

  function loop() {
    if (!paused) step();
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) rafId = requestAnimationFrame(loop); }

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W));
    mouse.y = Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H));
  });

  $('mode-brute').onclick = () => { mode = 'brute'; $('mode-brute').className = 'btn active-bad'; $('mode-quad').className = 'btn'; };
  $('mode-quad').onclick = () => { mode = 'quad'; $('mode-quad').className = 'btn active-good'; $('mode-brute').className = 'btn'; };
  $('add-balls').onclick = () => { if (balls.length < 640) spawnBalls(80); };
  $('reset').onclick = resetBalls;
  $('cap').oninput = (e) => { capacity = +e.target.value; $('val-cap').textContent = capacity + ' 颗'; };
  $('opt-tree').onchange = (e) => { showTree = e.target.checked; };
  $('opt-query').onchange = (e) => { showQuery = e.target.checked; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  resetBalls(); step(); draw(); ensureLoop();
})();
