// 188 · 失踪的渡船
BookLab(188, (lab) => {
  const {
    green,
    gold,
    white,
    muted,
    dark,
    floor,
    seq,
    rect,
    txt,
    head,
    act,
    field,
    metrics,
    say,
    touch,
    draw,
  } = lab;
  const docs = [
    '渡船 23 点出发，值班人阿槐。',
    '渡船少了一只救生圈。',
    '阿槐把一串铜铃交给灯塔。',
    '铜铃在雨夜响过三次，记录人小满。',
    '灯塔今晚停电。备用电池在仓库。',
    '小满说她跟着铃声去了白石湾。',
    '白石湾停着一艘船，船尾写着七号。',
    '七号就是失踪的那艘渡船。',
    '仓库清单里有两只救生圈。',
  ];
  const index = new Map();
  docs.forEach((s, i) => {
    for (const ch of s) {
      if (!index.has(ch)) index.set(ch, new Set());
      index.get(ch).add(i);
    }
  });
  let hits = [],
    selected = -1,
    seen = new Set(),
    solved = false,
    msg = '',
    q = '';
  const search = field('查找档案', '渡船', query),
    answer = field('停泊地', '', finish);
  function query() {
    q = search.value.trim();
    hits = seq(docs.length);
    for (const ch of q) hits = hits.filter((i) => index.get(ch)?.has(i));
    hits = hits.filter((i) => docs[i].includes(q)).slice(0, 4);
    selected = -1;
    msg = hits.length
      ? '点一条结果读全文，再把发现的词填入搜索框。'
      : '没有这条记录。换一个短词，或回到渡船。';
  }
  function read(i) {
    if (i === undefined) return;
    selected = i;
    seen.add(i);
    msg = docs[i];
  }
  function finish() {
    solved = answer.value.trim() === '白石湾' && seen.has(6) && seen.has(7);
    msg = solved
      ? '案子破了。登记表和船尾编号对得上，渡船停在白石湾。'
      : answer.value.trim() === '白石湾'
        ? '地点正确。再打开两份都提到船号的证据。'
        : '还缺证据。找找谁知道船号、谁听到了铃声。';
  }
  query();
  act('搜索档案', query, 'btn-action');
  act('结案', finish);
  act('返回起点', () => {
    search.value = '渡船';
    query();
  });
  touch((x, y) => {
    if (y < 78 || y >= 300) return;
    read(hits[floor((y - 78) / 55)]);
  });
  draw(() => {
    head('港务档案 · ' + q.slice(0, 10), '每次最多显示 4 条');
    hits.forEach((i, k) => {
      const y = 78 + 55 * k;
      rect(
        26,
        y,
        588,
        47,
        i === selected ? '#24556a' : '#22354c',
        7,
        i === selected ? green : null
      );
      txt('0' + (i + 1), 59, y + 24, seen.has(i) ? green : gold);
      txt(docs[i].slice(0, 11) + (docs[i].length > 11 ? '…' : ''), 104, y + 24, white, 18, 'left');
      txt(seen.has(i) ? '已读' : '打开', 562, y + 24, muted, 16);
    });
    if (!hits.length) txt('没有匹配记录', 320, 170, muted, 21);
    rect(26, 309, 588, 66, '#f3ebd6', 8);
    txt(
      selected < 0 ? '待查　渡船最后停在哪里？' : docs[selected],
      320,
      343,
      dark,
      19,
      'center',
      552
    );
    metrics(
      '已读档案',
      seen.size + ' / ' + docs.length,
      '匹配 ' + hits.length + ' 条',
      '船号证据',
      Number(seen.has(6)) + Number(seen.has(7)) + ' / 2',
      solved ? '已结案' : '尚未结案'
    );
    say(msg);
  });
});
