(() => {
  const $ = (id) => document.getElementById('v45-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  let gMul = 1.0, showPred = true, showWells = true;
  let paused = false, isVisible = true, rafId = 0;
  let hits = 0, animT = 0;

  const launcher = { x: 96, y: 215 };
  let planets = [];
  let target = { x: 615, y: 215, r: 16 };
  let shots = [];
  let pastTrails = [];
  let sparks = [];

  // Stars backdrop
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: 0.6 + Math.random() * 1.4, a: 0.25 + Math.random() * 0.65
  }));

  let aiming = false;
  let aimX = launcher.x - 70, aimY = launcher.y + 45;

  function loadLevel(lvl) {
    shots = []; pastTrails = []; sparks = [];
    if (lvl === 1) {
      planets = [{ x: 375, y: 215, r: 42, mass: 1150, col1: '#38bdf8', col2: '#1d4ed8', ring: true }];
      target = { x: 620, y: 215, r: 17 };
      aimX = launcher.x - 62; aimY = launcher.y + 52;
    } else if (lvl === 2) {
      planets = [
        { x: 295, y: 145, r: 34, mass: 980, col1: '#f59e0b', col2: '#b45309', ring: false },
        { x: 465, y: 285, r: 36, mass: 1050, col1: '#34d399', col2: '#047857', ring: true }
      ];
      target = { x: 635, y: 120, r: 17 };
      aimX = launcher.x - 66; aimY = launcher.y - 38;
    } else {
      planets = [
        { x: 360, y: 210, r: 24, mass: 1850, col1: '#111827', col2: '#7c3aed', blackhole: true },
        { x: 525, y: 115, r: 22, mass: 450, col1: '#60a5fa', col2: '#1e3a8a', ring: false }
      ];
      target = { x: 620, y: 270, r: 17 };
      aimX = launcher.x - 74; aimY = launcher.y + 62;
    }
    ['lvl-1', 'lvl-2', 'lvl-3'].forEach((id, i) => {
      $(id).className = 'btn' + (i + 1 === lvl ? ' active-good' : '');
    });
    draw();
  }

  function accelAt(x, y) {
    let ax = 0, ay = 0;
    for (const p of planets) {
      const dx = p.x - x, dy = p.y - y;
      const d2 = dx * dx + dy * dy + 220; // Softening prevents slingshot infinity!
      const d = Math.sqrt(d2);
      const a = (p.mass * gMul) / d2;
      ax += (dx / d) * a;
      ay += (dy / d) * a;
    }
    return [ax, ay];
  }

  function getLaunchVel() {
    let vx = (launcher.x - aimX) * 0.085;
    let vy = (launcher.y - aimY) * 0.085;
    const spd = Math.hypot(vx, vy);
    if (spd > 9.5) { vx = (vx / spd) * 9.5; vy = (vy / spd) * 9.5; }
    return [vx, vy];
  }

  function fireShot() {
    const [vx, vy] = getLaunchVel();
    shots.push({ x: launcher.x, y: launcher.y, vx, vy, trail: [{ x: launcher.x, y: launcher.y }], alive: true, age: 0 });
    $('metric-msg').textContent = '炮弹飞行中，引力弯曲！';
  }

  function burst(x, y, col, n = 22) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.4 + Math.random() * 4.5;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, col, r: 2 + Math.random() * 2.5 });
    }
  }

  function step() {
    animT += 0.04;
    let topSpd = 0;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      // 2 substeps for crisp high-precision Kepler orbit
      for (let sub = 0; sub < 2; sub++) {
        const [ax, ay] = accelAt(s.x, s.y);
        s.vx += ax * 0.5; s.vy += ay * 0.5;
        s.x += s.vx * 0.5; s.y += s.vy * 0.5;
      }
      s.age++;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 260) s.trail.shift();
      const spd = Math.hypot(s.vx, s.vy);
      if (spd > topSpd) topSpd = spd;

      // Hit target?
      if (Math.hypot(s.x - target.x, s.y - target.y) < target.r + 6) {
        hits++;
        $('metric-hits').textContent = `${hits} 次`;
        $('metric-msg').textContent = '🎯 神仙引力弧线命中！';
        burst(target.x, target.y, '#facc15', 28);
        pastTrails.push({ pts: s.trail, hit: true });
        if (pastTrails.length > 5) pastTrails.shift();
        shots.splice(i, 1);
        continue;
      }
      // Hit planet?
      let crashed = false;
      for (const p of planets) {
        if (Math.hypot(s.x - p.x, s.y - p.y) < p.r + 4) {
          burst(s.x, s.y, '#fb923c', 16);
          crashed = true; break;
        }
      }
      if (crashed || s.x < -80 || s.x > W + 80 || s.y < -80 || s.y > H + 80 || s.age > 500) {
        pastTrails.push({ pts: s.trail, hit: false });
        if (pastTrails.length > 5) pastTrails.shift();
        shots.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.94; sp.vy *= 0.94; sp.life -= 0.03;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    $('metric-spd').textContent = `${(topSpd * 42).toFixed(0)} km/s`;
  }

  function draw() {
    ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, W, H);
    for (const st of stars) {
      ctx.fillStyle = `rgba(226,232,240,${st.a * (0.7 + 0.3 * Math.sin(animT + st.x))})`;
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    }

    // Gravity wells
    if (showWells) {
      for (const p of planets) {
        for (let k = 1; k <= 3; k++) {
          ctx.strokeStyle = p.blackhole
            ? `rgba(167,139,250,${0.32 - k * 0.08})`
            : `rgba(56,189,248,${0.22 - k * 0.055})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r + k * 42, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    // Past faded shot trails
    for (const pt of pastTrails) {
      if (pt.pts.length < 2) continue;
      ctx.strokeStyle = pt.hit ? 'rgba(250,204,21,0.38)' : 'rgba(148,163,184,0.2)';
      ctx.lineWidth = pt.hit ? 2.2 : 1.3;
      ctx.beginPath();
      pt.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();
    }

    // Predicted dashed trajectory!
    if (showPred) {
      const [ivx, ivy] = getLaunchVel();
      let gx = launcher.x, gy = launcher.y, gvx = ivx, gvy = ivy;
      ctx.save();
      ctx.strokeStyle = aiming ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = aiming ? 2.2 : 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(gx, gy);
      for (let st = 0; st < 220; st++) {
        for (let sub = 0; sub < 2; sub++) {
          const [ax, ay] = accelAt(gx, gy);
          gvx += ax * 0.5; gvy += ay * 0.5;
          gx += gvx * 0.5; gy += gvy * 0.5;
        }
        ctx.lineTo(gx, gy);
        let stop = gx < -20 || gx > W + 20 || gy < -20 || gy > H + 20;
        for (const p of planets) if (Math.hypot(gx - p.x, gy - p.y) < p.r + 3) stop = true;
        if (Math.hypot(gx - target.x, gy - target.y) < target.r + 4) stop = true;
        if (stop) break;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Slingshot band
    ctx.strokeStyle = aiming ? '#38bdf8' : 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(launcher.x, launcher.y); ctx.lineTo(aimX, aimY); ctx.stroke();
    ctx.beginPath(); ctx.arc(aimX, aimY, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8'; ctx.fill();

    // Planets with atmospheric glow
    for (const p of planets) {
      const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.8, p.x, p.y, p.r * 1.7);
      glow.addColorStop(0, p.blackhole ? 'rgba(139,92,246,0.55)' : 'rgba(56,189,248,0.3)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.7, 0, Math.PI * 2); ctx.fill();

      const pg = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 3, p.x, p.y, p.r);
      pg.addColorStop(0, p.col1); pg.addColorStop(1, p.col2);
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      if (p.blackhole) {
        ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 2.5; ctx.stroke();
      } else if (p.ring) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(-0.35);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.65, p.r * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Target beacon
    const pulse = target.r + 5 + Math.sin(animT * 3) * 3;
    ctx.strokeStyle = 'rgba(248,113,113,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🎯', target.x, target.y);

    // Launcher station
    ctx.beginPath(); ctx.arc(launcher.x, launcher.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#0284c7'; ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5; ctx.stroke();

    // Active shots + glowing trails
    for (const s of shots) {
      if (s.trail.length > 1) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        s.trail.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Sparks
    for (const sp of sparks) {
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.col;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (!paused) step();
    draw();
    if (isVisible && !paused) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !paused && !rafId) rafId = requestAnimationFrame(loop); }

  function posOf(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  canvas.addEventListener('pointerdown', (e) => {
    aiming = true;
    canvas.setPointerCapture(e.pointerId);
    const p = posOf(e);
    aimX = p.x; aimY = p.y;
    draw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!aiming) return;
    const p = posOf(e);
    aimX = p.x; aimY = p.y;
    if (paused) draw();
  });
  canvas.addEventListener('pointerup', () => {
    if (!aiming) return;
    aiming = false;
    fireShot();
    ensureLoop();
  });

  $('lvl-1').onclick = () => loadLevel(1);
  $('lvl-2').onclick = () => loadLevel(2);
  $('lvl-3').onclick = () => loadLevel(3);
  $('clear-trails').onclick = () => { pastTrails = []; shots = []; draw(); };
  $('g').oninput = (e) => { gMul = +e.target.value; $('val-g').textContent = gMul.toFixed(1) + '×'; };
  $('opt-pred').onchange = (e) => { showPred = e.target.checked; };
  $('opt-wells').onchange = (e) => { showWells = e.target.checked; };
  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ 继续' : '⏸ 暂停'; ensureLoop(); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  loadLevel(1);
  ensureLoop();
})();
