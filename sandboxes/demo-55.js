(() => {
  const canvas = document.getElementById('v55-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnRich = document.getElementById('v55-preset-rich');
  const btnBroke = document.getElementById('v55-preset-broke');
  const btnMad = document.getElementById('v55-preset-mad');
  const btnReset = document.getElementById('v55-reset');

  const sGold = document.getElementById('v55-gold');
  const sTrust = document.getElementById('v55-trust');
  const sSan = document.getElementById('v55-san');
  const vGold = document.getElementById('v55-val-gold');
  const vTrust = document.getElementById('v55-val-trust');
  const vSan = document.getElementById('v55-val-san');

  const mOpen = document.getElementById('v55-metric-open');
  const mDay = document.getElementById('v55-metric-day');
  const mWeather = document.getElementById('v55-metric-weather');
  const mPlayed = document.getElementById('v55-metric-played');
  const logEl = document.getElementById('v55-log');

  const W = 720, H = 420;
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  let state = { gold: 45, trust: 60, san: 80, rain: false, day: 1, played: 0 };
  let hoverIdx = -1;
  let lastClickedIdx = -1;
  let clickFlash = 0;

  const DECK = [
    {
      icon: '🍻', title: '酒馆请客',
      condText: '金币 ≥ 30',
      when: s => s.gold >= 30,
      apply: s => { s.gold -= 25; s.trust = Math.min(100, s.trust + 20); s.san = Math.min(100, s.san + 10); },
      story: '你豪气请全队喝麦酒，队友士气大振（金币-25 · 信任+20 · 理智+10）！',
      color: '#34d399'
    },
    {
      icon: '⛈️', title: '雨夜背叛',
      condText: '雨天 & 信任 < 40',
      when: s => s.rain && s.trust < 40,
      apply: s => { s.gold = Math.max(0, s.gold - 20); s.trust = Math.max(0, s.trust - 15); s.san = Math.max(0, s.san - 20); },
      story: '暴雨中副手卷走了你的干粮与钱袋！（金币-20 · 信任-15 · 理智-20）',
      color: '#f87171'
    },
    {
      icon: '👁️', title: '古神低语',
      condText: '理智 < 45',
      when: s => s.san < 45,
      apply: s => { s.gold = Math.min(100, s.gold + 35); s.san = Math.max(0, s.san - 15); s.rain = true; },
      story: '你在幻觉中挖出禁忌黄金，天空骤降黑雨（金币+35 · 理智-15 · 转雨）！',
      color: '#c084fc'
    },
    {
      icon: '🎲', title: '黑市豪赌',
      condText: '金币 < 25',
      when: s => s.gold < 25,
      apply: s => { s.gold += 45; s.trust = Math.max(0, s.trust - 15); },
      story: '走投无路的你押上队友徽章赢回翻身钱（金币+45 · 信任-15）！',
      color: '#fbbf24'
    },
    {
      icon: '🛡️', title: '生死托付',
      condText: '信任 ≥ 75',
      when: s => s.trust >= 75,
      apply: s => { s.san = Math.min(100, s.san + 25); s.rain = false; },
      story: '老伙计守夜替你挡下风暴，雨过天晴（理智+25 · 转晴）！',
      color: '#38bdf8'
    },
    {
      icon: '🏛️', title: '贵族拍卖',
      condText: '晴天 & 金币 ≥ 60',
      when: s => !s.rain && s.gold >= 60,
      apply: s => { s.gold -= 40; s.san = Math.min(100, s.san + 15); s.trust = Math.min(100, s.trust + 10); },
      story: '拍下镇魂圣物，队伍声望水涨船高（金币-40 · 理智+15 · 信任+10）！',
      color: '#facc15'
    },
    {
      icon: '🔥', title: '篝火喘息',
      condText: '无条件兜底卡',
      when: () => true,
      apply: s => { s.san = Math.min(100, s.san + 10); s.rain = !s.rain; },
      story: '烤干湿透的斗篷，天气随之切换（理智+10 · 切换晴雨）！',
      color: '#fb923c'
    },
    {
      icon: '🗝️', title: '密室寻宝',
      condText: '信任 ≥ 50 & 理智 ≥ 50',
      when: s => s.trust >= 50 && s.san >= 50,
      apply: s => { s.gold = Math.min(100, s.gold + 30); s.san = Math.max(0, s.san - 20); },
      story: '全队默契破译石门满载而归，却触动诅咒（金币+30 · 理智-20）！',
      color: '#2dd4bf'
    }
  ];

  function cardRect(i) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const cw = 160, ch = 152, gapX = 14, gapY = 16;
    return { x: 20 + col * (cw + gapX), y: 52 + row * (ch + gapY), w: cw, h: ch };
  }

  function syncUI() {
    sGold.value = String(state.gold);
    sTrust.value = String(state.trust);
    sSan.value = String(state.san);
    vGold.textContent = String(state.gold);
    vTrust.textContent = String(state.trust);
    vSan.textContent = String(state.san);

    const openCount = DECK.filter(c => c.when(state)).length;
    mOpen.textContent = `${openCount} / ${DECK.length} 张`;
    mDay.textContent = `冒险第 ${state.day} 天`;
    mWeather.textContent = state.rain ? '🌧️ 暴雨' : '☀️ 晴朗';
    mPlayed.textContent = `已触发 ${state.played} 幕剧情`;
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
    ctx.fillStyle = state.rain ? '#0b1326' : '#0f172a';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(
      `Storylets 动态卡池（当前：${state.rain ? '🌧️ 暴雨' : '☀️ 晴天'} · 💰${state.gold} · 🤝${state.trust} · 🧠${state.san} — 点击亮卡直接触发！）`,
      20, 28
    );

    DECK.forEach((c, i) => {
      const r = cardRect(i);
      const unlocked = c.when(state);
      const isHover = (i === hoverIdx && unlocked);
      const isFlash = (i === lastClickedIdx && clickFlash > 0);

      ctx.save();
      if (unlocked) {
        ctx.shadowColor = isFlash ? '#fde047' : c.color;
        ctx.shadowBlur = isHover || isFlash ? 18 : 8;
      }
      ctx.fillStyle = unlocked ? 'rgba(30,41,59,0.95)' : 'rgba(15,23,42,0.55)';
      drawRoundedRect(r.x, r.y - (isHover ? 4 : 0), r.w, r.h, 11);
      ctx.fill();
      ctx.lineWidth = unlocked ? (isHover ? 2.5 : 1.8) : 1;
      ctx.strokeStyle = unlocked ? (isFlash ? '#fde047' : c.color) : 'rgba(100,116,139,0.28)';
      ctx.stroke();
      ctx.restore();

      const oy = r.y - (isHover ? 4 : 0);
      // Status badge
      ctx.fillStyle = unlocked ? 'rgba(16,185,129,0.22)' : 'rgba(100,116,139,0.18)';
      drawRoundedRect(r.x + 10, oy + 10, 62, 20, 10);
      ctx.fill();
      ctx.fillStyle = unlocked ? '#6ee7b7' : '#64748b';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(unlocked ? '● 可触发' : '🔒 未满足', r.x + 17, oy + 23);

      // Icon & Title
      ctx.font = '28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = unlocked ? 1 : 0.35;
      ctx.fillText(c.icon, r.x + r.w / 2, oy + 66);

      ctx.fillStyle = unlocked ? '#f8fafc' : '#64748b';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(c.title, r.x + r.w / 2, oy + 92);

      // Predicate pill
      ctx.fillStyle = unlocked ? 'rgba(15,23,42,0.78)' : 'rgba(15,23,42,0.5)';
      drawRoundedRect(r.x + 10, oy + 106, r.w - 20, 32, 7);
      ctx.fill();
      ctx.fillStyle = unlocked ? c.color : '#64748b';
      ctx.font = 'bold 10.5px ui-monospace, monospace';
      ctx.fillText(c.condText, r.x + r.w / 2, oy + 126);

      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    });

    // Bottom hint
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('提示：完全没有硬编码的“第1章→第2章”分支线——每张卡只盯住世界状态，状态一变卡池自动洗牌！', 20, 398);
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    clickFlash = Math.max(0, clickFlash - dt * 2.5);
    render();
    requestAnimationFrame(tick);
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    hoverIdx = -1;
    for (let i = 0; i < DECK.length; i++) {
      const r = cardRect(i);
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        hoverIdx = i; break;
      }
    }
  });
  canvas.addEventListener('mouseleave', () => { hoverIdx = -1; });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * W;
    const my = ((e.clientY - rect.top) / rect.height) * H;
    for (let i = 0; i < DECK.length; i++) {
      const r = cardRect(i);
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        if (DECK[i].when(state)) {
          DECK[i].apply(state);
          state.day++;
          state.played++;
          lastClickedIdx = i;
          clickFlash = 1.0;
          logEl.innerHTML = `<strong>第 ${state.day - 1} 天 · ${DECK[i].icon} ${DECK[i].title}</strong><br>${DECK[i].story}`;
          syncUI();
        }
        break;
      }
    }
  });

  function setPreset(gold, trust, san, rain, activeBtn) {
    state.gold = gold; state.trust = trust; state.san = san; state.rain = rain;
    [btnRich, btnBroke, btnMad].forEach(b => b.classList.remove('active-good'));
    if (activeBtn) activeBtn.classList.add('active-good');
    syncUI();
  }

  btnRich.addEventListener('click', () => setPreset(75, 80, 85, false, btnRich));
  btnBroke.addEventListener('click', () => setPreset(15, 25, 55, true, btnBroke));
  btnMad.addEventListener('click', () => setPreset(40, 45, 25, true, btnMad));
  btnReset.addEventListener('click', () => {
    state = { gold: 45, trust: 60, san: 80, rain: false, day: 1, played: 0 };
    logEl.textContent = '📖 点击画布中亮起的故事卡，开始谱写你的涌现剧情…';
    syncUI();
  });

  [sGold, sTrust, sSan].forEach(el => {
    el.addEventListener('input', () => {
      state.gold = Number(sGold.value);
      state.trust = Number(sTrust.value);
      state.san = Number(sSan.value);
      syncUI();
    });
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

  syncUI();
  requestAnimationFrame(tick);
})();
