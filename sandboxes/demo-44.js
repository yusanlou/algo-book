(() => {
  'use strict';
  const $ = id => document.getElementById('v44-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'), W = 720, H = 420;
  const PI = Math.PI, TAU = PI * 2, L = 57, R = 8, limit = 1680;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gravity = $('opt-grav'), pause = $('pause');
  const presets = {
    loop: {name:'01   /   无限落体', a:[360,380,-90], b:[360,40,90], shot:[360,94,0,150]},
    fling: {name:'02   /   借势飞跃', a:[155,375,-90], b:[600,315,-135], shot:[155,65,0,180], goal:[82,207]},
    ricochet: {name:'03   /   拐弯狙击', a:[295,310,180], b:[547,310,-90], shot:[52,310,680,0], goal:[547,76]}
  };
  const gates = ['A','B'].map((id,i) => ({
    id, color:i ? '#ff8a26' : '#219aff', light:i ? '#ffe099' : '#94edff',
    input:$('ang'+id), label:$('val-ang'+id)
  }));
  let mode, scene, balls, sparks, jumps, peak, time = 0, next, success, drag;
  let paused = false, visible = false, frame = 0, last = null, debt = 0;
  const layer = document.createElement('canvas');
  layer.width = W; layer.height = H;
  const bg = layer.getContext('2d');

  function orient(p) {
    p.angle = Number(p.input.value) * PI / 180;
    p.nx = Math.cos(p.angle); p.ny = Math.sin(p.angle);
    p.label.textContent = p.input.value + '°';
    const mx = 14 + L * Math.abs(p.ny), my = 14 + L * Math.abs(p.nx);
    p.x = clamp(p.x, mx, W-mx); p.y = clamp(p.y, my, H-my);
  }
  function speed(b) { return Math.hypot(b.vx,b.vy); }
  function fire() {
    const [x,y,vx,vy] = scene.shot;
    if (balls.length >= 12) balls.shift();
    balls.push({x,y,vx,vy,age:0,trail:[],segment:0});
    peak = Math.max(peak,Math.hypot(vx,vy));
    next = Infinity;
  }
  function reset(key) {
    mode = key; scene = presets[key];
    balls = []; sparks = []; jumps = peak = 0; success = -1; drag = null;
    gravity.checked = key !== 'ricochet';
    gates.forEach((p,i) => {
      [p.x,p.y,p.input.value] = i ? scene.b : scene.a;
      orient(p); p.flash = 0;
    });
    for (const k in presets) $('preset-'+k).classList.toggle('active-good',k === key);
    backdrop(); fire(); setPaused(false);
  }
  function burst(x,y,color,count,angle) {
    for (let i=0;i<count;i++) {
      const a = angle + (Math.random()-.5)*PI, s = 55+Math.random()*225;
      sparks.push({x,y,vx:s*Math.cos(a),vy:s*Math.sin(a),color,life:.2+Math.random()*.28});
    }
    if (sparks.length>600) sparks.splice(0,sparks.length-600);
  }
  // Signed distances give the segment intersection parameter. Only the front can enter.
  function cross(b,dx,dy) {
    let hit, t = Infinity;
    for (const p of gates) {
      const d = (b.x-p.x)*p.nx + (b.y-p.y)*p.ny;
      const dn = dx*p.nx + dy*p.ny;
      if (d < 0 || dn >= 0 || d+dn > 0) continue;
      const f = -d/dn;
      const u = -(b.x+f*dx-p.x)*p.ny + (b.y+f*dy-p.y)*p.nx;
      if (Math.abs(u)<=L && f<t) { hit=p; t=f; }
    }
    if (!hit) { b.x+=dx; b.y+=dy; return; }
    const out = hit===gates[0] ? gates[1] : gates[0];
    const dAng = out.angle - (hit.angle + PI);
    const c = Math.cos(dAng), s = Math.sin(dAng);
    const x = b.x+t*dx, y = b.y+t*dy;
    const ox = out.x+(x-hit.x)*c-(y-hit.y)*s;
    const oy = out.y+(x-hit.x)*s+(y-hit.y)*c;
    trace(b,x,y); b.segment++; trace(b,ox,oy);
    // Carry the unspent displacement through the same rotation.
    b.x = ox+out.nx+(1-t)*(dx*c-dy*s);
    b.y = oy+out.ny+(1-t)*(dx*s+dy*c);
    [b.vx,b.vy] = [b.vx*c-b.vy*s,b.vx*s+b.vy*c];
    hit.flash = out.flash = 1;
    burst(x,y,hit.color,19,hit.angle); burst(ox,oy,out.color,24,out.angle);
    jumps++;
  }
  function trace(b,x,y) {
    b.trail.push({x,y,t:time,k:b.segment});
    while (b.trail.length && time-b.trail[0].t>.235) b.trail.shift();
  }
  function advance(b,dt) {
    b.age+=dt;
    if (gravity.checked) b.vy+=900*dt;
    const v = speed(b);
    if (v>limit) { b.vx*=limit/v; b.vy*=limit/v; }
    peak = Math.max(peak,Math.min(v,limit));
    trace(b,b.x,b.y);
    cross(b,b.vx*dt,b.vy*dt);
    if (scene.goal && Math.hypot(b.x-scene.goal[0],b.y-scene.goal[1])<22) {
      success=time+.55;
      burst(b.x,b.y,'#68ffcc',32,0); burst(b.x,b.y,'#fffac4',32,PI);
      return false;
    }
    const {x,y} = b;
    const wall = mode==='ricochet' && x>318 && x<410;
    const rock = mode==='fling' && ((x<118 && y>236) || (x>213 && x<436 && y>252) || x+y>933);
    if (wall || rock || x<R || x>W-R || y<R || y>H-R || (b.age>12 && !b.segment)) {
      burst(x,y,'#8fb8cb',13,Math.atan2(-b.vy,-b.vx));
      return false;
    }
    return true;
  }
  function step(dt) {
    time+=dt;
    for (const p of gates) p.flash=Math.max(0,p.flash-dt*4);
    sparks = sparks.filter(p => {
      p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt;
      return p.life>0;
    });
    balls=balls.filter(b=>advance(b,dt));
    if (!balls.length) {
      if (next===Infinity) next=time+.52;
      if (time>=next) fire();
    }
  }

  function line(g,x,y,X,Y,color,width=1) {
    g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y);
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  }
  function disc(x,y,r,color,ring=0) {
    ctx.beginPath(); ctx.arc(x,y,r,0,TAU);
    if (ring) { ctx.strokeStyle=color; ctx.lineWidth=ring; ctx.stroke(); }
    else { ctx.fillStyle=color; ctx.fill(); }
  }
  function slab(points) {
    bg.save(); bg.beginPath();
    for (const [x,y] of points) bg.lineTo(x,y);
    bg.closePath(); bg.fillStyle='#122337'; bg.fill(); bg.clip();
    for (let i=-H;i<W;i+=15) line(bg,i,H,i+H,0,'#20374c',5);
    bg.strokeStyle='#708fa8'; bg.lineWidth=4;
    bg.beginPath(); for (const [x,y] of points) bg.lineTo(x,y);
    bg.closePath(); bg.stroke(); bg.restore();
  }
  function backdrop() {
    const grad=bg.createRadialGradient(360,200,10,360,210,420);
    grad.addColorStop(0,'#102439'); grad.addColorStop(1,'#040a15');
    bg.fillStyle=grad; bg.fillRect(0,0,W,H);
    for(let i=0;i<W;i+=20) {
      const color=i%100 ? '#71caff0a':'#71caff17';
      line(bg,i+.5,0,i+.5,H,color); line(bg,0,i+.5,W,i+.5,color);
      if (!(i%100)) for(let j=100;j<H;j+=100) {
        line(bg,i-3,j,i+3,j,'#436177'); line(bg,i,j-3,i,j+3,'#436177');
      }
    }
    if(mode==='ricochet') {
      slab([[326,0],[402,0],[402,H],[326,H]]);
      for(let y=25;y<H;y+=74) {
        bg.fillStyle='#091623'; bg.fillRect(336,y,56,48);
        line(bg,349,y+24,379,y+24,'#ffb759',3);
      }
    } else if(mode==='fling') {
      slab([[0,244],[110,244],[110,H],[0,H]]);
      slab([[221,260],[428,260],[428,H],[221,H]]);
      slab([[524,H],[720,224],[720,H]]);
      line(bg,6,244,104,244,'#67ffd3',3);
    } else {
      for(const x of [250,470]) {
        line(bg,x,40,x,380,'#30516b');
        for(let y=40;y<=380;y+=10) line(bg,x,y,x+(x<360?-1:1)*(y%50?4:12),y,'#45637d');
      }
    }
    bg.font='bold 14px monospace'; bg.fillStyle='#b5d5e9';
    bg.fillText(scene.name,20,29);
    for(const x of [8,W-8]) for(const y of [8,H-8]) {
      line(bg,x,y,x+(x<W/2?16:-16),y,'#61859c',2);
      line(bg,x,y,x,y+(y<H/2?16:-16),'#61859c',2);
    }
  }
  function portal(p) {
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.angle);
    const pulse=.5+.5*Math.sin(time*5), r=6+pulse*2+p.flash*5;
    ctx.shadowColor=p.color; ctx.shadowBlur=16+p.flash*14;
    ctx.beginPath(); ctx.ellipse(0,0,r,L,0,0,TAU);
    ctx.fillStyle='#030a19'; ctx.fill();
    ctx.strokeStyle=p.color; ctx.lineWidth=5; ctx.stroke();
    ctx.strokeStyle=p.light; ctx.lineWidth=1.6; ctx.stroke();
    ctx.shadowBlur=0;
    for(let i=0;i<42;i++) {
      const f=(i/42+time*(.35+.07*(i%4)))%1;
      const a=f*TAU;
      disc((r+3+5*Math.sin(i*37))*Math.cos(a), (L+5)*Math.sin(a),i%3?1:1.7,i%3?p.color:p.light);
    }
    const tip=30+pulse*4;
    line(ctx,13,0,tip,0,p.light,2);
    for(const sign of [-1,1]) {
      line(ctx,tip,0,tip-7,sign*6,p.light,2);
      line(ctx,-5,sign*(L+8),5,sign*(L+8),p.color,3);
    }
    ctx.restore();
  }
  function orb(x,y) {
    ctx.shadowColor='#60eaff'; ctx.shadowBlur=16;
    disc(x,y,R,'#72eeff'); disc(x,y,R-2,'#fff');
    ctx.shadowBlur=0;
  }
  function drawBall(b) {
    const v=speed(b);
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    b.trail.forEach((pt,i,arr)=>{
      const q=arr[i+1] || {x:b.x,y:b.y,k:b.segment};
      if(q.k!==pt.k) return;
      const f=clamp(1-(time-pt.t)/.235,0,1);
      const hue=190+(1-f)*330*v/limit;
      line(ctx,pt.x,pt.y,q.x,q.y,`hsla(${hue},100%,56%,${f*.48})`,15*f);
      line(ctx,pt.x,pt.y,q.x,q.y,`hsla(${hue},100%,74%,${f*.8})`,5*f);
    });
    ctx.restore();
    for(const p of gates) {
      const d=(b.x-p.x)*p.nx+(b.y-p.y)*p.ny;
      const u=-(b.x-p.x)*p.ny+(b.y-p.y)*p.nx;
      if(d<0 || d>R || Math.abs(u)>L) continue;
      for(const g of gates) {
        ctx.save(); ctx.translate(g.x,g.y); ctx.rotate(g.angle);
        ctx.beginPath(); ctx.rect(0,-L-R,40,2*(L+R)); ctx.clip();
        if(g===p) orb(d,u); else orb(-d,-u);
        ctx.restore();
      }
      return;
    }
    orb(b.x,b.y);
  }
  function draw() {
    ctx.drawImage(layer,0,0);
    if(scene.goal) {
      const [x,y]=scene.goal;
      disc(x,y,20+3*Math.sin(time*5),'#65ffbe88',1);
      disc(x,y,14,'#69ffca',2); disc(x,y,5,'#ccffea');
      if(success>time) disc(x,y,22+(.55-success+time)*90,'#94ffdb',2);
    } else {
      for(let i=0;i<9;i++) {
        const y=85+(i*30+time*85)%250;
        for(const x of [275,445]) for(const dir of [-1,1])
          line(ctx,x,y,x+dir*6,y-6,'#59ceff55',2);
      }
    }
    gates.forEach(portal); balls.forEach(drawBall);
    for(const p of sparks) {
      ctx.globalAlpha=Math.min(1,p.life*4);
      line(ctx,p.x,p.y,p.x-p.vx*.03,p.y-p.vy*.03,p.color,2);
    }
    ctx.globalAlpha=1; ctx.textAlign='right'; ctx.font='bold 14px monospace';
    ctx.fillStyle='#85f9dd';
    const v=Math.round(Math.max(0,...balls.map(speed)));
    ctx.fillText(paused?'Ⅱ  暂停':success>time?'◎  命中':(v===limit?'极速  ':'')+v+' px/s',700,29);
    ctx.textAlign='left';
    for(const [id,value] of [['jumps',jumps+' 次'],['spd',Math.round(peak)+' px/s']]) {
      const el=$('metric-'+id);
      if(el.textContent!==value) el.textContent=value;
    }
  }

  function tick(now) {
    debt+=last===null?0:Math.min(.08,(now-last)/1000); last=now;
    while(debt>=1/180) { step(1/180); debt-=1/180; }
    draw(); frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame); last=null;
    if(visible && !paused && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function setPaused(value) {
    paused=value; pause.textContent=value?'▶ 继续':'⏸ 暂停';
    draw(); sync();
  }
  function point(e) {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
  }
  function pick({x,y}) {
    return gates.find(p=>Math.abs((x-p.x)*p.nx+(y-p.y)*p.ny)<23 &&
      Math.abs((y-p.y)*p.nx-(x-p.x)*p.ny)<L+10);
  }
  canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',e=>{
    const pt=point(e), p=pick(pt);
    if(!p || drag || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={p,id:e.pointerId,x:pt.x-p.x,y:pt.y-p.y};
    canvas.style.cursor='grabbing';
  });
  canvas.addEventListener('pointermove',e=>{
    const pt=point(e);
    if(!drag) { canvas.style.cursor=pick(pt)?'grab':'default'; return; }
    if(e.pointerId!==drag.id) return;
    drag.p.x=pt.x-drag.x; drag.p.y=pt.y-drag.y;
    orient(drag.p); draw();
  });
  canvas.addEventListener('lostpointercapture',()=>{
    drag=null; canvas.style.cursor='grab';
  });
  gates.forEach(p=>p.input.addEventListener('input',()=>{ orient(p); draw(); }));
  for(const key in presets) $('preset-'+key).addEventListener('click',()=>reset(key));
  $('shoot').addEventListener('click',()=>{ fire(); setPaused(false); });
  pause.addEventListener('click',()=>setPaused(!paused));
  document.addEventListener('visibilitychange',sync);
  reset('loop');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting; sync();
    }).observe(canvas);
  } else { visible=true; sync(); }
})();
