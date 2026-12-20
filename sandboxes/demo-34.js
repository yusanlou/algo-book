(() => {
  const $ = (id) => document.getElementById('v34-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 720, H = 420;

  const LOC = {
    start:  { x: 110, y: 215, label: '保安岗哨', icon: '🛡️' },
    key:    { x: 175, y: 92,  label: '办公室钥匙', icon: '🔑' },
    door:   { x: 430, y: 120, label: '军械库门锁', icon: '🚪' },
    gun:    { x: 585, y: 120, label: '散弹枪柜', icon: '🔫' },
    axe:    { x: 350, y: 335, label: '消防斧架', icon: '🪓' },
    target: { x: 605, y: 315, label: '入侵者', icon: '🥷' }
  };

  const sab = { noAmmo: false, doorLocked: false, noAxe: false };
  const guard = { x: LOC.start.x, y: LOC.start.y, stepIdx: 0, wait: 0, bubble: '准备就绪' };
  let plan = [];
  let sparkles = [];
  let isVisible = true, rafId = 0, animT = 0;

  // Real state-space A* GOAP planner!
  function buildActions() {
    return [
      { id: 'shoot',  name: '远程开火制服', loc: 'target', cost: 1, pre: { hasAmmo: true }, eff: { targetDown: true }, say: '💥 开火制服!' },
      { id: 'getGun', name: '进军械库拿散弹枪', loc: 'gun', cost: 2, pre: { doorOpen: true }, eff: { hasAmmo: true }, say: '🔫 拿到满弹散弹枪!' },
      { id: 'unlock', name: '用钥匙开军械门', loc: 'door', cost: 2, pre: { hasKey: true }, eff: { doorOpen: true }, say: '🔓 门开了!' },
      { id: 'getKey', name: '去办公室摸钥匙', loc: 'key', cost: 2, pre: {}, eff: { hasKey: true }, say: '🔑 拿到备用钥匙!' },
      { id: 'getAxe', name: '抄起墙边消防斧', loc: 'axe', cost: 4, pre: { axeExists: true }, eff: { hasAxe: true }, say: '🪓 抄起消防斧!' },
      { id: 'chop',   name: '近身冲锋劈砍', loc: 'target', cost: 4, pre: { hasAxe: true }, eff: { targetDown: true }, say: '⚔️ 近身制服!' },
      { id: 'fist',   name: '徒手硬冲肉搏', loc: 'target', cost: 12, pre: {}, eff: { targetDown: true }, say: '👊 没武器也硬上!' }
    ];
  }

  function stateKey(s) {
    return `${+!!s.hasAmmo}${+!!s.doorOpen}${+!!s.hasKey}${+!!s.axeExists}${+!!s.hasAxe}${+!!s.targetDown}`;
  }

  function planGOAP() {
    const startState = {
      hasAmmo: !sab.noAmmo,
      doorOpen: !sab.doorLocked,
      hasKey: false,
      axeExists: !sab.noAxe,
      hasAxe: false,
      targetDown: false
    };
    const actions = buildActions();
    const open = [{ state: startState, g: 0, path: [] }];
    const bestG = new Map([[stateKey(startState), 0]]);

    while (open.length) {
      open.sort((a, b) => a.g - b.g);
      const cur = open.shift();
      if (cur.state.targetDown) return cur;
      for (const act of actions) {
        let ok = true;
        for (const [k, v] of Object.entries(act.pre)) {
          if (!!cur.state[k] !== v) { ok = false; break; }
        }
        if (!ok) continue;
        const nextState = { ...cur.state, ...act.eff };
        const nk = stateKey(nextState);
        const ng = cur.g + act.cost;
        if (ng < (bestG.get(nk) ?? Infinity)) {
          bestG.set(nk, ng);
          open.push({ state: nextState, g: ng, path: [...cur.path, act] });
        }
      }
    }
    return { g: 0, path: [] };
  }

  function replan(resetPos = false) {
    const res = planGOAP();
    plan = res.path;
    if (resetPos) { guard.x = LOC.start.x; guard.y = LOC.start.y; }
    guard.stepIdx = 0;
    guard.wait = 0.25;
    guard.bubble = plan.length ? `新计划: ${plan[0].name}` : '无路可走';
    $('metric-steps').textContent = `${plan.length} 步`;
    $('metric-cost').textContent = `总战术代价：${res.g}`;
    $('box-plan').className = 'metric-box ' + (plan.length <= 2 ? 'good' : (plan.length >= 4 ? 'bad' : ''));
    renderPlanList();
  }

  function renderPlanList() {
    const el = $('plan-list');
    el.innerHTML = plan.map((act, i) => {
      const active = i === guard.stepIdx;
      const done = i < guard.stepIdx;
      const bg = active ? '#e7f6ef' : (done ? '#f3efe6' : '#ffffff');
      const bd = active ? '#1b7f56' : '#e3ddd1';
      const mark = done ? '✅' : (active ? '▶' : `${i + 1}.`);
      return `<div style="padding:7px 10px;border-radius:8px;border:1.5px solid ${bd};background:${bg};display:flex;justify-content:space-between;align-items:center;">
        <span><strong>${mark}</strong> ${act.name}</span>
        <span style="font-size:11.5px;color:#5a6470;">代价 ${act.cost}</span>
      </div>`;
    }).join('');
    $('metric-act').textContent = plan[guard.stepIdx] ? plan[guard.stepIdx].name : '✅ 任务完成！';
  }

  function burst(x, y, col) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.4 + Math.random() * 2.8;
      sparkles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, col });
    }
  }

  function step() {
    animT += 0.04;
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.x += s.vx; s.y += s.vy; s.life -= 0.04;
      if (s.life <= 0) sparkles.splice(i, 1);
    }
    if (!plan.length) return;
    if (guard.stepIdx >= plan.length) {
      guard.wait -= 0.016;
      if (guard.wait <= 0) {
        guard.x = LOC.start.x; guard.y = LOC.start.y;
        guard.stepIdx = 0;
        renderPlanList();
      }
      return;
    }
    if (guard.wait > 0) { guard.wait -= 0.016; return; }

    const curAct = plan[guard.stepIdx];
    const dest = LOC[curAct.loc];
    const dx = dest.x - guard.x, dy = dest.y - guard.y;
    const d = Math.hypot(dx, dy);
    const stopDist = curAct.id === 'shoot' ? 140 : 20;
    if (d > stopDist) {
      guard.x += (dx / d) * 3.1;
      guard.y += (dy / d) * 3.1;
      guard.bubble = curAct.name + '...';
    } else {
      guard.bubble = curAct.say;
      burst(dest.x, dest.y, curAct.id === 'shoot' ? '#facc15' : '#4ade80');
      guard.stepIdx++;
      guard.wait = guard.stepIdx >= plan.length ? 1.5 : 0.45;
      renderPlanList();
    }
  }

  function draw() {
    ctx.fillStyle = '#131821'; ctx.fillRect(0, 0, W, H);

    // Architectural room floorplan
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
    ctx.fillStyle = '#1a2230';
    ctx.fillRect(42, 42, 260, 120); ctx.strokeRect(42, 42, 260, 120); // Office
    ctx.fillRect(430, 42, 240, 155); ctx.strokeRect(430, 42, 240, 155); // Armory
    ctx.fillRect(42, 255, 628, 125); ctx.strokeRect(42, 255, 628, 125); // Main hall

    // Room labels
    ctx.fillStyle = '#64748b'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('🏢 办公室', 54, 60);
    ctx.fillText('🔒 军械库', 444, 60);
    ctx.fillText('🏛️ 主展厅', 54, 275);

    // Laser door on Armory if locked
    ctx.strokeStyle = sab.doorLocked ? '#ef4444' : '#34d399';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(430, 95); ctx.lineTo(430, 150); ctx.stroke();

    // Planned GOAP dashed gold trajectory!
    if (plan.length) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -animT * 24;
      ctx.beginPath();
      ctx.moveTo(guard.x, guard.y);
      for (let i = guard.stepIdx; i < plan.length; i++) {
        const pt = LOC[plan[i].loc];
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw interactive locations
    const drawNode = (loc, disabled) => {
      ctx.save();
      ctx.globalAlpha = disabled ? 0.28 : 1;
      ctx.beginPath(); ctx.arc(loc.x, loc.y, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.strokeStyle = disabled ? '#ef4444' : '#64748b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(loc.icon, loc.x, loc.y);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 11px sans-serif';
      ctx.fillText(loc.label + (disabled ? '(被藏!)' : ''), loc.x, loc.y + 30);
      ctx.restore();
    };
    drawNode(LOC.key, false);
    drawNode(LOC.gun, false);
    drawNode(LOC.axe, sab.noAxe);
    drawNode(LOC.target, false);

    // Guard character
    ctx.beginPath(); ctx.arc(guard.x, guard.y, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#265b87'; ctx.fill();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('👮', guard.x, guard.y);

    // Speech bubble
    ctx.font = 'bold 11.5px sans-serif';
    const bw = ctx.measureText(guard.bubble).width + 18;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.roundRect(guard.x - bw / 2, guard.y - 46, bw, 22, 11); ctx.fill();
    ctx.fillStyle = '#1e242b';
    ctx.fillText(guard.bubble, guard.x, guard.y - 35);

    // Sparkles
    for (const s of sparkles) {
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    step(); draw();
    if (isVisible) rafId = requestAnimationFrame(loop);
    else rafId = 0;
  }
  function ensureLoop() { if (isVisible && !rafId) rafId = requestAnimationFrame(loop); }

  function syncSabButtons() {
    $('sab-ammo').className = 'btn' + (sab.noAmmo ? ' active-bad' : '');
    $('sab-lock').className = 'btn' + (sab.doorLocked ? ' active-bad' : '');
    $('sab-axe').className = 'btn' + (sab.noAxe ? ' active-bad' : '');
  }

  $('sab-ammo').onclick = () => { sab.noAmmo = !sab.noAmmo; syncSabButtons(); replan(false); };
  $('sab-lock').onclick = () => { sab.doorLocked = !sab.doorLocked; syncSabButtons(); replan(false); };
  $('sab-axe').onclick = () => { sab.noAxe = !sab.noAxe; syncSabButtons(); replan(false); };
  $('reset').onclick = () => { sab.noAmmo = false; sab.doorLocked = false; sab.noAxe = false; syncSabButtons(); replan(true); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { isVisible = es[0].isIntersecting; if (isVisible) ensureLoop(); }, { threshold: 0.05 }).observe(canvas);
  }
  syncSabButtons(); replan(true); ensureLoop();
})();
