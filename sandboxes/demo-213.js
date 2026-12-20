    /* =========================================================================
       DEMO 1: #213 SLEEPING ISLANDS & DIRTY CHUNKS (FALLING SAND ENGINE)
       ========================================================================= */
    (() => {
      const W = 240;
      const H = 144;
      const SCALE = 3;
      const EMPTY = 0, SAND = 1, WATER = 2, STONE = 3;

      const canvas = document.getElementById('sandCanvas');
      const ctx = canvas.getContext('2d');
      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const offCtx = off.getContext('2d');
      const imgData = offCtx.createImageData(W, H);
      const pixels32 = new Uint32Array(imgData.data.buffer);

      const sparkCanvas = document.getElementById('sandSpark');
      const sparkCtx = sparkCanvas.getContext('2d');

      const grid = new Uint8Array(W * H);
      const colorVar = new Uint8Array(W * H);
      const updated = new Uint8Array(W * H);
      let frameStamp = 1;

      let chunkSize = 24;
      let cols = W / chunkSize;
      let rows = H / chunkSize;
      let chunks = [];

      let mode = 'dirty'; // 'dirty' | 'brute'
      let brush = 'sand'; // 'sand' | 'water' | 'stone' | 'erase'
      let showDebug = true;
      let heavyStress = false;
      let bugNoWake = false;

      let isDrawing = false;
      let mouseGX = 0, mouseGY = 0;
      let particleCount = 0;

      const historyScanned = new Array(90).fill(0);
      const historyMode = new Array(90).fill('dirty');
      let lastFpsTime = performance.now();
      let frameCounter = 0;
      let displayedFps = 60;
      let smoothedMs = 0.2;

      function abgr(r, g, b) {
        return (255 << 24) | (b << 16) | (g << 8) | r;
      }

      const BG_COL = abgr(22, 26, 32);
      const SAND_PAL = [
        abgr(236, 194, 98),
        abgr(226, 179, 82),
        abgr(244, 206, 114),
        abgr(214, 166, 72)
      ];
      const WATER_PAL = [
        abgr(62, 158, 232),
        abgr(52, 146, 222),
        abgr(78, 172, 242),
        abgr(46, 134, 210)
      ];
      const STONE_PAL = [
        abgr(126, 132, 142),
        abgr(112, 118, 128),
        abgr(140, 146, 156),
        abgr(100, 106, 116)
      ];

      function initChunks(cs) {
        chunkSize = cs;
        cols = W / cs;
        rows = H / cs;
        chunks = [];
        for (let cy = 0; cy < rows; cy++) {
          for (let cx = 0; cx < cols; cx++) {
            chunks.push({
              cx, cy,
              x0: cx * cs,
              y0: cy * cs,
              x1: (cx + 1) * cs - 1,
              y1: (cy + 1) * cs - 1,
              active: false,
              minX: 9999, maxX: -1, minY: 9999, maxY: -1,
              nActive: false,
              nMinX: 9999, nMaxX: -1, nMinY: 9999, nMaxY: -1
            });
          }
        }
        wakeAll();
      }

      function wakePoint(x, y) {
        if (x < 0 || x >= W || y < 0 || y >= H) return;
        const cx = (x / chunkSize) | 0;
        const cy = (y / chunkSize) | 0;
        const ch = chunks[cy * cols + cx];
        ch.nActive = true;
        if (x < ch.nMinX) ch.nMinX = x;
        if (x > ch.nMaxX) ch.nMaxX = x;
        if (y < ch.nMinY) ch.nMinY = y;
        if (y > ch.nMaxY) ch.nMaxY = y;
      }

      function wakeAround(x, y, pad = 2) {
        const x0 = Math.max(0, x - pad);
        const x1 = Math.min(W - 1, x + pad);
        const y0 = Math.max(0, y - pad);
        const y1 = Math.min(H - 1, y + pad);
        const cx0 = (x0 / chunkSize) | 0;
        const cx1 = (x1 / chunkSize) | 0;
        const cy0 = (y0 / chunkSize) | 0;
        const cy1 = (y1 / chunkSize) | 0;
        for (let cy = cy0; cy <= cy1; cy++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            const ch = chunks[cy * cols + cx];
            const lx0 = Math.max(x0, ch.x0);
            const lx1 = Math.min(x1, ch.x1);
            const ly0 = Math.max(y0, ch.y0);
            const ly1 = Math.min(y1, ch.y1);
            ch.nActive = true;
            if (lx0 < ch.nMinX) ch.nMinX = lx0;
            if (lx1 > ch.nMaxX) ch.nMaxX = lx1;
            if (ly0 < ch.nMinY) ch.nMinY = ly0;
            if (ly1 > ch.nMaxY) ch.nMaxY = ly1;
          }
        }
      }

      function wakeAll() {
        for (let i = 0; i < chunks.length; i++) {
          const ch = chunks[i];
          ch.nActive = true;
          ch.nMinX = ch.x0;
          ch.nMaxX = ch.x1;
          ch.nMinY = ch.y0;
          ch.nMaxY = ch.y1;
        }
      }

      function setCell(x, y, type, skipWake = false) {
        if (x < 0 || x >= W || y < 0 || y >= H) return;
        const idx = y * W + x;
        const prev = grid[idx];
        if (prev === SAND || prev === WATER) particleCount--;
        if (type === SAND || type === WATER) particleCount++;
        grid[idx] = type;
        colorVar[idx] = (Math.random() * 4) | 0;
        if (type === EMPTY) pixels32[idx] = BG_COL;
        else if (type === SAND) pixels32[idx] = SAND_PAL[colorVar[idx]];
        else if (type === WATER) pixels32[idx] = WATER_PAL[colorVar[idx]];
        else pixels32[idx] = STONE_PAL[colorVar[idx]];
        if (!skipWake) wakeAround(x, y, 2);
      }

      function swapCells(idxA, idxB) {
        const t = grid[idxA]; grid[idxA] = grid[idxB]; grid[idxB] = t;
        const c = colorVar[idxA]; colorVar[idxA] = colorVar[idxB]; colorVar[idxB] = c;
        const p = pixels32[idxA]; pixels32[idxA] = pixels32[idxB]; pixels32[idxB] = p;
        updated[idxA] = frameStamp;
        updated[idxB] = frameStamp;
      }

      function clearGrid() {
        grid.fill(EMPTY);
        pixels32.fill(BG_COL);
        particleCount = 0;
        for (const ch of chunks) {
          ch.active = false;
          ch.nActive = false;
        }
      }

      function loadPilePreset() {
        clearGrid();
        // Stone floor platform with a gap
        for (let x = 28; x < 212; x++) {
          for (let y = 122; y < 127; y++) {
            setCell(x, y, STONE);
          }
        }
        // Small stone divider
        for (let y = 96; y < 122; y++) {
          setCell(118, y, STONE);
          setCell(119, y, STONE);
        }
        // Dump a big sand mountain
        for (let y = 26; y < 95; y++) {
          const half = Math.floor((y - 22) * 0.72);
          for (let x = 120 - half; x <= 120 + half; x++) {
            if (Math.random() < 0.78) setCell(x, y, SAND);
          }
        }
      }

      function loadDamPreset() {
        clearGrid();
        // Basin on left
        for (let x = 16; x < 105; x++) {
          for (let y = 104; y < 110; y++) setCell(x, y, STONE);
        }
        for (let y = 36; y < 110; y++) {
          for (let x = 16; x < 22; x++) setCell(x, y, STONE);
          for (let x = 99; x < 105; x++) setCell(x, y, STONE);
        }
        // Right slope
        for (let i = 0; i < 85; i++) {
          const x = 115 + i;
          const y = Math.min(138, 108 + Math.floor(i * 0.35));
          for (let t = 0; t < 4; t++) setCell(x, y + t, STONE);
        }
        // Fill left basin with water
        for (let y = 44; y < 103; y++) {
          for (let x = 23; x < 98; x++) {
            if (Math.random() < 0.9) setCell(x, y, WATER);
          }
        }
        // Sand pile on right
        for (let y = 60; y < 102; y++) {
          for (let x = 148; x < 186; x++) {
            if (Math.random() < 0.7) setCell(x, y, SAND);
          }
        }
      }

      function applyBrush() {
        if (!isDrawing) return;
        const rad = brush === 'erase' ? 8 : (brush === 'stone' ? 4 : 6);
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (dx * dx + dy * dy > rad * rad) continue;
            const x = mouseGX + dx;
            const y = mouseGY + dy;
            if (x < 0 || x >= W || y < 0 || y >= H) continue;
            if (brush === 'erase') {
              // Intentional bug demonstration: erase without waking neighbors above!
              setCell(x, y, EMPTY, bugNoWake);
            } else if (brush === 'stone') {
              setCell(x, y, STONE);
            } else if (brush === 'sand') {
              if (grid[y * W + x] === EMPTY && Math.random() < 0.45) setCell(x, y, SAND);
            } else if (brush === 'water') {
              if (grid[y * W + x] === EMPTY && Math.random() < 0.65) setCell(x, y, WATER);
            }
          }
        }
      }

      // Optional realistic stress work (simulates complex thermal/chemical rules per scanned cell)
      function simulateHeavyCellCost(x, y, type) {
        let acc = (x * 31 + y * 17 + type) | 0;
        for (let k = 0; k < 28; k++) {
          acc = Math.imul(acc ^ (acc >>> 5), 2654435761) + k;
        }
        return acc;
      }

      function stepCell(x, y) {
        const idx = y * W + x;
        const type = grid[idx];
        if (type === EMPTY || type === STONE || updated[idx] === frameStamp) return false;

        if (type === SAND) {
          if (y + 1 < H) {
            const below = idx + W;
            const belowType = grid[below];
            if (belowType === EMPTY || belowType === WATER) {
              swapCells(idx, below);
              wakeAround(x, y, 2);
              wakeAround(x, y + 1, 2);
              return true;
            }
            const dir = Math.random() < 0.5 ? -1 : 1;
            for (let t = 0; t < 2; t++) {
              const nx = x + (t === 0 ? dir : -dir);
              if (nx >= 0 && nx < W) {
                const diag = below + (nx - x);
                const dt = grid[diag];
                if (dt === EMPTY || dt === WATER) {
                  swapCells(idx, diag);
                  wakeAround(x, y, 2);
                  wakeAround(nx, y + 1, 2);
                  return true;
                }
              }
            }
          }
          return false;
        }

        if (type === WATER) {
          if (y + 1 < H) {
            const below = idx + W;
            if (grid[below] === EMPTY) {
              swapCells(idx, below);
              wakeAround(x, y, 2);
              wakeAround(x, y + 1, 2);
              return true;
            }
            const dir = Math.random() < 0.5 ? -1 : 1;
            for (let t = 0; t < 2; t++) {
              const nx = x + (t === 0 ? dir : -dir);
              if (nx >= 0 && nx < W && grid[below + (nx - x)] === EMPTY) {
                swapCells(idx, below + (nx - x));
                wakeAround(x, y, 2);
                wakeAround(nx, y + 1, 2);
                return true;
              }
            }
          }
          // Spread horizontally
          const dir = Math.random() < 0.5 ? -1 : 1;
          for (let step = 1; step <= 3; step++) {
            const nx = x + dir * step;
            if (nx < 0 || nx >= W) break;
            if (grid[y * W + nx] === EMPTY) {
              swapCells(idx, y * W + nx);
              wakeAround(x, y, 2);
              wakeAround(nx, y, 2);
              return true;
            } else if (grid[y * W + nx] !== WATER) {
              break;
            }
          }
          for (let step = 1; step <= 2; step++) {
            const nx = x - dir * step;
            if (nx < 0 || nx >= W) break;
            if (grid[y * W + nx] === EMPTY) {
              swapCells(idx, y * W + nx);
              wakeAround(x, y, 2);
              wakeAround(nx, y, 2);
              return true;
            } else if (grid[y * W + nx] !== WATER) {
              break;
            }
          }
        }
        return false;
      }

      let dummySink = 0;

      function tickSand() {
        applyBrush();

        frameStamp = (frameStamp + 1) & 255;
        if (frameStamp === 0) {
          updated.fill(0);
          frameStamp = 1;
        }

        // Swap chunk dirty buffers
        for (let i = 0; i < chunks.length; i++) {
          const ch = chunks[i];
          ch.active = ch.nActive;
          ch.minX = ch.nMinX;
          ch.maxX = ch.nMaxX;
          ch.minY = ch.nMinY;
          ch.maxY = ch.nMaxY;
          ch.nActive = false;
          ch.nMinX = 9999; ch.nMaxX = -1;
          ch.nMinY = 9999; ch.nMaxY = -1;
        }

        const t0 = performance.now();
        let scanned = 0;
        let activeChunks = 0;

        if (mode === 'brute') {
          activeChunks = chunks.length;
          for (let y = H - 1; y >= 0; y--) {
            const ltr = (y & 1) === 0;
            if (ltr) {
              for (let x = 0; x < W; x++) {
                scanned++;
                if (heavyStress) dummySink ^= simulateHeavyCellCost(x, y, grid[y * W + x]);
                stepCell(x, y);
              }
            } else {
              for (let x = W - 1; x >= 0; x--) {
                scanned++;
                if (heavyStress) dummySink ^= simulateHeavyCellCost(x, y, grid[y * W + x]);
                stepCell(x, y);
              }
            }
          }
        } else {
          // Process chunks bottom-to-top so falling sand settles cleanly across boundaries
          for (let cy = rows - 1; cy >= 0; cy--) {
            const leftToRightChunk = ((cy + frameStamp) & 1) === 0;
            for (let cxi = 0; cxi < cols; cxi++) {
              const cx = leftToRightChunk ? cxi : (cols - 1 - cxi);
              const ch = chunks[cy * cols + cx];
              if (!ch.active) continue;
              activeChunks++;
              for (let y = ch.maxY; y >= ch.minY; y--) {
                const ltr = (y & 1) === 0;
                if (ltr) {
                  for (let x = ch.minX; x <= ch.maxX; x++) {
                    scanned++;
                    if (heavyStress) dummySink ^= simulateHeavyCellCost(x, y, grid[y * W + x]);
                    stepCell(x, y);
                  }
                } else {
                  for (let x = ch.maxX; x >= ch.minX; x--) {
                    scanned++;
                    if (heavyStress) dummySink ^= simulateHeavyCellCost(x, y, grid[y * W + x]);
                    stepCell(x, y);
                  }
                }
              }
            }
          }
        }

        const dtMs = performance.now() - t0;
        smoothedMs = smoothedMs * 0.82 + dtMs * 0.18;

        // Render pixels
        offCtx.putImageData(imgData, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, W * SCALE, H * SCALE);

        // Render debug overlay (chunks + dirty rects)
        if (showDebug) {
          ctx.save();
          for (let i = 0; i < chunks.length; i++) {
            const ch = chunks[i];
            const rx = ch.x0 * SCALE;
            const ry = ch.y0 * SCALE;
            const rw = chunkSize * SCALE;
            const rh = chunkSize * SCALE;

            if (mode === 'dirty') {
              if (!ch.active) {
                ctx.fillStyle = 'rgba(10, 14, 22, 0.42)';
                ctx.fillRect(rx, ry, rw, rh);
              }
              ctx.strokeStyle = ch.active ? 'rgba(90, 220, 155, 0.38)' : 'rgba(255, 255, 255, 0.09)';
              ctx.lineWidth = 1;
              ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

              if (ch.active && ch.maxX >= ch.minX) {
                ctx.strokeStyle = '#ff5c5c';
                ctx.lineWidth = 2;
                ctx.strokeRect(
                  ch.minX * SCALE + 1,
                  ch.minY * SCALE + 1,
                  (ch.maxX - ch.minX + 1) * SCALE - 2,
                  (ch.maxY - ch.minY + 1) * SCALE - 2
                );
              }
            } else {
              // Brute force scans the ENTIRE screen every frame
              ctx.strokeStyle = 'rgba(255, 92, 92, 0.45)';
              ctx.lineWidth = 1;
              ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
            }
          }
          if (mode === 'brute') {
            ctx.strokeStyle = '#ff4c4c';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, W * SCALE - 4, H * SCALE - 4);
            ctx.fillStyle = 'rgba(201, 59, 59, 0.88)';
            ctx.fillRect(10, 10, 260, 26);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText('⚠️ 全图暴力扫描中：每帧硬扫 34,560 像素', 18, 27);
          } else {
            ctx.fillStyle = 'rgba(27, 127, 86, 0.88)';
            ctx.fillRect(10, 10, 250, 26);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText('🟢 红框 = 本帧算力范围 · 暗格 = 休眠跳过', 18, 27);
          }
          ctx.restore();
        }

        // Update metrics & sparkline
        frameCounter++;
        const now = performance.now();
        if (now - lastFpsTime >= 350) {
          displayedFps = Math.round((frameCounter * 1000) / (now - lastFpsTime));
          frameCounter = 0;
          lastFpsTime = now;
        }

        historyScanned.push(scanned);
        historyScanned.shift();
        historyMode.push(mode);
        historyMode.shift();

        const totalCells = W * H;
        const savedPct = Math.max(0, (1 - scanned / totalCells) * 100);

        document.getElementById('sand-metric-scanned').textContent = scanned.toLocaleString();
        document.getElementById('sand-metric-saved').textContent =
          mode === 'brute' ? '未优化：0% 节省' : `节省 ${savedPct.toFixed(1)}% 算力`;
        document.getElementById('sand-box-scanned').className =
          'metric-box ' + (mode === 'brute' ? 'bad' : 'good');

        document.getElementById('sand-metric-fps').textContent = `${Math.min(120, displayedFps)} FPS`;
        document.getElementById('sand-metric-ms').textContent = `${smoothedMs.toFixed(2)} ms / 帧`;
        document.getElementById('sand-box-fps').className =
          'metric-box ' + (displayedFps < 40 ? 'bad' : (displayedFps >= 55 ? 'good' : ''));

        document.getElementById('sand-metric-chunks').textContent = `${activeChunks} / ${chunks.length}`;
        document.getElementById('sand-metric-particles').textContent = particleCount.toLocaleString();

        drawSparkline();
        if (isVisible) rafId = requestAnimationFrame(tickSand);
        else rafId = 0;
      }

      function drawSparkline() {
        const sw = sparkCanvas.width;
        const sh = sparkCanvas.height;
        sparkCtx.clearRect(0, 0, sw, sh);
        const totalCells = W * H;
        const barW = sw / historyScanned.length;
        for (let i = 0; i < historyScanned.length; i++) {
          const ratio = historyScanned[i] / totalCells;
          const bh = Math.max(2, ratio * (sh - 4));
          sparkCtx.fillStyle = historyMode[i] === 'brute' ? '#e55353' : '#3ec78e';
          sparkCtx.fillRect(i * barW, sh - bh, Math.max(1.5, barW - 0.8), bh);
        }
      }

      // Pointer handling
      function updatePointer(e) {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        mouseGX = Math.floor(((clientX - rect.left) / rect.width) * W);
        mouseGY = Math.floor(((clientY - rect.top) / rect.height) * H);
      }

      canvas.addEventListener('pointerdown', (e) => {
        isDrawing = true;
        canvas.setPointerCapture(e.pointerId);
        updatePointer(e);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (isDrawing) updatePointer(e);
      });
      canvas.addEventListener('pointerup', () => { isDrawing = false; });
      canvas.addEventListener('pointercancel', () => { isDrawing = false; });

      // Controls
      const btnBrute = document.getElementById('sand-mode-brute');
      const btnDirty = document.getElementById('sand-mode-dirty');
      const sparkLegend = document.getElementById('sand-spark-legend');

      function setMode(m) {
        mode = m;
        btnBrute.className = 'btn' + (m === 'brute' ? ' active-bad' : '');
        btnDirty.className = 'btn' + (m === 'dirty' ? ' active-good' : '');
        sparkLegend.textContent = m === 'brute' ? '● 暴力全图扫描' : '● 脏矩形休眠模式';
        sparkLegend.style.color = m === 'brute' ? '#f07171' : '#53d69c';
        if (m === 'dirty') wakeAll();
      }
      btnBrute.addEventListener('click', () => setMode('brute'));
      btnDirty.addEventListener('click', () => setMode('dirty'));

      document.querySelectorAll('[data-brush]').forEach((b) => {
        b.addEventListener('click', () => {
          document.querySelectorAll('[data-brush]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          brush = b.dataset.brush;
        });
      });

      document.querySelectorAll('[data-chunk]').forEach((b) => {
        b.addEventListener('click', () => {
          document.querySelectorAll('[data-chunk]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          initChunks(parseInt(b.dataset.chunk, 10));
        });
      });

      document.getElementById('sand-preset-pile').addEventListener('click', loadPilePreset);
      document.getElementById('sand-preset-dam').addEventListener('click', loadDamPreset);
      document.getElementById('sand-clear').addEventListener('click', clearGrid);
      document.getElementById('sand-opt-debug').addEventListener('change', (e) => { showDebug = e.target.checked; });
      document.getElementById('sand-opt-heavy').addEventListener('change', (e) => { heavyStress = e.target.checked; });
      document.getElementById('sand-opt-bug').addEventListener('change', (e) => { bugNoWake = e.target.checked; });

      let isVisible = true;
      let rafId = 0;
      function ensureLoop() {
        if (isVisible && !rafId) {
          lastFpsTime = performance.now();
          frameCounter = 0;
          rafId = requestAnimationFrame(tickSand);
        }
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          isVisible = entries[0].isIntersecting;
          if (isVisible) ensureLoop();
        }, { threshold: 0.05 }).observe(canvas);
      }

      initChunks(24);
      loadPilePreset();
      ensureLoop();
    })();
