(() => {
  const $ = (id) => document.getElementById('v36-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420, SPLIT = 315;

  const bb = {
    hp: 100, stun: 0, ultCd: 0, ultTimer: 0, slashTimer: 0,
    px: 88, py: 215, bx: 195, by: 215, bAngle: Math.PI,
    patrolA: 0, activeBranch: 'patrol', hitFlash: 0, shake: 0
  };
  const particles = [];
  const floatTexts = [];
  const nodeState = {};
  let paused = false, isVisible = true, rafId = 0, pulseT = 0;

  function burst(x, y, col, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 3.5;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, col, r: 2 + Math.random() * 2.5 });
    }
  }

  function tickBT(dt) {
    pulseT += dt * 4;
    if (bb.stun > 0) bb.stun = Math.max(0, bb.stun - dt);
    if (bb.ultCd > 0) bb.ultCd = Math.max(0, bb.ultCd - dt);
    if (bb.ultTimer > 0) bb.ultTimer = Math.max(0, bb.ultTimer - dt);
    if (bb.slashTimer > 0) bb.slashTimer = Math.max(0, bb.slashTimer - dt);
    if (bb.hitFlash > 0) bb.hitFlash -= dt;
    if (bb.shake > 0) bb.shake *= 0.82;

    const dx = bb.px - bb.bx, dy = bb.py - bb.by;
    const dist = Math.hypot(dx, dy) || 1;
    Object.keys(nodeState).forEach((k) => { nodeState[k] = 'idle'; });
    nodeState.root = 'run';

    // Real hierarchical Selector -> Sequence -> [Condition, Action] evaluation
    if (bb.stun > 0) {
      nodeState.s1 = 'run'; nodeState.c1 = 'ok'; nodeState.a1 = 'run';
      bb.activeBranch = '💫 破防眩晕硬直';
    } else {
      nodeState.s1 = 'fail'; nodeState.c1 = 'fail';
      if (bb.hp <= 40 && (bb.ultCd <= 0 || bb.ultTimer > 0)) {
        nodeState.s2 = 'run'; nodeState.c2 = 'ok'; nodeState.a2 = 'run';
        if (bb.ultTimer <= 0) {
          bb.ultTimer = 1.5; bb.ultCd = 5.0; bb.shake = 8;
          burst(bb.bx, bb.by, '#ef4444', 22);
          floatTexts.push({ x: bb.bx, y: bb.by - 42, text: '🔥 狂暴冲击波!', col: '#fca5a5', life: 1 });
        }
        bb.activeBranch = '🔥 二阶段狂暴大招';
      } else {
        nodeState.s2 = 'fail'; nodeState.c2 = 'fail';
        if (dist < 66) {
          nodeState.s3 = 'run'; nodeState.c3 = 'ok'; nodeState.a3 = 'run';
          bb.bAngle = Math.atan2(dy, dx);
          if (bb.slashTimer <= 0) {
            bb.slashTimer = 0.55;
            burst(bb.bx + Math.cos(bb.bAngle) * 38, bb.by + Math.sin(bb.bAngle) * 38, '#facc15', 8);
          }
          bb.activeBranch = '⚔️ 贴脸近战连斩';
        } else {
          nodeState.s3 = 'fail'; nodeState.c3 = 'fail';
          if (dist < 165) {
            nodeState.s4 = 'run'; nodeState.c4 = 'ok'; nodeState.a4 = 'run';
            bb.bAngle = Math.atan2(dy, dx);
            bb.bx += (dx / dist) * 1.95;
            bb.by += (dy / dist) * 1.95;
            bb.activeBranch = '🏃 发现目标追击';
          } else {
            nodeState.s4 = 'fail'; nodeState.c4 = 'fail';
            nodeState.a5 = 'run';
            bb.patrolA += dt * 1.15;
            const tx = 160 + Math.cos(bb.patrolA) * 68;
            const ty = 215 + Math.sin(bb.patrolA) * 68;
            bb.bAngle = Math.atan2(ty - bb.by, tx - bb.bx);
            bb.bx += (tx - bb.bx) * 0.06;
            bb.by += (ty - bb.by) * 0.06;
            bb.activeBranch = '👁️ 巡逻警戒';
          }
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vx *= 0.93; p.vy *= 0.93; p.life -= 0.035;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      floatTexts[i].y -= 0.9; floatTexts[i].life -= 0.02;
      if (floatTexts[i].life <= 0) floatTexts.splice(i, 1);
    }

    $('metric-node').textContent = bb.activeBranch;
    $('metric-hp').textContent = `血量：${bb.hp}%`;
    $('box-phase').className = 'metric-box ' + (bb.hp <= 40 ? 'bad' : 'good');
    $('metric-dist').textContent = `${Math.round(dist)} px`;
    $('metric-cd').textContent = bb.ultCd > 0 ? `大招冷却：${bb.ultCd.toFixed(1)}s` : '大招冷却：就绪';
    $('bb-view').textContent =
      `bossHP       : ${bb.hp}%${bb.hp <= 40 ? '  [二阶段!]' : ''}\n` +
      `distToPlayer : ${Math.round(dist)} px\n` +
      `isStunned    : ${bb.stun > 0 ? 'true (' + bb.stun.toFixed(1) + 's)' : 'false'}\n` +
      `ultCooldown  : ${bb.ultCd.toFixed(1)} s\n` +
      `activeNode   : ${bb.activeBranch}`;
  }

  function pill(x, y, w, h, label, st) {
    const colors = {
      run:  ['#14532d', '#4ade80', '#ffffff'],
      ok:   ['#1e3a5f', '#38bdf8', '#e0f2fe'],
      fail: ['#451a1a', '#f87171', '#fecaca'],
      idle: ['#1e2633', '#475569', '#94a3b8']
    };
    const [bg, bd, fg] = colors[st || 'idle'];
    ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = st === 'run' ? 2.4 : 1.3;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  function drawEdge(x1, y1, x2, y2, st) {
    ctx.strokeStyle = st === 'run' ? '#4ade80' : (st === 'fail' ? 'rgba(248,113,113,0.5)' : '#334155');
    ctx.lineWidth = st === 'run' ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (st === 'run') {
      const t = (pulseT % 1);
      const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
      ctx.fillStyle = '#bbf7d0';
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw() {
    ctx.fillStyle = '#0f141d'; ctx.fillRect(0, 0, W, H);

    // === LEFT: BOSS ARENA ===
    ctx.save();
    if (bb.shake > 0.3) ctx.translate((Math.random() - 0.5) * bb.shake, (Math.random() - 0.5) * bb.shake);
    ctx.fillStyle = '#151c27'; ctx.fillRect(0, 0, SPLIT, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 35; x < SPLIT; x += 35) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 35; y < H; y += 35) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(SPLIT, y); ctx.stroke(); }

    // Vision & melee rings
    ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(bb.bx, bb.by, 165, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(248,113,113,0.38)';
    ctx.beginPath(); ctx.arc(bb.bx, bb.by, 66, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Phase 2 Ult shockwave
    if (bb.ultTimer > 0) {
      const prog = 1 - bb.ultTimer / 1.5;
      const r = 28 + prog * 130;
      const g = ctx.createRadialGradient(bb.bx, bb.by, r * 0.4, bb.bx, bb.by, r);
      g.addColorStop(0, 'rgba(239,68,68,0)');
      g.addColorStop(0.7, `rgba(239,68,68,${(1 - prog) * 0.48})`);
      g.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bb.bx, bb.by, r, 0, Math.PI * 2); ctx.fill();
    }

    // Melee glowing crimson slash arc!
    if (bb.slashTimer > 0.12) {
      const p = 1 - (bb.slashTimer - 0.12) / 0.43;
      const sweepStart = bb.bAngle - 1.15 + p * 0.5;
      const sweepEnd = bb.bAngle + 1.15;
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - p) * 0.95})`;
      ctx.lineWidth = 10 * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(bb.bx, bb.by, 46, sweepStart, sweepEnd); ctx.stroke();
      ctx.restore();
    }

    // Boss
    ctx.beginPath(); ctx.arc(bb.bx, bb.by, 22, 0, Math.PI * 2);
    ctx.fillStyle = bb.hitFlash > 0 ? '#ffffff' : (bb.stun > 0 ? '#ca8a04' : (bb.hp <= 40 ? '#b91c1c' : '#5b21b6'));
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bb.stun > 0 ? '💫' : '👹', bb.bx, bb.by);

    // Spinning stun stars
    if (bb.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = pulseT * 1.4 + i * (Math.PI * 2 / 3);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(bb.bx + Math.cos(a) * 26, bb.by - 26 + Math.sin(a) * 7, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Boss HP bar
    ctx.fillStyle = '#0f172a'; ctx.fillRect(bb.bx - 26, bb.by - 36, 52, 7);
    ctx.fillStyle = bb.hp <= 40 ? '#ef4444' : '#4ade80';
    ctx.fillRect(bb.bx - 25, bb.by - 35, 50 * (bb.hp / 100), 5);

    // Player cursor hero
    ctx.beginPath(); ctx.arc(bb.px, bb.py, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#0284c7'; ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('你', bb.px, bb.py);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = ft.col;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Divider
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(SPLIT, 0); ctx.lineTo(SPLIT, H); ctx.stroke();

    // === RIGHT: TRUE MULTI-LEVEL BEHAVIOR TREE ===
    ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('实时执行树（绿=运行 · 蓝=条件通过 · 红=失败跳过）', SPLIT + 16, 22);

    const rootX = SPLIT + 16, rootY = 195;
    const rows = [
      { y: 74,  sk: 's1', ck: 'c1', ak: 'a1', seq: '→', cond: '眩晕中?',  act: '硬直发呆' },
      { y: 144, sk: 's2', ck: 'c2', ak: 'a2', seq: '→', cond: '血≤40&CD', act: '🔥 狂暴波' },
      { y: 214, sk: 's3', ck: 'c3', ak: 'a3', seq: '→', cond: '距离<66?', act: '⚔️ 连斩' },
      { y: 284, sk: 's4', ck: 'c4', ak: 'a4', seq: '→', cond: '距离<165?', act: '🏃 追击' },
      { y: 354, sk: null, ck: null, ak: 'a5', seq: null, cond: null,      act: '👁️ 巡逻兜底' }
    ];

    for (const r of rows) {
      if (r.sk) {
        drawEdge(rootX + 68, rootY, SPLIT + 116, r.y, nodeState[r.sk]);
        drawEdge(SPLIT + 150, r.y, SPLIT + 174, r.y, nodeState[r.ck]);
        drawEdge(SPLIT + 266, r.y, SPLIT + 290, r.y, nodeState[r.ak]);
        pill(SPLIT + 116, r.y - 16, 34, 32, r.seq, nodeState[r.sk]);
        pill(SPLIT + 174, r.y - 16, 92, 32, r.cond, nodeState[r.ck]);
        pill(SPLIT + 290, r.y - 16, 102, 32, r.act, nodeState[r.ak]);
      } else {
        drawEdge(rootX + 68, rootY, SPLIT + 174, r.y, nodeState[r.ak]);
        pill(SPLIT + 174, r.y - 16, 218, 32, r.act, nodeState[r.ak]);
      }
    }
    pill(rootX, rootY - 22, 68, 44, '[?] 根', 'run');
  }

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!paused) tickBT(dt);
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) { lastT = performance.now(); rafId = requestAnimationFrame(loop); } }

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * W;
    const my = ((e.clientY - r.top) / r.height) * H;
    if (mx < SPLIT - 16) { bb.px = Math.max(18, mx); bb.py = Math.max(18, Math.min(H - 18, my)); }
  });
  $('hit-boss').onclick = () => {
    bb.hp = Math.max(0, bb.hp - 25);
    bb.hitFlash = 0.14; bb.shake = 6;
    burst(bb.bx, bb.by, '#f87171', 14);
    floatTexts.push({ x: bb.bx, y: bb.by - 38, text: '-25% HP!', col: '#f87171', life: 1 });
    if (bb.hp === 0) {
      bb.hp = 100;
      floatTexts.push({ x: bb.bx, y: bb.by - 58, text: 'Boss 重生!', col: '#4ade80', life: 1 });
    }
  };
  $('stun-boss').onclick = () => {
    bb.stun = 2.5; bb.shake = 5;
    burst(bb.bx, bb.by, '#facc15', 16);
    floatTexts.push({ x: bb.bx, y: bb.by - 40, text: '💫 弹反破防!', col: '#fde047', life: 1 });
  };
  $('reset').onclick = () => { bb.hp = 100; bb.stun = 0; bb.ultCd = 0; bb.ultTimer = 0; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  tickBT(0.016); draw(); ensureLoop();
})();
