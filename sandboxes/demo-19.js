(() => {
  'use strict';
  const $ = (key) => document.getElementById('v19-' + key),
    canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'),
    clamp = (v, l, h) => Math.max(l, Math.min(h, v)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 720) / r.width,
      y: ((e.clientY - r.top) * 420) / r.height,
    };
  }
  function line(a, b, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  function dot(p, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fill();
  }
  function label(s, x, y, color = '#e1f4ff') {
    c.font = 'bold 14px sans-serif';
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  let visible = false,
    paused = false,
    frame,
    last,
    lag = 0;

  let nodes,
    beams,
    selected,
    truck,
    sparks,
    broken,
    truss = false,
    result;
  const deck = 215,
    left = 90,
    right = 630;
  function add(a, b) {
    if (
      a === b ||
      dist(a, b) < 2 ||
      beams.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))
    )
      return;
    beams.push({
      a,
      b,
      length: dist(a, b),
      strain: 0,
      road: a.row === 0 && b.row === 0 && Math.abs(a.i - b.i) === 1,
    });
  }
  function reset() {
    nodes = [];
    beams = [];
    selected = truck = null;
    sparks = [];
    broken = 0;
    result = '待通车测试';
    for (let row = 0; row < 2; row++)
      for (let i = 0; i <= 10; i++) {
        const x = left + 54 * i,
          y = deck - row * 60;
        nodes.push({
          i,
          row,
          x,
          y,
          px: x,
          py: y,
          fixed: !row && (i === 0 || i === 10),
        });
      }
    for (let i = 0; i <= 10; i++) {
      add(nodes[i], nodes[i + 11]);
      if (i < 10) {
        add(nodes[i], nodes[i + 1]);
        add(nodes[i + 11], nodes[i + 12]);
        if (truss)
          add(nodes[i < 5 ? i + 11 : i], nodes[i < 5 ? i + 1 : i + 12]);
      }
    }
    draw();
  }
  function snap(e) {
    broken++;
    beams.splice(beams.indexOf(e), 1);
    for (let i = 0; i < 15; i++)
      sparks.push({
        x: (e.a.x + e.b.x) / 2,
        y: (e.a.y + e.b.y) / 2,
        vx: Math.random() * 8 - 4,
        vy: -Math.random() * 6,
        life: 26,
      });
  }
  function road(x) {
    if (x <= left || x >= right) return { y: deck };
    for (const { a, b, road } of beams)
      if (
        road &&
        x >= Math.min(a.x, b.x) &&
        x <= Math.max(a.x, b.x) &&
        Math.abs(a.x - b.x) > 1
      ) {
        const t = (x - a.x) / (b.x - a.x);
        return { a, b, t, y: a.y + (b.y - a.y) * t };
      }
  }
  function step() {
    for (const p of sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.life--;
    }
    sparks = sparks.filter((p) => p.life);
    for (const p of nodes)
      if (!p.fixed) {
        const { x, y } = p;
        p.x += (x - p.px) * 0.965;
        p.y += (y - p.py) * 0.965 + 0.018;
        p.px = x;
        p.py = y;
      }
    if (truck) {
      const t = truck;
      if (!t.fall) {
        t.x += 1.55;
        const wheels = [road(t.x - 19), road(t.x + 19)];
        if (wheels.some((w) => !w || w.y > deck + 84)) {
          // 一侧轮胎失去支撑时，另一侧承受整车下坠的冲击。
          for (const w of wheels)
            if (w?.a) {
              const impact = 18 * Number($('weight').value);
              if (!w.a.fixed) w.a.y += impact * (1 - w.t);
              if (!w.b.fixed) w.b.y += impact * w.t;
            }
          t.fall = true;
          result = '卡车坠落';
        } else {
          t.y = (wheels[0].y + wheels[1].y) / 2;
          t.angle = Math.atan2(wheels[1].y - wheels[0].y, 38);
          for (const w of wheels)
            if (w.a) {
              const f = 1.5 * Number($('weight').value);
              if (!w.a.fixed) w.a.y += f * (1 - w.t);
              if (!w.b.fixed) w.b.y += f * w.t;
            }
          if (t.x > 675) {
            truck = null;
            result = '安全通过！';
          }
        }
      }
      if (t.fall) {
        t.y += t.v += 0.45;
        t.angle += 0.045;
        if (t.y > 510) truck = null;
      }
    }
    for (const e of beams) e.load = 0;
    // 累积各轮修正前的轴向应变，避免最后一轮刚校正的梁总显示零。
    for (let k = 0; k < 22; k++)
      for (const e of beams) {
        const { a, b, length } = e,
          d = dist(a, b) || 0.001;
        e.load += (d - length) / length;
        const f = (d - length) / d / (a.fixed || b.fixed ? 1 : 2),
          dx = (b.x - a.x) * f,
          dy = (b.y - a.y) * f;
        if (!a.fixed) {
          a.x += dx;
          a.y += dy;
        }
        if (!b.fixed) {
          b.x -= dx;
          b.y -= dy;
        }
      }
    for (const p of nodes) if (p.y > 470) p.y = p.py = 470;
    for (const e of [...beams]) {
      e.strain += 0.15 * (Math.abs(e.load) / 22 - e.strain);
      e.stress = e.strain / (0.013 * Number($('limit').value));
      if (e.stress > 1) snap(e);
    }
  }
  function draw() {
    c.fillStyle = '#10243b';
    c.fillRect(0, 0, 720, 420);
    c.fillStyle = '#154962';
    c.fillRect(0, 369, 720, 51);
    for (const x of [0, right]) {
      c.fillStyle = '#35465a';
      c.fillRect(x, deck, 90, 205);
      c.fillStyle = '#94aabe';
      c.fillRect(x, deck, 90, 6);
    }
    c.lineCap = 'round';
    let peak = 0;
    for (const e of beams) {
      const s = e.stress || 0;
      peak = Math.max(peak, s);
      line(
        e.a,
        e.b,
        'hsl(' + (s < 0.5 ? 155 - 202 * s : 108 * (1 - s)) + ' 90% 57%)',
        e.road ? 8 : 5,
      );
    }
    for (const p of nodes) {
      dot(p, p === selected ? 10 : 6, p === selected ? '#ffdb52' : '#daedff');
      dot(p, 3, p.fixed ? '#f97316' : '#20334a');
    }
    for (const p of sparks)
      line(
        p,
        { x: p.x - p.vx, y: p.y - p.vy },
        p.life > 13 ? '#fff296' : '#ff852c',
        3,
      );
    if (truck) {
      c.save();
      c.translate(truck.x, truck.y);
      c.rotate(truck.angle);
      c.fillStyle = '#ffad32';
      c.fillRect(-32, -40, 40, 30);
      c.fillStyle = '#ff623a';
      c.fillRect(9, -32, 22, 22);
      c.fillStyle = '#bcf4ff';
      c.fillRect(17, -29, 13, 11);
      for (const x of [-19, 19]) {
        dot({ x, y: -9 }, 9, '#071320');
        dot({ x, y: -9 }, 4, '#bbcde0');
      }
      c.restore();
    }
    label(selected ? '已选节点 · 再点一个节点连接' : result, 20, 30);
    for (let i = 0; i < 160; i++) {
      c.fillStyle =
        'hsl(' +
        (i < 80 ? 155 - (202 * i) / 160 : 108 * (1 - i / 160)) +
        ' 90% 57%)';
      c.fillRect(505 + i, 19, 1, 8);
    }
    label('0%', 475, 29);
    label('100%', 671, 29);
    $('metric-stress').textContent = Math.round(100 * peak) + '%';
    $('box-stress').className = 'metric-box ' + (peak > 0.72 ? 'bad' : 'good');
    $('metric-beams').textContent = beams.length + ' / ' + broken;
    $('metric-result').textContent = result;
  }
  canvas.style.cursor = 'crosshair';
  canvas.onclick = (e) => {
    const p = point(e),
      n = nodes.find((q) => dist(q, p) < 10);
    if (n) {
      if (selected) {
        add(selected, n);
        selected = null;
      } else selected = n;
    } else {
      selected = null;
      let best = 8,
        hit;
      for (const b of beams) {
        const a = b.a,
          x = b.b.x - a.x,
          y = b.b.y - a.y,
          t = clamp(
            ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y),
            0,
            1,
          ),
          d = dist(p, { x: a.x + x * t, y: a.y + y * t });
        if (d < best) {
          best = d;
          hit = b;
        }
      }
      if (hit) snap(hit);
    }
    draw();
  };
  for (const key of ['weak', 'truss'])
    $('preset-' + key).onclick = () => {
      truss = key === 'truss';
      $('preset-weak').classList.toggle('active-bad', !truss);
      $('preset-truss').classList.toggle('active-good', truss);
      reset();
    };
  $('reset').onclick = reset;
  $('run-truck').onclick = () => {
    if (!truck) {
      truck = { x: 38, y: deck, angle: 0, v: 0 };
      result = '正在通车';
      draw();
    }
  };
  for (const k of ['weight', 'limit'])
    $(k).oninput = () =>
      ($('val-' + k).textContent = Number($(k).value).toFixed(1) + '×');

  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    lag += Math.min(80, now - (last ?? now));
    last = now;
    while (lag >= 1000 / 60) {
      step();
      lag -= 1000 / 60;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  reset();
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
