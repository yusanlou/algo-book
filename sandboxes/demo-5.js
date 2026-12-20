(() => {
  'use strict';
  const canvas = document.getElementById('v05-canvas');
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
  
  const mutation=slider(document.getElementById('v05-mut'),document.getElementById('v05-val-mut'),'%'), elite=slider(document.getElementById('v05-elite'),document.getElementById('v05-val-elite'),'%');
  const show=document.getElementById('v05-opt-champ'), chart=document.getElementById('v05-chart').getContext('2d');
  const speeds=[document.getElementById('v05-speed-1'),document.getElementById('v05-speed-5')], presets=[document.getElementById('v05-preset-wall'),document.getElementById('v05-preset-maze')];
  const count=60, life=160, startX=360,startY=388,targetY=36;
  let population=[],walls=[],history=[],champion=null,drag=null;
  let step=0,hits=0,best=0,average=0,rate=1;
  const bg=ctx.createLinearGradient(0,0,0,420);
  bg.addColorStop(0,'#123046'); bg.addColorStop(1,'#060e20');
  function gene(dna,k,a=random()*tau) {
    dna[k*2]=.235*Math.cos(a); dna[k*2+1]=.235*Math.sin(a);
  }
  function spawn(dna) {
    const path=new Float32Array((life+1)*2);
    path[0]=startX; path[1]=startY;
    return {dna,path,x:startX,y:startY,vx:0,vy:-2.25,end:0,hit:false,crash:false};
  }
  function reset() {
    history=[]; champion=null; step=hits=best=average=credit=0;
    population=Array.from({length:count},()=>{
      const dna=new Float32Array(life*2);
      let a=0;
      for(let i=0;i<life;i++) {
        if(i%4===0) a=random()*tau;
        gene(dna,i,a+random()-.5);
      }
      return spawn(dna);
    });
    plot(); draw();
  }
  function layout(i) {
    walls=i?[{x:205,y:265,w:328},{x:515,y:149,w:328}]:[{x:360,y:213,w:226}];
    select(presets,presets[i],'active-good'); reset();
  }
  presets.forEach((b,i)=>b.onclick=()=>layout(i));
  speeds.forEach((b,i)=>b.onclick=()=>{rate=i?5:1; select(speeds,b);});
  document.getElementById('v05-reset').onclick=reset;
  show.onchange=draw;
  canvas.onpointerdown=e=>{
    const [x,y]=point(e);
    const w=walls.find(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(y-b.y)<=18);
    if(w) {drag={w,dx:x-w.x,dy:y-w.y}; canvas.setPointerCapture(e.pointerId);}
  };
  canvas.onpointermove=e=>{
    const [x,y]=point(e);
    if(!drag) {
      canvas.style.cursor=walls.some(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(y-b.y)<=18)?'grab':'default';
      return;
    }
    const {w,dx,dy}=drag;
    w.x=clamp(x-dx,w.w/2,720-w.w/2); w.y=clamp(y-dy,68,355);
    canvas.style.cursor='grabbing'; draw();
  };
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;canvas.style.cursor='default';};

  function fitness(p) {
    const d=Math.hypot(p.x-startX,p.y-targetY);
    if(p.hit) return 1000+800*(1-p.end/life);
    return (p.crash ? 200 : 1000)/(1+(d/85)**2);
  }
  function evolve() {
    average=0;
    for(const p of population) {
      p.score=fitness(p);
      average+=p.score/count;
    }
    population.sort((a,b)=>b.score-a.score);
    champion=population[0];
    history.push(champion.score); best=Math.max(best,champion.score);
    const keep=Math.round(count*elite.value/100), chance=mutation.value/100;
    let total=0;
    for(const p of population) {total+=p.score**2; p.upper=total;}
    function pick() {
      const r=random()*total;
      return population.find(p=>p.upper>r).dna;
    }
    const children=population.slice(0,keep).map(p=>spawn(p.dna));
    while(children.length<count) {
      const a=pick(),b=pick(),cut=2*(1+Math.floor(random()*(life-1)));
      const dna=a.slice(); dna.set(b.subarray(cut),cut);
      for(let k=0;k<life;k++) if(random()<chance) gene(dna,k);
      children.push(spawn(dna));
    }
    population=children; hits=step=0;
  }
  function advance() {
    const k=step*2;
    for(const p of population) {
      if(p.hit||p.crash) continue;
      p.vx+=p.dna[k]; p.vy+=p.dna[k+1];
      const scale=Math.min(1,5/(Math.hypot(p.vx,p.vy)||1));
      p.vx*=scale; p.vy*=scale;
      p.x+=p.vx; p.y+=p.vy; p.end=step+1;
      p.path[k+2]=p.x; p.path[k+3]=p.y;
      if(Math.hypot(p.x-startX,p.y-targetY)<=15) {p.hit=true; hits++;}
      else if(p.x<0||p.x>720||p.y<0||p.y>420||
        walls.some(w=>Math.abs(p.x-w.x)<=w.w/2 && Math.abs(p.y-w.y)<=8)) p.crash=true;
    }
    if(++step===life) evolve();
  }
  function update() {
    for(let i=0;i<rate;i++) {
      advance();
      if(!step) plot();
    }
  }
  document.getElementById('v05-skip-10').onclick=()=>{
    population=population.map(p=>spawn(p.dna)); step=hits=credit=0;
    for(let i=0;i<10*life;i++) advance();
    plot(); draw(); schedule();
  };
  function plot() {
    chart.fillStyle='#081925'; chart.fillRect(0,0,300,58);
    chart.fillStyle='#234052';
    for(let y=14;y<58;y+=14) chart.fillRect(0,y,300,1);
    chart.beginPath();
    let x=0,y=0;
    history.forEach((score,i)=>{
      x=4+292*i/Math.max(1,history.length-1); y=54-49*score/Math.max(100,best);
      chart.lineTo(x,y);
    });
    chart.lineWidth=2; chart.strokeStyle='#57edaa'; chart.stroke();
    if(history.length) {chart.fillStyle='#8affce';chart.fillRect(x-2,y-2,4,4);}
  }
  function path(p,start,color,width) {
    ctx.beginPath();
    for(let i=start;i<=p.end;i++) ctx.lineTo(p.path[i*2],p.path[i*2+1]);
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke(); ctx.lineWidth=1;
  }
  function draw() {
    ctx.fillStyle=bg;ctx.fillRect(0,0,720,420);
    ctx.fillStyle='#96e2ff32';
    for(let x=8;x<720;x+=24) for(let y=8;y<420;y+=24) ctx.fillRect(x,y,1,1);
    circle(360,36,22,'#71ffb955');circle(360,36,15,'#66ffb4');circle(360,36,7,'#81ffbc',true);
    ctx.fillStyle='#87adca';ctx.font='12px monospace';
    ctx.fillText('DNA  '+step+' / 160',16,25);
    ctx.fillRect(16,33,step,2);ctx.fillRect(334,401,52,3);
    for(const w of walls) {
      ctx.fillStyle='#dd652a'; ctx.fillRect(w.x-w.w/2,w.y-8,w.w,16);
      ctx.fillStyle='#ffb75f';ctx.fillRect(w.x-w.w/2,w.y-8,w.w,3);
      for(let i=-2;i<=2;i++) ctx.fillRect(w.x+5*i,w.y-3,2,8);
    }
    for(const p of population) {
      path(p,Math.max(0,p.end-24),'#6aebff33',1);
      if(p.crash||p.hit) {circle(p.x,p.y,2,p.hit?'#84ffc1':'#ff8762',true);continue;}
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(Math.atan2(p.vy,p.vx));
      ctx.fillStyle='#adf6ff';ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-5,3);
      ctx.lineTo(-3,0);ctx.lineTo(-5,-3);ctx.fill();
      ctx.fillStyle='#ffc775';ctx.fillRect(-8,-1,4,2);ctx.restore();
    }
    if(show.checked && champion) {
      path(champion,0,'#42ffa05c',6); path(champion,0,'#69ffac',2);
      circle(champion.x,champion.y,4,'#69ffac');
    }
    document.getElementById('v05-metric-gen').textContent='第 '+(history.length+1)+' 代';
    document.getElementById('v05-metric-hits').textContent='抵达终点：'+hits+' / 60';
    document.getElementById('v05-metric-best').textContent=Math.round(best)+' 分';
    document.getElementById('v05-metric-avg').textContent=(step || !history.length ? '本代均分：'+Math.round(population.reduce((sum,p)=>sum+fitness(p),0)/count) : '上代均分：'+Math.round(average));
  }
  layout(0);
  draw();
  new IntersectionObserver(entries => {
    const entry = entries[entries.length-1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .05;
    schedule();
  }, { threshold: .05 }).observe(canvas);
})();
