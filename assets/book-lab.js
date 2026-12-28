// 共用画笔和控件。各节的规则只在读者第一次展开时加载。
(() => {
  'use strict';
  const W = 640,
    H = 400,
    tau = Math.PI * 2;
  const { sin, cos, PI, abs, sqrt, hypot, min, max, floor, ceil, round, pow, atan2, exp } = Math;
  const green = '#5ce8ba',
    red = '#ff7889',
    blue = '#69c8ff',
    gold = '#ffce71',
    purple = '#bc9bff',
    white = '#f2f7ff',
    muted = '#a7bbd2',
    dark = '#102036';
  const colors = [green, gold, blue, red, purple, '#ffad77', '#93e0f0', '#e1ee91'];
  const mod = (x, m) => ((x % m) + m) % m,
    clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
    mix = (a, b, t) => a + (b - a) * t;
  const seq = (n, fn = (i) => i) => Array.from({ length: n }, (_, i) => fn(i)),
    sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
  const nearest = (pts, x, y, r = Infinity) => {
    let j = -1;
    pts.forEach((p, i) => {
      const d = dist(p, [x, y]);
      if (d <= r) {
        j = i;
        r = d;
      }
    });
    return j;
  };
  const put = (node, value) => {
    if (node.textContent !== String(value)) node.textContent = value;
  };
  window.BookLab = (id, setup) => {
    const root = document.getElementById('demo-' + id);
    if (!root || root.dataset.ready) return;
    const $ = (s) => root.querySelector(s),
      card = $('.sandbox-card'),
      canvas = $('canvas'),
      ctx = canvas.getContext('2d');
    const actions = $('.lab-actions'),
      clock = $('.lab-time'),
      controls = $('.control-section'),
      state = $('.lab-state');
    const boxes = [...root.querySelectorAll('.metric-box')].map((b) => [...b.children]);
    const dpr = min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#11233b');
    bg.addColorStop(1, '#091728');
    function ink(fill, edge, width = 1.5) {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
    function rect(x, y, w, h, fill, r = 0, edge, width) {
      ctx.beginPath();
      if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
      ink(fill, edge, width);
    }
    function disk(x, y, r, fill, edge, width) {
      ctx.beginPath();
      ctx.arc(x, y, max(0, r), 0, tau);
      ink(fill, edge, width);
    }
    function poly(pts, fill, edge, width) {
      if (!pts.length) return;
      ctx.beginPath();
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.closePath();
      ink(fill, edge, width);
    }
    function path(pts, c = white, w = 2, dash = []) {
      if (!pts.length) return;
      ctx.beginPath();
      ctx.setLineDash(dash);
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ink(null, c, w);
      ctx.setLineDash([]);
    }
    const line = (x, y, u, v, ...a) =>
      path(
        [
          [x, y],
          [u, v],
        ],
        ...a
      );
    function arrow(x, y, u, v, c = blue, w = 3) {
      const a = atan2(v - y, u - x),
        k = min(11, hypot(v - y, u - x) * 0.42);
      line(x, y, u, v, c, w);
      poly(
        [
          [u, v],
          [u - k * cos(a - 0.48), v - k * sin(a - 0.48)],
          [u - k * cos(a + 0.48), v - k * sin(a + 0.48)],
        ],
        c
      );
    }
    function txt(t, x, y, c = white, size = 18, align = 'center', limit = 610) {
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;
      ctx.fillStyle = c;
      ctx.font = '600 ' + size + 'px system-ui,"PingFang SC","Microsoft Yahei",sans-serif';
      ctx.fillText(String(t), x, y, limit);
    }
    function head(a, b = '') {
      rect(0, 0, W, 48, '#091524cf');
      line(0, 47, W, 47, '#32475c', 1);
      txt(a, 20, 24, white, 19, 'left', b ? 316 : 600);
      txt(b, 620, 24, muted, 17, 'right', 268);
    }
    function pill(t, x, y, c = blue, w = 110) {
      rect(x - w / 2, y - 17, w, 34, '#10243bea', 9, c, 1.3);
      txt(t, x, y, c, 17, 'center', w - 10);
    }
    function bar(x, y, w, h, t, c = green, base = '#2f4359') {
      rect(x, y, w, h, base, h / 2);
      if (t > 0) rect(x, y, w * clamp(t), h, c, h / 2);
    }
    function grid(x = 0, y = 48, w = W, h = H - 48, s = 32, c = '#294058') {
      for (let a = x; a <= x + w + 0.1; a += s) line(a, y, a, y + h, c, 1);
      for (let b = y; b <= y + h + 0.1; b += s) line(x, b, x + w, b, c, 1);
    }
    function spark(list, x, y, w, h, low, high, c = green, lw = 3) {
      path(
        list.map((v, i) => [
          x + (w * i) / max(1, list.length - 1),
          y + h * (1 - clamp((v - low) / max(0.00001, high - low))),
        ]),
        c,
        lw
      );
    }
    function diamond(x, y, r, c = gold) {
      poly(
        [
          [x, y - r],
          [x + r * 0.76, y],
          [x, y + r],
          [x - r * 0.76, y],
        ],
        c,
        white,
        1.4
      );
      poly(
        [
          [x, y - r],
          [x, y + r],
          [x - r * 0.76, y],
        ],
        '#ffffff55'
      );
    }
    // 横版场景共用的远景、石台、旅行者和机械守卫。坐标落在角色脚底。
    function scene(offset = 0, shift = 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#122341');
      sky.addColorStop(1, '#46627c');
      rect(0, 0, W, H, sky);
      disk(505 - offset * 0.025, 100 - shift * 0.06, 43, '#ffe1ad18');
      disk(505 - offset * 0.025, 100 - shift * 0.06, 32, '#ffe7b0');
      for (let i = 0; i < 52; i++)
        disk(
          mod(149 * i - offset * 0.04, W),
          mod(i * i * 193 + 38, 200),
          (i % 3) * 0.49 + 0.55,
          '#f2faff8a'
        );
      for (let j = 0; j < 3; j++) {
        const k = 130 + j * 56,
          pts = [[-4, H]];
        for (let i = -2; i < 10; i++)
          pts.push([
            i * 95 - mod(offset * (j + 1) * 0.1, 95),
            k + 40 * sin(i * 3.4 + j * 5) - shift * 0.15,
          ]);
        poly([...pts, [W, H]], ['#344b68', '#263f58', '#1a3049'][j]);
      }
      for (let i = 0; i < 9; i++) {
        let x = mod(i * 127 - offset * 0.5, 850) - 100,
          h = 60 + cos(i * 7) * 42;
        rect(x, 370 - h, 22, h + 40, '#132940');
        rect(x - 6, 363 - h, 34, 10, '#152b43');
      }
    }
    function block(x, y, w, h = 50, c = blue) {
      rect(x, y, w, h, '#122136', 4, '#395273', 1);
      rect(x, y, w, min(6, h), c, 3);
      for (let i = 10; i < w - 6; i += 24)
        line(x + i, y + 8, x + i - 5, y + min(h, 15), '#3a536e', 2);
    }
    function hero(x, y, c = green, s = 1, dir = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir * s, s);
      line(-6, -12, -8, -2, c, 5);
      line(5, -12, 7, -2, c, 5);
      poly(
        [
          [-6, -27],
          [-25, -24],
          [-33, -31],
          [-25, -17],
          [-6, -19],
        ],
        gold
      );
      rect(-11, -28, 21, 20, c, 5, dark);
      rect(-12, -41, 26, 22, c, 8, dark);
      rect(-4, -36, 18, 11, dark, 4);
      disk(2, -31, 2, white);
      disk(9, -31, 2, white);
      rect(-11, -24, 22, 5, gold, 2);
      ctx.restore();
    }
    function titan(x, y, c = red, s = 1, dir = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s * dir, s);
      for (const i of [-1, 1]) {
        rect(12 * i - 9, -23, 18, 23, '#536685', 4, dark, 2);
        poly(
          [
            [i * 11, -55],
            [i * 32, -79],
            [i * 28, -48],
          ],
          c
        );
        disk(i * 26, -31, 12, '#455d83', c, 3);
      }
      rect(-23, -54, 46, 43, '#32435f', 9, c, 3);
      rect(-22, -66, 44, 29, '#18253e', 8, '#8299b6', 3);
      line(-14, -55, -4, -50, c, 5);
      line(14, -55, 4, -50, c, 5);
      diamond(0, -25, 8, c);
      ctx.restore();
    }
    let paint,
      update,
      press,
      release,
      activePointer,
      dragging,
      started,
      visible = false;
    let runBtn,
      stepBtn,
      canRun,
      raf = 0,
      prev = 0,
      acc = 0,
      t = 0,
      seed;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function render() {
      if (!paint || card.hidden) return;
      // 有些演示先要出题、起跳或出招，才有可以暂停和单步播放的动画。
      if (runBtn && canRun) {
        const disabled = !canRun();
        if (disabled && started) stop();
        if (runBtn.disabled !== disabled) {
          runBtn.disabled = disabled;
          runBtn.title = disabled ? '触发场景动作后可以控制时间' : '';
          if (stepBtn) {
            stepBtn.disabled = disabled;
            stepBtn.title = runBtn.title;
          }
        }
      }
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      try {
        paint(t);
      } finally {
        ctx.restore();
      }
    }
    function tick(ts) {
      raf = 0;
      if (!started || !visible || document.hidden || card.hidden) return;
      acc += prev ? min(0.1, (ts - prev) / 1000) : 0;
      prev = ts;
      let dirty = false;
      while (started && acc >= 1 / 60) {
        t += 1 / 60;
        acc -= 1 / 60;
        if (update(1 / 60, t) !== false) dirty = true;
      }
      if (dirty) render();
      schedule();
    }
    // 仅在读者点试听时创建音频。换参数、离屏、重置和收起都结束本次试听。
    let audition = null;
    function silence() {
      if (!audition) return;
      const source = audition;
      audition = null;
      source.onended = null;
      try { source.stop(); } catch { /* 未启动的声源无需停止 */ }
      source.disconnect();
      source.context.close().catch(() => {});
    }
    function preview(samples, sampleRate = 24000) {
      silence();
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || card.hidden || document.hidden) return false;
      try {
        const audio = new Context();
        const source = audition = audio.createBufferSource();
        const data = audio.createBuffer(1, samples.length, sampleRate);
        data.getChannelData(0).set(samples);
        source.buffer = data;
        source.connect(audio.destination);
        source.onended = () => {
          if (source !== audition) return;
          silence();
          render();
        };
        audio.resume().catch(() => {
          if (source === audition) { silence(); render(); }
        });
        source.start();
        return true;
      } catch {
        silence();
        return false;
      }
    }
    function schedule() {
      if (!visible || document.hidden || card.hidden) silence();
      if (!visible || document.hidden || card.hidden || !started || !update) {
        if (raf) cancelAnimationFrame(raf);
        raf = prev = acc = 0;
      } else if (!raf) raf = requestAnimationFrame(tick);
    }
    function running(on) {
      started = !!on;
      if (runBtn) {
        put(runBtn, on ? 'Ⅱ 暂停' : '▶ 播放');
        runBtn.setAttribute('aria-pressed', String(started));
      }
      schedule();
    }
    const play = () => running(true),
      stop = () => running(false),
      paused = () => !started;
    function el(parent, tag, cls, value) {
      const node = document.createElement(tag);
      node.className = cls;
      if (value !== undefined) put(node, value);
      parent.append(node);
      return node;
    }
    function button(parent, name, fn, cls = '') {
      const b = el(parent, 'button', 'btn ' + cls, name);
      b.type = 'button';
      b.onclick = () => {
        fn();
        render();
      };
      return b;
    }
    const act = (name, fn, cls = '') => button(actions, name, fn, cls);
    function mode(options, initial = 0, change = (_value) => {}, label = '对照方式') {
      const group = el(actions, 'div', 'lab-switch');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      let i = initial;
      const get = () => i;
      const btns = options.map((o, j) => button(group, o, () => get.set(j)));
      function sync() {
        btns.forEach((b, k) => {
          b.classList.toggle('active', k === i);
          b.setAttribute('aria-pressed', String(k === i));
        });
      }
      get.set = (k, notify = true) => {
        if (k !== i) {
          i = k;
          sync();
          if (notify) change(i);
        }
      };
      sync();
      return get;
    }
    function range(name, lo, hi, start, step = 1, unit = '', change = (_value) => {}) {
      const label = el(controls, 'label', 'slider-row'),
        row = el(label, 'span', 'slider-head');
      el(row, 'span', '', name);
      const val = el(row, 'b', ''),
        input = el(label, 'input', '');
      input.type = 'range';
      input.min = lo;
      input.max = hi;
      input.step = step;
      input.value = start;
      input.setAttribute('aria-label', name);
      const get = () => Number(input.value);
      const sync = () => {
        put(val, input.value + unit);
        input.setAttribute('aria-valuetext', input.value + unit);
      };
      get.set = (x, notify = true) => {
        input.value = x;
        sync();
        if (notify) change(get());
      };
      input.oninput = () => {
        sync();
        change(get());
        render();
      };
      sync();
      return get;
    }
    function field(name, value, submit) {
      const label = el(controls, 'label', 'lab-field');
      el(label, 'span', '', name);
      const input = el(label, 'input', '');
      input.type = 'text';
      input.value = value;
      input.maxLength = 48;
      input.addEventListener('input', () => queueMicrotask(render));
      input.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          submit(input.value);
          render();
        }
      };
      return input;
    }
    function animate(fn, auto = true, ready = null, frameStep = true) {
      canRun = ready;
      update = fn;
      runBtn = button(clock, '', () => running(!started));
      // 已有“推进一代”等操作时，省略按 1/60 秒推进的按钮。
      if (frameStep)
        stepBtn = button(clock, '单步', () => {
          stop();
          t += 1 / 60;
          update(1 / 60, t);
        });
      running(auto);
    }
    function touch(fn, move = false, up) {
      press = fn;
      dragging = move;
      release = up;
      canvas.classList.add('interactive');
      canvas.style.cursor = move ? 'grab' : 'pointer';
    }
    function eventPoint(e) {
      const r = canvas.getBoundingClientRect();
      return [
        clamp(((e.clientX - r.left) * W) / r.width, 0, W),
        clamp(((e.clientY - r.top) * H) / r.height, 0, H),
      ];
    }
    canvas.onpointerdown = (e) => {
      if (!press || e.button !== 0 || activePointer != null) return;
      activePointer = e.pointerId;
      canvas.setPointerCapture(activePointer);
      press(...eventPoint(e), true);
      render();
    };
    canvas.onpointermove = (e) => {
      if (dragging && activePointer === e.pointerId) {
        press(...eventPoint(e), false);
        render();
      }
    };
    function end(e) {
      if (activePointer !== e.pointerId) return;
      activePointer = null;
      if (release) release(...eventPoint(e));
      render();
    }
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = end;
    const lab = {
      ctx,
      canvas,
      preview,
      silence,
      listening: () => !!audition,
      W,
      H,
      green,
      red,
      blue,
      gold,
      purple,
      white,
      muted,
      dark,
      colors,
      tau,
      sin,
      cos,
      PI,
      abs,
      sqrt,
      hypot,
      min,
      max,
      floor,
      ceil,
      round,
      pow,
      atan2,
      exp,
      clamp,
      mix,
      seq,
      sum,
      mod,
      rand,
      pick: (xs) => xs[floor(rand() * xs.length)],
      dist,
      nearest,
      rect,
      disk,
      path,
      poly,
      line,
      arrow,
      txt,
      head,
      pill,
      bar,
      grid,
      spark,
      diamond,
      scene,
      block,
      hero,
      titan,
      act,
      mode,
      range,
      field,
      metrics: (...values) =>
        boxes.forEach((box, i) => box.forEach((node, k) => put(node, values[3 * i + k] ?? ''))),
      say: (s) => put(state, s),
      touch,
      animate,
      play,
      stop,
      paused,
      draw: (fn) => {
        paint = fn;
      },
    };
    function reset() {
      silence();
      stop();
      t = 0;
      seed = 7919 * id;
      paint = update = press = release = activePointer = runBtn = stepBtn = canRun = null;
      actions.replaceChildren(actions.firstElementChild);
      clock.replaceChildren();
      controls.replaceChildren();
      put(state, '');
      setup(lab);
      controls.hidden = !controls.childElementCount;
      const b = button(clock, '重置', reset);
      b.title = '恢复初始参数和场景';
      render();
    }
    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      schedule();
      if (visible) render();
    });
    observer.observe(canvas);
    new MutationObserver(() => {
      schedule();
      if (!card.hidden) render();
    }).observe(card, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', schedule);
    reset();
    root.dataset.ready = '1';
  };
})();
