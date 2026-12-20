    /* =========================================================================
       DEMO 2: #224 HUNGARIAN ALGORITHM OPTIMAL ASSIGNMENT
       ========================================================================= */
    (() => {
      const canvas = document.getElementById('hungCanvas');
      const ctx = canvas.getContext('2d');
      const matrixTable = document.getElementById('hungMatrix');

      const TYPES = [
        { id: 'cook', label: '做菜', icon: '🍲', wIcon: '👨‍🍳', wName: '神厨' },
        { id: 'fire', label: '灭火', icon: '🔥', wIcon: '🚒', wName: '消防' },
        { id: 'fix',  label: '修塔', icon: '⚙️', wIcon: '🔧', wName: '机师' },
        { id: 'mine', label: '搬矿', icon: '💎', wIcon: '⛏️', wName: '矿工' },
        { id: 'mail', label: '急件', icon: '📦', wIcon: '🏃', wName: '跑腿' }
      ];

      let workers = [];
      let tasks = [];
      let mode = 'greedy'; // 'greedy' | 'opt' | 'manual'
      let useSkillPenalty = true;

      let manualAssign = [-1, -1, -1, -1, -1];
      let selectedWorkerIdx = -1;
      let hoverPair = null; // { w, t }

      let dragTarget = null; // { kind: 'w'|'t', idx }
      let animState = null; // { active, startTime, plan, costs, maxCost }

      function loadTrapPreset() {
        // Carefully crafted scenario where greedy "nearest first" fails catastrophically!
        workers = [
          { x: 185, y: 120, type: 'cook', icon: '👨‍🍳', name: '神厨' },
          { x: 125, y: 210, type: 'fire', icon: '🚒', name: '消防' },
          { x: 350, y: 195, type: 'fix',  icon: '🔧', name: '机师' },
          { x: 465, y: 315, type: 'mine', icon: '⛏️', name: '矿工' },
          { x: 245, y: 330, type: 'mail', icon: '🏃', name: '跑腿' }
        ];
        tasks = [
          { x: 560, y: 95,  type: 'cook', icon: '🍲', label: '做菜' },
          { x: 240, y: 118, type: 'fire', icon: '🔥', label: '灭火' },
          { x: 605, y: 235, type: 'fix',  icon: '⚙️', label: '修塔' },
          { x: 385, y: 195, type: 'mine', icon: '💎', label: '搬矿' },
          { x: 545, y: 355, type: 'mail', icon: '📦', label: '急件' }
        ];
        manualAssign = [-1, -1, -1, -1, -1];
        selectedWorkerIdx = -1;
        animState = null;
        recomputeAndRender();
      }

      function loadRandomPreset() {
        workers = TYPES.map((t, i) => ({
          x: 75 + Math.random() * 250,
          y: 65 + Math.random() * 290,
          type: t.id,
          icon: t.wIcon,
          name: t.wName
        }));
        tasks = TYPES.map((t, i) => ({
          x: 360 + Math.random() * 290,
          y: 65 + Math.random() * 290,
          type: t.id,
          icon: t.icon,
          label: t.label
        }));
        manualAssign = [-1, -1, -1, -1, -1];
        selectedWorkerIdx = -1;
        animState = null;
        recomputeAndRender();
      }

      function getCost(wi, ti) {
        const w = workers[wi];
        const t = tasks[ti];
        const dx = w.x - t.x;
        const dy = w.y - t.y;
        const distSec = Math.hypot(dx, dy) / 55; // ~1 to 12 seconds travel
        let workSec = 3.0;
        if (useSkillPenalty) {
          workSec = (w.type === t.type) ? 1.8 : 7.8; // Specialist vs amateur penalty!
        }
        return +(distSec + workSec).toFixed(1);
      }

      function buildCostMatrix() {
        const n = workers.length;
        const m = [];
        for (let i = 0; i < n; i++) {
          const row = [];
          for (let j = 0; j < n; j++) row.push(getCost(i, j));
          m.push(row);
        }
        return m;
      }

      // Naive Greedy: each worker in turn grabs nearest remaining task (distance-only or local min)
      function solveGreedy(costMatrix) {
        const n = costMatrix.length;
        const usedTask = new Array(n).fill(false);
        const assign = new Array(n).fill(-1);
        for (let i = 0; i < n; i++) {
          let bestJ = -1;
          let bestScore = Infinity;
          for (let j = 0; j < n; j++) {
            if (usedTask[j]) continue;
            // Classic game-dev bug: worker greedily grabs the nearest free task on map!
            const d = Math.hypot(workers[i].x - tasks[j].x, workers[i].y - tasks[j].y);
            if (d < bestScore) {
              bestScore = d;
              bestJ = j;
            }
          }
          assign[i] = bestJ;
          usedTask[bestJ] = true;
        }
        return assign;
      }

      // Exact O(n^3) Kuhn-Munkres (Hungarian) Algorithm
      function solveHungarian(costMatrix) {
        const n = costMatrix.length;
        const u = new Float64Array(n + 1);
        const v = new Float64Array(n + 1);
        const p = new Int32Array(n + 1);
        const way = new Int32Array(n + 1);

        for (let i = 1; i <= n; i++) {
          p[0] = i;
          let j0 = 0;
          const minv = new Float64Array(n + 1).fill(Infinity);
          const used = new Uint8Array(n + 1);
          do {
            used[j0] = 1;
            const i0 = p[j0];
            let delta = Infinity;
            let j1 = 0;
            for (let j = 1; j <= n; j++) {
              if (!used[j]) {
                const cur = costMatrix[i0 - 1][j - 1] - u[i0] - v[j];
                if (cur < minv[j]) {
                  minv[j] = cur;
                  way[j] = j0;
                }
                if (minv[j] < delta) {
                  delta = minv[j];
                  j1 = j;
                }
              }
            }
            for (let j = 0; j <= n; j++) {
              if (used[j]) {
                u[p[j]] += delta;
                v[j] -= delta;
              } else {
                minv[j] -= delta;
              }
            }
            j0 = j1;
          } while (p[j0] !== 0);

          do {
            const j1 = way[j0];
            p[j0] = p[j1];
            j0 = j1;
          } while (j0 !== 0);
        }

        const assign = new Array(n).fill(-1);
        for (let j = 1; j <= n; j++) {
          if (p[j] > 0) assign[p[j] - 1] = j - 1;
        }
        return assign;
      }

      function sumPlanCost(plan, costMatrix) {
        let total = 0;
        for (let i = 0; i < plan.length; i++) {
          if (plan[i] < 0) return null;
          total += costMatrix[i][plan[i]];
        }
        return +total.toFixed(1);
      }

      let cachedMatrix = [];
      let cachedGreedy = [];
      let cachedOpt = [];

      function getActivePlan() {
        if (mode === 'greedy') return cachedGreedy;
        if (mode === 'opt') return cachedOpt;
        return manualAssign;
      }

      function recomputeAndRender() {
        cachedMatrix = buildCostMatrix();
        cachedGreedy = solveGreedy(cachedMatrix);
        cachedOpt = solveHungarian(cachedMatrix);

        const greedyCost = sumPlanCost(cachedGreedy, cachedMatrix);
        const optCost = sumPlanCost(cachedOpt, cachedMatrix);
        const manualCost = sumPlanCost(manualAssign, cachedMatrix);

        const maxRef = Math.max(greedyCost, optCost, manualCost || 0, 1);

        document.getElementById('hung-cost-greedy').textContent = `${greedyCost.toFixed(1)} 秒`;
        document.getElementById('hung-bar-greedy').style.width = `${(greedyCost / maxRef) * 100}%`;
        document.getElementById('hung-cost-opt').textContent = `${optCost.toFixed(1)} 秒`;
        document.getElementById('hung-bar-opt').style.width = `${(optCost / maxRef) * 100}%`;

        const manualRow = document.getElementById('hung-manual-row');
        if (mode === 'manual') {
          manualRow.style.display = 'flex';
          if (manualCost !== null) {
            document.getElementById('hung-cost-manual').textContent = `${manualCost.toFixed(1)} 秒`;
            document.getElementById('hung-bar-manual').style.width = `${(manualCost / maxRef) * 100}%`;
          } else {
            const doneCount = manualAssign.filter((x) => x >= 0).length;
            document.getElementById('hung-cost-manual').textContent = `已连 ${doneCount} / 5`;
            document.getElementById('hung-bar-manual').style.width = `${(doneCount / 5) * 40}%`;
          }
        } else {
          manualRow.style.display = 'none';
        }

        const savePct = greedyCost > 0 ? ((greedyCost - optCost) / greedyCost) * 100 : 0;
        const banner = document.getElementById('hung-diff-banner');
        const saveEl = document.getElementById('hung-metric-save');
        const noteEl = document.getElementById('hung-metric-note');

        if (mode === 'manual' && manualCost !== null) {
          const gap = +(manualCost - optCost).toFixed(1);
          if (gap <= 0.05) {
            banner.className = 'metric-box good';
            saveEl.textContent = '🏆 你追平了数学最优解！';
            noteEl.textContent = `总耗时 ${manualCost.toFixed(1)} 秒，堪称人形匈牙利算法！`;
          } else {
            banner.className = 'metric-box';
            saveEl.textContent = `离最优解还差 +${gap.toFixed(1)} 秒`;
            noteEl.textContent = '点上方“🟢 匈牙利全局最优”看看算法怎么交换连线省时间的！';
          }
        } else {
          banner.className = 'metric-box ' + (savePct > 5 ? 'good' : '');
          saveEl.textContent = `全局最优比贪心省下 ${savePct.toFixed(1)}%（少花 ${(greedyCost - optCost).toFixed(1)} 秒）`;
          noteEl.textContent = mode === 'greedy'
            ? '👆 当前展示的是“贪心翻车方案”，点“🟢 匈牙利全局最优”看全员瞬间换位！'
            : '✨ 每条连线都经过全局让位权衡，点击“▶ 派小人出发干活”观看实跑对比！';
        }

        renderMatrixTable();
        drawHungCanvas();
      }

      function renderMatrixTable() {
        const plan = getActivePlan();
        let html = '<thead><tr><th>人 \\ 事</th>';
        for (let j = 0; j < tasks.length; j++) {
          html += `<th>${tasks[j].icon}${tasks[j].label}</th>`;
        }
        html += '</tr></thead><tbody>';

        for (let i = 0; i < workers.length; i++) {
          html += `<tr><th>${workers[i].icon}${workers[i].name}</th>`;
          for (let j = 0; j < tasks.length; j++) {
            const isChosen = plan[i] === j;
            const isMatch = useSkillPenalty && workers[i].type === tasks[j].type;
            let cls = isMatch ? 'cell-match ' : '';
            if (isChosen) {
              cls += mode === 'opt' ? 'cell-chosen-good' : (mode === 'greedy' ? 'cell-chosen-bad' : 'cell-chosen-manual');
            }
            html += `<td class="${cls}" data-wi="${i}" data-ti="${j}">${cachedMatrix[i][j].toFixed(1)}</td>`;
          }
          html += '</tr>';
        }
        html += '</tbody>';
        matrixTable.innerHTML = html;

        matrixTable.querySelectorAll('td').forEach((td) => {
          td.addEventListener('mouseenter', () => {
            hoverPair = { w: +td.dataset.wi, t: +td.dataset.ti };
            drawHungCanvas();
          });
          td.addEventListener('mouseleave', () => {
            hoverPair = null;
            drawHungCanvas();
          });
          td.addEventListener('click', () => {
            if (mode === 'manual') {
              const wi = +td.dataset.wi;
              const ti = +td.dataset.ti;
              // Clear task if used by someone else
              for (let k = 0; k < manualAssign.length; k++) {
                if (manualAssign[k] === ti) manualAssign[k] = -1;
              }
              manualAssign[wi] = ti;
              recomputeAndRender();
            }
          });
        });
      }

      function drawHungCanvas() {
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.clearRect(0, 0, cw, ch);

        // Subtle drafting grid background
        ctx.fillStyle = '#faf7f0';
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = '#ebe5d8';
        ctx.lineWidth = 1;
        for (let x = 40; x < cw; x += 40) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
        }
        for (let y = 40; y < ch; y += 40) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
        }

        const plan = getActivePlan();
        const lineColor = mode === 'opt' ? '#1b7f56' : (mode === 'greedy' ? '#c93b3b' : '#265b87');

        // Draw faint optimal ghost lines in greedy mode so user sees what COULD be better
        if (mode === 'greedy') {
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = 'rgba(27, 127, 86, 0.28)';
          ctx.lineWidth = 2;
          for (let i = 0; i < workers.length; i++) {
            const tj = cachedOpt[i];
            if (tj < 0 || cachedGreedy[i] === tj) continue;
            ctx.beginPath();
            ctx.moveTo(workers[i].x, workers[i].y);
            ctx.lineTo(tasks[tj].x, tasks[tj].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw hovered pair line
        if (hoverPair) {
          const w = workers[hoverPair.w];
          const t = tasks[hoverPair.t];
          ctx.save();
          ctx.strokeStyle = 'rgba(38, 91, 135, 0.5)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(w.x, w.y);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
          ctx.restore();
        }

        // Draw assignment lines
        for (let i = 0; i < workers.length; i++) {
          const tj = plan[i];
          if (tj < 0) continue;
          const w = workers[i];
          const t = tasks[tj];
          const cost = cachedMatrix[i][tj];
          const matched = w.type === t.type;

          ctx.save();
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = matched || !useSkillPenalty ? 3.2 : 3.2;
          if (useSkillPenalty && !matched) {
            ctx.setLineDash([8, 5]);
          }
          ctx.beginPath();
          ctx.moveTo(w.x, w.y);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
          ctx.restore();

          // Cost pill in middle of line
          const mx = (w.x + t.x) * 0.5;
          const my = (w.y + t.y) * 0.5;
          const label = `${cost.toFixed(1)}s` + (useSkillPenalty ? (matched ? ' ✓对口' : ' ✗外行') : '');
          ctx.font = 'bold 11.5px sans-serif';
          const tw = ctx.measureText(label).width + 14;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 1.5;
          roundRect(ctx, mx - tw / 2, my - 11, tw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = lineColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, mx, my + 0.5);
        }

        // Draw tasks (rounded square targets)
        for (let j = 0; j < tasks.length; j++) {
          const t = tasks[j];
          ctx.save();
          ctx.fillStyle = '#fff8ec';
          ctx.strokeStyle = '#d98a2b';
          ctx.lineWidth = 2.5;
          roundRect(ctx, t.x - 24, t.y - 24, 48, 48, 12);
          ctx.fill();
          ctx.stroke();

          ctx.font = '22px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.icon, t.x, t.y - 2);

          ctx.fillStyle = '#5a4322';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(t.label, t.x, t.y + 34);
          ctx.restore();
        }

        // Draw workers (circles, or animated positions!)
        const now = performance.now();
        let allDone = true;
        for (let i = 0; i < workers.length; i++) {
          const w = workers[i];
          let wx = w.x, wy = w.y;
          let progress = 0;

          if (animState && animState.active && animState.plan[i] >= 0) {
            const elapsedSec = (now - animState.startTime) / 1000 * 3.2; // 3.2x playback speed
            const totalC = animState.costs[i];
            const ratio = Math.min(1, elapsedSec / totalC);
            if (ratio < 1) allDone = false;
            const target = tasks[animState.plan[i]];
            // First 60% of cost is walking, last 40% is working at destination
            const moveT = Math.min(1, ratio / 0.6);
            wx = w.x + (target.x - w.x) * moveT;
            wy = w.y + (target.y - w.y) * moveT;
            progress = ratio;
          }

          ctx.save();
          const isSel = (mode === 'manual' && selectedWorkerIdx === i);
          ctx.fillStyle = isSel ? '#d9ecff' : '#ffffff';
          ctx.strokeStyle = isSel ? '#265b87' : '#2d3748';
          ctx.lineWidth = isSel ? 3.5 : 2.2;
          ctx.beginPath();
          ctx.arc(wx, wy, 23, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = '21px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(w.icon, wx, wy - 1);

          ctx.fillStyle = '#1e242b';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(w.name, wx, wy + 34);

          if (animState && animState.active) {
            // Draw progress bar above worker
            ctx.fillStyle = '#e3ddd1';
            ctx.fillRect(wx - 22, wy - 34, 44, 6);
            ctx.fillStyle = progress >= 1 ? '#1b7f56' : lineColor;
            ctx.fillRect(wx - 22, wy - 34, 44 * progress, 6);
            if (progress >= 1) {
              ctx.fillStyle = '#1b7f56';
              ctx.font = 'bold 11px sans-serif';
              ctx.fillText('✓ 完工', wx, wy - 40);
            }
          }
          ctx.restore();
        }

        // Top-left mode badge
        ctx.save();
        ctx.fillStyle = mode === 'opt' ? 'rgba(27, 127, 86, 0.9)' : (mode === 'greedy' ? 'rgba(201, 59, 59, 0.9)' : 'rgba(38, 91, 135, 0.9)');
        roundRect(ctx, 12, 12, 265, 28, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const badgeText = mode === 'opt'
          ? '🟢 匈牙利算法：全局总耗时最低'
          : (mode === 'greedy' ? '🔴 贪心抢单（淡绿虚线 = 最优解）' : '✋ 手动模式：先点小人，再点任务连线');
        ctx.fillText(badgeText, 22, 26);
        ctx.restore();

        if (animState && animState.active) {
          if (!allDone) {
            requestAnimationFrame(drawHungCanvas);
          } else {
            animState.active = false;
          }
        }
      }

      function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
      }

      function getCanvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * canvas.width,
          y: ((e.clientY - rect.top) / rect.height) * canvas.height
        };
      }

      function hitTest(pos) {
        for (let i = 0; i < workers.length; i++) {
          if (Math.hypot(pos.x - workers[i].x, pos.y - workers[i].y) <= 26) {
            return { kind: 'w', idx: i };
          }
        }
        for (let j = 0; j < tasks.length; j++) {
          if (Math.hypot(pos.x - tasks[j].x, pos.y - tasks[j].y) <= 26) {
            return { kind: 't', idx: j };
          }
        }
        return null;
      }

      let pointerDownPos = null;
      let didDrag = false;

      canvas.addEventListener('pointerdown', (e) => {
        const pos = getCanvasPos(e);
        const hit = hitTest(pos);
        pointerDownPos = pos;
        didDrag = false;
        if (hit) {
          dragTarget = hit;
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = 'grabbing';
          animState = null;
        }
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!dragTarget) return;
        const pos = getCanvasPos(e);
        if (Math.hypot(pos.x - pointerDownPos.x, pos.y - pointerDownPos.y) > 4) {
          didDrag = true;
        }
        const cx = Math.max(36, Math.min(canvas.width - 36, pos.x));
        const cy = Math.max(48, Math.min(canvas.height - 44, pos.y));
        if (dragTarget.kind === 'w') {
          workers[dragTarget.idx].x = cx;
          workers[dragTarget.idx].y = cy;
        } else {
          tasks[dragTarget.idx].x = cx;
          tasks[dragTarget.idx].y = cy;
        }
        recomputeAndRender();
      });

      canvas.addEventListener('pointerup', () => {
        if (dragTarget && !didDrag && mode === 'manual') {
          if (dragTarget.kind === 'w') {
            selectedWorkerIdx = dragTarget.idx;
            drawHungCanvas();
          } else if (dragTarget.kind === 't' && selectedWorkerIdx >= 0) {
            const ti = dragTarget.idx;
            for (let k = 0; k < manualAssign.length; k++) {
              if (manualAssign[k] === ti) manualAssign[k] = -1;
            }
            manualAssign[selectedWorkerIdx] = ti;
            selectedWorkerIdx = -1;
            recomputeAndRender();
          }
        }
        dragTarget = null;
        canvas.style.cursor = 'grab';
      });

      // Buttons
      const btnGreedy = document.getElementById('hung-mode-greedy');
      const btnOpt = document.getElementById('hung-mode-opt');
      const btnManual = document.getElementById('hung-mode-manual');

      function setHungMode(m) {
        mode = m;
        animState = null;
        selectedWorkerIdx = -1;
        btnGreedy.className = 'btn' + (m === 'greedy' ? ' active-bad' : '');
        btnOpt.className = 'btn' + (m === 'opt' ? ' active-good' : '');
        btnManual.className = 'btn' + (m === 'manual' ? ' active' : '');
        recomputeAndRender();
      }

      btnGreedy.addEventListener('click', () => setHungMode('greedy'));
      btnOpt.addEventListener('click', () => setHungMode('opt'));
      btnManual.addEventListener('click', () => setHungMode('manual'));

      document.getElementById('hung-preset-trap').addEventListener('click', loadTrapPreset);
      document.getElementById('hung-random').addEventListener('click', loadRandomPreset);
      document.getElementById('hung-opt-skill').addEventListener('change', (e) => {
        useSkillPenalty = e.target.checked;
        animState = null;
        recomputeAndRender();
      });

      document.getElementById('hung-run').addEventListener('click', () => {
        const plan = getActivePlan();
        if (plan.some((x) => x < 0)) {
          alert('手动模式下请先把 5 个小人都连上任务，或者切到“贪心/匈牙利”模式观看出发动画！');
          return;
        }
        const costs = plan.map((tj, i) => cachedMatrix[i][tj]);
        animState = {
          active: true,
          startTime: performance.now(),
          plan: plan.slice(),
          costs
        };
        requestAnimationFrame(drawHungCanvas);
      });

      loadTrapPreset();
    })();
