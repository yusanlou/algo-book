(() => {
  'use strict';
  const $ = id => document.getElementById('v46-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, TAU = 2 * Math.PI;
  const history = document.createElement('canvas');
  history.width = W;
  history.height = H;
  const ink = history.getContext('2d');
  const white = '#effaff', red = '#ff143c', green = '#20ff98';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const point = (x, y) => ({x, y});
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const walls = [];
  // 墙段按坐标递增排列。出口本身也是一段反射面。
  function wall(x, y, X, Y, door = false) {
    walls.push({x, y, X, Y, door, nx: +(x === X), ny: +(y === Y)});
  }
  wall(0, 0, W, 0);
  wall(0, H, W, H);
  wall(0, 0, 0, H);
  wall(W, 0, W, 44);
  wall(W, 44, W, 112, true);
  wall(W, 112, W, H);
  for (const [x, y, end] of [
    [160,0,96],[160,164,304],[160,370,H],[272,112,226],
    [444,0,140],[444,212,312],[560,110,248],[560,320,H],
    [650,186,340],[340,364,H]
  ]) wall(x, y, x, end);
  for (const [x, y, end] of [
    [0,164,90],[160,164,210],[0,304,160],[226,304,370],
    [272,112,380],[444,140,500],[444,312,506],[560,110,644],
    [650,186,W],[560,340,650],[226,54,338]
  ]) wall(x, y, end, y);
  const pillars = [[80,82],[82,234],[340,254],[498,236],[610,70],[250,364]];
  for (const [x,y] of pillars) {
    for (const d of [-14,14]) {
      wall(x-14,y+d,x+14,y+d);
      wall(x+d,y-14,x+d,y+14);
    }
  }

  // 用留出身体宽度的网格寻路，红怪听到隔墙的喊声也得绕过门口。
  const grid = Array.from({length: W*H/100}, (_, i) => {
    const p = point(i % (W/10)*10+5, Math.floor(i/(W/10))*10+5);
    return walls.some(w => Math.hypot(p.x-clamp(p.x,w.x,w.X),
      p.y-clamp(p.y,w.y,w.Y)) < 13) ? null : p;
  });
  function nearest(p) {
    let best = Infinity, index;
    grid.forEach((q,i) => {
      if (!q) return;
      const d = distance(p,q);
      if (d < best) { best = d; index = i; }
    });
    return index;
  }
  function route(from, to) {
    const start = nearest(from), end = nearest(to);
    const queue = [start], prev = new Int32Array(grid.length).fill(-1);
    prev[start] = start;
    for (let i = 0; i < queue.length && prev[end] < 0; i++) {
      const k = queue[i];
      for (const n of [k-1,k+1,k-W/10,k+W/10]) {
        if (grid[n] && prev[n] < 0) { prev[n] = k; queue.push(n); }
      }
    }
    const path = [];
    if (prev[end] >= 0) {
      for (let i = end; i !== start; i = prev[i]) path.push(grid[i]);
      path.push(grid[start]);
    }
    return path;
  }
  const hunters = [[95,115,115,265],[605,275,495,65]].map(([x,y,a,b]) =>
    ({x,y, patrol:[point(x,y),point(a,b)], leg:0, path:[], alert:0}));
  function alarm(h, origin) {
    if (!h.alert || h.target !== origin) h.path = route(h,origin);
    h.target = origin;
    h.alert = 7;
  }
  function move(h, dt) {
    if (h.alert) {
      h.alert = Math.max(0,h.alert-dt);
      if (!h.alert) h.path = [];
    }
    if (!h.alert && !h.path.length) {
      h.leg ^= 1;
      h.path = route(h,h.patrol[h.leg]);
    }
    let left = dt * (h.alert ? 35 : 6);
    while (left > 0 && h.path.length) {
      const p = h.path[h.path.length-1], d = distance(h,p);
      if (d <= left) { h.x=p.x; h.y=p.y; left-=d; h.path.pop(); }
      else { h.x+=(p.x-h.x)*left/d; h.y+=(p.y-h.y)*left/d; break; }
    }
  }

  let rays = [], flashes = [], source = point(370,196), time = 0, age = 0;
  let visible = !('IntersectionObserver' in window), frame = 0, last = 0;
  // HTML 的 min=36、step=8 会把 96 吸附到 100，也无法选到 160。
  const density = $('rays');
  density.step = '1';
  density.value = density.defaultValue;
  function labels() {
    $('val-rays').textContent = density.value + ' 条';
    $('val-bounce').textContent = $('bounce').value + ' 次';
  }
  density.oninput = $('bounce').oninput = labels;
  labels();

  function emit(loud) {
    const count = +density.value;
    age = 0;
    if (loud) hunters.forEach(h => alarm(h,source));
    for (let i=0; i<count; i++) {
      const angle = TAU*(i+0.17)/count;
      rays.push({...source, origin:source, vx:Math.cos(angle), vy:Math.sin(angle),
        range:loud ? 1320 : 238, speed:loud ? 385 : 265,
        left:+$('bounce').value, color:white, power:loud ? 1 : 0.87});
    }
    draw();
    wake();
  }

  function line(c,x,y,X,Y,color,width,alpha) {
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(X,Y);
    c.stroke();
  }
  function glow(c,x,y,r,color,alpha) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(0.24,color+'66');
    g.addColorStop(1,color+'00');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  const eps = 1e-6;
  function advance(r,dt) {
    let travel = Math.min(r.range, r.speed*dt);
    r.range -= travel;
    // 每次只走到最近交点，反射后继续走完本帧剩余距离。
    while (travel > eps) {
      let t = travel, hit = null, beast = null, nx = 0, ny = 0;
      for (const w of walls) {
        const d = w.nx ? (w.x-r.x)/r.vx : (w.y-r.y)/r.vy;
        if (!(d > eps && d <= t)) continue;
        const s = w.nx ? r.y+d*r.vy : r.x+d*r.vx;
        if (s < (w.nx ? w.y : w.x)-eps || s > (w.nx ? w.Y : w.X)+eps) continue;
        if (hit && Math.abs(d-t)<eps) { nx ||= w.nx; ny ||= w.ny; }
        else { nx=w.nx; ny=w.ny; }
        hit=w;
        t=d;
      }
      for (const h of hunters) {
        const dx=h.x-r.x, dy=h.y-r.y;
        const along=dx*r.vx+dy*r.vy, cross=dx*r.vy-dy*r.vx;
        if (Math.abs(cross)>12) continue;
        const half=Math.sqrt(144-cross*cross);
        let d=along-half;
        if (d<=eps && dx*dx+dy*dy<144-eps) d=along+half;
        if (d>eps && d<=t) {
          t=d; beast=h;
          nx=(d*r.vx-dx)/12; ny=(d*r.vy-dy)/12;
        }
      }
      const x=r.x, y=r.y;
      r.x+=t*r.vx; r.y+=t*r.vy;
      travel-=t;
      const a=r.power*Math.min(1,(r.range+travel+12)/65);
      line(ink,x,y,r.x,r.y,r.color,3.6,a*0.11);
      line(ink,x,y,r.x,r.y,r.color,1.1,a);
      if (!hit && !beast) break;
      if (beast) { r.color=red; alarm(beast,r.origin); }
      else if (hit.door) r.color=green;
      flashes.push({x:r.x,y:r.y,w:beast ? null : hit,
        color:beast ? red : hit.door ? green : white,life:1});
      if (!r.left--) return false;
      if (!beast && nx && ny) { // 正中直角，同时反射两次
        r.vx=-r.vx; r.vy=-r.vy;
      } else {
        const dot=r.vx*nx+r.vy*ny;
        r.vx-=2*dot*nx;
        r.vy-=2*dot*ny;
      }
      r.power = r.color===white ? r.power*0.83 : 1;
      // 从圆周向外出发，避免浮点误差造成重复碰撞。
      if (beast) {
        const radius = r.vx*nx+r.vy*ny > 0 ? 12.001 : 11.999;
        r.x=beast.x+nx*radius;
        r.y=beast.y+ny*radius;
      }
    }
    return r.range>eps;
  }
  function black() {
    ink.globalAlpha=1;
    ink.fillStyle='#000';
    ink.fillRect(0,0,W,H);
  }
  function tick(dt) {
    time+=dt; age+=dt;
    hunters.forEach(h => move(h,dt));
    ink.globalAlpha=1-Math.exp(-5.6*dt);
    ink.fillStyle='#000';
    ink.fillRect(0,0,W,H);
    flashes=flashes.filter(f => (f.life-=dt*2.4)>0);
    rays=rays.filter(r => advance(r,dt));
    if (!rays.length && !flashes.length && age>4.6) black();
  }
  function draw() {
    ctx.globalAlpha=1;
    ctx.drawImage(history,0,0);
    if ($('opt-reveal').checked) {
      for (const w of walls) {
        line(ctx,w.x,w.y,w.X,w.Y,w.door ? green : '#91afc6',w.door ? 9 : 4,w.door ? .8 : .32);
      }
      ctx.globalAlpha=.12;
      ctx.fillStyle='#91afc6';
      pillars.forEach(([x,y]) => ctx.fillRect(x-14,y-14,28,28));
      for (const h of hunters) {
        glow(ctx,h.x,h.y,29,red,.62+.16*Math.sin(time*4));
        ctx.beginPath();
        ctx.arc(h.x,h.y,12,0,TAU);
        ctx.strokeStyle=red;
        ctx.lineWidth=1.4;
        ctx.stroke();
        for (const d of [-1,1]) line(ctx,h.x+6*d,h.y-2,h.x+2*d,h.y,red,2,1);
      }
    }
    for (const {x,y,w,color,life} of flashes) {
      const len=7+15*(1-life);
      glow(ctx,x,y,22,color,life*.7);
      if (w) {
        const X=clamp(x,w.x,w.X), Y=clamp(y,w.y,w.Y);
        line(ctx,Math.max(w.x,X-len),Math.max(w.y,Y-len),
          Math.min(w.X,X+len),Math.min(w.Y,Y+len),color,2.3,life);
      }
      glow(ctx,x,y,5,white,life);
    }
    for (const r of rays) {
      const a=r.power*Math.min(1,r.range/45);
      line(ctx,r.x,r.y,r.x-r.vx*2,r.y-r.vy*2,r.color,2,a);
      if (r.color!==white) glow(ctx,r.x,r.y,9,r.color,a);
    }
    const pulse=Math.exp(-age*4);
    glow(ctx,source.x,source.y,14+26*pulse,white,.35+.5*pulse);
    glow(ctx,source.x,source.y,5,white,1);
    ctx.beginPath();
    ctx.arc(source.x,source.y,7+age*26,0,TAU);
    ctx.strokeStyle=white;
    ctx.globalAlpha=pulse;
    ctx.lineWidth=1;
    ctx.stroke();
    const alert=hunters.filter(h=>h.alert).length;
    const status=alert ? '警报 · '+alert+' 只追踪中' : '潜伏静默';
    if ($('metric-alert').textContent!==status) {
      $('metric-alert').textContent=status;
      $('box-danger').classList.toggle('bad',!!alert);
      $('metric-alert').style.color=alert ? '#ff3654' : '';
    }
    const count=rays.length+' 条';
    if ($('metric-rays').textContent!==count) $('metric-rays').textContent=count;
  }
  function wake() {
    if (visible && !document.hidden && !frame) frame=requestAnimationFrame(loop);
  }
  function loop(now) {
    frame=0;
    const dt=last ? Math.min(.05,(now-last)/1000) : 1/60;
    last=now;
    tick(dt);
    draw();
    if (rays.length || age<4.8 || hunters.some(h=>h.alert) || $('opt-reveal').checked) wake();
    else last=0;
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame=last=0;
    wake();
  }
  $('pulse-step').onclick=()=>emit(false);
  $('pulse-shout').onclick=()=>emit(true);
  $('opt-reveal').onchange=()=>{ draw(); wake(); };
  $('clear').onclick=()=>{
    rays=[]; flashes=[]; age=5;
    black();
    draw();
  };
  canvas.onclick=e=>{
    const b=canvas.getBoundingClientRect();
    source=point(clamp((e.clientX-b.left)*W/b.width,.01,W-.01),
      clamp((e.clientY-b.top)*H/b.height,.01,H-.01));
    emit(false);
  };
  document.addEventListener('visibilitychange',sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;
      sync();
    }).observe(canvas);
  }
  black();
  emit(false);
  // 首屏直接停在第一圈声波照亮墙角的瞬间，滚入视口再继续。
  for (let i=0;i<22;i++) tick(1/60);
  draw();
})();
