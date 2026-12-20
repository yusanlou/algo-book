(() => {
  'use strict';
  const canvas = document.getElementById('v02-canvas');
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
    document.getElementById('v02-pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
    draw();
  }
  document.getElementById('v02-pause').onclick = () => pause(!paused);
  const sliders=[slider(document.getElementById('v02-align'),document.getElementById('v02-val-align'),' px'),slider(document.getElementById('v02-attract'),document.getElementById('v02-val-attract'),' px'),
    slider(document.getElementById('v02-blind'),document.getElementById('v02-val-blind'),'°'),slider(document.getElementById('v02-turn'),document.getElementById('v02-val-turn'),'°/帧',1)];
  const presets=[document.getElementById('v02-phase-swarm'),document.getElementById('v02-phase-torus'),document.getElementById('v02-phase-parallel')];
  const zones=document.getElementById('v02-opt-zones'), predator=document.getElementById('v02-opt-predator');
  const rad=Math.PI/180, count=130;
  let mode=1, group=[], scrollX=0, scrollY=0;
  function reset(i) {
    mode=i;
    group=Array.from({length:count},(_,k)=>{
      const t=tau*(k%26)/26, r=i===1?75+20*Math.floor(k/26):105*Math.sqrt(random());
      const a=i===1?t+Math.PI/2+Math.sin(k*39)*.005:i===2?(random()-.5)*.15:random()*tau;
      return {x:360+(i===2?(k%13-6)*22:r*Math.cos(t)),
        y:210+(i===2?(Math.floor(k/13)-4.5)*22:r*Math.sin(t)),
        u:Math.cos(a),v:Math.sin(a),color:['#79f6de','#6bd7ff','#cabaff'][k%3]};
    });
    draw();
  }
  presets.forEach((b,i)=>b.onclick=()=>{
    const values=[[0,106,15,11],[16,92,80,5],[60,80,50,6]][i];
    sliders.forEach((s,k)=>{s.value=values[k]; s.oninput();});
    select(presets,b,'active-good'); reset(i);
  });
  document.getElementById('v02-reset').onclick=()=>reset(mode);
  zones.onchange=predator.onchange=draw;
  function update() {
    pulse++;
    const [width,outer,blind,turn]=sliders.map(s=>+s.value);
    const inner=Math.min(18+width,outer), limit=-Math.cos(blind*rad/2);
    for (const p of group) {
      let rx=0,ry=0,ax=0,ay=0,cx=0,cy=0,nr=0,no=0,na=0;
      for (const q of group) {
        if (p===q) continue;
        const dx=q.x-p.x,dy=q.y-p.y,d2=dx*dx+dy*dy;
        if (d2>outer*outer || !d2) continue;
        const d=Math.sqrt(d2);
        if (dx*p.u+dy*p.v<limit*d) continue;
        if (d<18) {rx-=dx/d; ry-=dy/d; nr++;}
        else if(d<=inner) {ax+=q.u; ay+=q.v; no++;}
        else {cx+=dx/d; cy+=dy/d; na++;}
      }
      let x=ax/(no||1)+cx/(na||1),y=ay/(no||1)+cy/(na||1);
      if (nr) {x=rx; y=ry;}
      if (pointer && predator.checked) {
        const dx=pointer[0]-p.x,dy=pointer[1]-p.y,d=Math.hypot(dx,dy);
        if(d<outer && dx*p.u+dy*p.v>=limit*d) {x=-dx; y=-dy;}
      }
      const delta=(!x && !y)?0:Math.atan2(p.u*y-p.v*x,p.u*x+p.v*y);
      p.next=Math.atan2(p.v,p.u)+clamp(delta,-turn*rad,turn*rad);
    }
    // 镜头跟随质心，保留个体间的真实相对位置。
    let mx=0,my=0;
    const speed=2.5;
    for (const p of group) {
      p.u=Math.cos(p.next); p.v=Math.sin(p.next);
      mx+=p.u*speed/count; my+=p.v*speed/count;
    }
    scrollX=(scrollX+mx)%32; scrollY=(scrollY+my)%32;
    for (const p of group) {
      p.x+=p.u*speed-mx; p.y+=p.v*speed-my;
      if(p.x<0 || p.x>720) p.x=(p.x+720)%720;
      if(p.y<0 || p.y>420) p.y=(p.y+420)%420;
    }
  }
  function draw() {
    ctx.fillStyle=bg; ctx.fillRect(0,0,720,420);
    ctx.fillStyle='#b1eaff35';
    for(let x=-scrollX;x<720;x+=32) for(let y=-scrollY;y<420;y+=32) ctx.fillRect(x,y,1.5,1.5);
    const lead=group[0];
    if(zones.checked) {
      const [width,r,blind]=sliders.map(s=>+s.value);
      const a=Math.atan2(lead.v,lead.u)+Math.PI;
      ctx.save(); ctx.translate(lead.x,lead.y);
      for (const [radius,c] of [[r,'#52ef9c'],[Math.min(r,18+width),'#589bff'],[18,'#ff5265']]) {
        circle(0,0,radius,c+'1c',true); circle(0,0,radius,c);
      }
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,r,a-blind*rad/2,a+blind*rad/2);
      ctx.fillStyle='#86909dbb'; ctx.fill(); ctx.restore();
    }
    let x=0,y=0,u=0,v=0,m=0;
    for (const p of group) {
      x+=p.x/count; y+=p.y/count; u+=p.u/count; v+=p.v/count;
      fish(p,p===lead);
    }
    for (const p of group) m+=((p.x-x)*p.v-(p.y-y)*p.u)/(Math.hypot(p.x-x,p.y-y)||1);
    const P=Math.hypot(u,v),M=Math.abs(m/count);
    document.getElementById('v02-metric-order').textContent=P.toFixed(2)+' / '+M.toFixed(2);
    document.getElementById('v02-metric-phase').textContent=P>.72?'高度平行阵列':M>.62?'空心漩涡':'散漫蜂群';
    document.getElementById('v02-box-state').classList.toggle('good',P>.72||M>.62);
    if (pointer && predator.checked) ripple('#ff7953');
  }
  reset(1);
  draw();
  new IntersectionObserver(entries => {
    const entry = entries[entries.length-1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .05;
    schedule();
  }, { threshold: .05 }).observe(canvas);
})();
