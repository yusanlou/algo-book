(() => {
  const canvas = document.getElementById('v123-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnLead = document.getElementById('v123-mode-lead');
  const btnNaive = document.getElementById('v123-mode-naive');
  const btnZig = document.getElementById('v123-zigzag');
  const sliderBspd = document.getElementById('v123-bspd');
  const valBspd = document.getElementById('v123-val-bspd');
  const sliderTspd = document.getElementById('v123-tspd');
  const valTspd = document.getElementById('v123-val-tspd');

  const boxAcc = document.getElementById('v123-box-acc');
  const mAcc = document.getElementById('v123-metric-acc');
  const mHits = document.getElementById('v123-metric-hits');
  const mT = document.getElementById('v123-metric-t');
  const mLead = document.getElementById('v123-metric-lead');

  const W = 720, H = 420;
  const TURRET = { x: 360, y: 356 };
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let useLead = true;
  let zigzag = false;
  let bulletSpeed = 320;
  let targetSpeed = 160;

  let target = { x: 100, y: 112, vx: 160, vy: 0 };
  let bullets = [];
  let sparks = [];
  let shots = 0, hits = 0;
  let fireAcc = 0;
  let simT = 0;
  let lastLeadPt = { x: 100, y: 112, t: 0 };

  // Exact Quadratic Intercept Solver: |D + V*t|² = (s*t)²
  function solveIntercept(tx, ty, vx, vy, sx, sy, s) {
    const dx = tx - sx, dy = ty - sy;
    const a = vx * vx + vy * vy - s * s;
    const b = 2 * (dx * vx + dy * vy);
    const c = dx * dx + dy * dy;
    let t = 0;
    if (Math.abs(a) < 1e-6) {
      t = b < 0 ? -c / b : 0;
    } else {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        const t1 = (-b - sq) / (2 * a);
        const t2 = (-b + sq) / (2 * a);
        if (t1 > 0 && t2 > 0) t = Math.min(t1, t2);
        else if (t1 > 0) t = t1;
        else if (t2 > 0) t = t2;
      }
    }
    return { t, ax: tx + vx * t, ay: ty + vy * t };
  }

  function fireTurret() {
    const sol = solveIntercept(target.x, target.y, target.vx, target.vy, TURRET.x, TURRET.y, bulletSpeed);
    const aimX = useLead ? sol.ax : target.x;
    const aimY = useLead ? sol.ay : target.y;
    const ang = Math.atan2(aimY - TURRET.y, aimX - TURRET.x);
    bullets.push({
      x: TURRET.x + Math.cos(ang) * 22,
      y: TURRET.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * bulletSpeed,
      vy: Math.sin(ang) * bulletSpeed,
      aimX, aimY
    });
    shots++;
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    const sol = solveIntercept(target.x, target.y, target.vx, target.vy, TURRET.x, TURRET.y, bulletSpeed);
    lastLeadPt = { x: sol.ax, y: sol.ay, t: sol.t };

    // Target track line
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(40, target.y); ctx.lineTo(W - 40, target.y); ctx.stroke();
    ctx.setLineDash([]);

    // Draw Intercept Triangle (Turret -> Current Target -> Predicted Intercept Point!)
    if (useLead && sol.t > 0) {
      // Target future path
      ctx.strokeStyle = 'rgba(250,204,21,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(target.x, target.y); ctx.lineTo(sol.ax, sol.ay); ctx.stroke();

      // Bullet planned path
      ctx.strokeStyle = 'rgba(52,211,153,0.55)';
      ctx.beginPath(); ctx.moveTo(TURRET.x, TURRET.y); ctx.lineTo(sol.ax, sol.ay); ctx.stroke();
      ctx.setLineDash([]);

      // Gold predicted crosshair 🎯
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sol.ax, sol.ay, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sol.ax - 16, sol.ay); ctx.lineTo(sol.ax + 16, sol.ay);
      ctx.moveTo(sol.ax, sol.ay - 16); ctx.lineTo(sol.ax, sol.ay + 16);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 10.5px ui-monospace, monospace';
      ctx.fillText(`未来交汇点 (t=${sol.t.toFixed(2)}s)`, sol.ax - 48, sol.ay - 18);
    } else if (!useLead) {
      ctx.strokeStyle = 'rgba(248,113,113,0.45)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(TURRET.x, TURRET.y); ctx.lineTo(target.x, target.y); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Moving Target Car
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(target.x - 18, target.y - 11, 36, 22);
    ctx.restore();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('靶车', target.x, target.y + 4);
    ctx.textAlign = 'left';

    // Turret base & barrel
    const barrelAng = Math.atan2((useLead ? sol.ay : target.y) - TURRET.y, (useLead ? sol.ax : target.x) - TURRET.x);
    ctx.save();
    ctx.translate(TURRET.x, TURRET.y);
    ctx.rotate(barrelAng);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, -5, 28, 10);
    ctx.restore();

    ctx.fillStyle = useLead ? '#10b981' : '#ef4444';
    ctx.beginPath(); ctx.arc(TURRET.x, TURRET.y, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.stroke();

    // Bullets
    for (const b of bullets) {
      ctx.save();
      ctx.shadowColor = useLead ? '#34d399' : '#f87171';
      ctx.shadowBlur = 10;
      ctx.fillStyle = useLead ? '#6ee7b7' : '#fca5a5';
      ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Hit sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(14, 12, 520, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      useLead
        ? (zigzag ? '🐍 靶车蛇皮变速！故意骗过炮塔提前量！' : '🟢 一元二次方程实时算出未来交汇点 🎯，几乎百发百中！')
        : '🔴 傻瞄当前位置：炮弹飞过去时靶车早就跑远了！',
      22, 29
    );

    const acc = shots ? Math.round((hits / shots) * 100) : 0;
    mAcc.textContent = `${acc}%`;
    mHits.textContent = `命中 ${hits} / 开火 ${shots}`;
    boxAcc.className = acc >= 60 ? 'metric-box good' : 'metric-box bad';
    mT.textContent = `${sol.t.toFixed(2)} s`;
    mLead.textContent = `提前量偏移：${Math.round(target.vx * sol.t)} px`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    simT += dt;

    if (zigzag) {
      target.vx = Math.sin(simT * 3.4) >= 0 ? targetSpeed : -targetSpeed;
      target.vy = Math.cos(simT * 2.1) * 55;
    } else {
      target.vy = 0;
      if (target.vx === 0) target.vx = targetSpeed;
      target.vx = target.vx > 0 ? targetSpeed : -targetSpeed;
    }
    target.x += target.vx * dt;
    target.y = Math.max(70, Math.min(200, target.y + target.vy * dt));
    if (target.x > W - 65) { target.x = W - 65; target.vx = -Math.abs(targetSpeed); }
    if (target.x < 65) { target.x = 65; target.vx = Math.abs(targetSpeed); }

    fireAcc += dt;
    if (fireAcc >= 0.72) {
      fireAcc = 0;
      fireTurret();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.x - target.x, b.y - target.y) <= 22) {
        hits++;
        for (let k = 0; k < 12; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 50 + Math.random() * 110;
          sparks.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, maxLife: 0.45 });
        }
        bullets.splice(i, 1);
      } else if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
        bullets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  function resetStats() { shots = 0; hits = 0; bullets = []; }
  btnLead.addEventListener('click', () => {
    useLead = true; btnLead.classList.add('active-good'); btnNaive.classList.remove('active-good'); resetStats();
  });
  btnNaive.addEventListener('click', () => {
    useLead = false; btnNaive.classList.add('active-good'); btnLead.classList.remove('active-good'); resetStats();
  });
  btnZig.addEventListener('click', () => {
    zigzag = !zigzag;
    btnZig.textContent = zigzag ? '📏 切回匀速直线靶车' : '🐍 靶车开启蛇皮走位（骗提前量！）';
    resetStats();
  });
  sliderBspd.addEventListener('input', () => {
    bulletSpeed = Number(sliderBspd.value); valBspd.textContent = `${bulletSpeed} px/s`;
  });
  sliderTspd.addEventListener('input', () => {
    targetSpeed = Number(sliderTspd.value); valTspd.textContent = `${targetSpeed} px/s`;
  });

  const io = new IntersectionObserver(entries => {
    const vis = entries[0].isIntersecting;
    if (vis && !running) {
      running = true;
      lastTs = performance.now();
      requestAnimationFrame(tick);
    } else if (!vis) {
      running = false;
    }
  }, { threshold: 0.05 });
  io.observe(canvas);

  requestAnimationFrame(tick);
})();
