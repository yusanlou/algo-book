(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v196-canvas');
  if (!canvas) return;
  const tools = {
    park: get('v196-tool-park'), metro: get('v196-tool-metro'),
    smell: get('v196-tool-smell'), clear: get('v196-tool-clear')
  };
  const view = get('v196-view'), reset = get('v196-reset');
  const slider = get('v196-slider-diff'), rateLabel = get('v196-val-diff');
  const valueBox = get('v196-box-val'), workBox = get('v196-box-gent');
  const price = get('v196-metric-val'), tax = get('v196-metric-tax');
  const work = get('v196-metric-work'), high = get('v196-metric-high');
  const warning = '⚠️ 绅士化过热：基层劳工流失，商业缺工减税!';
  const c = canvas.getContext('2d'), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  c.scale(canvas.width / 720, canvas.height / 420);
  canvas.style.touchAction = 'none';

  const cols = 14, rows = 9, size = cols * rows;
  const source = { park: 100, metro: 135, smell: -130 };
  const names = { park: '中央公园 +100', metro: '地铁枢纽 +135', smell: '臭豆腐化工厂 −130', clear: '拆除设施' };
  const tiers = ['', '铁皮屋', '蓝砖公寓', '金顶豪宅'];
  const gold = '#ffcf61', mint = '#62efbd', blue = '#63caff';
  const plots = Array.from({ length: size }, (_, i) => ({
    col: i % cols, row: Math.floor(i / cols), seed: (i * 73 + 17) % 31
  }));
  let field = new Float64Array(size), next = new Float64Array(size);
  let tool, heat, rate, hover = -1, pointer = null, time = 0, frame, last;
  const score = i => Math.max(0, Math.min(100, 25 + field[i]));

  function diffuse(dt) {
    // Keep signed premiums in the buffers so pollution can spread below the price floor.
    // Split long frames to keep each four-neighbour blend stable.
    const steps = Math.ceil(dt * 60) || 1, step = dt * 60 / steps;
    for (let n = 0; n < steps; n++) {
      plots.forEach(({ col, row, kind }, i) => {
        if (kind) {
          next[i] = source[kind];
          return;
        }
        const v = field[i];
        const avg = ((col ? field[i - 1] : v) + (col < cols - 1 ? field[i + 1] : v)
          + (row ? field[i - cols] : v) + (row < rows - 1 ? field[i + cols] : v)) / 4;
        next[i] = (v + rate * step * (avg - v)) * (1 - 0.007 * step);
      });
      [field, next] = [next, field];
    }
    plots.forEach((p, i) => {
      if (p.kind) return;
      const v = score(i);
      if (p.tier === 1 && v >= 40) p.tier = 2;
      else if (p.tier === 2) p.tier = v >= 72 ? 3 : v < 32 ? 1 : 2;
      else if (p.tier === 3 && v < 58) p.tier = 2;
      const target = [0, 6, 19, 39][p.tier] + p.seed % (p.tier * 4);
      p.height += (target - p.height) * (1 - Math.exp(-4 * dt));
    });
  }

  function metrics() {
    let total = 0, homes = 0, luxury = 0, revenue = 0;
    plots.forEach((p, i) => {
      total += score(i);
      if (p.kind) return;
      homes++;
      luxury += Number(p.tier === 3);
      revenue += [0, 2, 6, 14][p.tier] * score(i) / 40;
    });
    const ratio = homes ? luxury / homes : 0, hot = ratio > 0.55;
    const average = total / size;
    const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    set(price, '¥' + Math.round(average * 400).toLocaleString('zh-CN') + '/㎡');
    set(tax, '市政房产税：+¥' + Math.round(revenue * (hot ? 0.45 : 1)) + '/天' + (hot ? '（减收55%）' : ''));
    set(high, '富人豪宅占比：' + (ratio * 100).toFixed(1) + '% · ' + luxury + '/' + homes);
    set(work, hot ? warning : homes ? '均衡健康' : '暂无住宅');
    work.style.fontSize = hot ? '14px' : '';
    for (const [box, bad] of [[valueBox, average < 25], [workBox, hot]]) {
      box.classList.toggle('bad', bad);
      box.classList.toggle('good', !bad);
    }
  }

  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function poly(color, ...points) {
    c.beginPath();
    for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function dot(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function label(text, x, y, color, size = 12, align = 'center') {
    c.font = 'bold ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  // Local origin is the front left corner. Depth recedes up and left.
  function block(x, y, w, d, h, front, side, roof) {
    const r = x + w, t = y - h, s = d * 9 / 35;
    rect(x, t, w, h, front);
    poly(side, x,y, x-s,y-d, x-s,t-d, x,t);
    poly(roof, x,t, r,t, r-s,t-d, x-s,t-d);
  }
  function house({ tier, height: h, seed }) {
    const rich = tier === 3, w = [0, 26, 24, 20][tier], x = 21 - w / 2;
    const front = ['','#637488','#2866a4','#244563'][tier];
    block(x, -6, w, 17, h, front, rich ? '#142844' : '#34455e',
      rich ? gold : tier === 2 ? '#81c7ef' : '#9caeba');
    if (tier === 1) {
      for (let j = 2; j < w; j += 4) poly('#748896', x+j,-6-h, x+j-4,-23-h, x+j-3,-23-h, x+j+1,-6-h);
      rect(x+3, -11, 5, 5, '#344052');
    }
    for (let floor = 0; floor * 6 + 5 < h; floor++) {
      for (let j = tier === 1 ? 11 : 3; j < w - 2; j += 5) {
        const lit = (j + seed + floor) % 4;
        rect(x+j, -11-floor*6, 3, 3, lit ? (rich ? '#ffda81' : '#a5e5ff') : '#183149');
      }
    }
    if (rich) {
      rect(x, -6-h, w, 2, '#fff4b0');
      block(14, -10-h, 11, 9, 4, '#df9235', '#985926', '#fff1a1');
      rect(18, -26-h, 1, 9, gold);
      c.shadowColor = gold;
      c.shadowBlur = 7;
      dot(18.5, -26-h, 1.4, '#fff8d2');
      rect(x, -7-h*((time*0.45 + seed/31)%1), w, 1, gold);
      c.shadowBlur = 0;
    }
  }
  function facility({ kind, seed }) {
    if (kind === 'park') {
      poly('#f7cf86', 18,-2, 22,-2, 14,-33, 10,-33);
      for (const [x,y] of [[6,-19],[25,-20],[10,-7],[31,-8]]) {
        rect(x-1, y-10, 3, 10, '#794934');
        dot(x, y-12, 7, '#08654d');
        dot(x+1, y-14, 6, '#28c877');
        dot(x+2, y-16, 3, '#aeef72');
      }
    } else if (kind === 'metro') {
      block(6,-6,31,19,13,'#177d91','#1e4168','#63ebec');
      rect(10,-16,23,10,'#132940');
      rect(21,-16,1,10,blue);
      dot(18,-28,10,'#0756ac');
      label('M',18,-28,'white',13);
    } else {
      block(6,-6,30,18,12,'#ad543c','#663748','#e38a5d');
      for (const x of [9,20]) {
        rect(x,-39,6,17,'#ce644c');
        rect(x,-35,6,4,'#ffe3be');
        for (let j = 0; j < 4; j++) {
          const t = (time*0.55 + j/4 + seed + x/10)%1;
          c.globalAlpha = (1-t)*0.7;
          dot(x+3+11*t,-40-23*t,3+5*t,'#afbac3');
        }
        c.globalAlpha = 1;
      }
      for (let x = 10; x < 34; x += 7) rect(x,-15,4,5,'#ffbd50');
    }
  }

  function skyline() {
    block(106,389,588,315,7,'#283b51','#19283e','#162437');
    plots.forEach((p,i) => {
      c.save();
      c.translate(34 + p.col*42 + (p.row+1)*9, 109 + p.row*35);
      const ground = p.kind === 'park' ? '#279366' : score(i) < 18 ? '#804650' : '#465971';
      block(2,-2,38,31,1,'#8294aa','#526784', i === hover ? mint : ground);
      poly('#19273c88', 5,-5, 36,-5, 40,-21, 7,-25);
      if (p.kind) facility(p);
      else house(p);
      c.restore();
    });
  }

  // Split each square into triangles to resolve saddle points unambiguously.
  function triangle(a,b,d,level) {
    let started = false;
    for (const [u,v] of [[a,b],[b,d],[d,a]]) {
      if ((u.z < level) === (v.z < level)) continue;
      const t = (level-u.z)/(v.z-u.z);
      const x = u.x+t*(v.x-u.x), y = u.y+t*(v.y-u.y);
      if (started) c.lineTo(x,y);
      else c.moveTo(x,y);
      started = true;
    }
  }
  function heatmap() {
    const points = plots.map(({col,row},i) => {
      const x = 48+48*col, y = 60+38*row, z = score(i);
      rect(x-23.5,y-18.5,47,37,'hsl(' + (220-216*z/100) + ',69%,39%)');
      return {x,y,z};
    });
    c.shadowBlur = 6;
    c.shadowColor = '#edffff';
    c.strokeStyle = '#ecffffbc';
    for (const level of [15,40,58,72,90]) {
      c.beginPath();
      points.forEach((a,i) => {
        if (i%cols === cols-1 || i >= size-cols) return;
        const b = points[i+1], d = points[i+cols], e = points[i+cols+1];
        if (level <= Math.min(a.z,b.z,d.z,e.z) || level > Math.max(a.z,b.z,d.z,e.z)) return;
        triangle(a,b,e,level);
        triangle(a,d,e,level);
      });
      c.stroke();
    }
    c.shadowBlur = 0;
    points.forEach(({x,y,z},i) => {
      const kind = plots[i].kind;
      rect(x-15,y-9,30,18,'#091629aa');
      label(Math.round(z),x,y,'white',13);
      if (kind) label({park:'园',metro:'站',smell:'厂'}[kind],x+16,y-11,'white',10);
      if (i === hover) {
        c.strokeStyle = 'white';
        c.strokeRect(x-23,y-18,46,36);
      }
    });
  }
  function draw() {
    rect(0,0,720,420,'#0e192a');
    if (heat) heatmap();
    else skyline();
    label(heat ? '地价等高线  /  0 — 100' : '老城区  /  14 × 9',24,18,'#eef6ff',14,'left');
    label('画笔 · ' + names[tool],696,18,mint,13,'right');
    const p = plots[hover];
    const info = p ? (names[p.kind] || tiers[p.tier]) + '  ·  地价 ' + score(hover).toFixed(1) : '拖动可连续规划';
    label(info,24,404,'#ceddec',12,'left');
    label(heat ? '蓝色低价   →   红色高价' : '铁皮屋   →   40 蓝砖公寓   →   72 金顶豪宅',696,404,gold,12,'right');
  }

  function select(key) {
    tool = key;
    for (const [name,btn] of Object.entries(tools)) {
      btn.classList.toggle(name === 'smell' ? 'active-bad' : 'active-good', name === key);
      btn.setAttribute('aria-pressed', String(name === key));
    }
  }
  for (const key of Object.keys(tools)) tools[key].onclick = () => select(key);
  slider.oninput = () => { rate = Number(slider.value); rateLabel.textContent = rate.toFixed(2); };
  function setView(mode) {
    heat = mode;
    hover = -1;
    view.setAttribute('aria-pressed', String(heat));
    view.textContent = heat ? '🏙️ 切换到楼宇拔高视图' : '🔥 切换到纯地价等高热力图';
  }
  view.onclick = () => setView(!heat);
  function paint(e) {
    const box = canvas.getBoundingClientRect();
    const x = (e.clientX-box.left)*720/box.width, y = (e.clientY-box.top)*420/box.height;
    const row = Math.floor(heat ? (y-41)/38 : (y-74)/35);
    const col = Math.floor(heat ? (x-24)/48 : (x-34-(y-74)*9/35)/42);
    const previous = hover;
    hover = row >= 0 && row < rows && col >= 0 && col < cols ? row*cols+col : -1;
    if (pointer !== e.pointerId || hover < 0) return;
    const kind = tool === 'clear' ? null : tool;
    const start = plots[previous] || plots[hover];
    const dx = col - start.col, dy = row - start.row;
    const count = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let j = 1; j <= count; j++) {
      const i = Math.round(start.row + dy*j/count)*cols + Math.round(start.col + dx*j/count);
      if (plots[i].kind === kind) continue;
      Object.assign(plots[i], {kind, tier: 1, height: 0});
      field[i] = source[kind] || 0;
    }
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0 || pointer !== null) return;
    hover = -1;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    paint(e);
  };
  canvas.onpointermove = e => {
    if (pointer === null) return paint(e);
    if (pointer !== e.pointerId) return;
    for (const sample of e.getCoalescedEvents?.() || []) paint(sample);
    paint(e);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer === e.pointerId) pointer = null;
  };
  canvas.onpointerleave = () => { hover = -1; };
  reset.onclick = () => {
    field.fill(0);
    plots.forEach(p => Object.assign(p, {kind: null, tier: 1, height: 6+p.seed%4}));
    plots[4*cols+7].kind = 'park';
    field[4*cols+7] = source.park;
    slider.value = '0.22';
    slider.oninput();
    select('park');
    setView(false);
    metrics();
    draw();
  };
  function tick(now) {
    const dt = last == null ? 1/60 : Math.min(0.05,(now-last)/1000);
    last = now;
    time += dt;
    diffuse(dt);
    metrics();
    draw();
    frame = requestAnimationFrame(tick);
  }
  function run(visible) {
    cancelAnimationFrame(frame);
    last = null;
    if (visible) frame = requestAnimationFrame(tick);
  }
  reset.onclick();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => run(entries[entries.length-1].isIntersecting)).observe(canvas);
  } else run(true);
})();
