(() => {
  'use strict';
  const canvas = document.getElementById('v08-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2,
    random = Math.random;
  function label(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  canvas.style.touchAction = 'none';
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(719.999, ((e.clientX - b.left) * 720) / b.width)),
      Math.max(0, Math.min(419.999, ((e.clientY - b.top) * 420) / b.height)),
    ];
  }
  const grow = document.getElementById('v08-grow'),
    reborn = document.getElementById('v08-opt-reborn'),
    hist = document.getElementById('v08-hist').getContext('2d'),
    box = document.getElementById('v08-box-gini');
  const capacity = new Uint8Array(2100),
    localCapacity = capacity.slice(),
    sugar = capacity.slice(),
    taken = capacity.slice();
  const palette = ['#291910', '#58301a', '#995516', '#db901c', '#ffda45'];
  const land = document.createElement('canvas');
  land.width = 720;
  land.height = 420;
  const grid = land.getContext('2d');
  let people = [],
    tick = 0,
    elapsed = 0,
    famine = false;
  const col = (i) => i % 60,
    row = (i) => Math.floor(i / 60),
    integer = (n) => Math.floor(random() * n);
  function mountain(x, y, width, north = false) {
    for (let i = 0; i < 2100; i++) {
      const d = (col(i) - x) ** 2 + (row(i) - y) ** 2;
      const amount = Math.round(4.45 * Math.exp(-d / (2 * width ** 2)));
      if (amount) {
        if (!north) localCapacity[i] = Math.max(localCapacity[i], amount);
        capacity[i] = Math.max(capacity[i], amount);
        sugar[i] = capacity[i];
      }
    }
  }
  function spawn(edge) {
    let i;
    do {
      i = integer(2100);
    } while (
      taken[i] ||
      (edge && col(i) > 0 && col(i) < 59 && row(i) > 0 && row(i) < 34)
    );
    taken[i] = 1;
    people.push({
      i,
      from: i,
      vision: 1 + integer(6),
      metabolism: 1 + integer(4),
      wealth: 10 + integer(21),
    });
  }
  function reset() {
    tick = elapsed = 0;
    people = [];
    famine = false;
    taken.fill(0);
    capacity.fill(0);
    localCapacity.fill(0);
    sugar.fill(0);
    mountain(14, 25, 8);
    mountain(45, 9, 8, true);
    while (people.length < 140) spawn(false);
    refresh();
    draw();
  }
  function forage(p) {
    const x = col(p.i),
      y = row(p.i);
    let best = p.i,
      richest = -1,
      nearest = Infinity,
      ties = 0;
    for (let d = 1; d <= p.vision; d++) {
      for (const i of [
        x >= d ? p.i - d : -1,
        x + d < 60 ? p.i + d : -1,
        p.i - 60 * d,
        p.i + 60 * d,
      ]) {
        if (i < 0 || i >= 2100 || taken[i]) continue;
        if (sugar[i] > richest) {
          best = i;
          richest = sugar[i];
          nearest = d;
          ties = 1;
        } else if (sugar[i] === richest) {
          // 无糖可采时，灾区居民在视野内选最接近西南山峰的空格。
          if (famine && richest === 0 && x >= 30) {
            const distance = (k) => (col(k) - 14) ** 2 + (row(k) - 25) ** 2;
            if (distance(i) < distance(best)) best = i;
          } else if (d === nearest && random() < 1 / ++ties) best = i;
        }
      }
    }
    taken[p.i] = 0;
    p.from = p.i;
    p.i = best;
    p.wealth += sugar[best] - p.metabolism;
    sugar[best] = 0;
    taken[best] = Number(p.wealth > 0);
  }
  function season() {
    for (let i = people.length - 1; i > 0; i--) {
      const j = integer(i + 1);
      [people[i], people[j]] = [people[j], people[i]];
    }
    people.forEach(forage);
    people = people.filter((p) => p.wealth > 0);
    if (reborn.checked) while (people.length < 140) spawn(true);
    const rate = +grow.value;
    for (let i = 0; i < 2100; i++)
      sugar[i] = Math.min(capacity[i], sugar[i] + rate);
    tick++;
    refresh();
  }
  function refresh() {
    grid.fillStyle = '#21150f';
    grid.fillRect(0, 0, 720, 420);
    sugar.forEach((s, i) => {
      grid.fillStyle = palette[s];
      grid.fillRect(col(i) * 12, row(i) * 12, 11, 11);
    });
    const values = people.map((p) => p.wealth).sort((a, b) => a - b),
      n = values.length;
    const total = values.reduce((a, b) => a + b, 0);
    const gini = n
      ? values.reduce((a, v, i) => a + (2 * i + 1 - n) * v, 0) / (n * total)
      : 0;
    const top = values.slice(-Math.ceil(n / 10)).reduce((a, b) => a + b, 0);
    label(document.getElementById('v08-metric-pop'), n);
    label(document.getElementById('v08-metric-tick'), '第 ' + tick + ' 季');
    label(document.getElementById('v08-metric-gini'), gini.toFixed(3));
    label(
      document.getElementById('v08-metric-top'),
      '前 10% 掌握 ' + (total ? (100 * top) / total : 0).toFixed(1) + '% 财富',
    );
    box.classList.toggle('bad', gini >= 0.4);
    box.classList.toggle('good', gini < 0.4);
    const bins = Array(20).fill(0),
      size = Math.max(2, Math.ceil((values[n - 1] || 0) / 20));
    for (const v of values) bins[Math.min(19, Math.floor(v / size))]++;
    hist.fillStyle = '#171821';
    hist.fillRect(0, 0, 300, 58);
    const peak = Math.max(1, ...bins);
    bins.forEach((num, i) => {
      hist.fillStyle = 'hsl(' + (40 - 2 * i) + ',95%,62%)';
      hist.fillRect(2 + i * 15, 43, 12, (-40 * num) / peak);
    });
    hist.fillStyle = '#f5dfbd';
    hist.font = '10px sans-serif';
    hist.fillText('0', 2, 55);
    hist.textAlign = 'right';
    hist.fillText(size * 20 + ' 糖', 297, 55);
    hist.textAlign = 'left';
  }
  function advance(dt) {
    elapsed += dt;
    if (elapsed >= 0.24) {
      elapsed -= 0.24;
      season();
    } else if (elapsed > 0.18) return false;
  }
  function draw() {
    ctx.drawImage(land, 0, 0);
    const t = 1 - (1 - Math.min(1, elapsed / 0.125)) ** 3;
    for (const p of people) {
      const x = 6 + 12 * (col(p.from) * (1 - t) + col(p.i) * t),
        y = 6 + 12 * (row(p.from) * (1 - t) + row(p.i) * t);
      const color =
        p.wealth < 20 ? '#ebeef0' : p.wealth < 55 ? '#ff872d' : '#ff283e';
      circle(x, y, 5.4, '#231b20');
      circle(x, y - 1.9, 2.15, color);
      ctx.fillRect(x - 2.6, y + 0.8, 5.2, 2.9);
    }
  }
  canvas.onpointerdown = (e) => {
    const [x, y] = point(e);
    mountain(Math.floor(x / 12), Math.floor(y / 12), 4);
    refresh();
    draw();
  };
  document.getElementById('v08-event-famine').onclick = () => {
    famine = true;
    // 只移除北山贡献，保留南山和玩家撒下的矿。
    capacity.set(localCapacity);
    for (let i = 0; i < capacity.length; i++)
      sugar[i] = Math.min(sugar[i], capacity[i]);
    refresh();
    draw();
  };
  document.getElementById('v08-event-tax').onclick = () => {
    if (!people.length) return;
    const share =
      people.reduce((a, p) => a + p.wealth, 0) / (2 * people.length);
    for (const p of people) p.wealth = p.wealth / 2 + share;
    refresh();
    draw();
  };
  grow.oninput = () =>
    label(document.getElementById('v08-val-grow'), grow.value + ' 格/季');
  grow.oninput();
  document.getElementById('v08-reset').onclick = () => {
    grow.value = grow.defaultValue;
    reborn.checked = reborn.defaultChecked;
    grow.oninput();
    reset();
  };
  reset();

  const pause = document.getElementById('v08-pause');
  let visible = false,
    paused = false,
    frame = 0,
    last = null;
  function animate(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    if (advance(dt) !== false) draw();
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused) frame = requestAnimationFrame(animate);
  }
  pause.onclick = () => {
    paused = !paused;
    label(pause, paused ? '▶ 继续' : '⏸ 暂停');
    schedule();
  };
  draw();
  new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
