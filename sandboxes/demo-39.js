(() => {
  const $ = (id) => document.getElementById('v39-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  let style = 'chase'; // 'chase' | 'orbit'
  let numRays = 16, dangerMult = 1.4, showBullets = true, showDebug = true;
  let paused = false, isVisible = true, rafId = 0;
  let dodgeCount = 0, bulletTimer = 0, animT = 0;

  const target = { x: 540, y: 210 };
  const agent = { x: 165, y: 210, vx: 2.2, vy: 0, angle: 0, lastDirX: 1, lastDirY: 0, trail: [] };
  const pillars = [
    { x: 280, y: 145, r: 34 },
    { x: 430, y: 270, r: 38 },
    { x: 235, y: 315, r: 28 },
    { x: 470, y: 112, r: 28 }
  ];
  const bullets = [];
  const sparks = [];
  let interest = [], danger = [], chosen = { x: 1, y: 0 };

  function spawnGrazeSparks(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.5;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 });
    }
  }

  function step() {
    animT += 0.05;
    if (showBullets && (++bulletTimer % 16 === 0)) {
      const a = Math.atan2(agent.y - target.y, agent.x - target.x) + (Math.random() - 0.5) * 0.42;
      bullets.push({ x: target.x, y: target.y, vx: Math.cos(a) * 4.6, vy: Math.sin(a) * 4.6, dodged: false });
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx; b.y += b.vy;
      const d = Math.hypot(b.x - agent.x, b.y - agent.y);
      if (!b.dodged && d < 44 && d > 16) {
        b.dodged = true;
        dodgeCount++;
        spawnGrazeSparks((b.x + agent.x) * 0.5, (b.y + agent.y) * 0.5);
      }
      if (b.x < -12 || b.x > W + 12 || b.y < -12 || b.y > H + 12) bullets.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.92; sp.vy *= 0.92; sp.life -= 0.045;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    const tx = target.x - agent.x, ty = target.y - agent.y;
    const tDist = Math.hypot(tx, ty) || 1;
    const tnx = tx / tDist, tny = ty / tDist;

    interest = new Array(numRays).fill(0);
    danger = new Array(numRays).fill(0);
    let sx = 0, sy = 0;

    for (let i = 0; i < numRays; i++) {
      const a = (i / numRays) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      const dotT = dx * tnx + dy * tny;

      if (style === 'chase') {
        interest[i] = Math.max(0, dotT);
      } else {
        // Orbit elegantly at 115px sweet-spot ring
        const ideal = tDist > 128 ? dotT : (tDist < 95 ? -dotT : (1 - Math.abs(dotT)) * 0.88);
        const tangent = Math.max(0, dx * (-tny) + dy * tnx) * 0.68;
        interest[i] = Math.max(0, ideal * 0.72 + tangent);
      }
      // Subtle momentum bias breaks symmetric ties cleanly
      interest[i] += Math.max(0, dx * agent.lastDirX + dy * agent.lastDirY) * 0.14;

      let dScore = 0;
      const probeX = agent.x + dx * 50, probeY = agent.y + dy * 50;
      if (probeX < 22 || probeX > W - 22 || probeY < 22 || probeY > H - 22) dScore = Math.max(dScore, 0.95);
      for (const p of pillars) {
        const px = p.x - agent.x, py = p.y - agent.y;
        const pd = Math.hypot(px, py) || 1;
        if (pd < p.r + 78) {
          const align = (dx * px + dy * py) / pd;
          if (align > 0.18) dScore = Math.max(dScore, align * (1 - Math.max(0, pd - p.r) / 78));
        }
      }
      if (showBullets) {
        for (const b of bullets) {
          const bx = b.x + b.vx * 6.5 - agent.x, by = b.y + b.vy * 6.5 - agent.y;
          const bd = Math.hypot(bx, by) || 1;
          if (bd < 95) {
            const align = (dx * bx + dy * by) / bd;
            if (align > 0.22) dScore = Math.max(dScore, align * (1 - bd / 95) * 1.3);
          }
        }
      }
      danger[i] = Math.min(1.25, dScore);
      const w = Math.max(0, interest[i] - danger[i] * dangerMult);
      sx += dx * w; sy += dy * w;
    }

    const sl = Math.hypot(sx, sy);
    if (sl > 0.001) {
      chosen = { x: sx / sl, y: sy / sl };
      agent.lastDirX = chosen.x; agent.lastDirY = chosen.y;
    }
    agent.vx += (chosen.x * 3.55 - agent.vx) * 0.22;
    agent.vy += (chosen.y * 3.55 - agent.vy) * 0.22;
    agent.angle = Math.atan2(agent.vy, agent.vx);
    agent.x = Math.max(18, Math.min(W - 18, agent.x + agent.vx));
    agent.y = Math.max(18, Math.min(H - 18, agent.y + agent.vy));

    for (const p of pillars) {
      const dx = agent.x - p.x, dy = agent.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < p.r + 14) { agent.x = p.x + (dx / d) * (p.r + 14); agent.y = p.y + (dy / d) * (p.r + 14); }
    }

    agent.trail.push({ x: agent.x, y: agent.y });
    if (agent.trail.length > 26) agent.trail.shift();
    $('metric-dodge').textContent = `${dodgeCount} 次`;
  }

  function draw() {
    ctx.fillStyle = '#0e131b'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Orbit ring preview in orbit mode
    if (style === 'orbit') {
      ctx.save();
      ctx.strokeStyle = 'rgba(250,204,21,0.22)';
      ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(target.x, target.y, 112, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Beveled pillars
    for (const p of pillars) {
      ctx.beginPath(); ctx.arc(p.x + 3, p.y + 4, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
      const pg = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 4, p.x, p.y, p.r);
      pg.addColorStop(0, '#475569'); pg.addColorStop(1, '#1e293b');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.stroke();
    }

    // Assassin glowing motion ribbon
    if (agent.trail.length > 2) {
      for (let i = 1; i < agent.trail.length; i++) {
        const t = i / agent.trail.length;
        ctx.strokeStyle = `rgba(52, 211, 153, ${t * 0.45})`;
        ctx.lineWidth = t * 6;
        ctx.beginPath();
        ctx.moveTo(agent.trail[i - 1].x, agent.trail[i - 1].y);
        ctx.lineTo(agent.trail[i].x, agent.trail[i].y);
        ctx.stroke();
      }
    }

    // Context Steering 16-Ray Radar Ring
    if (showDebug) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(agent.x, agent.y, 58, 0, Math.PI * 2); ctx.stroke();

      for (let i = 0; i < numRays; i++) {
        const a = (i / numRays) * Math.PI * 2;
        const dx = Math.cos(a), dy = Math.sin(a);
        const iLen = interest[i] * 58;
        const dLen = danger[i] * 58;
        if (iLen > 2) {
          ctx.strokeStyle = 'rgba(74,222,128,0.68)'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(agent.x, agent.y);
          ctx.lineTo(agent.x + dx * iLen, agent.y + dy * iLen); ctx.stroke();
        }
        if (dLen > 3) {
          ctx.strokeStyle = 'rgba(248,113,113,0.92)'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(agent.x, agent.y);
          ctx.lineTo(agent.x + dx * dLen, agent.y + dy * dLen); ctx.stroke();
        }
      }
      // Bright white final chosen steering vector + crisp arrowhead
      const tx = agent.x + chosen.x * 46, ty = agent.y + chosen.y * 46;
      ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(agent.x, agent.y); ctx.lineTo(tx, ty); ctx.stroke();
      const px = -chosen.y * 5, py = chosen.x * 5;
      ctx.beginPath();
      ctx.moveTo(tx + chosen.x * 4, ty + chosen.y * 4);
      ctx.lineTo(tx - chosen.x * 6 + px, ty - chosen.y * 6 + py);
      ctx.lineTo(tx - chosen.x * 6 - px, ty - chosen.y * 6 - py);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Plasma bullets with comet tails
    for (const b of bullets) {
      ctx.strokeStyle = 'rgba(248,113,113,0.45)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 2.5, b.y - b.vy * 2.5); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Graze dodge golden sparks
    for (const sp of sparks) {
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Target beacon
    const tg = ctx.createRadialGradient(target.x, target.y, 3, target.x, target.y, 26 + Math.sin(animT * 2) * 3);
    tg.addColorStop(0, 'rgba(250,204,21,0.95)'); tg.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.arc(target.x, target.y, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(target.x, target.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

    // Sleek stealth assassin ship
    ctx.save();
    ctx.translate(agent.x, agent.y); ctx.rotate(agent.angle);
    ctx.fillStyle = '#10b981'; ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Top-left HUD
    ctx.fillStyle = 'rgba(15,20,28,0.85)';
    ctx.beginPath(); ctx.roundRect(10, 10, 326, 28, 8); ctx.fill();
    ctx.fillStyle = '#f1f5f9'; ctx.font = 'bold 11.5px sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('🟢 绿线=兴趣槽  🔴 红线=危险槽  ⚪ 白箭=最终净转向', 20, 24);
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
    target.x = Math.max(20, Math.min(W - 20, ((e.clientX - r.left) / r.width) * W));
    target.y = Math.max(20, Math.min(H - 20, ((e.clientY - r.top) / r.height) * H));
  });
  $('style-chase').onclick = () => { style = 'chase'; $('style-chase').className = 'btn active-good'; $('style-orbit').className = 'btn'; };
  $('style-orbit').onclick = () => { style = 'orbit'; $('style-orbit').className = 'btn active-good'; $('style-chase').className = 'btn'; };
  $('opt-bullets').onchange = (e) => { showBullets = e.target.checked; if (!showBullets) bullets.length = 0; };
  $('opt-debug').onchange = (e) => { showDebug = e.target.checked; };
  $('rays').oninput = (e) => { numRays = +e.target.value; $('val-rays').textContent = numRays + ' 槽'; $('metric-rays').textContent = numRays + ' 方向'; };
  $('danger').oninput = (e) => { dangerMult = +e.target.value; $('val-danger').textContent = dangerMult.toFixed(1) + '×'; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  step(); draw(); ensureLoop();
})();
