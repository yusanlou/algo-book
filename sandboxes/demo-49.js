(() => {
  'use strict';
  const $ = id => document.getElementById('v49-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const c = canvas.getContext('2d'), W = 360, H = 210, TAU = 2 * Math.PI;
  const {sin, cos, hypot, floor, random} = Math;
  function layer(scale) {
    const el = document.createElement('canvas');
    el.width = W * scale;
    el.height = H * scale;
    return el.getContext('2d');
  }
  const sky = layer(2), terrain = layer(1), pixels = terrain.createImageData(W,H);
  const turf = layer(2);
  turf.scale(2,2);
  const field = new Uint8Array(W * H); // 空气、岩土、冰、焦炭
  const solid = (x,y) => x >= 0 && y >= 0 && x < W && y < H && field[floor(y)*W + floor(x)];
  const noise = (x,y) => {
    const v = sin(x*127.1 + y*311.7)*43758.5453;
    return v - floor(v);
  };
  function oval(g,x,y,rx,ry,color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x,y,rx,ry,0,0,TAU);
    g.fill();
  }
  function line(g,x,y,u,v,color,width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(u,v);
    g.stroke();
  }
  sky.scale(2,2);
  const sunset = sky.createLinearGradient(0,0,0,H);
  ['#4098df','#83d8f4','#ffdfae','#ffa481','#997bc0'].forEach((v,i)=>sunset.addColorStop(i/4,v));
  sky.fillStyle = sunset;
  sky.fillRect(0,0,W,H);
  const glow = sky.createRadialGradient(265,55,11,265,55,87);
  glow.addColorStop(0,'#fff7b9');
  glow.addColorStop(1,'#ffbb7400');
  sky.fillStyle = glow;
  sky.fillRect(0,0,W,H);
  oval(sky,265,55,16,16,'#ffffda');
  for (const [x,y,s] of [[25,31,1],[133,17,.55],[322,43,.85],[222,65,.45],[1,82,.6]]) {
    for (const [dx,dy,r] of [[0,0,12],[15,-5,16],[32,0,10],[43,3,6],[19,5,32]]) {
      oval(sky,x+dx*s,y+dy*s,r*s,(r===32?5:r*.78)*s,'#fffaf0ce');
    }
  }
  for (let j=0;j<3;j++) {
    sky.fillStyle = ['#dc9da4','#ab85a3','#796da0'][j];
    sky.beginPath();
    sky.moveTo(0,H);
    for (let x=0;x<=W;x+=4) {
      sky.lineTo(x,128+j*24+17*sin(x*.04+j*4)+7*sin(x*.11+j)+6*noise(x,j));
    }
    sky.lineTo(W,H);
    sky.fill();
  }
  for (let i=0;i<48;i++) {
    const x=noise(i,5)*W, y=195+noise(i,2)*17;
    oval(sky,x,y,28,10+noise(i,4)*13,'#ffe2dc40');
  }
  for (let i=0;i<5;i++) {
    const x=188+i*9, y=34+sin(i)*5-i*2;
    for (const d of [-1,1]) line(sky,x,y,x+d*2.3,y-1.3,'#466287',.8);
  }

  let initial, area, operations, outline, worms, particles, flashes, shake;
  let tool='bomb', drag=null, cursor=null, time=0;
  const radius = () => Number($('rad').value)/2;
  const rock = [[189,101,61],[226,142,77],[163,77,53],[131,58,54],[96,48,57],[67,39,55]];
  const grass = [[219,255,106],[151,222,48],[86,181,41],[54,127,48],[52,82,42]];
  const texture = new Uint8ClampedArray(W*H*4);
  function seedIsland() {
    field.fill(0);
    for (let x=0;x<W;x++) {
      const u=(x-180)/157;
      const top=83+8*sin(x*.048)+4*sin(x*.094)+1.3*sin(x*.33)
        -21*Math.exp(-(((x-175)/35)**2))+12*u**6;
      const bottom=92+85*(1-u*u)+7*sin(x*.105)+5*sin(x*.22)+5*noise(floor(x/4),3);
      for (let y=0;y<H;y++) {
        const i=y*W+x, n=noise(x,y);
        if (y>=top && y<bottom && Math.abs(u)<1+.014*sin(y*.4)) field[i]=1;
        const z=y+6*sin(x*.057+y*.043)+3*cos(x*.19)+n*2;
        const band=z<86?0:z<94?1:z<111?2:z<133?3:z<154?4:5;
        const chip=noise(floor((x+sin(y*.5))/5),floor(y/3));
        const light=(n-.5)*22+(chip-.5)*28+(n>.97?34:0)+(z%14<1?14:0);
        for(let k=0;k<3;k++) texture[i*4+k]=rock[band][k]+light;
      }
    }
  }
  // 同一份材质场用于绘制、面积统计和碰撞。相邻四个采样点决定等值线。
  const edges=[[],[3,0],[0,1],[3,1],[1,2],[3,0,1,2],[0,2],[3,2],
    [2,3],[0,2],[0,1,2,3],[1,2],[1,3],[0,1],[0,3],[]];
  const ex=[1,1.5,1,.5], ey=[.5,1,1.5,1];
  function rebuild() {
    area=0;
    const data=pixels.data;
    data.fill(0);
    outline=new Path2D();
    for(let y=-1;y<H;y++) for(let x=-1;x<W;x++) {
      const m=solid(x,y), right=solid(x+1,y), down=solid(x,y+1);
      const mask=(m?1:0)+(right?2:0)+(solid(x+1,y+1)?4:0)+(down?8:0);
      const e=edges[mask];
      for(let j=0;j<e.length;j+=2) {
        outline.moveTo(x+ex[e[j]],y+ey[e[j]]);
        outline.lineTo(x+ex[e[j+1]],y+ey[e[j+1]]);
      }
      if(!m) continue;
      area++;
      const p=(y*W+x)*4, n=noise(x,y);
      let rgb, alpha=255;
      if(m===3) rgb=[27+n*21,18+n*13,25+n*11];
      else if(m===2) {
        const glint=(x+y*2)%23<3 || (x-y)%17===0;
        rgb=!solid(x,y-1)||!solid(x-1,y)?[231,255,255]:
          !down||!right?[32,143,227]:glint?[174,249,255]:[66+n*30,201+n*30,255];
        alpha=glint?225:198;
      } else {
        let d=0;
        while(d<5 && solid(x,y-d-1)===1) d++;
        if(d<5 && !solid(x,y-d-1)) rgb=grass[d];
        else if(!down || !right || !solid(x-1,y)) rgb=[59,34,46];
        else rgb=texture.subarray(p,p+3);
      }
      data.set(rgb,p);
      data[p+3]=alpha;
    }
    terrain.putImageData(pixels,0,0);
    turf.clearRect(0,0,W,H);
    turf.drawImage(terrain.canvas,0,0);
    for(let x=1;x<W-1;x++) for(let y=4;y<H;y++) {
      if(solid(x,y)!==1 || solid(x,y-1) || solid(x,y-2) || solid(x,y-3)) continue;
      const n=noise(x,y);
      if(n<.48) continue;
      line(turf,x,y+1,x+1.3,y-3*n,'#78c42a',.85);
      line(turf,x,y+1,x-.7,y-2*n,'#d6ff59',.7);
      if(n>.96) {
        oval(turf,x+1.3,y-3*n,1.2,1.1,'#fffbe0');
        oval(turf,x+1.3,y-3*n,.55,.55,'#ffae29');
      }
    }
    if(!initial) initial=area;
    $('metric-area').textContent=+(100*area/initial).toFixed(1)+'%';
    $('metric-ops').textContent=operations+' 次';
  }

  function reset() {
    drag=cursor=null;
    particles=[]; flashes=[]; shake=operations=initial=0;
    seedIsland();
    rebuild();
    worms=[67,169,286].map((x,i)=>{
      let y=0;
      while(y<H && !solid(x,y)) y++;
      return {x,y:y-5,vx:0,vy:0,id:i,angle:0,ground:true};
    });
    draw();
  }
  // 圆形碰撞体沿接触法线退出地面，斜坡保留切向速度。
  function step(w,dt) {
    w.vy+=220*dt;
    w.x+=w.vx*dt;
    w.y+=w.vy*dt;
    w.ground=false;
    if(w.y>H+20 || w.x<-10 || w.x>W+10) return;
    if(solid(w.x,w.y)) {
      while(w.y>0 && solid(w.x,w.y)) w.y--;
    }
    for(let pass=0;pass<3;pass++) {
      let nx=0, ny=0, depth=0;
      for(let y=floor(w.y-5);y<=w.y+5;y++) for(let x=floor(w.x-5);x<=w.x+5;x++) {
        if(!solid(x,y)) continue;
        const dx=w.x-Math.max(x,Math.min(w.x,x+1));
        const dy=w.y-Math.max(y,Math.min(w.y,y+1));
        const dist=hypot(dx,dy);
        if(dist>=5 || !dist) continue;
        nx+=dx*(5-dist)/dist;
        ny+=dy*(5-dist)/dist;
        depth=Math.max(depth,5-dist);
      }
      const len=hypot(nx,ny);
      if(!len) break;
      nx/=len; ny/=len;
      w.x+=nx*depth; w.y+=ny*depth;
      const vn=Math.min(0,w.vx*nx+w.vy*ny);
      const impulse=vn*(vn<-42?1.24:1);
      w.vx-=nx*impulse; w.vy-=ny*impulse;
      if(ny<-.4) w.ground=true;
    }
    if(w.ground) w.vx*=Math.exp(-3*dt);
    w.angle+=w.vx*dt/5;
  }
  function worm(w) {
    const bob=sin(time*4+w.id*2)*.55;
    c.save();
    c.translate(w.x,w.y);
    if(!w.ground || Math.abs(w.vx)>5) c.rotate(w.angle);
    if(w.id===2) c.scale(-1,1);
    for(const [x,y,r] of [[-6,3,2.4],[-3,2,3.1],[0,1,4],[1,-3+bob,5]]) {
      oval(c,x,y,r+.8,r+.8,'#582e44');
      oval(c,x,y,r,r,'#ff897c');
      oval(c,x-1,y-1,r*.65,r*.57,'#ffb49d');
    }
    c.translate(1,-3+bob);
    const hat=['#ed4060','#7353ce','#009394'][w.id];
    line(c,-5,-3,-9,-6,hat,2);
    line(c,-5,-3,4,-4,hat,2.3);
    for(const x of [-1.5,2.3]) {
      if((time+w.id)%3.7<.11 && time>0) line(c,x-1,0,x+1,0,'#411e38',.7);
      else {
        oval(c,x,-.7,2,2.55,'white');
        oval(c,x+.6,-.5,.88,1.25,'#251735');
      }
    }
    oval(c,1,2.8,1.3,w.ground?.58:1.2,'#631f3a');
    c.restore();
  }

  function burst(x,y,count,kind) {
    for(let i=0;i<count;i++) {
      const a=random()*TAU, s=(kind==='bomb'?135:65)*(.25+random());
      const stone=kind==='bomb' && i%3===0;
      particles.push({x,y,vx:cos(a)*s,vy:sin(a)*s-28,life:.25+random()*.55,
        color:stone?'#713940':kind==='bomb'?(i%2?'#ff9222':'#fff89a'):'#bcffff',stone});
    }
    if(particles.length>450) particles.splice(0,particles.length-450);
  }
  // 到有限线段的距离，零长度时就是圆形画笔。
  function paint(a,b,r,kind) {
    const dx=b.x-a.x, dy=b.y-a.y, len=dx*dx+dy*dy;
    const pad=r+2;
    const x0=Math.max(0,floor(Math.min(a.x,b.x)-pad)), x1=Math.min(W,Math.max(a.x,b.x)+pad);
    const y0=Math.max(0,floor(Math.min(a.y,b.y)-pad)), y1=Math.min(H,Math.max(a.y,b.y)+pad);
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
      const u=x+.5-a.x, v=y+.5-a.y;
      const t=len?Math.max(0,Math.min(1,(u*dx+v*dy)/len)):0;
      const d=hypot(u-t*dx,v-t*dy), i=y*W+x;
      if(d<=r) {
        if(kind==='ice') field[i] ||= 2;
        else field[i]=0;
      } else if(kind==='bomb' && d<=r+2 && field[i]) field[i]=3;
    }
    if(kind==='bomb') {
      shake=2.7;
      flashes.push({a,r,life:.42});
      burst(a.x,a.y,76,kind);
      for(const w of worms) {
        const dist=hypot(w.x-a.x,w.y-a.y);
        const force=Math.max(0,1-dist/(r+13));
        w.vx+=(w.x-a.x)*force*3;
        w.vy-=force*47;
      }
    } else if(kind==='laser') {
      flashes.push({a,b,life:.3});
      for(let i=0;i<24;i++) burst(a.x+dx*i/24,a.y+dy*i/24,2,kind);
    } else burst(b.x,b.y,4,kind);
    rebuild();
  }
  function beam(a,b) {
    for(const [width,color] of [[10,'#00ffff36'],[5,'#00dfff87'],[2,'#19ffff'],[.85,'white']])
      line(c,a.x,a.y,b.x,b.y,color,width);
    oval(c,b.x,b.y,2,2,'white');
  }
  function draw() {
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(sky.canvas,0,0);
    c.scale(2,2);
    c.translate(shake*(random()-.5)*2,shake*(random()-.5)*2);
    c.save();
    c.shadowColor='#45214172';
    c.shadowBlur=13;
    c.shadowOffsetY=9;
    c.drawImage(turf.canvas,0,0,W,H);
    c.restore();
    c.lineCap='round';
    if($('opt-wire').checked) {
      c.strokeStyle='#00ffff';
      c.lineWidth=1;
      c.stroke(outline);
    }
    worms.forEach(worm);
    for(const f of flashes) {
      c.save();
      if(f.b) {
        c.globalAlpha=f.life/.3;
        beam(f.a,f.b);
      } else {
        const t=1-f.life/.42, r=f.r*(.45+Math.sqrt(t));
        c.translate(f.a.x,f.a.y);
        c.globalAlpha=1-t;
        const fire=c.createRadialGradient(0,0,0,0,0,r);
        fire.addColorStop(0,'#ffffde');
        fire.addColorStop(.44,'#ffdf36');
        fire.addColorStop(.77,'#ff6916');
        fire.addColorStop(1,'#ff411000');
        oval(c,0,0,r,r,fire);
        c.strokeStyle='#fff69c';
        c.lineWidth=2*(1-t);
        c.beginPath(); c.arc(0,0,r*1.14,0,TAU); c.stroke();
      }
      c.restore();
    }
    for(const p of particles) {
      c.globalAlpha=Math.min(1,p.life*4);
      if(p.stone) oval(c,p.x,p.y,1.7,1.25,p.color);
      else line(c,p.x,p.y,p.x-p.vx*.034,p.y-p.vy*.034,p.color,1);
    }
    c.globalAlpha=1;
    if(drag && tool==='laser') beam(drag.start,drag.last);
    else if(cursor && tool!=='laser') {
      c.save();
      c.setLineDash([3,2]);
      c.strokeStyle=tool==='bomb'?'#fff2c3':'#caffff';
      c.lineWidth=.85;
      c.beginPath(); c.arc(cursor.x,cursor.y,radius(),0,TAU); c.stroke();
      c.restore();
    }
  }
  function point(event) {
    const rect=canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*W/rect.width,y:(event.clientY-rect.top)*H/rect.height};
  }
  canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',e=>{
    if(drag || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    const a=cursor=point(e);
    drag={id:e.pointerId,start:a,last:a};
    if(tool!=='laser') {
      operations++;
      paint(a,a,radius(),tool);
    }
  });
  function move(e) {
    if(drag && drag.id!==e.pointerId) return;
    cursor=point(e);
    if(!drag) return;
    const a=drag.last;
    if(tool==='ice' && hypot(a.x-cursor.x,a.y-cursor.y)>.1) paint(a,cursor,radius(),tool);
    drag.last=cursor;
  }
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',e=>{
    if(!drag || drag.id!==e.pointerId) return;
    move(e);
    const {start:a,last:b}=drag;
    if(tool==='laser' && hypot(a.x-b.x,a.y-b.y)>1) {
      operations++;
      paint(a,b,2.5,tool);
    }
    drag=null;
    if(e.pointerType!=='mouse') cursor=null;
  });
  canvas.addEventListener('pointerleave',()=>{cursor=null;});
  canvas.addEventListener('lostpointercapture',e=>{
    if(drag && drag.id===e.pointerId) drag=cursor=null;
  });
  const buttons={bomb:'active-bad',ice:'active-good',laser:'active'};
  function select(name) {
    tool=name;
    drag=null;
    for(const [key,cls] of Object.entries(buttons)) {
      const btn=$('tool-'+key);
      btn.classList.toggle(cls,key===name);
      btn.setAttribute('aria-pressed',String(key===name));
    }
  }
  for(const key of Object.keys(buttons)) $('tool-'+key).onclick=()=>select(key);
  $('rad').oninput=()=>{$('val-rad').textContent=$('rad').value+' px';};
  $('opt-wire').onchange=draw;
  $('reset').onclick=reset;
  let frame=0, last=0;
  function tick(now) {
    const dt=last?Math.min(.05,(now-last)/1000):0;
    last=now;
    time+=dt;
    const steps=Math.ceil(dt*120);
    for(let i=0;i<steps;i++) for(const w of worms) step(w,dt/steps);
    for(const p of particles) {
      p.life-=dt;
      p.x+=p.vx*dt; p.y+=p.vy*dt;
      p.vy+=185*dt;
    }
    particles=particles.filter(p=>p.life>0);
    flashes=flashes.filter(f=>(f.life-=dt)>0);
    shake=Math.max(0,shake-dt*13);
    draw();
    frame=requestAnimationFrame(tick);
  }
  select(tool);
  reset();
  new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting && !frame) frame=requestAnimationFrame(tick);
    if(!entry.isIntersecting) {
      cancelAnimationFrame(frame);
      frame=last=0;
    }
  }).observe(canvas);
})();
