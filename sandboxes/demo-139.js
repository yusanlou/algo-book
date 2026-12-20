(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const canvas = $('v139-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const play = $('v139-play'), reset = $('v139-reset'), reroll = $('v139-reroll');
  const slider = $('v139-slider-year'), yearLabel = $('v139-val-year');
  const yearMetric = $('v139-metric-year'), eraMetric = $('v139-metric-era');
  const divergence = $('v139-metric-div'), count = $('v139-metric-rules');
  const startLabel = play.textContent;
  const end = +slider.max, step = +slider.step;
  const gold = '#ffda91', ivory = '#f5edda', muted = '#a4b5c6';
  const branches = [
    { name: '北境寒霜语', color: '#44f5ff', tint: '#123847' },
    { name: '南海帝国语', color: '#ffb844', tint: '#433126' }
  ];
  const eras = ['古帝国统一时期', '北境分化时期', '南海建国时期', '北境诸王时期', '双语系成熟时期'];
  const rules = [
    { year: 350, side: 0, label: '辅音擦化', box: $('v139-rule-grimm'),
      changes: { p: 'f', t: 'th', k: 'kh' } },
    { year: 750, side: 1, label: '元音间浊化', box: $('v139-rule-voice'),
      changes: { p: 'v', t: 'd', k: 'g' }, between: true },
    { year: 1100, side: 0, label: '尾元音脱落', box: $('v139-rule-drop'),
      changes: { a: '', o: '' }, final: true },
    { year: 1400, side: 1, label: '元音推移与软化', box: $('v139-rule-shift'),
      changes: { a: 'ae', s: 'sh' } }
  ];

  const stems = [
    ['Patar', '圣山'], ['Tepa', '霜龙'], ['Karo', '王座'], ['Saki', '星火'],
    ['Toka', '月影'], ['Pera', '白鹿'], ['Sato', '晨曦'], ['Kapa', '赤金'],
    ['Piko', '风神'], ['Tira', '银杉'], ['Sopa', '雪狼'], ['Keta', '雷鸣'],
    ['Arka', '烈日'], ['Pasa', '流沙'], ['Taku', '苍鹰'], ['Nata', '夜雾']
  ];
  const places = [
    ['Kalo', '之城'], ['Sora', '要塞'], ['Pina', '港湾'], ['Taro', '高塔'],
    ['Sela', '神殿'], ['Kita', '峡谷'], ['Pala', '平原'], ['Teso', '王庭'],
    ['Suna', '海岸'], ['Kora', '森林'], ['Pota', '渡口'], ['Tana', '山脉'],
    ['Sira', '群岛'], ['Kesa', '遗迹'], ['Pako', '圣泉'], ['Tala', '湖畔']
  ];
  function sample(pool) {
    const copy = pool.slice();
    return Array.from({ length: 6 }, () => copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  }

  function compose(first, last) {
    return first.slice(0, 6).map(([stem, meaning], i) => ({
      name: stem + '-' + last[i][0], gloss: meaning + last[i][1]
    }));
  }

  let roots = compose(stems, places);
  let year = +slider.value, playing = false, visible = !('IntersectionObserver' in window);
  let frame = null, previous = null;
  const vowel = sound => /^[aeiou]$/i.test(sound);

  // Keep one slot per ancestral sound, even for deletions and digraphs.
  function evolve(name, chain) {
    let sounds = [...name];
    for (const rule of chain) {
      const live = sounds.flatMap((sound, i) => sound ? [i] : []);
      const next = sounds.slice();
      live.forEach((i, j) => {
        const sound = sounds[i], after = sounds[live[j + 1]];
        const replacement = rule.changes[sound.toLowerCase()];
        if (replacement === undefined) return;
        if (rule.final && after && after !== '-') return;
        if (rule.between && !(vowel(sounds[live[j - 1]]) && vowel(after))) return;
        next[i] = sound === sound.toUpperCase()
          ? replacement.replace(/^./, c => c.toUpperCase()) : replacement;
      });
      sounds = next;
    }
    return sounds;
  }

  function label(value, x, y, size, color, align = 'center', serif = false) {
    ctx.font = serif ? `bold ${size}px Georgia, serif` : `600 ${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function line(x, y, u, v, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function diamond(x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function banner() {
    const paper = ctx.createLinearGradient(0, 10, 0, 84);
    paper.addColorStop(0, '#ffeaba');
    paper.addColorStop(1, '#d7b77b');
    ctx.shadowColor = '#ffc76e66';
    ctx.shadowBlur = 14;
    ctx.fillStyle = paper;
    ctx.fillRect(12, 10, 696, 74);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#906a3c';
    ctx.strokeRect(16, 14, 688, 66);
    label('古 祖 语   ·   公元 0 年', 360, 27, 12, '#694422');
    for (const x of [48, 440]) {
      line(x, 27, x + 232, 27, '#ae854f');
      diamond(x + 116, 27, 2, '#85532d');
    }
    roots.forEach(({ name, gloss }, i) => {
      const x = 75 + i * 114;
      if (i) line(x - 57, 39, x - 57, 70, '#af8b58');
      label(name, x, 47, 16, '#32241d', 'center', true);
      label(gloss, x, 66, 12, '#674522');
    });
  }

  function timeline(side) {
    const dir = side ? 1 : -1;
    const { color } = branches[side];
    const point = t => [360 + dir * 315 * t / end, 87 + 119 * t / end];
    line(360, 87, ...point(end), '#425363', 2);
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    line(360, 87, ...point(year), color, 2);
    diamond(...point(year), 3, color);
    ctx.shadowBlur = 0;
    for (const rule of rules) {
      if (rule.side !== side) continue;
      const [x, y] = point(rule.year);
      const active = year >= rule.year && rule.box.checked;
      const ink = active ? color : muted;
      diamond(x, y, 5, '#0d1723');
      diamond(x, y, 3, rule.box.checked ? ink : '#55606b');
      const title = rule.year + ' 年 · ' + rule.label + (rule.box.checked ? '' : '（关）');
      const outer = rule.year < 1000;
      label(title, x + dir * (outer ? 14 : -14), y + (outer ? -6 : 6),
        12, ink, side === Number(outer) ? 'left' : 'right');
    }
  }

  function spelling(root, sounds, x, y, color) {
    for (let i = 0; i < sounds.length; i++) {
      const sound = sounds[i], changed = sound !== root[i];
      ctx.font = sound ? 'bold 18px Georgia, serif' : 'bold 12px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = changed ? color : ivory;
      ctx.shadowColor = color;
      ctx.shadowBlur = changed ? 5 : 0;
      const width = ctx.measureText(sound || root[i]).width;
      ctx.fillText(sound || root[i], x, sound ? y : y - 5);
      if (!sound) line(x, y - 5, x + width, y - 5, color, 1.5);
      x += width + (sound ? 0 : 2);
    }
    ctx.shadowBlur = 0;
  }

  function table(side, words) {
    const { name, color, tint } = branches[side];
    const x = side ? 378 : 12;
    ctx.fillStyle = tint;
    ctx.fillRect(x, 211, 330, 195);
    ctx.fillStyle = '#081320aa';
    ctx.fillRect(x, 243, 330, 163);
    line(x, 211, x + 330, 211, color, 1.5);
    diamond(x + 33, 227, 3, color);
    label(name, x + 165, 227, 15, color);
    diamond(x + 297, 227, 3, color);
    roots.forEach(({ name, gloss }, i) => {
      const y = 257 + 27 * i;
      if (i) line(x + 12, y - 14, x + 318, y - 14, '#ffffff18');
      label('0' + (i + 1), x + 22, y, 11, muted);
      label(gloss, x + 72, y, 12, ivory);
      spelling(name, words[i], x + 122, y, color);
    });
  }

  function render() {
    const reached = rules.filter(rule => year >= rule.year);
    const active = reached.filter(rule => rule.box.checked);
    const words = branches.map((_, side) => {
      const chain = active.filter(rule => rule.side === side);
      return roots.map(root => evolve(root.name, chain));
    });
    let total = 0, different = 0;
    words[0].forEach((sounds, i) => sounds.forEach((sound, j) => {
      if (sound === '-') return;
      total++;
      if (sound !== words[1][i][j]) different++;
    }));

    const date = Math.floor(year / step) * step;
    slider.value = date;
    yearMetric.textContent = yearLabel.textContent = date + ' 年';
    eraMetric.textContent = eras[reached.length];
    count.textContent = '已触发音变律：' + active.length + ' 条';
    divergence.textContent = Math.round(100 * different / total) + '%';

    const sky = ctx.createRadialGradient(360, 85, 0, 360, 85, 456);
    sky.addColorStop(0, '#25364a');
    sky.addColorStop(1, '#0a111b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 720, 420);
    banner();
    timeline(0);
    timeline(1);
    diamond(360, 87, 5, gold);
    label(date + ' 年', 360, 148, 22, gold, 'center', true);
    label(eras[reached.length], 360, 173, 12, ivory);
    label('斜线标记脱落元音', 360, 195, 11, muted);
    table(0, words[0]);
    table(1, words[1]);
  }

  function resize() {
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(720 * scale);
    canvas.height = Math.round(420 * scale);
    ctx.setTransform(canvas.width / 720, 0, 0, canvas.height / 420, 0, 0);
    ctx.textBaseline = 'middle';
    ctx.lineCap = 'round';
    render();
  }

  function tick(now) {
    frame = null;
    if (previous !== null) year = Math.min(end, year + (now - previous) / 10);
    previous = now;
    render();
    if (year >= end) setPlaying(false);
    else frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    if (frame !== null) cancelAnimationFrame(frame);
    previous = frame = null;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function setPlaying(on) {
    playing = on;
    play.textContent = on ? '⏸ 暂停演进' : year === end ? '↻ 重新播放' :
      year > 0 ? '▶ 继续演进' : startLabel;
    syncPlayback();
  }

  function seek(value) {
    year = value;
    setPlaying(false);
    render();
  }

  play.addEventListener('click', () => {
    if (year === end) seek(0);
    setPlaying(!playing);
  });
  reset.addEventListener('click', () => seek(0));
  slider.addEventListener('input', () => seek(+slider.value));
  reroll.addEventListener('click', () => {
    roots = compose(sample(stems), sample(places));
    render();
  });
  for (const rule of rules) rule.box.addEventListener('change', render);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncPlayback);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(canvas);
  }
  resize();
})();
