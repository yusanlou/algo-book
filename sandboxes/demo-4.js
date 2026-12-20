(() => {
  'use strict';
  const canvas = document.getElementById('v04-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const random = Math.random;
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
    credit += dt * +speed.value / 1000;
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
    document.getElementById('v04-pause').textContent = paused ? '▶ 继续' : '⏸ 暂停';
    schedule();
    draw();
  }
  document.getElementById('v04-pause').onclick = () => pause(!paused);
  const w=120,h=70,size=w*h, trail=document.getElementById('v04-opt-trail');
  const speed=slider(document.getElementById('v04-speed'),document.getElementById('v04-val-speed'),' 代/秒');
  const presets=[document.getElementById('v04-preset-gun'),document.getElementById('v04-preset-pulsar'),document.getElementById('v04-preset-soup')];
  const rules=document.querySelectorAll('[data-v04-rule]');
  let current=new Uint8Array(size), next=new Uint8Array(size), generation=0;
  const heat=new Uint8Array(size);
  let birth,survive;
  function choose(b) {
    [birth,survive]=b.dataset.v04Rule.slice(1).split('/S').map(s=>
      Array.from({length:9},(_,i)=>s.includes(String(i))));
    select(rules,b);
  }
  rules.forEach(b=>b.onclick=()=>choose(b));
  function update() {
    for(let i=0;i<size;i++) {
      const x=i%w;
      let n=0;
      for(let row=i-w;row<=i+w;row+=w) {
        if(row<0||row>=size) continue;
        if(x && current[row-1]) n++;
        if(row!==i && current[row]) n++;
        if(x<w-1 && current[row+1]) n++;
      }
      next[i]=current[i]?(survive[n]?2:0):+birth[n];
      heat[i]=next[i]?0:current[i]?10:Math.max(0,heat[i]-1);
    }
    [current,next]=[next,current]; generation++;
  }
  function reset(index) {
    generation=credit=0; current.fill(0); heat.fill(0);
    select(presets,presets[index],'active-good');
    if(index===0) {
      choose(rules[0]);
      // 各行的活格横坐标，从 0 开始。
      const gun=[[24],[22,24],[12,13,20,21,34,35],[11,15,20,21,34,35],
        [0,1,10,16,20,21],[0,1,10,14,16,17,22,24],[10,16,24],[11,15],[12,13]];
      gun.forEach((row,y)=>row.forEach(x=>current[(y+9)*w+x+22]=1));
    } else if(index===1) {
      choose(rules[0]);
      for(const x of [-4,-3,-2,2,3,4]) for(const y of [-6,-1,1,6]) {
        current[(35+y)*w+60+x]=current[(35+x)*w+60+y]=1;
      }
    } else if(index===2) {
      for(let i=0;i<size;i++) current[i]=+(random()<.43);
    }
    draw();
  }
  presets.forEach((b,i)=>b.onclick=()=>reset(i));
  document.getElementById('v04-clear').onclick=()=>{ reset(-1); pause(true); };
  document.getElementById('v04-step').onclick=()=>{ pause(true); credit=0; update(); draw(); };
  trail.onchange=draw;
  function stamp(x,y,erase) {
    if(x<0||x>=720||y<0||y>=420) return;
    const i=Math.floor(y/6)*w+Math.floor(x/6);
    current[i]=erase?0:1; heat[i]=0;
  }
  function draw() {
    ctx.fillStyle='#142b40'; ctx.fillRect(0,0,720,420);
    let alive=0;
    for(let i=0;i<size;i++) {
      const state=current[i];
      if(state) alive++;
      ctx.fillStyle=state===1?'#7ffff4':state===2?'#199c82':
        trail.checked && heat[i]?'hsl(209 57% '+(7+heat[i]*2.6)+'%)':'#081422';
      ctx.fillRect(i%w*6,Math.floor(i/w)*6,5,5);
    }
    document.getElementById('v04-metric-gen').textContent=generation;
    document.getElementById('v04-metric-alive').textContent=alive;
  }
  reset(0);
  draw();
  new IntersectionObserver(entries => {
    const entry = entries[entries.length-1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .05;
    schedule();
  }, { threshold: .05 }).observe(canvas);
})();
