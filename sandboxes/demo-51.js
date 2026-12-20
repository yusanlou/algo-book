(() => {
  'use strict';
  const $ = id => document.getElementById('v51-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const depth = $('depth'), log = $('log'), step = $('step');
  const cyan = '#52efff', green = '#65f5ac', slate = '#bdd0e3';
  const copper = '#ff995c', gold = '#ffda59';
  const rooms = {
    start: ['🚪', '起点', '#68e6b3'],
    A: ['🔒', '铜锁门 A', copper], a: ['🔑', '铜钥匙 A', copper],
    B: ['🔐', '金锁门 B', gold], b: ['🗝️', '金钥匙 B', gold],
    guard: ['⚔️', '守卫房', '#b1a3ff'], trap: ['⚠️', '陷阱房', '#ff7883'],
    loot: ['💎', '宝藏房', '#6ccaff'], boss: ['👑', 'Boss 终点', '#ff84be']
  };
  const rules = ['极简主干', '插入钥匙支路', '展开挑战与宝藏房', '接回单向近道'];
  const notes = [
    '铜锁门挡住了通往终点的路。下一步要把钥匙放在门前能到达的地方。',
    '先从起点岔出去拿铜钥匙。双锁模式下，通过铜门后才能找到金钥匙。',
    '守卫和陷阱增加了挑战。宝藏可以跳过，拿到钥匙后仍需原路返回。',
    '沿青色虚线单向返回门前。钥匙支路走一次就够了，宝藏可自由选择。'
  ];
  let stage = 4, side = -1, offset = 0, nodes, edges, gates;
  let time, route, hero, carried, burst, opened, collected;
  const clamp = v => Math.max(0, Math.min(1, v));
  const mix = (a, b, t) => a + (b - a) * t;
  function point(e, t) {
    const {from: a, to: b, bend} = e;
    return {
      x: mix(a.x, b.x, t) + bend * 4 * t * (1 - t),
      y: mix(a.y, b.y, t)
    };
  }

  // Ordinary passages can be retraced. Gates and cyan returns are directed.
  function build() {
    nodes = new Map();
    edges = [];
    gates = stage > 1 && depth.value === '2' ? ['A', 'B'] : ['A'];
    function room(id, x, y = 210) {
      nodes.set(id, {id, x, y, delay: nodes.size * 65});
    }
    function link(a, b, gate = '', bend = 0) {
      const from = nodes.get(a), to = nodes.get(b);
      edges.push({from, to, gate, bend, delay: Math.min(from.delay, to.delay) + (bend ? 680 : 100)});
    }
    const dual = gates.length === 2;
    const hub = dual ? 286 : 360;
    room('start', 85);
    room('A', hub);
    if (dual) room('B', 484);
    room('boss', 635);
    link('start', 'A', 'A');
    if (dual) link('A', 'B', 'B');
    if (!dual && stage >= 3) {
      room('trap', 498);
      link('A', 'trap');
      link('trap', 'boss');
    } else link(dual ? 'B' : 'A', 'boss');
    if (stage === 1) return;

    gates.forEach((gate, i) => {
      const origin = i ? 'A' : 'start', key = gate.toLowerCase();
      const y = 210 + (i ? -side : side) * 129;
      const challenge = i ? 'trap' : 'guard';
      if (stage >= 3) room(challenge, nodes.get(origin).x, y);
      room(key, nodes.get(gate).x + offset, y);
      if (stage >= 3) {
        link(origin, challenge);
        link(challenge, key);
      } else link(origin, key);
      if (stage === 4) link(key, origin, '', 27);
    });
    if (stage >= 3) {
      const key = dual ? 'b' : 'a';
      room('loot', 635, nodes.get(key).y);
      link(key, 'loot');
    }
  }

  // Search by room AND inventory so a return with a new key is a new state.
  function solvable() {
    const queue = [[nodes.get('start'), '']], seen = new Set();
    for (const [room, keys] of queue) {
      if (room.id === 'boss') return true;
      const state = room.id + ':' + keys;
      if (seen.has(state)) continue;
      seen.add(state);
      for (const e of edges) {
        if (e.gate && !keys.includes(e.gate)) continue;
        const next = e.from === room ? e.to :
          !e.bend && !e.gate && e.to === room ? e.from : null;
        if (!next) continue;
        const key = next.id.toUpperCase();
        const take = next.id !== key && gates.includes(key) && !keys.includes(key);
        queue.push([next, take ? keys + key : keys]);
      }
    }
    return false;
  }

  function reset(next) {
    stage = next;
    time = 0;
    route = [];
    hero = burst = carried = null;
    opened = new Set();
    collected = new Set();
    build();
    $('val-depth').textContent = depth.value + ' 层';
    $('metric-stage').textContent = '阶段 ' + stage + '/4';
    $('metric-rule').textContent = rules[stage - 1];
    $('metric-valid').textContent = solvable() ? '100% 可通' : '缺少钥匙';
    $('metric-rooms').textContent = '房间数：' + nodes.size + ' · 闭环：' + edges.filter(e => e.bend).length;
    step.textContent = '✨ 下一步：' + rules[stage % 4];
    log.textContent = notes[stage - 1];
    schedule();
  }

  function play() {
    const ready = stage === 4;
    reset(4);
    if (ready) time = 1300;
    let cursor = 1300;
    hero = nodes.get('start');
    let current = hero;
    function walk(id, message, duration, start = 0, end = 1, arrive) {
      const edge = edges.find(e => e.from === current && e.to.id === id);
      if (end === 1) current = edge.to;
      route.push({edge, message, duration, start, end, arrive, at: cursor});
      cursor += duration + 220;
    }
    for (const gate of gates) {
      const key = gate.toLowerCase(), name = rooms[gate][1];
      const origin = gate === 'A' ? 'start' : 'A';
      walk(gate, name + ' 锁着，先找对应的钥匙。', 480, 0, .43);
      walk(gate, '退回岔路口，探索支路。', 360, .43, 0);
      if (gate === 'A') walk('guard', '击败守卫，继续前进！', 620);
      else walk('trap', '避开陷阱，寻找金钥匙。', 620);
      walk(key, '发现' + rooms[key][1] + '！', 760, 0, 1, () => {
        carried = key;
        collected.add(key);
        sparkle(key);
        log.textContent = '拿到' + rooms[key][1] + '！';
      });
      walk(origin, '走单向近道，直接回到' + name + '前。', 860);
      walk(gate, '用' + rooms[key][1] + '打开' + name + '。', 480, 0, .5, () => {
        opened.add(gate);
        carried = null;
      });
      walk(gate, name + ' 已开启！', 420, .5);
    }
    if (gates.length === 1) walk('trap', '穿过陷阱房。', 580);
    walk('boss', '前方就是 Boss 房！', 680, 0, 1, () => {
      sparkle('boss');
      log.textContent = '🎉 通关！打开了 ' + opened.size + ' 道锁门，所有钥匙支路都只走了一次。';
    });
  }

  function advance() {
    const move = route[0];
    if (!move || time < move.at) return;
    if (!move.started) {
      log.textContent = move.message;
      move.started = true;
    }
    const t = clamp((time - move.at) / move.duration);
    hero = point(move.edge, mix(move.start, move.end, t * t * (3 - 2 * t)));
    if (t === 1) {
      route.shift();
      if (move.arrive) move.arrive();
    }
  }

  function box(x, y, w, h, radius, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function label(text, x, y, color, size = 13) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.fillText(text, x, y);
  }
  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * canvas.width / 720;
  }
  function passage(e) {
    const t = 1 - (1 - clamp((time - e.delay) / 460)) ** 3;
    if (!t) return;
    const open = opened.has(e.gate);
    const color = e.bend ? cyan : open ? green : e.gate ? rooms[e.gate][2] : slate;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e.from.x, e.from.y);
    const p = point(e, t);
    ctx.quadraticCurveTo(mix(e.from.x, e.to.x, t / 2) + 2 * e.bend * t,
      mix(e.from.y, e.to.y, t / 2), p.x, p.y);
    ctx.strokeStyle = '#071221';
    ctx.lineWidth = 12;
    ctx.stroke();
    if (e.bend) {
      glow(cyan, 9);
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -time / 37;
    } else {
      ctx.strokeStyle = color + '47';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    const k = e.gate ? .68 : e.bend ? .61 : .5;
    if (t >= k) {
      const a = point(e, k), b = point(e, k + .01);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-6, 7);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }
    if (e.gate && t >= .5) {
      const {x, y} = point(e, .5);
      box(x - 14, y - 15, 28, 30, 7, '#152235', color, 2);
      label(open ? '🔓' : '🔒', x, y, color, 16);
    }
    ctx.restore();
  }

  function tile(n) {
    const [icon, title, tint] = rooms[n.id];
    const open = opened.has(n.id), taken = collected.has(n.id);
    const color = open ? green : tint;
    const t = clamp((time - n.delay) / 400);
    if (!t) return;
    const s = 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(s, s);
    glow(color + '50', 13);
    box(-44, -33, 88, 69, 11, '#08111e', color, 2);
    ctx.shadowBlur = 0;
    box(-40, -29, 80, 59, 8, color + '20', color + '54');
    label(open ? '🔓' : taken ? '✓' : icon, 0, -10, color, 25);
    label(open ? '已开启 ' + n.id : taken ? '已拾取' : title, 0, 17, color);
    ctx.restore();
  }

  function sparkle(id) {
    burst = {room: nodes.get(id), at: time, win: id === 'boss'};
  }
  function effects() {
    if (hero) {
      const {x, y} = hero;
      ctx.save();
      glow('#fff6a1', 16);
      box(x - 15, y - 23, 30, 30, 15, '#175c59', '#fffacd', 2);
      ctx.shadowBlur = 0;
      label('🧙', x, y - 9, '#fff', 21);
      if (carried) {
        box(x + 8, y - 36, 24, 24, 12, '#172234', rooms[carried][2]);
        label(rooms[carried][0], x + 20, y - 24, gold, 16);
      }
      ctx.restore();
    }
    if (!burst) return;
    const {room, win, at} = burst, t = (time - at) / (win ? 1700 : 720);
    if (t >= 1) {
      burst = null;
      return;
    }
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    for (let i = 0; i < (win ? 72 : 16); i++) {
      const angle = i * 2.4, r = 18 + t * (win ? 260 : 72) * (.5 + i % 7 / 10);
      const x = room.x + Math.cos(angle) * r - (win ? t * 140 : 0);
      const y = room.y + Math.sin(angle) * r + (win ? 450 * t * t - 310 * t : 0);
      if (win) {
        ctx.fillStyle = [cyan, gold, green, '#ff80b2'][i % 4];
        ctx.fillRect(x, y, 5, 9);
      } else label('✦', x, y, gold, 16);
    }
    ctx.restore();
  }

  function draw() {
    const scale = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(720 * scale)) {
      canvas.width = Math.round(720 * scale);
      canvas.height = Math.round(420 * scale);
    }
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0c1727';
    ctx.fillRect(0, 0, 720, 420);
    ctx.fillStyle = '#192c40';
    for (let x = 0; x < 720; x += 24) ctx.fillRect(x, 0, 1, 420);
    for (let y = 18; y < 420; y += 24) ctx.fillRect(0, y, 720, 1);
    label('0' + stage + ' / 04   ·   ' + rules[stage - 1], 108, 22, slate);
    for (let i = 0; i < 4; i++) box(596 + 27 * i, 19, 21, 5, 2, i < stage ? cyan : '#33465b');
    edges.forEach(passage);
    nodes.forEach(tile);
    effects();
    label('━━▶  前进方向', 112, 397, slate);
    label('🔒  需对应钥匙', 360, 397, gold);
    label('┄┄▶  单向近道', 608, 397, stage === 4 ? cyan : '#73859c');
  }

  let visible = !('IntersectionObserver' in window), frame = null, previous;
  function schedule() {
    if (!visible || document.hidden) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = previous = null;
    } else if (frame === null) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = null;
    if (!visible || document.hidden) return;
    if (previous != null) time += Math.min(80, now - previous);
    previous = now;
    advance();
    draw();
    if (stage === 4 || time < 1300) schedule();
    else previous = null;
  }
  if (!visible) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', schedule);
  step.addEventListener('click', () => reset(stage % 4 + 1));
  $('play').addEventListener('click', play);
  $('regen').addEventListener('click', () => {
    side *= -1;
    offset = Math.round(Math.random() * 46) - 23;
    reset(4);
  });
  depth.addEventListener('input', () => reset(stage));
  reset(4);
})();
