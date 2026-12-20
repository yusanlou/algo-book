(() => {
  'use strict';
  const $ = (key) => document.getElementById('v12-' + key);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function label(key, value) {
    if ($(key).textContent !== String(value)) $(key).textContent = value;
  }
  let paused = false,
    visible = false,
    frame,
    last = null,
    elapsed = 0,
    pointer = null;
  canvas.style.touchAction = 'none';
  function position(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) * 720) / r.width, 0, 720),
      y: clamp(((e.clientY - r.top) * 420) / r.height, 0, 420),
    };
  }
  canvas.onpointerdown = (e) => {
    if (pointer || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, ...position(e) };
    start(pointer);
  };
  canvas.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId) return;
    const p = position(e);
    move(pointer, p);
    Object.assign(pointer, p);
  };
  canvas.onpointerup = (e) => {
    if (pointer?.id === e.pointerId) {
      canvas.onpointermove(e);
      pointer = null;
    }
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (pointer?.id === e.pointerId) pointer = null;
  };

  let points = [],
    sticks = [],
    scene,
    cut = false,
    held = null,
    t = 0;
  function point(x, y, pin) {
    const p = { x, y, px: x, py: y, pin };
    points.push(p);
    return p;
  }
  function link(a, b, type = 'rope') {
    sticks.push({ a, b, type, len: Math.hypot(a.x - b.x, a.y - b.y) });
  }
  const presets = ['cloth', 'bridge', 'jelly'];
  function reset(name) {
    scene = name;
    points = [];
    sticks = [];
    held = pointer = null;
    t = 0;
    presets.forEach((k) =>
      $('preset-' + k).classList.toggle('active-good', k === name),
    );
    if (name === 'bridge') {
      let top, deck;
      for (let x = 0; x <= 30; x++) {
        const sag = 55 * Math.sin((Math.PI * x) / 30),
          pin = x === 0 || x === 30;
        const a = point(60 + 20 * x, 95 + sag, pin),
          b = point(60 + 20 * x, 196 + sag * 0.45, pin);
        if (x) {
          link(top, a);
          link(deck, b, 'board');
        }
        if (x % 2 === 0) link(a, b, 'sling');
        top = a;
        deck = b;
      }
    } else {
      const jelly = name === 'jelly',
        cols = jelly ? 9 : 31,
        rows = jelly ? 7 : 17,
        s = jelly ? 22 : 18;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = points.length;
          const p = point(
            360 + (x - (cols - 1) / 2) * s,
            40 + y * s,
            !jelly && !y,
          );
          if (x) link(points[i - 1], p);
          if (y) link(points[i - cols], p);
          if (jelly && x && y) {
            link(points[i - cols - 1], p, 'brace');
            link(points[i - cols], points[i - 1], 'brace');
          }
        }
    }
    draw();
  }
  function step() {
    t += 0.04;
    const wind = +$('wind').value,
      iterations = +$('iter').value;
    const jelly = scene === 'jelly';
    for (const p of points) {
      if (p.pin) continue;
      const vx = (p.x - p.px) * 0.994,
        vy = (p.y - p.py) * 0.994;
      p.px = p.x;
      p.py = p.y;
      if (pointer && held === p) {
        p.x = pointer.x;
        p.y = pointer.y;
        p.px = p.x - clamp(p.x - p.px, -28, 28);
        p.py = p.y - clamp(p.y - p.py, -28, 28);
      } else {
        p.x +=
          vx +
          wind *
            (Math.sin(t + p.y * 0.004) + 0.4 * Math.cos(2.3 * t)) *
            (jelly ? 0.22 : 1);
        p.y += vy + (jelly ? 0.48 : 0.22);
      }
    }
    if ($('opt-tear').checked)
      sticks = sticks.filter(
        ({ a, b, len }) =>
          Math.hypot(a.x - b.x, a.y - b.y) < len * (jelly ? 4 : 2.6),
      );
    // Preserve the incoming vertical speed before projection absorbs the impact.
    const impact =
      jelly && !(pointer && held) && points.some((p) => p.y >= 402)
        ? points.reduce((v, p) => v + p.y - p.py, 0) / points.length
        : 0;
    for (let n = 0; n < iterations; n++) {
      for (const { a, b, len } of sticks) {
        const freeA = !a.pin && !(pointer && a === held),
          freeB = !b.pin && !(pointer && b === held);
        if (!freeA && !freeB) continue;
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const f = (1 - len / (Math.hypot(dx, dy) || 1)) / (freeA + freeB);
        if (freeA) {
          a.x += dx * f;
          a.y += dy * f;
        }
        if (freeB) {
          b.x -= dx * f;
          b.y -= dy * f;
        }
      }
      for (const p of points) {
        if (p.pin || (pointer && p === held)) continue;
        const x = clamp(p.x, 7, 713),
          y = clamp(p.y, 7, 402);
        if (p.x !== x) p.px = x + (p.x - p.px) * 0.55;
        if (p.y !== y) {
          p.py = y + (p.y - p.py) * (jelly ? 0.83 : 0.18);
          p.px = p.x - (p.x - p.px) * 0.91;
        }
        p.x = x;
        p.y = y;
      }
    }
    if (impact > 2) {
      // Transfer the floor impulse only through connected rods.
      const touching = new Set(points.filter((p) => p.y === 402));
      let size;
      do {
        size = touching.size;
        for (const { a, b } of sticks) {
          if (touching.has(a)) touching.add(b);
          else if (touching.has(b)) touching.add(a);
        }
      } while (size !== touching.size);
      for (const p of touching)
        p.py = p.y + impact * 0.68 + 0.16 * (p.py - p.y);
    }
  }
  function crosses(a, b, c, d) {
    const side = (p, q, r) =>
      (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    for (const k of ['x', 'y']) {
      if (
        Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
        Math.min(a[k], b[k]) > Math.max(c[k], d[k])
      )
        return false;
    }
    return (
      side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0
    );
  }
  function start(p) {
    held = null;
    if (cut) return;
    let best = 36;
    for (const q of points) {
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      if (!q.pin && dist < best) {
        best = dist;
        held = q;
      }
    }
  }
  function move(p, q) {
    if (cut) {
      sticks = sticks.filter(({ a, b }) => !crosses(p, q, a, b));
      draw();
    } else if (held && paused) {
      held.x = held.px = q.x;
      held.y = held.py = q.y;
      draw();
    }
  }
  function draw() {
    ctx.fillStyle = '#101c30';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#304760';
    ctx.fillRect(0, 408, 720, 12);
    ctx.lineCap = 'round';
    const jelly = scene === 'jelly';
    for (const type of ['brace', 'sling', 'rope', 'board']) {
      ctx.beginPath();
      for (const s of sticks)
        if (s.type === type) {
          ctx.moveTo(s.a.x, s.a.y);
          ctx.lineTo(s.b.x, s.b.y);
        }
      ctx.lineWidth =
        type === 'board'
          ? 9
          : type === 'brace'
            ? 2
            : jelly
              ? 8
              : scene === 'bridge'
                ? 3
                : 1.4;
      ctx.strokeStyle =
        type === 'board'
          ? '#e19a54'
          : type === 'brace'
            ? '#f9b2eb88'
            : jelly
              ? '#f275c9'
              : '#57cbe1';
      ctx.stroke();
    }
    for (const p of points) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.pin ? 4 : jelly ? 5 : 2, 0, Math.PI * 2);
      ctx.fillStyle = p.pin
        ? '#ffb146'
        : p === held && pointer
          ? '#fff'
          : '#bbf6f5';
      ctx.fill();
    }
    label('metric-counts', points.length + ' / ' + sticks.length);
  }
  function tool(value) {
    cut = value;
    held = pointer = null;
    $('tool-cut').classList.toggle('active-bad', cut);
    $('tool-drag').classList.toggle('active', !cut);
    canvas.style.cursor = cut ? 'crosshair' : 'grab';
  }
  $('tool-cut').onclick = () => tool(true);
  $('tool-drag').onclick = () => tool(false);
  $('iter').oninput = () => {
    label('metric-iter', $('iter').value + ' 轮');
    label('val-iter', $('iter').value + ' 轮');
  };
  $('wind').oninput = () =>
    label('val-wind', Number($('wind').value).toFixed(2));
  presets.forEach((k) => ($('preset-' + k).onclick = () => reset(k)));
  tool(false);
  reset('cloth');

  function tick(now) {
    elapsed += last === null ? 0 : Math.min(50, now - last);
    last = now;
    if (elapsed >= 1000 / 60) {
      while (elapsed >= 1000 / 60) {
        step();
        elapsed -= 1000 / 60;
      }
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  $('pause').onclick = () => {
    paused = !paused;
    label('pause', paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      visible = e.isIntersecting && e.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
