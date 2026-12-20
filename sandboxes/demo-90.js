(() => {
  const canvas = document.getElementById('v90-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnZipf = document.getElementById('v90-mode-zipf');
  const btnUni = document.getElementById('v90-mode-uniform');
  const optLog = document.getElementById('v90-loglog');
  const btnRegen = document.getElementById('v90-regen');
  const sliderS = document.getElementById('v90-s');
  const valS = document.getElementById('v90-val-s');

  const mWonders = document.getElementById('v90-metric-wonders');
  const mTop1 = document.getElementById('v90-metric-top1');
  const mPareto = document.getElementById('v90-metric-pareto');
  const mGini = document.getElementById('v90-metric-gini');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  const N = 120;
  let mode = 'zipf'; // 'zipf' | 'uniform'
  let logLog = false;
  let sExp = 1.15;
  let stars = [];
  let hoverIdx = -1;
  let phase = 0;

  function generateGalaxy() {
    // Generate 120 ranked weights
    const raw = [];
    for (let r = 1; r <= N; r++) {
      if (mode === 'zipf') {
        const jitter = 0.88 + Math.random() * 0.24;
        raw.push((100 / Math.pow(r, sExp)) * jitter);
      } else {
        raw.push(14 + Math.random() * 14); // uniform 14..28
      }
    }
    raw.sort((a, b) => b - a);
    const total = raw.reduce((a, b) => a + b, 0);
    const mean = total / N;
    const maxV = raw[0];

    // Place stars cleanly inside left starfield (x: 24..394, y: 48..392)
    const mapX = 24, mapY = 48, mapW = 370, mapH = 344;
    stars = [];
    for (let i = 0; i < N; i++) {
      const val = raw[i];
      const ratio = val / mean;
      let tier = 'common';
      let color = '#94a3b8';
      let label = '普通尘埃星';
      if (ratio >= 5.5) {
        tier = 'wonder';
        color = '#fde047';
        label = i === 0 ? '超级黑洞奇观' : '双星戴森奇观';
      } else if (ratio >= 2.1) {
        tier = 'rare';
        color = '#38bdf8';
        label = '稀有蓝巨星';
      }

      // Radius mapped for visual clarity
      const radius = mode === 'zipf'
        ? Math.max(2.0, Math.min(22, 2.0 + Math.pow(val / maxV, 0.58) * 19.5))
        : 4.0 + ((val - 14) / 14) * 2.5;

      // Avoid overlapping the biggest wonders with edges/each other
      let sx = mapX + 26 + Math.random() * (mapW - 52);
      let sy = mapY + 26 + Math.random() * (mapH - 52);
      if (i < 6) {
        for (let tries = 0; tries < 25; tries++) {
          const cx = mapX + 36 + Math.random() * (mapW - 72);
          const cy = mapY + 36 + Math.random() * (mapH - 72);
          let ok = true;
          for (const prev of stars) {
            if (Math.hypot(cx - prev.x, cy - prev.y) < radius + prev.r + 22) {
              ok = false; break;
            }
          }
          if (ok) { sx = cx; sy = cy; break; }
        }
      }

      stars.push({
        rank: i + 1,
        val,
        ratio,
        tier,
        color,
        label,
        r: radius,
        x: sx,
        y: sy,
        twinkle: Math.random() * Math.PI * 2
      });
    }

    // Metrics
    const wonders = stars.filter(st => st.tier === 'wonder').length;
    const top20Sum = raw.slice(0, Math.round(N * 0.2)).reduce((a, b) => a + b, 0);
    const top20Pct = (top20Sum / total) * 100;

    mWonders.textContent = `${wonders} 颗 (${((wonders / N) * 100).toFixed(1)}%)`;
    mTop1.textContent = `最大星体是平均的 ${(maxV / mean).toFixed(1)}×`;
    mPareto.textContent = `${top20Pct.toFixed(1)}%`;
    mGini.textContent = top20Pct > 65 ? '帕累托二八效应：极强' : (top20Pct > 35 ? '帕累托效应：中等' : '几乎无差异（死水）');
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function render() {
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, W, H);

    // Left panel: Starfield Map
    const mapX = 16, mapY = 38, mapW = 386, mapH = 364;
    const grad = ctx.createRadialGradient(mapX + mapW / 2, mapY + mapH / 2, 10, mapX + mapW / 2, mapY + mapH / 2, 230);
    grad.addColorStop(0, '#131d3a');
    grad.addColorStop(1, '#070b18');
    ctx.fillStyle = grad;
    drawRoundedRect(mapX, mapY, mapW, mapH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(mode === 'zipf' ? '🌌 幂律宇宙星图（120 颗星 · 悬停查看）' : '📏 均匀宇宙星图（全员差不多大）', 18, 24);

    // Draw stars from smallest to largest so wonders sit on top
    for (let i = stars.length - 1; i >= 0; i--) {
      const st = stars[i];
      const pulse = 1 + 0.08 * Math.sin(phase * 2.4 + st.twinkle);
      const isHover = (i === hoverIdx);

      if (st.tier === 'wonder') {
        // Golden orbital ring & corona
        ctx.save();
        ctx.strokeStyle = 'rgba(250,204,21,0.38)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(st.x, st.y, st.r * 1.75, st.r * 0.65, -0.35, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 22;
        ctx.fillStyle = st.rank === 1 ? '#fef08a' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#fef9c3';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`★ #${st.rank}`, st.x, st.y - st.r - 6);
        ctx.textAlign = 'left';
      } else {
        ctx.save();
        if (st.tier === 'rare' || isHover) {
          ctx.shadowColor = st.color;
          ctx.shadowBlur = isHover ? 14 : 8;
        }
        ctx.fillStyle = isHover ? '#ffffff' : st.color;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r * (isHover ? 1.35 : 1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Hover tooltip on starfield
    if (hoverIdx >= 0 && hoverIdx < stars.length) {
      const st = stars[hoverIdx];
      const tx = Math.min(mapX + mapW - 154, Math.max(mapX + 8, st.x + 12));
      const ty = Math.max(mapY + 8, st.y - 46);
      ctx.fillStyle = 'rgba(15,23,42,0.95)';
      drawRoundedRect(tx, ty, 146, 40, 6);
      ctx.fill();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`#${st.rank} ${st.label}`, tx + 8, ty + 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10.5px ui-monospace, monospace';
      ctx.fillText(`体量 ${st.val.toFixed(1)} (${st.ratio.toFixed(1)}×均值)`, tx + 8, ty + 32);
    }

    // Right panel: Rank vs Size Curve (Linear or Log-Log)
    const cx = 422, cy = 38, cw = 282, ch = 364;
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    drawRoundedRect(cx, cy, cw, ch, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(logLog ? '📐 双对数坐标：log(排名) vs log(体量)' : '📈 排名 vs 星球体量曲线', cx, 24);

    const gx = cx + 38, gy = cy + 30, gw = cw - 54, gh = ch - 76;
    ctx.fillStyle = 'rgba(7,11,24,0.8)';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.strokeRect(gx, gy, gw, gh);

    // Grid lines
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    for (let k = 1; k <= 3; k++) {
      const yy = gy + (gh * k) / 4;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
      const xx = gx + (gw * k) / 4;
      ctx.beginPath(); ctx.moveTo(xx, gy); ctx.lineTo(xx, gy + gh); ctx.stroke();
    }

    const maxV = stars[0].val;
    const minV = Math.max(0.05, stars[stars.length - 1].val);
    const logMaxR = Math.log10(N);
    const logMaxV = Math.log10(maxV);
    const logMinV = Math.log10(minV);

    const ptPos = (st) => {
      let nx, ny;
      if (logLog) {
        nx = Math.log10(st.rank) / logMaxR;
        ny = (Math.log10(Math.max(0.05, st.val)) - logMinV) / Math.max(0.01, logMaxV - logMinV);
      } else {
        nx = (st.rank - 1) / (N - 1);
        ny = st.val / maxV;
      }
      return { x: gx + nx * gw, y: gy + gh - ny * gh };
    };

    // Area fill under curve
    ctx.beginPath();
    stars.forEach((st, idx) => {
      const p = ptPos(st);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.lineTo(gx + gw, gy + gh);
    ctx.lineTo(gx, gy + gh);
    ctx.closePath();
    ctx.fillStyle = mode === 'zipf' ? 'rgba(250,204,21,0.14)' : 'rgba(148,163,184,0.14)';
    ctx.fill();

    // Curve line
    ctx.strokeStyle = mode === 'zipf' ? '#facc15' : '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    stars.forEach((st, idx) => {
      const p = ptPos(st);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // Highlight points for top wonders & hovered star
    stars.forEach((st, idx) => {
      if (st.tier === 'wonder' || idx === hoverIdx) {
        const p = ptPos(st);
        ctx.fillStyle = idx === hoverIdx ? '#ffffff' : '#fde047';
        ctx.beginPath();
        ctx.arc(p.x, p.y, idx === hoverIdx ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Annotations
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.fillText(logLog ? 'log(1)' : '#1', gx, gy + gh + 16);
    ctx.textAlign = 'right';
    ctx.fillText(logLog ? `log(${N})` : `#${N}`, gx + gw, gy + gh + 16);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(
      logLog
        ? (mode === 'zipf' ? '✨ 幂律在双对数图上拉成一条斜率 -s 的直线！' : '均匀分布在双对数图上弯成水平折线')
        : (mode === 'zipf' ? '极陡峭 L 形长尾：少数奇观 + 大量普通星' : '平坦直线：全员一样大，毫无惊喜'),
      gx + gw / 2,
      gy + gh + 36
    );
    ctx.textAlign = 'left';
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    phase += dt;
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    let best = -1, bestD = 18;
    for (let i = 0; i < stars.length; i++) {
      const d = Math.hypot(mx - stars[i].x, my - stars[i].y);
      if (d < Math.max(10, stars[i].r + 5) && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    hoverIdx = best;
  });
  canvas.addEventListener('mouseleave', () => { hoverIdx = -1; });

  btnZipf.addEventListener('click', () => {
    mode = 'zipf';
    btnZipf.classList.add('active-good');
    btnUni.classList.remove('active-good');
    generateGalaxy();
  });
  btnUni.addEventListener('click', () => {
    mode = 'uniform';
    btnUni.classList.add('active-good');
    btnZipf.classList.remove('active-good');
    generateGalaxy();
  });
  optLog.addEventListener('change', () => { logLog = optLog.checked; });
  btnRegen.addEventListener('click', () => generateGalaxy());
  sliderS.addEventListener('input', () => {
    sExp = Number(sliderS.value);
    valS.textContent = sExp.toFixed(2);
    if (mode !== 'zipf') {
      mode = 'zipf';
      btnZipf.classList.add('active-good');
      btnUni.classList.remove('active-good');
    }
    generateGalaxy();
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

  generateGalaxy();
  requestAnimationFrame(tick);
})();
