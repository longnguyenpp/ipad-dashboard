'use strict';
// How often each button was pressed. app.js loads this only on the PC itself.

(() => {
  const ranges = [['Hôm nay', 1], ['7 ngày', 7], ['30 ngày', 30], ['Tất cả', 0]];
  let range = 7;
  let data = null;
  let timer = null;

  const dayName = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');

  function countPresses() {
    const first = new Date();
    first.setDate(first.getDate() - range + 1);
    const counts = {};
    Object.keys(data.days).filter(day => !range || day >= dayName(first)).forEach(day => {
      Object.entries(data.days[day]).forEach(([key, count]) => { counts[key] = (counts[key] || 0) + count; });
    });
    return counts;
  }

  function list(title, rows, most) {
    const root = make('section');
    root.appendChild(make('h3', '', title));
    rows.sort((a, b) => b.count - a.count).forEach(({ label, count }) => {
      const row = make('div', count ? 'stat' : 'stat none');
      row.appendChild(make('span', 'stat-name', label));
      const track = make('span', 'stat-track');
      const bar = make('i');
      bar.style.width = count / most * 100 + '%';
      if (count) track.appendChild(bar);
      row.appendChild(track);
      row.appendChild(make('strong', '', count.toLocaleString(locale)));
      root.appendChild(row);
    });
    return root;
  }

  function draw() {
    const counts = countPresses();
    const onDeck = new Map(data.deck.map(button => [button.key, t(button.label)]));
    const deckRows = [...onDeck].map(([key, label]) => ({ label, count: counts[key] || 0 }));
    const otherRows = Object.keys(counts).filter(key => !onDeck.has(key))
      .map(key => ({ label: key[0] === '[' ? t('{0} (đã bỏ)', t(data.labels[key])) : t(data.labels[key]), count: counts[key] }));
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const most = Math.max(1, ...Object.values(counts));
    const unused = deckRows.filter(row => !row.count).length;
    const since = Object.keys(data.days).sort()[0];

    $('statsNote').textContent = !since ? t('Chưa có lần bấm nào được ghi.')
      : t('{0} lần bấm', total.toLocaleString(locale)) + (unused ? ' · ' + t('{0} nút chưa bấm lần nào', unused) : '') + ' · ' + t('Ghi từ {0}', since.split('-').reverse().join('/'));
    const root = $('statsList');
    root.textContent = '';
    root.appendChild(list(t('Các nút'), deckRows, most));
    if (otherRows.length) root.appendChild(list(t('Chỗ khác'), otherRows, most));
    [...$('statsRange').children].forEach((choice, index) => choice.setAttribute('aria-pressed', String(ranges[index][1] === range)));
  }

  function load() {
    return fetch('/api/stats').then(response => response.json()).then(result => { data = result; draw(); })
      .catch(() => { if (!data) toast('Không đọc được thống kê.'); });
  }

  ranges.forEach(([name, days]) => {
    const choice = make('button', '', t(name));
    choice.type = 'button';
    choice.addEventListener('click', () => { range = days; if (data) draw(); });
    $('statsRange').appendChild(choice);
  });
  $('openStats').hidden = false;
  $('openStats').addEventListener('click', () => {
    load().then(() => { $('stats').hidden = !data; });
    clearInterval(timer);
    timer = setInterval(load, 3000);
  });
  $('closeStats').addEventListener('click', () => { $('stats').hidden = true; clearInterval(timer); });
})();
