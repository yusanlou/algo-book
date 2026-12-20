(() => {
  'use strict';
  const $ = (id) => document.getElementById('v35-' + id);
  const canvas = $('canvas');
  if (!canvas) return;
  const g = canvas.getContext('2d');
  const columns = [0, 1, 2, 3, 4, 5, 6],
    blue = 1,
    red = 2;
  const legal = (board) => columns.filter((c) => !board[c]);
  const randomIndex = (arr) => Math.floor(Math.random() * arr.length);
  // 行优先，最上方一行是 0..6。
  function drop(board, c, player) {
    let i = 35 + c;
    while (board[i]) i -= 7;
    board[i] = player;
    return i;
  }
  function winningLine(board, i) {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ]) {
      const line = [i];
      for (const sign of [-1, 1]) {
        let x = i % 7,
          y = Math.floor(i / 7);
        while (true) {
          x += sign * dx;
          y += sign * dy;
          if (
            x < 0 ||
            x >= 7 ||
            y < 0 ||
            y >= 6 ||
            board[y * 7 + x] !== board[i]
          )
            break;
          if (sign < 0) line.unshift(y * 7 + x);
          else line.push(y * 7 + x);
        }
      }
      if (line.length >= 4) return line;
    }
    return null;
  }
  function node(board, turn, parent = null, move = -1, winner = 0) {
    return {
      board,
      turn,
      parent,
      move,
      winner,
      children: [],
      untried: winner ? [] : legal(board),
      visits: 0,
      wins: 0,
      draws: 0,
    };
  }
  function simulate(root, C) {
    let n = root;
    // 子节点按刚落子一方的收益计分，蓝方也会选择对自己有利的走法。
    while (!n.untried.length && n.children.length) {
      const log = Math.log(n.visits);
      let best = -Infinity,
        next;
      for (const ch of n.children) {
        const ucb =
          (ch.wins + ch.draws / 2) / ch.visits + C * Math.sqrt(log / ch.visits);
        if (ucb > best) {
          best = ucb;
          next = ch;
        }
      }
      n = next;
    }
    if (n.untried.length) {
      const [c] = n.untried.splice(randomIndex(n.untried), 1);
      const board = n.board.slice();
      const i = drop(board, c, n.turn);
      const child = node(
        board,
        3 - n.turn,
        n,
        c,
        winningLine(board, i) ? n.turn : 0,
      );
      n.children.push(child);
      n = child;
    }
    const board = n.board.slice(),
      moves = legal(board);
    let winner = n.winner,
      turn = n.turn;
    while (!winner && moves.length) {
      const j = randomIndex(moves),
        i = drop(board, moves[j], turn);
      if (i < 7) moves.splice(j, 1);
      if (winningLine(board, i)) winner = turn;
      turn = 3 - turn;
    }
    for (; n; n = n.parent) {
      n.visits++;
      if (!winner) n.draws++;
      else if (winner === 3 - n.turn) n.wins++;
    }
  }

  let board, line, done, root, thinking, elapsed, chosen, hover;
  let visible = false,
    frame = 0,
    budget = 300,
    C;
  function status(title, msg) {
    $('metric-turn').textContent = title;
    $('metric-msg').textContent = msg;
    $('box-turn').classList.toggle(
      'good',
      !thinking && !(line && board[line[0]] === red),
    );
    canvas.style.cursor = done || thinking || falling ? 'default' : 'pointer';
  }
  const X = (c) => 60 + c * 100,
    Y = (i) => 155 + 46 * Math.floor(i / 7);
  let falling, last, victory;
  function launch(c, player) {
    const i = drop(board, c, player);
    falling = { i, player, y: 110, v: 0 };
    status(player === blue ? '蓝子落下' : '红子落下', '第 ' + (c + 1) + ' 列');
    schedule();
  }
  function advance(dt) {
    const f = falling;
    // 小步积分，低帧率时也让棋子在槽底反弹。
    while (dt > 0) {
      const h = Math.min(dt, 4);
      dt -= h;
      f.v += 0.0046 * h;
      f.y += f.v * h;
      if (f.y < Y(f.i)) continue;
      f.y = Y(f.i);
      f.v *= -0.27;
      if (-f.v > 0.09) continue;
      falling = null;
      line = winningLine(board, f.i);
      done = !!line || !legal(board).length;
      if (done)
        status(
          line ? (f.player === blue ? '你赢了！' : 'AI 获胜') : '平局',
          line ? '四子连线！' : '棋盘已满',
        );
      else if (f.player === blue) startSearch();
      else status('轮到你（蓝子）', 'AI 刚下在第 ' + (chosen + 1) + ' 列');
      break;
    }
  }
  function metrics() {
    $('metric-ms').textContent = elapsed.toFixed(2) + ' ms';
    $('metric-sims').textContent =
      '推演 ' + (root?.visits || 0) + ' 局' + (thinking ? ' / ' + budget : '');
  }
  function schedule() {
    if (visible && (thinking || falling || line) && !frame)
      frame = requestAnimationFrame((t) => {
        frame = 0;
        const dt = Math.min(60, t - (last ?? t));
        last = t;
        if (falling) advance(dt);
        else if (thinking) batch();
        else if (line) victory += dt;
        draw();
        schedule();
      });
    if (!frame) last = null;
  }
  function batch() {
    const start = performance.now();
    const limit = Math.min(root.visits + Math.ceil(budget / 24), budget);
    do {
      simulate(root, C);
    } while (root.visits < limit && performance.now() - start < 6);
    elapsed += performance.now() - start;
    chosen = root.children.reduce((a, b) =>
      a.visits >= b.visits ? a : b,
    ).move;
    if (root.visits >= budget) {
      thinking = false;
      launch(chosen, red);
    }
    metrics();
  }
  function startSearch() {
    root = node(board.slice(), red);
    thinking = true;
    elapsed = 0;
    chosen = -1;
    status('AI 正在思考', '红子正在模拟对局…');
    metrics();
    draw();
    schedule();
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    board = new Uint8Array(42);
    line = root = falling = last = null;
    victory = 0;
    thinking = done = false;
    elapsed = 0;
    hover = chosen = -1;
    status('轮到你（蓝子）', '先连成 4 子即胜！');
    metrics();
    draw();
  }
  function setBudget(value) {
    budget = value;
    for (const count of [40, 300, 1200]) {
      const b = $('sim-' + count);
      b.classList.remove('active-bad');
      b.classList.toggle('active-good', count === value);
      b.setAttribute('aria-pressed', String(count === value));
    }
    if (thinking) startSearch();
  }
  for (const count of [40, 300, 1200])
    $('sim-' + count).onclick = () => setBudget(count);
  $('c').oninput = () => {
    C = Number($('c').value);
    $('val-c').textContent = C.toFixed(2);
    if (thinking) startSearch();
  };
  $('opt-stats').onchange = draw;
  $('reset').onclick = reset;

  const left = 10,
    width = 100;
  function column(e) {
    const bounds = canvas.getBoundingClientRect();
    return Math.floor(
      (((e.clientX - bounds.left) * 720) / bounds.width - left) / width,
    );
  }
  canvas.onpointermove = (e) => {
    if (done) return;
    const c = column(e);
    if (c !== hover) {
      hover = c;
      draw();
    }
  };
  canvas.onpointerleave = () => {
    hover = -1;
    draw();
  };
  canvas.onclick = (e) => {
    const c = column(e);
    if (falling || thinking || done || !columns.includes(c)) return;
    if (board[c]) {
      $('metric-msg').textContent = '这一列已满，请换一列';
      return;
    }
    if (e.pointerType !== 'mouse') hover = -1;
    root = null;
    chosen = -1;
    launch(c, blue);
  };
  function gradient(y, h, ...colors) {
    const fill = g.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => fill.addColorStop(i / (colors.length - 1), v));
    return fill;
  }
  function box(x, y, w, h, r, fill, edge) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  function circle(x, y, r, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
  }
  function label(s, x, y, color, size = 15) {
    g.fillStyle = color;
    g.font = 'bold ' + size + 'px system-ui';
    g.textAlign = 'center';
    g.fillText(s, x, y);
  }
  function chip(x, y, p) {
    const b = p === blue;
    circle(x, y + 2, 19, b ? '#002f94' : '#89132e');
    circle(
      x,
      y,
      19,
      gradient(
        y - 19,
        38,
        '#fff',
        b ? '#4ecaff' : '#ff9788',
        b ? '#1260ee' : '#f42c4b',
      ),
    );
    const glow = g.createRadialGradient(x - 6, y - 9, 1, x, y, 18);
    glow.addColorStop(0, b ? '#95f8ff' : '#ffd2ac');
    glow.addColorStop(0.6, b ? '#159aff' : '#ff505a');
    glow.addColorStop(1, b ? '#134be1' : '#ce1043');
    circle(x, y, 16, glow);
    g.strokeStyle = '#08104055';
    g.lineWidth = 1;
    g.stroke();
    circle(x - 7, y - 9, 2.6, '#ffffffb0');
  }
  // 缓存棋盘和孔壁，动画只重绘活动层。
  const plate = document.createElement('canvas');
  plate.width = 720;
  plate.height = 420;
  box(
    5,
    128,
    710,
    288,
    19,
    gradient(128, 288, '#6edbff', '#18459c', '#041339'),
  );
  box(
    6,
    130,
    708,
    279,
    17,
    gradient(130, 280, '#307ae3', '#1749ac', '#102e79'),
    '#428bf1',
  );
  for (const c of columns) {
    const x = X(c);
    box(
      x - 46,
      133,
      92,
      273,
      13,
      gradient(133, 273, '#499fff66', '#06194b55'),
      '#a1dbff26',
    );
    for (let i = c; i < 42; i += 7) {
      const y = Y(i);
      circle(x, y, 22, gradient(y - 22, 44, '#092158', '#1c53ae', '#75bbff'));
      circle(x, y, 20, gradient(y - 20, 40, '#010924', '#071739', '#123472'));
    }
  }
  for (const x of [17, 703])
    for (const y of [144, 395]) {
      circle(x, y, 4, gradient(y - 4, 8, '#bfefff', '#163672'));
      box(x - 2.5, y - 1, 5, 2, 1, '#163565');
    }
  plate.getContext('2d').drawImage(canvas, 0, 0);
  function draw() {
    box(0, 0, 720, 420, 0, gradient(0, 420, '#122441', '#040b1f'));
    g.drawImage(plate, 0, 0);
    const stats = $('opt-stats').checked;
    const max = Math.max(1, ...(root?.children.map((ch) => ch.visits) || []));
    for (const c of columns) {
      const x = X(c),
        ch = root?.children.find((a) => a.move === c);
      const active = hover === c && !board[c] && !done && !thinking && !falling;
      const best = c === chosen;
      const rate = ch ? ch.wins / ch.visits : 0;
      const color = best ? '#ffd36a' : rate >= 0.5 ? '#58ebcd' : '#ff8498';
      if (stats) {
        box(
          x - 46,
          5,
          92,
          85,
          10,
          best ? '#392d23' : '#09162d',
          best ? '#ffce61' : '#29456a',
        );
        const h = ch ? Math.max(3, (30 * ch.visits) / max) : 0;
        box(x - 31, 60, 62, 2, 1, '#304360');
        if (h)
          box(
            x - 23,
            62 - h,
            46,
            h,
            3,
            gradient(
              62 - h,
              h,
              color,
              best ? '#ed8b28' : rate >= 0.5 ? '#108aa1' : '#bb356b',
            ),
          );
        label(ch ? ch.visits + ' 次' : root ? '—' : '0 次', x, 25, '#e1efff');
        label(
          ch ? Math.round(rate * 100) + '%' : '—',
          x,
          83,
          ch ? color : '#6e8db6',
          17,
        );
      }
      if (active) {
        box(
          x - 45,
          130,
          90,
          277,
          13,
          gradient(130, 277, '#99edff66', '#49afff21'),
          '#92ddff88',
        );
        g.globalAlpha = 0.72;
        chip(x, 110, blue);
        g.globalAlpha = 1;
      } else
        label(
          board[c] ? '满' : c + 1,
          x,
          115,
          best ? '#ffe089' : '#96b8de',
          14,
        );
      for (let i = c; i < 42; i += 7)
        if (board[i] && i !== falling?.i) chip(x, Y(i), board[i]);
    }
    if (!stats) label($('metric-turn').textContent, 360, 58, '#deeeff', 21);
    if (falling) chip(X(falling.i % 7), falling.y, falling.player);
    if (line) {
      g.save();
      g.shadowColor = '#ffaf15';
      g.shadowBlur = 12;
      g.lineCap = 'round';
      const a = line[0],
        b = line[line.length - 1],
        t = Math.min(1, victory / 320);
      g.beginPath();
      g.moveTo(X(a % 7), Y(a));
      g.lineTo(X(a % 7) + (X(b % 7) - X(a % 7)) * t, Y(a) + (Y(b) - Y(a)) * t);
      g.lineWidth = 7;
      g.strokeStyle = '#ffb32b';
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = '#fffcd6';
      g.stroke();
      const pulse = (1 + Math.sin(victory / 165)) / 2;
      for (const i of line) {
        circle(X(i % 7), Y(i), 19 + 3 * pulse);
        g.strokeStyle = '#ffe47a';
        g.lineWidth = 2 + pulse;
        g.stroke();
      }
      g.restore();
    }
  }
  setBudget(300);
  $('c').oninput();
  reset();
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting && e.intersectionRatio >= 0.05;
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
        last = null;
      } else schedule();
    },
    { threshold: 0.05 },
  ).observe(canvas);
})();
