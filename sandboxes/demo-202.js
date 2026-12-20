(() => {
  const canvas = document.getElementById('v202-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const optXray = document.getElementById('v202-xray');
  const btnReset = document.getElementById('v202-reset');

  const mR = document.getElementById('v202-metric-r');
  const mSwallow = document.getElementById('v202-metric-swallow');
  const mFall = document.getElementById('v202-metric-fall');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let xray = true;
  let hole = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, r: 24 };
  let props = [];
  let swallowed = 0;
  let pops = [];

  const TOWN_ITEMS = [
    { icon: '🍩', r: 10, count: 10 },
    { icon: '🪴', r: 14, count: 8 },
    { icon: '🪑', r: 18, count: 6 },
    { icon: '🚗', r: 26, count: 5 },
    { icon: '🌲', r: 32, count: 3 },
    { icon: '🏠', r: 42, count: 2 }
  ];

  function resetTown() {
    hole = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, r: 24 };
    props = [];
    pops = [];
    swallowed = 0;
    for (const t of TOWN_ITEMS) {
      for (let i = 0; i < t.count; i++) {
        let x, y;
        for (let k = 0; k < 20; k++) {
          x = 46 + Math.random() * (W - 92);
          y = 54 + Math.random() * (H - 96);
          if (Math.hypot(x - hole.x, y - hole.y) > hole.r + t.r + 22) break;
        }
        props.push({ x, y, r: t.r, icon: t.icon, layer: 'GROUND', depth: 0, rot: 0, gone: false });
      }
    }
  }

  function render() {
    // Cozy Donut County asphalt & lawn town floor
    ctx.fillStyle = '#1b2838';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#243547';
    ctx.fillRect(0, 175, W, 72);
    ctx.strokeStyle = 'rgba(250,204,21,0.35)';
    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 211); ctx.lineTo(W, 211); ctx.stroke();
    ctx.setLineDash([]);

    // Draw the Black Hole (pure 2D mask — ZERO terrain mesh cutting!)
    ctx.save();
    ctx.fillStyle = '#03050a';
    ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2); ctx.fill();
    // Subtle inner funnel depth rings
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = xray ? '#38bdf8' : '#0f172a';
    ctx.lineWidth = xray ? 2.5 : 3;
    ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (xray) {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TRIGGER: LAYER_HOLE', hole.x, hole.y + hole.r + 14);
      ctx.textAlign = 'left';
    }

    // Draw objects (clipping falling objects inside the hole circle for realistic 3D drop!)
    let fallingNow = 0;
    for (const p of props) {
      if (p.gone) continue;
      if (p.layer === 'FALLING') {
        fallingNow++;
        ctx.save();
        ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2); ctx.clip();
        const scale = Math.max(0.05, 1 - p.depth);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.max(0, 1 - p.depth * 0.85);
        ctx.font = `${Math.round(p.r * 1.45)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.icon, 0, p.r * 0.45);
        ctx.restore();
      } else {
        const fits = p.r * 0.82 < hole.r;
        ctx.save();
        if (xray) {
          ctx.strokeStyle = fits ? 'rgba(52,211,153,0.65)' : 'rgba(248,113,113,0.5)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.8, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.font = `${Math.round(p.r * 1.45)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.icon, p.x, p.y + p.r * 0.45);
        ctx.restore();
      }
    }

    // Pop callouts
    ctx.textAlign = 'center';
    for (const pop of pops) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(14, 10, 515, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🕳️ 移动鼠标拖动黑洞吞噬全城！先吞甜甜圈与盆栽长大，再吞汽车与房屋！', 22, 27);

    mR.textContent = `${Math.round(hole.r)} px`;
    mSwallow.textContent = `已吞噬：${swallowed} / ${props.length} 件`;
    mFall.textContent = `${fallingNow} 个物体`;
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    hole.x += (hole.tx - hole.x) * Math.min(1, dt * 12);
    hole.y += (hole.ty - hole.y) * Math.min(1, dt * 12);

    for (const p of props) {
      if (p.gone) continue;
      const dx = hole.x - p.x, dy = hole.y - p.y;
      const d = Math.hypot(dx, dy);

      if (p.layer === 'GROUND') {
        // Collision Layer Swap Magic!
        if (d + p.r * 0.58 < hole.r) {
          p.layer = 'FALLING';
          pops.push({ x: p.x, y: p.y - 12, text: 'LAYER → HOLE!', life: 0.65, maxLife: 0.65 });
        }
      } else {
        // Pull smoothly toward hole center & drop into abyss
        p.x += dx * Math.min(1, dt * 8);
        p.y += dy * Math.min(1, dt * 8);
        p.depth += dt * 2.2;
        p.rot += dt * 4.5;
        if (p.depth >= 1.0) {
          p.gone = true;
          swallowed++;
          hole.r = Math.min(82, Math.sqrt(hole.r * hole.r + p.r * p.r * 0.34));
        }
      }
    }

    for (let i = pops.length - 1; i >= 0; i--) {
      pops[i].y -= 26 * dt; pops[i].life -= dt;
      if (pops[i].life <= 0) pops.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    hole.tx = Math.max(hole.r, Math.min(W - hole.r, ((e.clientX - rect.left) / rect.width) * W));
    hole.ty = Math.max(hole.r + 32, Math.min(H - hole.r, ((e.clientY - rect.top) / rect.height) * H));
  });
  optXray.addEventListener('change', () => { xray = optXray.checked; });
  btnReset.addEventListener('click', resetTown);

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

  resetTown();
  requestAnimationFrame(tick);
})();
