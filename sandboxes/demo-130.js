(() => {
  const canvas = document.getElementById('v130-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnToken = document.getElementById('v130-mode-token');
  const btnChaos = document.getElementById('v130-mode-chaos');
  const btnReset = document.getElementById('v130-reset');
  const sliderMax = document.getElementById('v130-max');
  const valMax = document.getElementById('v130-val-max');

  const boxHP = document.getElementById('v130-box-hp');
  const mHP = document.getElementById('v130-metric-hp');
  const mKicks = document.getElementById('v130-metric-kicks');
  const mTk = document.getElementById('v130-metric-tk');
  const mAct = document.getElementById('v130-metric-act');

  const W = 720, H = 420;
  const CX = W / 2, CY = H / 2 + 12;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let tokenMode = true;
  let maxTokens = 2;
  let heroHP = 100;
  let heroFlash = 0;
  let kicks = 0;
  let enemies = [];
  let floats = [];

  function initDojo() {
    heroHP = 100;
    heroFlash = 0;
    kicks = 0;
    floats = [];
    enemies = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      enemies.push({
        id: i,
        angle: a,
        dist: 145 + (i % 2) * 18,
        x: CX + Math.cos(a) * 150,
        y: CY + Math.sin(a) * 150,
        dir: i % 2 === 0 ? 1 : -1,
        state: 'CIRCLE', // 'CIRCLE' | 'RUSH' | 'STRIKE' | 'RETREAT' | 'STUN'
        hasToken: false,
        cd: 0.4 + Math.random() * 1.8,
        stateTimer: 0
      });
    }
  }

  function usedTokens() {
    return enemies.filter(e => e.hasToken).length;
  }

  function releaseToken(e) {
    e.hasToken = false;
    e.cd = 1.8 + Math.random() * 1.4;
  }

  function render() {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, W, H);

    // Dojo Tatami Arena Ring
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(CX, CY, 155, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(248,113,113,0.18)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(CX, CY, 58, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Draw all 10 thugs
    for (const e of enemies) {
      const attacking = e.hasToken || !tokenMode;
      ctx.save();
      if (e.hasToken) {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = e.state === 'STUN' ? '#facc15' : (attacking ? '#ef4444' : '#475569');
      ctx.beginPath(); ctx.arc(e.x, e.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.hasToken ? '#fef08a' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = e.hasToken ? 2.5 : 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'center';
      if (e.hasToken) {
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText('🎫 抢到票!', e.x, e.y - 21);
      } else if (e.state === 'STUN') {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.fillText('💫 踹飞!', e.x, e.y - 20);
      } else if (tokenMode) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText('绕圈演戏', e.x, e.y - 19);
      }
    }

    // Center Hero
    ctx.save();
    ctx.shadowColor = heroFlash > 0.2 ? '#ef4444' : '#38bdf8';
    ctx.shadowBlur = 18;
    ctx.fillStyle = heroFlash > 0.2 ? '#ef4444' : '#38bdf8';
    ctx.beginPath(); ctx.arc(CX, CY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('主角', CX, CY + 4);

    // Floating combat feedback
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.col;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 12, 545, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      tokenMode
        ? `🟢 令牌池开启（上限 ${maxTokens} 张）：点击头顶亮 🎫 红票的敌人可一脚踹飞没收令牌！`
        : '🔴 令牌池已关闭：10 名壮汉同时冲锋群殴，血条瞬间融化！',
      22, 29
    );

    const used = tokenMode ? usedTokens() : 10;
    mHP.textContent = `${Math.max(0, Math.round(heroHP))} / 100`;
    boxHP.className = heroHP > 40 ? 'metric-box good' : 'metric-box bad';
    mKicks.textContent = `已打断抢票：${kicks} 次`;
    mTk.textContent = tokenMode ? `${used} / ${maxTokens} 张` : '无限制 (10/10)';
    mAct.textContent = tokenMode ? `外圈绕圈演戏：${10 - used} 人` : '⚠️ 全员 10 人群殴中！';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    heroFlash = Math.max(0, heroFlash - dt * 4);
    if (heroHP <= 0) heroHP = 100; // Auto-revive smoothly so demo never permanently stops

    for (const e of enemies) {
      e.cd = Math.max(0, e.cd - dt);

      if (e.state === 'STUN') {
        e.stateTimer -= dt;
        e.dist = Math.min(175, e.dist + 180 * dt);
        if (e.stateTimer <= 0) e.state = 'CIRCLE';
      } else if (!tokenMode) {
        // Chaos mode: all 10 rush in at once!
        e.dist = Math.max(36, e.dist - 120 * dt);
        if (e.dist <= 38 && e.cd <= 0) {
          heroHP = Math.max(0, heroHP - 8);
          heroFlash = 1.0;
          e.cd = 0.65;
        }
      } else {
        // Token System Mode!
        if (e.state === 'CIRCLE') {
          e.angle += e.dir * 0.65 * dt;
          e.dist += (152 - e.dist) * Math.min(1, dt * 4);
          if (e.cd <= 0 && usedTokens() < maxTokens) {
            e.hasToken = true;
            e.state = 'RUSH';
          }
        } else if (e.state === 'RUSH') {
          e.dist -= 135 * dt;
          if (e.dist <= 40) {
            heroHP = Math.max(0, heroHP - 7);
            heroFlash = 1.0;
            floats.push({ x: CX, y: CY - 26, text: '-7 👊', col: '#fca5a5', life: 0.7, maxLife: 0.7 });
            releaseToken(e);
            e.state = 'RETREAT';
            e.stateTimer = 0.65;
          }
        } else if (e.state === 'RETREAT') {
          e.dist += 145 * dt;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.state = 'CIRCLE';
        }
      }

      e.x = CX + Math.cos(e.angle) * e.dist;
      e.y = CY + Math.sin(e.angle) * e.dist;
    }

    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].y -= 28 * dt; floats[i].life -= dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    for (const en of enemies) {
      if (Math.hypot(mx - en.x, my - en.y) <= 28) {
        if (en.hasToken) {
          releaseToken(en);
          kicks++;
          floats.push({ x: en.x, y: en.y - 16, text: '🦶 打断抢票！', col: '#6ee7b7', life: 0.9, maxLife: 0.9 });
        }
        en.state = 'STUN';
        en.stateTimer = 0.85;
        break;
      }
    }
  });

  btnToken.addEventListener('click', () => {
    tokenMode = true; btnToken.classList.add('active-good'); btnChaos.classList.remove('active-good');
    initDojo();
  });
  btnChaos.addEventListener('click', () => {
    tokenMode = false; btnChaos.classList.add('active-good'); btnToken.classList.remove('active-good');
    initDojo();
  });
  btnReset.addEventListener('click', initDojo);
  sliderMax.addEventListener('input', () => {
    maxTokens = Number(sliderMax.value);
    valMax.textContent = `${maxTokens} 张票`;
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

  initDojo();
  requestAnimationFrame(tick);
})();
