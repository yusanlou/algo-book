(() => {
  'use strict';
  const canvas = document.getElementById('v01-canvas');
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
  const bg = ctx.createRadialGradient(345,180,20,360,210,420);
  bg.addColorStop(0,'#103347');
  bg.addColorStop(1,'#051020');
  let pointer = null, pulse = 0;
  canvas.onpointermove = canvas.onpointerdown = e => {
    if (!pointer || e.type === 'pointerdown') pulse = 0;
    pointer = point(e);
    if (paused) draw();
  };
  canvas.onpointerleave = canvas.onpointercancel = () => { pointer=null; draw(); };
  canvas.onpointerup = e => { if (e.pointerType !== 'mouse') canvas.onpointerleave(); };
  function fish(p, first) {
    ctx.setTransform(p.u,p.v,-p.v,p.u,p.x,p.y);
    ctx.fillStyle = first ? '#ffde84' : p.color;
    ctx.beginPath();
    ctx.moveTo(9,0); ctx.lineTo(-6,3); ctx.lineTo(-3,0); ctx.lineTo(-6,-3);
    ctx.fill();
    ctx.resetTransform();
  }
  function ripple(color) {
    const [x,y]=pointer;
    circle(x,y,5,color,true);
    for (let i=0;i<2;i++) {
      const t=(pulse/60+i*.5)%1;
      ctx.globalAlpha=1-t;
      circle(x,y,6+t*68,color);
    }
    ctx.globalAlpha=1;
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
  function pause(value) {
    paused = value;
    document.getElementById('v01-pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
    draw();
  }
  document.getElementById('v01-pause').onclick = () => pause(!paused);
  const sliders = [
    slider(document.getElementById('v01-sep'),document.getElementById('v01-val-sep'),'',1), slider(document.getElementById('v01-ali'),document.getElementById('v01-val-ali'),'',1),
    slider(document.getElementById('v01-coh'),document.getElementById('v01-val-coh'),'',1), slider(document.getElementById('v01-rad'),document.getElementById('v01-val-rad'),' px')
  ];
  const presets = [document.getElementById('v01-preset-none'),document.getElementById('v01-preset-flock'),document.getElementById('v01-preset-tight'),document.getElementById('v01-preset-chaos')];
  const settings = [[0,0,0,58],[1.6,1.2,1,58],[.85,2.8,2.7,88],[3.5,0,0,78]];
  const modes = [document.getElementById('v01-mouse-repel'),document.getElementById('v01-mouse-attract')], debug = document.getElementById('v01-opt-debug');
  const school = Array.from({length:160},(_,i)=>{
    const a=random()*tau;
    return {x:35+650*random(),y:35+350*random(),u:Math.cos(a),v:Math.sin(a),
      color:['#77fcde','#55c8f8','#b0ebff'][i%3], trail:[]};
  });
  let attract=false, distance=0, forces=[];
  presets.forEach((b,i)=> b.onclick=()=>{
    sliders.forEach((s,k)=>{ s.value=settings[i][k]; s.oninput(); });
    select(presets,b,'active-good');
  });
  for (const s of sliders) s.addEventListener('input',()=>select(presets,null,'active-good'));
  modes.forEach((b,i)=> b.onclick=()=>{ attract=!!i; select(modes,b); draw(); });
  debug.onchange=draw;

  function sense(onlyFirst=false) {
    const [sep,ali,coh,r]=sliders.map(s=>+s.value);
    let total=0;
    for (const p of school) {
      let sx=0,sy=0,ax=0,ay=0,cx=0,cy=0,n=0,near=Infinity;
      for (const q of school) {
        if (q===p) continue;
        const x=q.x-p.x,y=q.y-p.y,d=x*x+y*y;
        near=Math.min(near,d);
        if (d>r*r) continue;
        n++; ax+=q.u; ay+=q.v; cx+=x; cy+=y;
        if (d<576) {
          const w=1/Math.sqrt(d+.01)-1/24;
          sx-=x*w; sy-=y*w;
        }
      }
      total+=Math.sqrt(near);
      sx*=sep; sy*=sep;
      if (n) {
        ax=(ax/n-p.u)*ali; ay=(ay/n-p.v)*ali;
        cx*=coh/(n*24); cy*=coh/(n*24);
      }
      if (p===school[0]) {
        forces=[[sx,sy,'#ff626f'],[ax,ay,'#519eff'],[cx,cy,'#55ff88']];
        if (onlyFirst) return;
      }
      let x=sx+ax+cx,y=sy+ay+cy;
      if (pointer) {
        const dx=pointer[0]-p.x,dy=pointer[1]-p.y,d=Math.hypot(dx,dy);
        const w=(attract?5:-9)*Math.max(0,1-d/(attract?300:120))/(d+1);
        x+=dx*w; y+=dy*w;
      }
      const edge=(v,size)=>.12*(Math.max(0,48-v)-Math.max(0,v-size+48));
      x+=edge(p.x,720); y+=edge(p.y,420);
      const turn=clamp((p.u*y-p.v*x)*.085,-.23,.23)+(random()-.5)*(ali+coh ? .018 : .09);
      p.angle=Math.atan2(p.v,p.u)+turn;
    }
    distance=total/school.length;
  }
  function update() {
    pulse++; sense();
    for (const p of school) {
      p.trail.unshift(p.x,p.y);
      if (p.trail.length>18) p.trail.length=18;
      p.u=Math.cos(p.angle); p.v=Math.sin(p.angle);
      p.x+=p.u*2.25; p.y+=p.v*2.25;
      if (p.x<5 || p.x>715) p.u*=-1;
      if (p.y<5 || p.y>415) p.v*=-1;
      p.x=clamp(p.x,5,715); p.y=clamp(p.y,5,415);
    }
  }
  function draw() {
    ctx.fillStyle=bg; ctx.fillRect(0,0,720,420);
    let u=0,v=0;
    const lead=school[0];
    for (const p of school) {
      u+=p.u; v+=p.v;
      ctx.beginPath(); ctx.moveTo(p.x,p.y);
      for(let i=0;i<p.trail.length;i+=2) ctx.lineTo(p.trail[i],p.trail[i+1]);
      ctx.strokeStyle=p.color+'44'; ctx.stroke();
      fish(p,p===lead);
    }
    if (debug.checked) {
      sense(true);
      circle(lead.x,lead.y,+sliders[3].value,'#ffdc8877');
      circle(lead.x,lead.y,10,'#ffe6a1');
      for (const [x,y,c] of forces) {
        const len=52*Math.tanh(Math.hypot(x,y)*1.7);
        if (len<1) continue;
        ctx.save(); ctx.translate(lead.x,lead.y); ctx.rotate(Math.atan2(y,x));
        ctx.strokeStyle=c; ctx.lineWidth=2; ctx.beginPath();
        ctx.moveTo(0,0); ctx.lineTo(len,0); ctx.lineTo(len-5,-3);
        ctx.moveTo(len,0); ctx.lineTo(len-5,3); ctx.stroke(); ctx.restore();
      }
    }
    if(pointer) ripple(attract?'#61ffc9':'#ff825e');
    document.getElementById('v01-metric-align').textContent=Math.round(100*Math.hypot(u,v)/school.length)+'%';
    document.getElementById('v01-metric-dist').textContent=distance.toFixed(1)+' px';
    document.getElementById('v01-status').textContent='群体数：160 · '+(paused?'已暂停':'实时涌现中');
  }
  sense();
  draw();
  new IntersectionObserver(entries => {
    const entry = entries[entries.length-1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .05;
    schedule();
  }, { threshold: .05 }).observe(canvas);
})();
