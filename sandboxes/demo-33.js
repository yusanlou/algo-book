(() => {
  const $ = (id) => document.getElementById('v33-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  const npc = { x: 170, y: 210, vx: 0, vy: 0, hp: 100, action: 'loot', goldCount: 0, healCount: 0, trail: [] };
  const guard = { x: 520, y: 210, a: 0, facing: Math.PI };
  const potion = { x: 96, y: 342 };
  const pillars = [{ x: 315, y: 175, r: 28 }, { x: 430, y: 285, r: 26 }];
  let golds = [{ x: 455, y: 112, bob: 0 }, { x: 315, y: 325, bob: 2 }];

  // Juice effects: flying arrows, particles, floating combat text, screen shake!
  const arrows = [];
  const particles = [];
  const floatTexts = [];

  let greed = 1.0, coward = 1.0;
  let paused = false, isVisible = true, rafId = 0, flash = 0, shake = 0, tickCount = 0;

  function spawnParticles(x, y, col, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.4;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1, col, r: 2 + Math.random() * 2.5 });
    }
  }

  function addFloatText(x, y, text, col) {
    floatTexts.push({ x, y, vy: -1.1, text, col, life: 1 });
  }

  function fireArrowAtNpc() {
    // Launch a real visible arrow from left edge toward the bandit!
    const sx = 18, sy = 70 + Math.random() * 260;
    const dx = npc.x - sx, dy = npc.y - sy;
    const d = Math.hypot(dx, dy) || 1;
    arrows.push({ x: sx, y: sy, vx: (dx / d) * 14, vy: (dy / d) * 14, dmg: 32 });
  }

  function evalScores() {
    let nearestGold = golds[0], gDist = 999;
    for (const g of golds) {
      const d = Math.hypot(npc.x - g.x, npc.y - g.y);
      if (d < gDist) { gDist = d; nearestGold = g; }
    }
    const pDist = Math.hypot(npc.x - potion.x, npc.y - potion.y);
    const eDist = Math.hypot(npc.x - guard.x, npc.y - guard.y);

    const missing = Math.max(0, 1 - npc.hp / 100);
    const scores = {
      loot: golds.length ? Math.max(6, (1 - Math.min(1, gDist / 620)) * 78) * greed : 0,
      heal: (missing * missing * 130 + missing * 28) * (1 - Math.min(0.35, pDist / 1200)),
      flee: Math.max(0, (1 - Math.min(1, eDist / 250)) * 92 * coward * (0.45 + missing * 1.15)),
      atk:  (npc.hp > 58 ? 44 : 8) * (1 - Math.min(1, eDist / 480)) / Math.max(0.5, coward)
    };
    scores[npc.action] += 8; // Hysteresis prevents oscillation
    let best = 'loot', bestV = -1;
    for (const k of ['loot', 'heal', 'flee', 'atk']) {
      scores[k] = Math.min(100, Math.max(0, scores[k]));
      if (scores[k] > bestV) { bestV = scores[k]; best = k; }
    }
    return { scores, best, nearestGold };
  }

  function step() {
    tickCount++;
    const gx0 = guard.x, gy0 = guard.y;
    guard.a += 0.014;
    guard.x = 525 + Math.cos(guard.a) * 108;
    guard.y = 210 + Math.sin(guard.a * 1.35) * 102;
    guard.facing = Math.atan2(guard.y - gy0, guard.x - gx0);

    if (flash > 0) flash--;
    if (shake > 0) shake *= 0.82;

    // Update flying arrows
    for (let i = arrows.length - 1; i >= 0; i--) {
      const ar = arrows[i];
      // Slight homing so player's arrow reliably lands for demo clarity
      const dx = npc.x - ar.x, dy = npc.y - ar.y;
      const d = Math.hypot(dx, dy) || 1;
      ar.vx = (dx / d) * 15; ar.vy = (dy / d) * 15;
      ar.x += ar.vx; ar.y += ar.vy;
      if (d < 20) {
        npc.hp = Math.max(6, npc.hp - ar.dmg);
        flash = 12; shake = 7;
        spawnParticles(npc.x, npc.y, '#f87171', 16);
        addFloatText(npc.x, npc.y - 34, `-${ar.dmg} HP!`, '#f87171');
        arrows.splice(i, 1);
      }
    }

    const { scores, best, nearestGold } = evalScores();
    if (best !== npc.action) {
      const tags = { loot: '发现金币!', heal: '残血快喝药!', flee: '溜了溜了!', atk: '偷袭一波!' };
      addFloatText(npc.x, npc.y - 54, tags[best], '#fde047');
    }
    npc.action = best;

    let tx = npc.x, ty = npc.y;
    if (best === 'loot' && nearestGold) { tx = nearestGold.x; ty = nearestGold.y; }
    else if (best === 'heal') { tx = potion.x; ty = potion.y; }
    else if (best === 'flee') { tx = npc.x + (npc.x - guard.x); ty = npc.y + (npc.y - guard.y); }
    else { tx = guard.x; ty = guard.y; }

    let dx = tx - npc.x, dy = ty - npc.y;
    const d = Math.hypot(dx, dy) || 1;
    let desX = dx / d, desY = dy / d;
    // Smooth obstacle repulsion around dungeon pillars
    for (const p of pillars) {
      const ox = npc.x - p.x, oy = npc.y - p.y, od = Math.hypot(ox, oy) || 1;
      if (od < p.r + 36) {
        const push = (p.r + 36 - od) / 36;
        desX += (ox / od) * push * 1.9;
        desY += (oy / od) * push * 1.9;
      }
    }
    const dl = Math.hypot(desX, desY) || 1;
    const spd = best === 'flee' ? 3.2 : (best === 'heal' ? 2.8 : 2.3);
    npc.vx += ((desX / dl) * spd - npc.vx) * 0.2;
    npc.vy += ((desY / dl) * spd - npc.vy) * 0.2;
    npc.x = Math.max(30, Math.min(W - 30, npc.x + npc.vx));
    npc.y = Math.max(44, Math.min(H - 30, npc.y + npc.vy));

    if (tickCount % 3 === 0) {
      npc.trail.push({ x: npc.x, y: npc.y });
      if (npc.trail.length > 18) npc.trail.shift();
    }

    // Interactions
    for (let i = golds.length - 1; i >= 0; i--) {
      if (Math.hypot(npc.x - golds[i].x, npc.y - golds[i].y) < 24) {
        spawnParticles(golds[i].x, golds[i].y, '#facc15', 14);
        addFloatText(golds[i].x, golds[i].y - 16, '+1 金币', '#facc15');
        golds.splice(i, 1);
        npc.goldCount++;
        if (golds.length < 2) golds.push({ x: 180 + Math.random() * 460, y: 68 + Math.random() * 290, bob: Math.random() * 6 });
      }
    }
    if (Math.hypot(npc.x - potion.x, npc.y - potion.y) < 28 && npc.hp < 95) {
      npc.hp = Math.min(100, npc.hp + 45);
      npc.healCount++;
      spawnParticles(potion.x, potion.y, '#34d399', 16);
      addFloatText(potion.x, potion.y - 22, '+45 HP', '#34d399');
    }
    if (Math.hypot(npc.x - guard.x, npc.y - guard.y) < 34 && tickCount % 22 === 0) {
      npc.hp = Math.max(6, npc.hp - 16);
      flash = 10; shake = 4;
      spawnParticles(npc.x, npc.y, '#ef4444', 10);
      addFloatText(npc.x, npc.y - 28, '-16', '#f87171');
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= 0.035;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y += ft.vy; ft.life -= 0.02;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }

    // Update telemetry UI
    const labels = { loot: '💰 冲去抢金币', heal: '🧪 狂奔喝血瓶', flee: '🏃 吓破胆逃命', atk: '⚔️ 趁机偷袭守卫' };
    $('metric-hp').textContent = `${Math.round(npc.hp)} HP`;
    $('metric-state').textContent = '当前决定：' + labels[best];
    $('box-hp').className = 'metric-box ' + (npc.hp < 40 ? 'bad' : 'good');
    $('metric-loot').textContent = `${npc.goldCount} 金 · ${npc.healCount} 药`;
    for (const k of ['loot', 'heal', 'flee', 'atk']) {
      $('sc-' + k).textContent = Math.round(scores[k]);
      $('bar-' + k).style.width = `${scores[k]}%`;
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // Rich stone dungeon floor
    ctx.fillStyle = '#141a23';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Healing fountain glow
    const fGrad = ctx.createRadialGradient(potion.x, potion.y, 4, potion.x, potion.y, 46);
    fGrad.addColorStop(0, 'rgba(52,211,153,0.42)');
    fGrad.addColorStop(1, 'rgba(52,211,153,0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath(); ctx.arc(potion.x, potion.y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🧪', potion.x, potion.y);
    ctx.fillStyle = '#6ee7b7'; ctx.font = 'bold 11px sans-serif';
    ctx.fillText('回血圣泉', potion.x, potion.y + 24);

    // Dungeon pillars
    for (const p of pillars) {
      ctx.beginPath(); ctx.arc(p.x + 3, p.y + 5, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#334155'; ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2.2; ctx.stroke();
    }

    // Gold bags with shimmer
    for (const g of golds) {
      const yOff = Math.sin(tickCount * 0.08 + g.bob) * 3;
      const gGrad = ctx.createRadialGradient(g.x, g.y + yOff, 2, g.x, g.y + yOff, 26);
      gGrad.addColorStop(0, 'rgba(250,204,21,0.4)');
      gGrad.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath(); ctx.arc(g.x, g.y + yOff, 26, 0, Math.PI * 2); ctx.fill();
      ctx.font = '22px sans-serif'; ctx.fillText('💰', g.x, g.y + yOff);
    }

    // Guard threat zone + facing cone
    ctx.fillStyle = 'rgba(220,56,56,0.12)';
    ctx.beginPath(); ctx.arc(guard.x, guard.y, 118, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(239,68,68,0.18)';
    ctx.beginPath();
    ctx.moveTo(guard.x, guard.y);
    ctx.arc(guard.x, guard.y, 118, guard.facing - 0.55, guard.facing + 0.55);
    ctx.closePath(); ctx.fill();

    // NPC smooth trail
    if (npc.trail.length > 1) {
      const col = { loot: '#facc15', heal: '#34d399', flee: '#f87171', atk: '#a78bfa' }[npc.action];
      ctx.strokeStyle = col;
      ctx.lineWidth = 3; ctx.globalAlpha = 0.35;
      ctx.beginPath();
      npc.trail.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Guard body
    ctx.beginPath(); ctx.arc(guard.x, guard.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#7f1d1d'; ctx.fill();
    ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.fillText('👹', guard.x, guard.y);

    // Bandit body
    ctx.beginPath(); ctx.arc(npc.x, npc.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = flash > 0 ? '#ef4444' : '#265b87'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.fillText('🤠', npc.x, npc.y);

    // HP bar + comic thought pill
    ctx.fillStyle = '#0f172a'; ctx.fillRect(npc.x - 24, npc.y - 34, 48, 7);
    ctx.fillStyle = npc.hp < 40 ? '#ef4444' : '#34d399';
    ctx.fillRect(npc.x - 23, npc.y - 33, 46 * (npc.hp / 100), 5);

    const thought = { loot: '💰 抢金币!', heal: '🧪 喝血瓶!', flee: '🏃 快逃命!', atk: '⚔️ 偷袭!' }[npc.action];
    ctx.font = 'bold 11.5px sans-serif';
    const tw = ctx.measureText(thought).width + 16;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.roundRect(npc.x - tw / 2, npc.y - 60, tw, 22, 11); ctx.fill();
    ctx.fillStyle = '#1e242b';
    ctx.fillText(thought, npc.x, npc.y - 49);

    // Flying arrows
    for (const ar of arrows) {
      const a = Math.atan2(ar.vy, ar.vx);
      ctx.save();
      ctx.translate(ar.x, ar.y); ctx.rotate(a);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.col;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat / thought texts
    for (const ft of floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = ft.col;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function loop() {
    if (!paused) step();
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) rafId = requestAnimationFrame(loop); }

  $('act-shoot').onclick = () => { fireArrowAtNpc(); ensureLoop(); };
  $('act-dropgold').onclick = () => {
    const gx = 150 + Math.random() * 480, gy = 70 + Math.random() * 280;
    golds.push({ x: gx, y: gy, bob: 0 });
    spawnParticles(gx, gy, '#fde047', 10);
    draw();
  };
  $('act-heal').onclick = () => {
    npc.hp = 100;
    spawnParticles(npc.x, npc.y, '#34d399', 14);
    addFloatText(npc.x, npc.y - 30, 'HP MAX!', '#34d399');
    step(); draw();
  };
  $('greed').oninput = (e) => { greed = +e.target.value; $('val-greed').textContent = greed.toFixed(1) + '×'; };
  $('coward').oninput = (e) => { coward = +e.target.value; $('val-coward').textContent = coward.toFixed(1) + '×'; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  step(); draw(); ensureLoop();
})();
