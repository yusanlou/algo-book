(() => {
  const canvas = document.getElementById('v100-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const btnDemo = document.getElementById('v100-demo');
  const btnDemoWall = document.getElementById('v100-demo-wall');
  const btnReset = document.getElementById('v100-reset');

  const boxStatus = document.getElementById('v100-box-status');
  const mStatus = document.getElementById('v100-metric-status');
  const mSteps = document.getElementById('v100-metric-steps');
  const mRules = document.getElementById('v100-metric-rules');
  const mYou = document.getElementById('v100-metric-you');
  const ruleListEl = document.getElementById('v100-rule-list');

  const W = 720, H = 420;
  const COLS = 11, ROWS = 7;
  const TILE = 52;
  const OX = (W - COLS * TILE) / 2;
  const OY = (H - ROWS * TILE) / 2 + 12;

  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // Entity types: Objects vs Pushable Word Blocks
  const NOUN_WORDS = { W_BABA: 'BABA', W_WALL: 'WALL', W_LAVA: 'LAVA', W_FLAG: 'FLAG' };
  const PROP_WORDS = { W_YOU: 'YOU', W_STOP: 'STOP', W_DEFEAT: 'DEFEAT', W_WIN: 'WIN' };

  let entities = []; // { x, y, type, isWord }
  let rules = new Map(); // noun -> Set(props)
  let activeRuleStrings = [];
  let steps = 0;
  let gameState = 'play'; // 'play' | 'win' | 'lose'
  let demoQueue = [];
  let demoTimer = 0;
  let confetti = [];

  function addEnt(x, y, type, isWord = false) {
    entities.push({ x, y, type, isWord });
  }

  function resetLevel() {
    entities = [];
    steps = 0;
    gameState = 'play';
    demoQueue = [];
    confetti = [];

    // 1. Rules on left room
    addEnt(0, 0, 'W_BABA', true); addEnt(1, 0, 'W_IS', true); addEnt(2, 0, 'W_YOU', true);
    addEnt(1, 1, 'W_WALL', true); addEnt(2, 1, 'W_IS', true); addEnt(3, 1, 'W_STOP', true);
    addEnt(1, 4, 'W_LAVA', true); addEnt(2, 4, 'W_IS', true); addEnt(3, 4, 'W_DEFEAT', true);
    // Spare WIN block right above DEFEAT so pushing it down turns LAVA IS WIN!
    addEnt(3, 3, 'W_WIN', true);

    // 2. Right room rule: FLAG IS WIN
    addEnt(7, 1, 'W_FLAG', true); addEnt(8, 1, 'W_IS', true); addEnt(9, 1, 'W_WIN', true);

    // 3. Dividing Wall at col 6
    for (let r = 0; r < ROWS; r++) addEnt(6, r, 'WALL', false);

    // 4. Lava pit in bottom-left
    addEnt(0, 5, 'LAVA', false); addEnt(0, 6, 'LAVA', false); addEnt(1, 6, 'LAVA', false);

    // 5. Flag in right room & Baba in left room
    addEnt(9, 3, 'FLAG', false);
    addEnt(2, 3, 'BABA', false);

    parseRules();
    updateUI();
  }

  function wordsAt(x, y) {
    return entities.filter(e => e.isWord && e.x === x && e.y === y);
  }

  // Dynamic Runtime Rule Engine: scan every horizontal & vertical [NOUN] [IS] [PROP]
  function parseRules() {
    rules = new Map();
    activeRuleStrings = [];
    const addRule = (noun, prop) => {
      if (!rules.has(noun)) rules.set(noun, new Set());
      rules.get(noun).add(prop);
      const str = `${noun} IS ${prop}`;
      if (!activeRuleStrings.includes(str)) activeRuleStrings.push(str);
    };

    const isBlocks = entities.filter(e => e.type === 'W_IS');
    for (const ib of isBlocks) {
      const dirs = [[1, 0], [0, 1]];
      for (const [dx, dy] of dirs) {
        const lefts = wordsAt(ib.x - dx, ib.y - dy);
        const rights = wordsAt(ib.x + dx, ib.y + dy);
        for (const l of lefts) {
          for (const r of rights) {
            if (NOUN_WORDS[l.type] && PROP_WORDS[r.type]) {
              addRule(NOUN_WORDS[l.type], PROP_WORDS[r.type]);
            }
          }
        }
      }
    }
  }

  function hasProp(ent, prop) {
    if (ent.isWord) return prop === 'PUSH'; // All word blocks are inherently PUSHABLE!
    const set = rules.get(ent.type);
    return set ? set.has(prop) : false;
  }

  function tryMove(ent, dx, dy) {
    const nx = ent.x + dx;
    const ny = ent.y + dy;
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;

    const occupants = entities.filter(e => e.x === nx && e.y === ny);
    for (const occ of occupants) {
      if (hasProp(occ, 'STOP') && !hasProp(occ, 'PUSH')) return false;
    }
    // Push any pushable occupants recursively!
    const pushables = occupants.filter(occ => hasProp(occ, 'PUSH'));
    for (const p of pushables) {
      if (!tryMove(p, dx, dy)) return false;
    }
    ent.x = nx;
    ent.y = ny;
    return true;
  }

  function stepMove(dx, dy) {
    if (gameState !== 'play') return;
    const youList = entities.filter(e => !e.isWord && hasProp(e, 'YOU'));
    if (youList.length === 0) return;

    let movedAny = false;
    for (const u of youList) {
      if (tryMove(u, dx, dy)) movedAny = true;
    }
    if (!movedAny) return;
    steps++;

    // Re-parse ALL rules dynamically after every move!
    parseRules();

    // Check WIN & DEFEAT dynamically from parsed rules!
    const liveYou = entities.filter(e => !e.isWord && hasProp(e, 'YOU'));
    for (const u of liveYou) {
      const sameCell = entities.filter(e => e !== u && e.x === u.x && e.y === u.y);
      if (sameCell.some(e => hasProp(e, 'WIN'))) {
        gameState = 'win';
        for (let k = 0; k < 40; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 70 + Math.random() * 170;
          const cols = ['#fde047', '#34d399', '#38bdf8', '#f472b6', '#fb923c'];
          confetti.push({
            x: OX + (u.x + 0.5) * TILE, y: OY + (u.y + 0.5) * TILE,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
            life: 1.4, maxLife: 1.4, col: cols[k % cols.length]
          });
        }
        break;
      }
      if (sameCell.some(e => hasProp(e, 'DEFEAT'))) {
        gameState = 'lose';
        break;
      }
    }
    updateUI();
  }

  function updateUI() {
    mSteps.textContent = `已走步数：${steps} 步`;
    mRules.textContent = `${activeRuleStrings.length} 条生效法则`;
    const whoYou = [];
    for (const [noun, props] of rules.entries()) {
      if (props.has('YOU')) whoYou.push(noun);
    }
    mYou.textContent = whoYou.length ? `你是谁：${whoYou.join(', ')}` : '你是谁：无（已拆散！）';

    if (gameState === 'win') {
      boxStatus.className = 'metric-box good';
      mStatus.textContent = '🎉 改写规则通关！';
    } else if (gameState === 'lose') {
      boxStatus.className = 'metric-box bad';
      mStatus.textContent = '💀 触发 DEFEAT！';
    } else {
      boxStatus.className = 'metric-box good';
      mStatus.textContent = '⚖️ 探索改写中';
    }

    ruleListEl.innerHTML = activeRuleStrings.length
      ? activeRuleStrings.map(s => {
          const highlight = s === 'LAVA IS WIN';
          return `<div style="${highlight ? 'color:#087f5b;font-weight:800;' : ''}">• ${s}${highlight ? ' ✨' : ''}</div>`;
        }).join('')
      : '<span style="color:#c93b3b;">当前无生效法则</span>';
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

  function wordStyle(type) {
    if (type === 'W_IS') return { bg: '#334155', fg: '#f8fafc', label: 'IS' };
    if (type === 'W_BABA') return { bg: '#db2777', fg: '#fff', label: 'BABA' };
    if (type === 'W_WALL') return { bg: '#475569', fg: '#e2e8f0', label: 'WALL' };
    if (type === 'W_LAVA') return { bg: '#ea580c', fg: '#fff', label: 'LAVA' };
    if (type === 'W_FLAG') return { bg: '#ca8a04', fg: '#fff', label: 'FLAG' };
    if (type === 'W_YOU') return { bg: '#ec4899', fg: '#fff', label: 'YOU' };
    if (type === 'W_STOP') return { bg: '#15803d', fg: '#dcfce7', label: 'STOP' };
    if (type === 'W_DEFEAT') return { bg: '#b91c1c', fg: '#fee2e2', label: 'DEFEAT' };
    if (type === 'W_WIN') return { bg: '#eab308', fg: '#0f172a', label: 'WIN' };
    return { bg: '#1e293b', fg: '#fff', label: type };
  }

  function render() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('🐑 迷你《Baba Is You》：WASD / 方向键推字改写物理法则！（把 WIN 推到 LAVA IS 右侧试试！）', 18, 22);

    // Board grid
    ctx.fillStyle = '#111827';
    drawRoundedRect(OX - 4, OY - 4, COLS * TILE + 8, ROWS * TILE + 8, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(OX, OY + r * TILE); ctx.lineTo(OX + COLS * TILE, OY + r * TILE); ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(OX + c * TILE, OY); ctx.lineTo(OX + c * TILE, OY + ROWS * TILE); ctx.stroke();
    }

    // Draw non-word objects first, then words & YOU on top
    const ordered = entities.slice().sort((a, b) => (a.type === 'BABA' ? 2 : a.isWord ? 1 : 0) - (b.type === 'BABA' ? 2 : b.isWord ? 1 : 0));

    for (const e of ordered) {
      const x = OX + e.x * TILE;
      const y = OY + e.y * TILE;

      if (e.isWord) {
        const st = wordStyle(e.type);
        ctx.fillStyle = st.bg;
        drawRoundedRect(x + 4, y + 6, TILE - 8, TILE - 12, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = st.fg;
        ctx.font = st.label.length >= 6 ? 'bold 10px ui-monospace, monospace' : 'bold 12px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(st.label, x + TILE / 2, y + TILE / 2 + 4);
        ctx.textAlign = 'left';
      } else if (e.type === 'WALL') {
        const isStop = hasProp(e, 'STOP');
        ctx.fillStyle = isStop ? '#475569' : 'rgba(71,85,105,0.35)';
        drawRoundedRect(x + 3, y + 3, TILE - 6, TILE - 6, 6);
        ctx.fill();
        ctx.strokeStyle = isStop ? '#94a3b8' : 'rgba(148,163,184,0.25)';
        ctx.lineWidth = isStop ? 1.5 : 1;
        ctx.stroke();
        if (!isStop) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.font = '10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('可穿', x + TILE / 2, y + TILE / 2 + 4);
          ctx.textAlign = 'left';
        }
      } else if (e.type === 'LAVA') {
        const isWin = hasProp(e, 'WIN');
        ctx.save();
        ctx.shadowColor = isWin ? '#facc15' : '#ef4444';
        ctx.shadowBlur = isWin ? 16 : 8;
        ctx.fillStyle = isWin ? '#eab308' : '#dc2626';
        drawRoundedRect(x + 3, y + 3, TILE - 6, TILE - 6, 8);
        ctx.fill();
        ctx.restore();
        ctx.font = '22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isWin ? '✨' : '🔥', x + TILE / 2, y + TILE / 2 + 8);
        ctx.textAlign = 'left';
      } else if (e.type === 'FLAG') {
        ctx.save();
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 14;
        ctx.font = '26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🚩', x + TILE / 2, y + TILE / 2 + 9);
        ctx.restore();
        ctx.textAlign = 'left';
      } else if (e.type === 'BABA') {
        ctx.save();
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffffff';
        drawRoundedRect(x + 9, y + 10, TILE - 18, TILE - 18, 10);
        ctx.fill();
        ctx.restore();
        ctx.font = '22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🐑', x + TILE / 2, y + TILE / 2 + 8);
        ctx.textAlign = 'left';
      }
    }

    // Confetti & Win/Lose overlay
    for (const c of confetti) {
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.fillStyle = c.col;
      ctx.fillRect(c.x, c.y, 5, 5);
    }
    ctx.globalAlpha = 1;

    if (gameState === 'win') {
      ctx.fillStyle = 'rgba(6,78,59,0.86)';
      drawRoundedRect(W / 2 - 190, H / 2 - 42, 380, 84, 12);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎉 CONGRATULATIONS! 法则改写通关！', W / 2, H / 2 - 4);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('点击“🔄 重置本关”可以再试另一种通关思路！', W / 2, H / 2 + 22);
      ctx.textAlign = 'left';
    } else if (gameState === 'lose') {
      ctx.fillStyle = 'rgba(127,29,29,0.88)';
      drawRoundedRect(W / 2 - 170, H / 2 - 36, 340, 72, 12);
      ctx.fill();
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fee2e2';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💀 掉进了 LAVA IS DEFEAT！', W / 2, H / 2 - 2);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('点击“🔄 重置本关”，先把 LAVA 改写成 WIN！', W / 2, H / 2 + 20);
      ctx.textAlign = 'left';
    }
  }

  let running = true;
  let lastTs = performance.now();
  function tick(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (demoQueue.length > 0 && gameState === 'play') {
      demoTimer -= dt;
      if (demoTimer <= 0) {
        const [dx, dy] = demoQueue.shift();
        stepMove(dx, dy);
        demoTimer = 0.24;
      }
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.life -= dt;
      if (c.life <= 0) confetti.splice(i, 1);
    }

    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement !== canvas && !canvas.matches(':hover')) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { demoQueue = []; stepMove(0, -1); e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { demoQueue = []; stepMove(0, 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { demoQueue = []; stepMove(-1, 0); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { demoQueue = []; stepMove(1, 0); e.preventDefault(); }
  });
  canvas.addEventListener('click', () => canvas.focus());

  // Scripted Demo 1: Push WIN down onto LAVA IS DEFEAT -> LAVA IS WIN, then jump in lava!
  btnDemo.addEventListener('click', () => {
    resetLevel();
    demoQueue = [
      [0, -1], [1, 0], [0, 1],       // (2,3)->(2,2)->(3,2)->(3,3) pushes WIN to (3,4) & DEFEAT to (3,5)!
      [-1, 0], [-1, 0], [-1, 0],     // ->(0,3)
      [0, 1], [0, 1]                 // ->(0,5) jump into LAVA IS WIN!
    ];
    demoTimer = 0.25;
  });

  // Scripted Demo 2: Push STOP up off WALL IS STOP, then walk straight through wall to FLAG!
  btnDemoWall.addEventListener('click', () => {
    resetLevel();
    demoQueue = [
      [0, -1], [1, 0], [0, -1],      // (2,3)->(2,2)->(3,2)->(3,1) pushes STOP to (3,0)! WALL IS STOP broken!
      [1, 0], [1, 0], [1, 0],        // ->(6,1) walks straight through wall!
      [0, 1], [0, 1],                // ->(6,3)
      [1, 0], [1, 0], [1, 0]         // ->(9,3) touches FLAG IS WIN!
    ];
    demoTimer = 0.24;
  });

  btnReset.addEventListener('click', resetLevel);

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

  resetLevel();
  requestAnimationFrame(tick);
})();
