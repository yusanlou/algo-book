(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const canvas = get('v240-canvas');
  if (!canvas) return;
  const trad = get('v240-mode-trad'), mesh = get('v240-mode-meshlet');
  const xray = get('v240-xray'), orbit = get('v240-orbit');
  const angle = get('v240-slider-angle'), fov = get('v240-slider-fov');
  const angleText = get('v240-val-angle'), fovText = get('v240-val-fov');
  const box = get('v240-box-cull'), rate = get('v240-metric-cull');
  const alive = get('v240-metric-alive'), tris = get('v240-metric-tris');
  const breakdown = get('v240-metric-break');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  ctx.scale(canvas.width / 720, canvas.height / 420);

  const { sin, cos, tan, PI, hypot } = Math, rad = PI / 180;
  const mint = '#49efbc', red = '#ff4267', gray = '#738299', cyan = '#61dcff';
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = ([x,y,z], [u,v,w]) => [y*w-z*v, z*u-x*w, x*v-y*u];
  const unit = a => mul(a, 1 / hypot(...a));
  const mean = list => mul(list.reduce(add), 1 / list.length);
  const distance = 3.52, scale = 38;
  let traditional = false, ghost = false, spinning = false, yaw = +angle.value;
  let camera, right, forward, half, focal, frameSize;

  // Four tapered bands, each twisted by a quarter of one sector.
  function point(i, j) {
    const profile = [1.36, 1.22, 0.64, 0.94, 1.32];
    const k = Math.min(3, Math.floor(j / 4)), t = j / 4 - k;
    const u = (i % 96) * PI / 48, a = u + j * PI / 96;
    const r = (profile[k] * (1-t) + profile[k+1] * t) *
      (1 + 0.075 * cos(6*u) + 0.04 * sin(3*u + j/4));
    return [r * sin(a), j * 0.1225 - 0.98, r * cos(a)];
  }

  function build(id) {
    const vertices = Array.from({length:45}, (_, n) =>
      point(id % 12 * 8 + n % 9, Math.floor(id/12)*4 + Math.floor(n/9)));
    const faces = [], edges = [];
    function triangle(i, j, k, horizontal, vertical) {
      const a = vertices[i], b = vertices[j], c = vertices[k];
      const normal = unit(cross(sub(b,a), sub(c,a)));
      const border = [];
      if (horizontal) border.push([i,j]);
      if (vertical) border.push([i,k]);
      edges.push(...border);
      faces.push({i, j, k, normal, a, border});
    }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
      const i = y*9 + x;
      triangle(i, i+1, i+9, y === 0, x === 0);
      triangle(i+10, i+9, i+1, y === 3, x === 7);
    }
    const center = mean(vertices);
    const radius = Math.max(...vertices.map(p => hypot(...sub(p,center))));
    const axis = unit(mean(faces.map(f => f.normal)));
    const minCos = Math.min(...faces.map(f => dot(axis,f.normal)));
    const spread = Math.acos(Math.min(1,minCos));
    // Move the apex behind every triangle plane so perspective rejection is conservative.
    const offset = minCos <= 0 ? 0 : Math.max(0, ...faces.map(({normal,a}) =>
      dot(normal, sub(center,a)) / dot(normal,axis)));
    const apex = sub(center,mul(axis,offset)), cutoff = minCos <= 0 ? 1 : sin(spread);
    const hue = (id * 137.508 + 158) % 360;
    return {vertices, faces, edges, center, radius, axis, apex, cutoff, spread, hue};
  }
  const clusters = Array.from({length:48}, (_, i) => build(i));

  function classify(m) {
    if (traditional) return 0;
    const v = sub(m.center,camera), depth = dot(v,forward);
    const lateral = Math.max(Math.abs(dot(v,right)), Math.abs(v[1]));
    if (lateral*cos(half) - depth*sin(half) > m.radius) return 1;
    const view = sub(m.apex,camera);
    return m.cutoff < 1 && dot(view,m.axis) >= m.cutoff*hypot(...view) ? 2 : 0;
  }

  function path(points, stroke, width = 1, fill = null) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function circle(x,y,r,stroke,fill) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*PI);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function label(s,x,y,color,align = 'left',size = 12) {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s,x,y);
  }
  function project(p) {
    const v = sub(p,camera), z = dot(v,forward);
    return [focal * dot(v,right)/z, -focal * v[1]/z, z];
  }

  function preview() {
    ctx.save();
    ctx.translate(180,210);
    ctx.beginPath();
    ctx.rect(-180,-180,360,360);
    ctx.clip();
    const faces = [], ghosts = [];
    for (const m of clusters) {
      if (m.state && !ghost) continue;
      const points = m.vertices.map(project);
      if (m.state) { ghosts.push({m,points}); continue; }
      for (const f of m.faces) {
        const facing = dot(f.normal,sub(camera,f.a));
        if (facing <= 0) continue;
        const p = [points[f.i],points[f.j],points[f.k]];
        const light = 55 + 16*f.normal[1] - 10*dot(f.normal,right) + 3*facing;
        faces.push({p, z:p[0][2]+p[1][2]+p[2][2], light, hue:m.hue, border:f.border, points});
      }
    }
    faces.sort((a,b) => b.z-a.z);
    for (const {p,light,hue,border,points} of faces) {
      path(p,'#06132455',0.65,`hsl(${hue},87%,${light}%)`);
      for (const [a,b] of border)
        path([points[a],points[b]],traditional ? '#ff344e' : '#091629',1.6);
    }
    ctx.setLineDash([3,3]);
    for (const {m,points} of ghosts) {
      const ink = m.state === 1 ? '#c7dbff' : '#ff7799';
      for (const {i,j,k} of m.faces) path([points[i],points[j],points[k]],ink+'44',0.7);
      for (const [a,b] of m.edges) path([points[a],points[b]],ink+'cc',1.2);
    }
    if (frameSize < 179.99) {
      ctx.strokeStyle = cyan;
      ctx.strokeRect(-frameSize,-frameSize,2*frameSize,2*frameSize);
      label('FOV',-frameSize, -frameSize-6,cyan);
    }
    ctx.restore();
  }

  function radar() {
    ctx.save();
    ctx.translate(540,210);
    for (let r = 36; r <= 144; r += 36) circle(0,0,r,'#30435c');
    for (let i = 0; i < 24; i++) {
      path([[0, i%6 ? 139 : 0],[0,149]],'#415874');
      ctx.rotate(PI/12);
    }
    const x = camera[0]*scale, y = camera[2]*scale;
    const dir = Math.atan2(-y,-x);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0,0,149,0,2*PI);
    ctx.clip();
    const tip = a => [x+310*cos(a),y+310*sin(a)];
    const beam = ctx.createLinearGradient(x,y,-x,-y);
    beam.addColorStop(0,'#49caff52');
    beam.addColorStop(1,'#49caff0a');
    path([tip(dir-half),[x,y],tip(dir+half)],cyan,1.3,beam);
    ctx.restore();

    for (const m of clusters) {
      const u = m.center[0]*scale, v = m.center[2]*scale;
      const ink = [mint,gray,red][m.state];
      circle(u,v,m.radius*scale,ink+'42',ink+'08');
    }
    for (const m of clusters) {
      const u = m.center[0]*scale, v = m.center[2]*scale;
      const ink = [mint,gray,red][m.state], a = Math.atan2(m.axis[2],m.axis[0]);
      const length = 27*hypot(m.axis[0],m.axis[2]);
      ctx.beginPath();
      ctx.moveTo(u,v);
      ctx.arc(u,v,length,a-m.spread,a+m.spread);
      ctx.closePath();
      ctx.shadowColor = ink;
      ctx.shadowBlur = m.state === 1 ? 0 : 5;
      ctx.fillStyle = ink+'32';
      ctx.fill();
      path([[u,v],[u+length*cos(a),v+length*sin(a)]],ink+'aa');
    }
    ctx.shadowBlur = 7;
    for (const m of clusters) {
      const ink = [mint,gray,red][m.state];
      ctx.shadowColor = ink;
      circle(m.center[0]*scale,m.center[2]*scale,3.2,'#071321',ink);
    }
    ctx.translate(x,y);
    ctx.rotate(dir);
    ctx.shadowColor = cyan;
    circle(0,0,13,cyan,'#10273d');
    path([[9,0],[-6,-7],[-3,0],[-6,7]],null,0,cyan);
    ctx.restore();
  }

  function draw() {
    const a = yaw*rad;
    camera = [distance*sin(a),0,distance*cos(a)];
    right = [cos(a),0,-sin(a)];
    forward = [-sin(a),0,-cos(a)];
    half = +fov.value * rad/2;
    focal = 180 / tan(ghost && !traditional ? Math.max(half,28*rad) : half);
    frameSize = focal*tan(half);
    const counts = [0,0,0];
    for (const m of clusters) counts[m.state = classify(m)]++;
    const [live,out,back] = counts, removed = out+back;
    angleText.textContent = angle.value+'°';
    fovText.textContent = fov.value+'°';
    rate.textContent = (removed/48*100).toFixed(1)+'%';
    alive.textContent = `实际送入光栅化：${live} / 48 簇`;
    tris.textContent = (removed*64).toLocaleString('en-US')+' 面';
    breakdown.textContent = `视锥剔除 ${out} 簇 · 法线锥剔除 ${back} 簇`;
    box.className = 'metric-box ' + (traditional ? 'bad' : 'good');
    ctx.fillStyle = '#0b1423';
    ctx.fillRect(0,0,720,420);
    const glow = ctx.createRadialGradient(180,210,10,180,210,235);
    glow.addColorStop(0,'#2b425e');
    glow.addColorStop(1,'#0d1829');
    ctx.fillStyle = glow;
    ctx.fillRect(0,30,360,360);
    for (let i = 0; i <= 360; i += 30) {
      path([[i,30],[i,390]],'#95baff11');
      path([[0,i+30],[360,i+30]],'#95baff11');
    }
    preview();
    radar();
    path([[360,0],[360,420]],'#34445d');
    label('01   透视相机',14,21,cyan);
    label('02   俯视雷达',375,21,cyan);
    label(`${angle.value}°  /  FOV ${fov.value}°`,705,21,'#bad4ea','right');
    label('48 × 64 TRI',346,21,'#bad4ea','right');
    ctx.fillStyle = traditional ? '#bb173a' : '#113448';
    ctx.fillRect(0,390,360,30);
    // One tick per submitted or rejected meshlet, in band order.
    for (const [i,m] of clusters.entries()) {
      ctx.fillStyle = traditional ? red : m.state ? '#34455a' : `hsl(${m.hue},88%,68%)`;
      ctx.fillRect(12+i*7,384,6,4);
    }
    label(traditional ? '⚠  100% 全量提交   ·   3,072 面' :
      `提交 ${live} / 48 簇   ·   ${live*64} 面`,180,410,traditional ? '#fff' : mint,'center',14);
    label('● 提交 '+live,380,410,mint);
    label('● 视锥外 '+out,480,410,gray);
    label('● 背向 '+back,602,410,red);
  }

  let visible = true, frame = 0, last = 0, pointer = null;
  function tick(now) {
    if (last) yaw = (yaw + Math.min(now-last,80)*0.022) % 360;
    last = now;
    angle.value = Math.round(yaw/2)*2;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = 0;
    for (const [button,on] of [[trad,traditional],[mesh,!traditional],[xray,ghost],[orbit,spinning]]) {
      button.classList.toggle(button === trad ? 'active-bad' : 'active-good',on);
      button.setAttribute('aria-pressed',String(on));
    }
    if (!visible) return;
    draw();
    if (spinning) frame = requestAnimationFrame(tick);
  }
  trad.onclick = () => { traditional = true; update(); };
  mesh.onclick = () => { traditional = false; update(); };
  xray.onclick = () => { ghost = !ghost; update(); };
  orbit.onclick = () => { spinning = !spinning; update(); };
  angle.oninput = () => { spinning = false; yaw = +angle.value; update(); };
  fov.oninput = update;
  function drag(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX-rect.left)*720/rect.width - 540;
    const y = (e.clientY-rect.top)*420/rect.height - 210;
    if (pointer === null) {
      if (x < -180 || Math.abs(y) > 180) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      canvas.style.cursor = 'grabbing';
    }
    if (hypot(x,y) < 5) return;
    angle.value = Math.round(((Math.atan2(x,y)/rad+360)%360)/2)*2;
    angle.oninput();
  }
  canvas.onpointerdown = e => { if (pointer === null) drag(e); };
  canvas.onpointermove = e => { if (pointer === e.pointerId) drag(e); };
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    canvas.style.cursor = 'grab';
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  }
  update();
})();
