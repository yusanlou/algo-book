(() => {
  const q = document.querySelector('#q');
  const count = document.querySelector('#count');
  const volumes = document.querySelector('#volumes');
  const results = document.querySelector('#results');
  const heading = document.querySelector('#heading');
  const buttons = [...document.querySelectorAll('.filters button')];
  const rows = [...document.querySelectorAll('tbody tr')];
  const normalize = s => s.toLowerCase().replace(/\s/g, '');
  const filters = [() => true, e => e.sandbox, e => [26,27].includes(e.volume), e => e.redblob,
    e => [22,24,25].includes(e.volume), e => e.volume === 23, e => e.level === 1];
  let mode = 0;
  function result(e) {
    const card = document.createElement('a');
    card.className = 'tile';
    card.href = e.url;
    function add(tag, value, cls = '') {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = value;
      card.append(el);
    }
    add('b', '#' + e.id + ' · 卷 ' + e.volume + '　' + '★'.repeat(e.level) + '☆'.repeat(5-e.level));
    add('h3', e.title);
    add('p', e.intro);
    if (e.sandbox) add('span', '🎮 含交互沙盒', 'pill green');
    if (e.redblob) add('span', '🔗 Red Blob 延伸', 'pill red');
    return card;
  }
  function update() {
    const key = normalize(q.value);
    if (!volumes) {
      let total = 0;
      for (const row of rows) {
        row.hidden = !normalize(row.textContent).includes(key);
        if (!row.hidden) total++;
      }
      count.textContent = total + ' / ' + rows.length;
      return;
    }
    const overview = !mode && !key;
    volumes.hidden = overview === false;
    heading.hidden = !overview;
    results.replaceChildren();
    count.textContent = '';
    if (overview) return;
    const number = /^#?\d+$/.test(key);
    const hits = window.BOOK_INDEX.filter(e => filters[mode](e) &&
      (number ? e.id === Number(key.replace('#','')) :
        normalize(e.title + e.text + window.BOOK_VOLUMES[e.volume-1].title).includes(key)));
    count.textContent = hits.length ? hits.length + ' 条匹配' : '没有匹配项，请更换关键词或筛选条件';
    results.append(...hits.map(result));
  }
  buttons.forEach((btn,i) => btn.onclick = () => {
    mode = i === mode ? 0 : i;
    if (!i) q.value = '';
    buttons.forEach((b,j) => b.setAttribute('aria-pressed', j === mode));
    update();
  });
  q.oninput = update;
  document.addEventListener('keydown', e => {
    if (e.key === '/' && e.target !== q && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      q.focus();
      q.select();
    }
  });
  window.addEventListener('pageshow', update);
  update();
})();
