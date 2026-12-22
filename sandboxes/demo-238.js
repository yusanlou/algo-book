(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const canvas = get('v238-canvas');
  if (!canvas) return;
  const swarm = get('v238-anim-swarm'), shatter = get('v238-anim-shatter');
  const rewind = get('v238-brush-rewind'), reset = get('v238-reset');
  const time = get('v238-slider-time'), count = get('v238-slider-count');
  const timeLabel = get('v238-val-time'), countLabel = get('v238-val-count');
  const cpu = get('v238-metric-cpu'), old = get('v238-metric-old');
  const dc = get('v238-metric-dc'), inst = get('v238-metric-inst');

  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const ctx = canvas.getContext('2d'), tau = Math.PI * 2;
  canvas.width = Math.round(720 * dpr);
  canvas.height = Math.round(420 * dpr);
  ctx.scale(canvas.width / 720, canvas.height / 420);
  const layer = document.createElement('canvas'), map = document.createElement('canvas');
  layer.width = Math.round(490 * dpr);
  layer.height = Math.round(360 * dpr);
  const gl = layer.getContext('webgl2', { antialias: true });
  const pen = gl ? null : layer.getContext('2d');
  const cyan = '#51efff', amber = '#ffb547', muted = '#93abc7';
  const colors = [[57,214,255], [105,133,255], [224,103,255], [74,255,195], [255,164,74]];
  const data = new Float32Array(1600 * 8), reads = new Uint8Array(64);
  let bricks = false, painting = false, pointer = null, cursor = null;
  let table, mesh, faces, units, clock = 0, scrubbing = false;
  const wrap = t => t - Math.floor(t);

  // U=0 stores the moving pivot. Remaining columns hold local offsets
  // from the rest mesh, with scale in B. Both renderers use these same floats.
  function bake() {
    mesh = [[0,0]];
    faces = [];
    if (bricks) {
      mesh.push([-1,-.6], [.7,-.6], [.7,.42], [-1,.42], [1,-.35], [1,.68], [-.7,.68]);
      faces.push([1,2,3,1], [1,3,4,.88], [2,5,6,.55], [2,6,3,.55], [4,3,6,.36], [4,6,7,.36]);
    } else {
      for (const s of [-1, 1]) {
        const k = mesh.length;
        mesh.push([0,.18], [.48*s,-.85], [s,-.96], [.85*s,-.18],
          [.48*s,.08], [.72*s,.57], [.32*s,.85], [0,.45]);
        for (let i = 1; i < 7; i++) faces.push([k,k+i,k+i+1,[0,.8,1.35,.64,.94,1.25,.7][i]]);
      }
      mesh.push([-.085,0], [0,-.65], [.085,0], [0,.72]);
      faces.push([17,18,19,1.7], [17,19,20,1.7]);
    }
    map.width = mesh.length;
    map.height = 64;
    table = new Float32Array(64 * mesh.length * 4);
    const heat = map.getContext('2d');
    for (let f = 0; f < 64; f++) {
      const t = f / 64, a = t * tau, p = Math.max(0, (t - .14) / .86);
      const flap = .57 + .43 * Math.cos(a * 5);
      const angle = bricks ? p * 10 : .48 * Math.sin(a * 2);
      const scale = bricks ? 1 - .65 * p : .92 + .08 * Math.sin(a * 3);
      mesh.forEach(([x,y], u) => {
        const wing = !bricks && u <= 16;
        const w = x * scale * (wing ? flap : 1);
        const h = y * scale - (wing ? Math.abs(x) * (1 - flap) * .62 : 0);
        let dx = w * Math.cos(angle) - h * Math.sin(angle) - x;
        let dy = w * Math.sin(angle) + h * Math.cos(angle) - y;
        if (!u) {
          dx = bricks ? p : Math.sin(a);
          dy = bricks ? p * (2.65 * p - 1.9) : Math.sin(2*a) * .66 + .2 * Math.sin(5*a);
        }
        const b = wing ? flap : scale;
        table.set([dx,dy,b,1], (f * mesh.length + u) * 4);
        heat.fillStyle = `rgb(${128+dx*142},${128+dy*180},${b*255})`;
        heat.fillRect(u,f,1,1);
      });
    }
    if (gl) upload();
  }

  // One static triangle stream and one instance stream (pivot, size, row, tint).
  let geometry, instances;
  function initGPU() {
    const program = gl.createProgram();
    function shader(type, source) {
      const id = gl.createShader(type);
      gl.shaderSource(id, '#version 300 es\n' + source);
      gl.compileShader(id);
      if (!gl.getShaderParameter(id, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(id));
      gl.attachShader(program, id);
    }
    shader(gl.VERTEX_SHADER, `
      layout(location=0) in vec4 vertex;
      layout(location=1) in vec4 pose;
      layout(location=2) in vec4 tint;
      uniform highp sampler2D vat;
      out vec3 color;
      void main() {
        vec3 d = texelFetch(vat, ivec2(vertex.z, pose.w), 0).rgb;
        vec2 xy = pose.xy + (vertex.xy + d.xy) * pose.z;
        gl_Position = vec4(xy / vec2(245.,-180.) + vec2(-1.,1.),0.,1.);
        color = tint.rgb * vertex.w * (.7 + .3*d.b);
      }`);
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      in vec3 color;
      out vec4 pixel;
      void main() { pixel = vec4(color,1.); }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    geometry = gl.createBuffer();
    instances = gl.createBuffer();
    for (let i = 0; i < 3; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, i ? instances : geometry);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, i ? 32 : 16, i === 2 ? 16 : 0);
      gl.vertexAttribDivisor(i, i ? 1 : 0);
    }
  }

  function upload() {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, mesh.length, 64, 0, gl.RGBA, gl.FLOAT, table);
    const vertices = [];
    for (const face of faces) {
      for (const u of face.slice(0,3)) vertices.push(...mesh[u], u, face[3]);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  }

  function drawLayer() {
    if (gl) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, units.length * 8), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, faces.length * 3, units.length);
      return;
    }
    pen.setTransform(layer.width/490,0,0,layer.height/360,0,0);
    pen.clearRect(0,0,490,360);
    for (const o of units) {
      const rgb = colors[o.reverse ? 4 : o.color];
      for (const face of faces) {
        pen.beginPath();
        let j;
        for (let i = 0; i < 3; i++) {
          const u = face[i];
          j = (o.row * mesh.length + u) * 4;
          pen.lineTo(o.x + (mesh[u][0]+table[j])*o.size, o.y + (mesh[u][1]+table[j+1])*o.size);
        }
        pen.fillStyle = 'rgb(' + rgb.map(c => c * face[3] * (.7 + .3*table[j+2])).join(',') + ')';
        pen.fill();
      }
    }
  }

  function active(button, on) {
    button.classList.toggle('active-good', on);
    button.setAttribute('aria-pressed', String(on));
  }

  function populate() {
    const n = +count.value, cols = Math.round(Math.sqrt(n * .68));
    const rows = Math.ceil(n / cols), cell = 264 / rows;
    units = Array.from({length:n}, (_,i) => {
      const col = i % cols, row = Math.floor(i / cols), r = Math.random;
      const x = bricks ? 245 + (col - (cols-1)/2 + (row%2)*.25)*cell*1.56 : 35+r()*420;
      return {
        x0:x, y0:bricks ? 44+cell*(row+.5) : 26+r()*308,
        sx:bricks ? (x-245)*1.1 + (r()-.5)*260 : (r()-.5)*92,
        sy:bricks ? 55+r()*160 : 9+r()*32,
        size:bricks ? cell*.73 : (3+r()*6)*Math.min(1.35,Math.sqrt(800/n)),
        color:bricks ? (col%4 === 0 ? 2 : Number(row%5 === 0)) : i%4,
        vPhase:Math.floor(r()*8)/(bricks ? 96 : 8), reverse:false
      };
    });
    countLabel.textContent = n + ' 个';
    inst.textContent = '同屏活跃个体：' + n + ' 个';
    old.textContent = '传统 CPU 蒙皮估算约 ' + (n*.023).toFixed(1) + ' ms';
    cpu.textContent = '0.00 ms';
    dc.textContent = gl ? '1 次' : '2D 模拟';
  }

  function sample(dt) {
    reads.fill(0);
    let reversed = 0;
    units.forEach((o,i) => {
      // Global clock runs at +1. Compensate by -2.5 for a net -1.5.
      if (o.reverse) { o.vPhase = wrap(o.vPhase - 2.5*dt); reversed++; }
      o.row = Math.floor(wrap(clock + o.vPhase)*64);
      reads[o.row] |= o.reverse ? 2 : 1;
      const j = o.row * mesh.length * 4, k = i*8;
      data[k] = o.x = o.x0 + table[j]*o.sx;
      data[k+1] = o.y = o.y0 + table[j+1]*o.sy;
      data[k+2] = o.size;
      data[k+3] = o.row;
      const rgb = colors[o.reverse ? 4 : o.color];
      for (let c = 0; c < 3; c++) data[k+4+c] = rgb[c]/255;
    });
    return reversed;
  }

  function label(str,x,y,color = muted) {
    ctx.fillStyle = color;
    ctx.fillText(str,x,y);
  }

  function render(dt) {
    const reversed = sample(dt);
    drawLayer();
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0,0,720,420);
    ctx.font = 'bold 12px monospace';
    label('VAT  /  '+mesh.length+' × 64',14,19,cyan);
    label(bricks ? '02  建筑爆破' : '01  霓虹蝶群',218,19,'#e1edff');
    label('▶ 1×  '+(units.length-reversed),469,19,cyan);
    label('◀ -1.5×  '+reversed,588,19,amber);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(map,14,30,190,360);
    ctx.fillStyle = '#070e2840';
    for (let u=1; u<mesh.length; u++) ctx.fillRect(14+190*u/mesh.length,30,1,360);
    reads.forEach((mask,f) => {
      const y = 30+(f+.5)*360/64;
      ctx.fillRect(14,30+f*360/64,190,.8);
      for (const bit of [1,2]) if (mask & bit) {
        ctx.save();
        ctx.shadowColor = ctx.fillStyle = bit === 1 ? cyan : amber;
        ctx.shadowBlur = 6*dpr;
        ctx.fillRect(10,y+(mask===3 ? bit*2-4 : -1),198,2);
        ctx.restore();
      }
    });
    label('U → 顶点    V ↓ 00–63',14,409);
    label('R Δx',218,409,'#ff819d');
    label('G Δy',269,409,'#70efb6');
    label('B 缩放',320,409,'#90aaff');
    label(painting ? '拖动画笔倒放 · 琥珀色为逆向' : '开启时间画笔，拖动局部倒放',524,409,painting ? amber : muted);
    ctx.save();
    ctx.translate(218,30);
    ctx.beginPath();
    ctx.rect(0,0,490,360);
    ctx.clip();
    const halo = ctx.createRadialGradient(245,180,0,245,180,295);
    halo.addColorStop(0, '#183351');
    halo.addColorStop(1, '#070d1c');
    ctx.fillStyle = halo;
    ctx.fillRect(0,0,490,360);
    ctx.fillStyle = '#78daff33';
    for (let x=5;x<490;x+=24) for (let y=0;y<360;y+=24) ctx.fillRect(x,y,1,1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(layer,0,0,490,360);
    ctx.globalCompositeOperation = 'lighter';
    ctx.filter = 'blur('+5*dpr+'px)';
    ctx.globalAlpha = .62;
    ctx.drawImage(layer,0,0,490,360);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    if (painting && cursor) {
      ctx.strokeStyle = ctx.shadowColor = pointer === null ? cyan : amber;
      ctx.shadowBlur = 9*dpr;
      ctx.fillStyle = pointer === null ? '#32deff20' : '#ffaa3326';
      ctx.beginPath();
      ctx.arc(cursor.x,cursor.y,46,0,tau);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function brush(on) {
    painting = on;
    pointer = cursor = null;
    active(rewind,on);
    canvas.style.cursor = on ? 'crosshair' : 'default';
  }
  function start(mode) {
    bricks = mode;
    active(swarm,!bricks);
    active(shatter,bricks);
    brush(false);
    clock = 0;
    scrubbing = false;
    bake();
    populate();
  }
  swarm.onclick = () => start(false);
  shatter.onclick = () => start(true);
  rewind.onclick = () => brush(!painting);
  reset.onclick = () => {
    for (const o of units) o.reverse = false;
    brush(false);
    scrubbing = false;
  };
  count.oninput = populate;
  time.oninput = () => {
    scrubbing = true;
    clock = Math.round(+time.value * 63 / 100) / 64;
  };
  time.onchange = time.onblur = () => { scrubbing = false; };

  function move(e) {
    if (!painting || (pointer !== null && pointer !== e.pointerId)) return;
    const box = canvas.getBoundingClientRect();
    const x = (e.clientX-box.left)*720/box.width-218, y = (e.clientY-box.top)*420/box.height-30;
    const prev = cursor;
    cursor = {x,y};
    if (pointer === null) return;
    const dx = prev.x-x, dy = prev.y-y;
    for (const o of units) {
      const t = ((o.x-x)*dx+(o.y-y)*dy)/(dx*dx+dy*dy || 1);
      const k = Math.max(0,Math.min(1,t));
      if (Math.hypot(o.x-x-k*dx,o.y-y-k*dy) <= 46) o.reverse = true;
    }
  }
  canvas.onpointerdown = e => {
    if (!painting || pointer !== null) return;
    move(e);
    if (cursor.x<0 || cursor.x>490 || cursor.y<0 || cursor.y>360) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    move(e);
  };
  canvas.onpointermove = move;
  canvas.onpointerleave = () => { if (pointer === null) cursor = null; };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    if (e.type === 'pointerup') move(e);
    pointer = cursor = null;
  };

  let last, raf, visible = !('IntersectionObserver' in window);
  function tick(now) {
    const dt = scrubbing || last == null ? 0 : Math.min(80,now-last)/(bricks ? 4300 : 2900);
    last = now;
    clock = wrap(clock+dt);
    if (!scrubbing) time.value = Math.round(Math.floor(clock*64)*100/63);
    timeLabel.textContent = (scrubbing ? '定格' : '自动播放') + ' · V ' + Math.floor(clock*64);
    render(dt);
    raf = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = null;
    if (visible && !document.hidden) raf = requestAnimationFrame(tick);
  }
  if (gl) initGPU();
  start(false);
  document.addEventListener('visibilitychange',sync);
  if (visible) sync();
  else new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
})();
