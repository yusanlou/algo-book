(() => {
  'use strict';
  const canvas = document.getElementById('v03-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2, random = Math.random;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  canvas.style.touchAction = 'none';
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*720/r.width, (e.clientY-r.top)*420/r.height];
  }
  function select(buttons, current, style = 'active') {
    for (const button of buttons) button.classList.toggle(style, button === current);
  }
  function slider(input, label, unit, digits = 0) {
    const sync = () => label.textContent = Number(input.value).toFixed(digits) + unit;
    input.oninput = () => { sync(); draw(); };
    sync();
    return input;
  }
  function circle(x,y,r,color,fill=false) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    if (fill) { ctx.fillStyle=color; ctx.fill(); }
    else { ctx.strokeStyle=color; ctx.stroke(); }
  }
  let stroke=null;
  canvas.oncontextmenu=e=>e.preventDefault();
  function paint(e) {
    const [x,y]=point(e);
    const [a,b,erase]=stroke;
    const steps=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/2));
    for(let i=1;i<=steps;i++) stamp(a+(x-a)*i/steps,b+(y-b)*i/steps,erase);
    stroke=[x,y,erase];
    draw();
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    stroke=[...point(e),e.button===2]; paint(e);
  };
  canvas.onpointermove=e=>{ if(stroke) paint(e); };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{stroke=null;};
  let visible = false, paused = false, frame = 0, last = null, credit = 0;
  function tick(t) {
    const dt = last === null ? 0 : Math.min(100, t-last);
    last = t;
    credit += dt * 60 / 1000;
    if (credit >= 1) {
      while (credit >= 1) { update(); credit--; }
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = null;
    if (visible && !paused && !document.hidden) frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', schedule);
  function pause(value) {
    paused = value;
    document.getElementById('v03-pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
    draw();
  }
  document.getElementById('v03-pause').onclick = () => pause(!paused);
  const W=240,H=140,N=W*H;
  const dist=slider(document.getElementById('v03-sdist'),document.getElementById('v03-val-sdist'),' px'), angle=slider(document.getElementById('v03-sangle'),document.getElementById('v03-val-sangle'),'°'),
    decay=slider(document.getElementById('v03-decay'),document.getElementById('v03-val-decay'),'',2);
  const tools=document.querySelectorAll('[data-v03-tool]');
  const presets=[document.getElementById('v03-preset-web'),document.getElementById('v03-preset-colony')];
  let tool='food', colony=false, agents=[], dirty=true;
  const wall=new Uint8Array(N), source=new Int8Array(N);
  let field=new Float32Array(N), buffer=new Float32Array(N);
  const off=document.createElement('canvas');
  off.width=W; off.height=H;
  const g=off.getContext('2d'), image=g.createImageData(W,H);
  const home=70*W+27, food=70*W+212;
  const index=(x,y)=>Math.floor(x)+Math.floor(y)*W;
  tools.forEach(b=>b.onclick=()=>{tool=b.dataset.v03Tool; select(tools,b);});
  presets.forEach((b,i)=>b.onclick=()=>reset(!!i));
  document.getElementById('v03-clear').onclick=()=>reset(colony);

  // 巢穴和食物的气味沿空格逐层传播。只有地形改变时才重算。
  const nestMap=new Int32Array(N), mealMap=new Int32Array(N), queue=new Int32Array(N);
  function spread(map,nest) {
    map.fill(N);
    let head=0,tail=0;
    for(let i=0;i<N;i++) if(!wall[i] && (nest?i===home:source[i]>0)) {
      map[i]=0; queue[tail++]=i;
    }
    function add(i,d) {
      if(!wall[i] && map[i]===N) {map[i]=d; queue[tail++]=i;}
    }
    while(head<tail) {
      const i=queue[head++],d=map[i]+1;
      if(i%W) add(i-1,d);
      if(i%W<W-1) add(i+1,d);
      if(i>=W) add(i-W,d);
      if(i<N-W) add(i+W,d);
    }
  }
  function reset(isColony) {
    colony=isColony; dirty=true;
    select(presets,presets[+colony],'active-good');
    wall.fill(0); source.fill(0); field.fill(0);
    if(colony) source[food]=1;
    agents=Array.from({length:1800},()=>{
      const t=random()*tau, r=colony?random()*8:34+random()*24;
      const x=(colony?27:120)+r*Math.cos(t)*(colony?1:1.65),y=70+r*Math.sin(t);
      field[index(x,y)]=1;
      return {x,y,speed:colony ? .58+random()*.4 : .84,a:colony?(random()-.5)*2:random()*tau,returning:false};
    });
    draw();
  }
  function stamp(x,y,erase) {
    const brush=erase?'erase':tool, r=brush==='erase'?6:brush==='wall'?2:3;
    x=Math.floor(x/3); y=Math.floor(y/3);
    for(let b=Math.max(0,y-r);b<=Math.min(H-1,y+r);b++)
      for(let a=Math.max(0,x-r);a<=Math.min(W-1,x+r);a++) {
        if((x-a)**2+(y-b)**2>r*r) continue;
        const i=b*W+a;
        if(colony && i===home) continue;
        wall[i]=+(brush==='wall');
        source[i]=brush==='food'?1:brush==='fear'?-1:0;
        field[i]=source[i]*9;
      }
    dirty=true;
  }
  function sense(p,a,length,map) {
    const dx=Math.cos(a),dy=Math.sin(a);
    let i=0;
    for(let s=1;s<=Math.ceil(length);s++) {
      const x=p.x+dx*Math.min(s,length),y=p.y+dy*Math.min(s,length);
      if(x<0||x>=W||y<0||y>=H||wall[i=index(x,y)]) return -1e6;
    }
    return field[i]-(map && map[i]<N ? map[i]*.72 : 0);
  }
  function update() {
    if(dirty && colony) {spread(nestMap,true); spread(mealMap,false); dirty=false;}
    const length=+dist.value/3, da=+angle.value*Math.PI/180, fade=+decay.value;
    for(const p of agents) {
      const here=index(p.x,p.y);
      if(wall[here]) {
        // 画笔盖住粒子时移到附近空地。
        for(let j=0;j<16;j++) {
          const x=random()*W,y=random()*H;
          if(!wall[index(x,y)]) {p.x=x;p.y=y;break;}
        }
        continue;
      }
      const map=colony?(p.returning?nestMap:mealMap):null;
      if(map && map[here]<=3) {p.returning=!p.returning; p.a+=Math.PI; continue;}
      const f=sense(p,p.a,length,map), l=sense(p,p.a-da,length,map), r=sense(p,p.a+da,length,map);
      if(f<Math.max(l,r)) p.a+=(l===r?random()<.5:l>r)?-.42:.42;
      if(f===-1e6 && l===f && r===f) p.a+=1.25;
      p.a+=(random()-.5)*(colony ? .29 : .19);
      const x=p.x+p.speed*Math.cos(p.a), y=p.y+p.speed*Math.sin(p.a);
      if(x<0||x>=W||y<0||y>=H||wall[index(x,y)]) {
        p.a+=Math.PI+random()-.5; continue;
      }
      p.x=x;p.y=y;
      const i=index(x,y);
      field[i]=Math.min(5,field[i]+.62);
    }
    // 无通量边界，墙两侧的格子不交换气味。
    for(let i=0;i<N;i++) {
      if(wall[i]||source[i]) { buffer[i]=source[i]*12; continue; }
      const v=field[i],x=i%W;
      let diff=0;
      if(x && !wall[i-1]) diff+=field[i-1]-v;
      if(x<W-1 && !wall[i+1]) diff+=field[i+1]-v;
      if(i>=W && !wall[i-W]) diff+=field[i-W]-v;
      if(i<N-W && !wall[i+W]) diff+=field[i+W]-v;
      buffer[i]=(v+.19*diff)*fade;
    }
    [field,buffer]=[buffer,field];
  }
  function draw() {
    const data=image.data;
    let active=0;
    for(let i=0;i<N;i++) {
      const v=field[i],t=Math.sqrt(Math.abs(v)),j=4*i;
      if(Math.abs(v)>.1) active++;
      data[j]=wall[i]?146:source[i]>0?255:v<0?12+t*105:5+v*31;
      data[j+1]=wall[i]?156:source[i]>0?192:v<0?9+t*12:13+t*144;
      data[j+2]=wall[i]?177:source[i]>0?55:v<0?36+t*58:30+t*148;
      data[j+3]=255;
    }
    g.putImageData(image,0,0);
    ctx.imageSmoothingEnabled=true; ctx.drawImage(off,0,0,720,420);
    ctx.fillStyle='#c6fffabd';
    for(const p of agents) ctx.fillRect(p.x*3,p.y*3,1.45,1.45);
    if(colony) {
      ctx.font='bold 13px sans-serif';
      for(const [i,label,c] of [[home,'蚁巢','#70eaff'],[food,'食物','#ffca66']]) {
        if(i===food && source[i]<=0) continue;
        const x=i%W*3+1.5;
        circle(x,211.5,15,c); circle(x,211.5,6,c,true);
        ctx.fillStyle=c; ctx.fillText(label,x-13,186);
      }
    }
    document.getElementById('v03-metric-agents').textContent=agents.length.toLocaleString('en-US');
    document.getElementById('v03-metric-trail').textContent=(100*active/N).toFixed(1)+'%';
  }
  reset(false);
  draw();
  new IntersectionObserver(entries => {
    const entry = entries[entries.length-1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .05;
    schedule();
  }, { threshold: .05 }).observe(canvas);
})();
