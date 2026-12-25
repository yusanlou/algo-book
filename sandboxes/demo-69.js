(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v69-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const levels = [get('v69-map-1'), get('v69-map-2')];
  const reveal = get('v69-show-cut'), reset = get('v69-reset');
  const flowBox = get('v69-box-flow'), tntBox = get('v69-box-tnt');
  const supply = get('v69-metric-flow'), initial = get('v69-metric-init');
  const spent = get('v69-metric-tnt'), cutInfo = get('v69-metric-cut');
  const log = get('v69-log');
  const W = 720, H = 420, dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.scale(canvas.width / W, canvas.height / H);

  const maps = [
    {
      title: '双桥欺诈阵', hint: '试试炸掉 12 吨大桥，看看哪条支线会接手运输。',
      nodes: { S:[60,210], A:[252,157], B:[252,325], D:[476,94], E:[476,320], T:[660,210] },
      links: [['SA',12], ['SB',5], ['BA',9], ['AD',4], ['AE',3], ['DT',8], ['ET',6]],
      faces: ['SAB', 'ADTE'], top: 'SADT', bottom: 'SBAET'
    },
    {
      title: '交叉迂回铁路网', hint: '中间的 B 站能向三处调车。想省炸药，数数要塞有几个入口。',
      nodes: { S:[60,210], A:[253,70], B:[253,210], C:[253,350],
        D:[480,103], E:[480,317], T:[660,210] },
      links: [['SA',8], ['SB',6], ['SC',6], ['AB',4], ['BC',3], ['AD',5],
        ['BD',3], ['BE',4], ['CE',2], ['DT',10], ['ET',9]],
      faces: ['SAB', 'SBC', 'ABD', 'BCE', 'BDTE'], top: 'SADT', bottom: 'SCET'
    }
  ];
  let map, edges, result, minimum, startFlow, hover, sparks;
  let show = false, time = 0, frame = 0, previous = 0;

  // 每座桥各有一条反向残差边，退回的流量可以重新分配。
  function solve(unit = false) {
    const graph = Object.fromEntries(Object.keys(map.nodes).map(id => [id, []]));
    const arcs = edges.map(({u, v, cap}) => {
      const forward = {from:u, to:v, left:unit ? Number(cap > 0) : cap};
      const back = {from:v, to:u, left:0, reverse:forward};
      forward.reverse = back;
      graph[u].push(forward);
      graph[v].push(back);
      return forward;
    });
    let total = 0;
    while (true) {
      const parent = new Map([['S', null]]);
      const queue = ['S'];
      for (const u of queue) {
        for (const arc of graph[u]) {
          if (arc.left <= 0 || parent.has(arc.to)) continue;
          parent.set(arc.to, arc);
          queue.push(arc.to);
        }
      }
      if (!parent.has('T')) {
        const side = new Set(queue);
        const cut = edges.filter(e => e.cap && side.has(e.u) && !side.has(e.v));
        return {total, side, cut, flows:arcs.map(a => a.reverse.left)};
      }
      const path = [];
      for (let a = parent.get('T'); a; a = parent.get(a.from)) path.push(a);
      const delta = Math.min(...path.map(a => a.left));
      for (const a of path) {
        a.left -= delta;
        a.reverse.left += delta;
      }
      total += delta;
    }
  }

  function active(button, on) {
    button.classList.toggle('active-good', on);
    button.setAttribute('aria-pressed', String(on));
  }

  function update(message) {
    result = solve();
    const {total, cut} = result;
    const count = edges.filter(e => !e.cap).length;
    if (!count) startFlow = total;
    supply.textContent = total + ' 吨/秒';
    initial.textContent = '初始极限最大流：' + startFlow + ' 吨/秒';
    spent.textContent = count + ' 包炸药';
    cutInfo.textContent = '开局最少 ' + minimum + ' 包 · 当前最小割 ' + total + ' 吨/秒';
    for (const [box, good] of [[flowBox, !total], [tntBox, count <= minimum]]) {
      box.classList.toggle('good', good);
      box.classList.toggle('bad', !good);
    }
    active(reveal, show);
    const details = cut.map(e => e.u + '→' + e.v + '（' + e.cap + '）').join('、');
    log.textContent = !total
      ? '行动成功！前线补给归零。' + (count === minimum ? '炸药用量最少！' : '再试试只用 ' + minimum + ' 包。')
      : message + (show ? ' 金线标出的可用桥：' + details + '，合计 ' + total + ' 吨/秒。'
        : ' 满载的桥会变红。点击铁路或数字即可炸断，再点修复。');
    draw();
  }

  function load(index) {
    map = maps[index];
    levels.forEach((button, i) => active(button, i === index));
    edges = map.links.map(([[u,v], cap]) => {
      const [x,y] = map.nodes[u], [endX,endY] = map.nodes[v];
      const dx = endX - x, dy = endY - y, len = Math.hypot(dx, dy);
      const point = t => [x + dx*t, y + dy*t];
      return {u,v,cap,original:cap,x,y,dx,dy,len,point,label:point(.58)};
    });
    minimum = solve(true).total; // 每条边权重为 1 时，最小割才是最少炸药数。
    sparks = [];
    hover = null;
    show = false;
    update(map.hint);
  }

  const gold = '#ffce60', red = '#ff5364', cyan = '#5be4ef', green = '#72f5bc';
  const ink = '#0c1725', muted = '#94adbf';
  function line(x,y,a,b,color,width = 1) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(a,b);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function text(value,x,y,color,size = 13) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(value,x,y);
  }

  function rail(e, flow) {
    const {x,y,dx,dy,len,cap,original} = e;
    const ratio = cap ? flow / cap : 0;
    const color = !cap ? '#925165' : ratio === 1 ? red : flow ? cyan : '#637d93';
    const width = 3 + original * .65;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(dy,dx));
    if (hover === e) line(0,0,len,0,'#ffffff46',width + 13);
    if (!cap) ctx.setLineDash([7,8]);
    line(0,0,len,0,color,width);
    line(0,0,len,0,ink,width - 2);
    ctx.setLineDash([]);
    if (flow) {
      const gap = 94 - 53 * ratio;
      ctx.shadowColor = ratio === 1 ? gold : cyan;
      ctx.shadowBlur = 9;
      for (let p = time * (24 + 58 * ratio) % gap; p < len - 14; p += gap) {
        if (p > 16) line(p-10,0,p,0,ratio === 1 ? gold : '#ceffff',3);
      }
      ctx.shadowBlur = 0;
    }
    const tip = len - 28;
    line(tip-9,-6,tip,0,color,3);
    line(tip-9,6,tip,0,color,3);
    ctx.restore();
  }

  // 沿平面图各区域连接分界点，避免用一条固定直线误穿同侧桥梁。
  function partition() {
    const {side,cut} = result;
    const boundary = edges.filter(e => side.has(e.u) !== side.has(e.v));
    const onPath = (path,e) => path.includes(e.u+e.v) || path.includes(e.v+e.u);
    ctx.save();
    ctx.setLineDash([7,5]);
    ctx.lineDashOffset = -time * 20;
    ctx.globalAlpha = .78 + .22 * Math.sin(time * 5);
    ctx.shadowBlur = 8;
    ctx.shadowColor = red;
    function segment(e, x, y) {
      const [a,b] = e.point(.31);
      const live = cut.includes(e);
      line(a,b,x,y,live ? gold : '#bf687b',live ? 3 : 1.5);
    }
    for (const face of map.faces) {
      const crossing = boundary.filter(e => onPath(face + face[0],e));
      const center = axis => [...face].reduce((sum,id) => sum + map.nodes[id][axis],0) / face.length;
      for (const e of crossing) segment(e,center(0),center(1));
    }
    for (const e of boundary) {
      const [x] = e.point(.31);
      if (onPath(map.top,e)) segment(e,x,39);
      if (onPath(map.bottom,e)) segment(e,e.u === 'B' ? 346 : x,382);
    }
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = ink;
    ctx.fillRect(0,0,W,H);
    for (let x=0; x<W; x+=24) line(x,0,x,H,'#1a2b3b');
    for (let y=0; y<H; y+=24) line(0,y,W,y,'#1a2b3b');
    text(map.title,98,20,'#e2efff',16);
    text(show ? '青绿 S 侧   /   红色 T 侧   ·   金线标出最小割' : '蓝色 运输中    /    红色 满载    /    虚线 已炸断',535,20,muted);
    edges.forEach((e,i) => rail(e,result.flows[i]));
    if (show) partition();
    edges.forEach((e,i) => {
      const [x,y] = e.label, f = result.flows[i];
      const color = !e.cap ? red : f === e.cap ? gold : cyan;
      ctx.fillStyle = '#101f30';
      ctx.fillRect(x-36,y-12,72,24);
      ctx.strokeStyle = hover === e ? 'white' : color;
      ctx.lineWidth = show && result.cut.includes(e) ? 2.5 : 1;
      ctx.strokeRect(x-36,y-12,72,24);
      text((e.cap ? '' : '× ') + f + ' / ' + e.cap + ' 吨',x,y,color);
    });
    for (const [id,[x,y]] of Object.entries(map.nodes)) {
      const base = id === 'S' || id === 'T';
      const color = show ? (result.side.has(id) ? green : red) : base ? gold : '#c5dbe8';
      ctx.beginPath();
      ctx.arc(x,y,base ? 22 : 16,0,Math.PI*2);
      ctx.fillStyle = '#172738';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(id,x,y,color,17);
      if (base) text(id === 'S' ? '敌军大本营' : '前线要塞',x,y+39,color);
    }
    text(result.total ? '目标  ·  用最少的炸药切断前线补给' : '★  行动成功！前线补给 0 吨/秒  ★',
      360,400,result.total ? muted : green,result.total ? 14 : 18);
    for (const p of sparks) {
      const t = time - p.start;
      const x = p.x + t*p.vx, y = p.y + t*p.vy + 145*t*t;
      ctx.globalAlpha = Math.max(0,1-t/.85);
      line(x,y,x-p.vx*.045,y-p.vy*.045,p.color,3);
    }
    ctx.globalAlpha = 1;
  }

  function burst(x,y,colors) {
    for (let i=0; i<32; i++) {
      const angle = Math.random()*Math.PI*2, speed = 40 + Math.random()*155;
      sparks.push({x,y,start:time,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),
        color:colors[i % colors.length]});
    }
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX-rect.left)*W/rect.width, y = (event.clientY-rect.top)*H/rect.height;
    const label = edges.find(e => Math.abs(x-e.label[0])<=36 && Math.abs(y-e.label[1])<=12);
    if (label) return label;
    let best = 14, match = null;
    for (const e of edges) {
      const t = ((x-e.x)*e.dx + (y-e.y)*e.dy)/(e.len*e.len);
      if (t*e.len < 17 || (1-t)*e.len < 17) continue;
      const [a,b] = e.point(t), distance = Math.hypot(x-a,y-b);
      if (distance < best) { best = distance; match = e; }
    }
    return match;
  }
  canvas.addEventListener('pointermove', event => { hover = hit(event); });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('click', event => {
    const e = hit(event);
    if (!e) return;
    const before = result.total;
    e.cap = e.cap ? 0 : e.original;
    burst(...e.label,e.cap ? [green,cyan] : [red,gold,'white']);
    update((e.cap ? '已修复 ' : '已炸断 ') + e.u + '→' + e.v + '。');
    if (before && !result.total) {
      for (const x of [155,360,565]) burst(x,190,[green,gold,cyan]);
    }
  });
  levels.forEach((button,i) => button.addEventListener('click', () => load(i)));
  reset.addEventListener('click', () => load(maps.indexOf(map)));
  reveal.addEventListener('click', () => {
    show = !show;
    update(show ? '已按剩余运力重新划分两侧。' : '已隐藏割线。');
  });

  function tick(now) {
    if (previous) time += Math.min(.05,(now-previous)/1000);
    previous = now;
    sparks = sparks.filter(p => time - p.start < .85);
    draw();
    frame = requestAnimationFrame(tick);
  }
  load(0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !frame) frame = requestAnimationFrame(tick);
      if (!entry.isIntersecting) {
        cancelAnimationFrame(frame);
        previous = frame = 0;
      }
    }).observe(canvas);
  } else frame = requestAnimationFrame(tick);
})();
