'use strict';
// Runs on whatever Safari the iPad has, so the syntax stays at ES2018.

const $ = id => document.getElementById(id);
const WINDOW_MS = 5 * 60 * 1000;
translatePage();

// --- Icons -------------------------------------------------------------------

const icons = {
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3.6 6 3.6 9s-.6 6-3.6 9c-3-3-3.6-6-3.6-9S9 6 12 3z',
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  mail: 'M3 5h18v14H3zM3 7l9 7 9-7',
  terminal: 'M3 4h18v16H3zM7 9l3 3-3 3M13 15h4',
  folder: 'M3 5h6l2 3h10v11H3z',
  crop: 'M7 2v15h15M2 7h15v15',
  desktop: 'M3 4h18v12H3zM12 16v4M8 20h8',
  windows: 'M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z',
  left: 'M20 12H4M10 6l-6 6 6 6',
  right: 'M4 12h16M14 6l6 6-6 6',
  clipboard: 'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6M9 16h6',
  record: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z',
  gauge: 'M4 19a9.5 9.5 0 1116 0M12 14l4-5M4 19h16',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4M4 12h16',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  previous: 'M19 5L9 12l10 7zM5 5v14',
  next: 'M5 5l10 7-10 7zM19 5v14',
  sound: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  muted: 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6',
  headphones: 'M4 15v-3a8 8 0 0116 0v3M4 14h3.500v6H4zM16.500 14H20v6h-3.500z',
  camera: 'M3 7h12v10H3zM15 11l6-4v10l-6-4z',
  cameraoff: 'M3 7h12v10H3zM15 11l6-4v10l-6-4zM4 3l16 18',
  leave: 'M3 14.500c5-5 13-5 18 0l-2.500 3-4-1.500v-2.500a9 9 0 00-5 0V16l-4 1.500z',
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  micoff: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3M4 3l16 18',
  app: 'M4 4h16v16H4zM4 9h16',
  board: 'M4 4h4v16H4zM10 4h4v9h-4zM16 4h4v12h-4z',
  video: 'M3 6h18v12H3zM10 9l5 3-5 3z',
  facebook: 'M14 21v-8h3l.5-3.500H14V7.500c0-1.200.6-2 2-2h1.500v-3H15c-3 0-4.500 1.700-4.500 4.500v2.500h-3V13h3v8z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  moon: 'M20 14.500A8.500 8.500 0 019.500 4a8.500 8.500 0 1010.500 10.500z',
  cloud: 'M7 18.500a4 4 0 01-.5-8 5.500 5.500 0 0110.600-1A4.500 4.500 0 0117 18.500z',
  fog: 'M7 13a3.500 3.500 0 01-.3-7 5 5 0 019.600-.8A4 4 0 0117 13zM4 16.500h16M7 20h10',
  rain: 'M7 14a3.700 3.700 0 01-.4-7.300 5 5 0 019.700-.9A4.200 4.200 0 0117 14zM8 17l-1 3M12.500 17l-1 3M17 17l-1 3',
  storm: 'M7 14a3.700 3.700 0 01-.4-7.300 5 5 0 019.700-.9A4.200 4.200 0 0117 14zM13 12l-3 5h4l-3 5',
  zalo: 'M4 4h16v12H11l-5 4v-4H4zM9 7.500h6l-6 5h6',
};

function svg(paths, viewBox) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  element.setAttribute('viewBox', viewBox);
  element.setAttribute('aria-hidden', 'true');
  paths.forEach(attributes => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    Object.keys(attributes).forEach(name => path.setAttribute(name, attributes[name]));
    element.appendChild(path);
  });
  return element;
}

const icon = name => svg([{ d: icons[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }], '0 0 24 24');

function setIcon(button, name, label) {
  if (button.dataset.shown === name + label) return;
  button.dataset.shown = name + label;
  button.textContent = '';
  button.appendChild(icon(name));
  if (label) button.appendChild(document.createTextNode(label));
}

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// --- Formatting ----------------------------------------------------------------

const isNumber = value => typeof value === 'number';
const decimal = (value, digits) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const gigabytes = bytes => bytes / 1073741824;

function speed(bytes) {
  if (!isNumber(bytes)) return '–';
  if (bytes >= 1048576) return decimal(bytes / 1048576, 1) + ' MB/s';
  return Math.round(bytes / 1024) + ' KB/s';
}

function elapsed(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return t('dưới 1 phút');
  if (minutes < 60) return t('{0} phút', minutes);
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? t('{0} giờ {1} phút', hours, minutes % 60) : t('{0} ngày', Math.floor(hours / 24));
}

// --- Talking to the PC -----------------------------------------------------------

function post(url, body) {
  return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(response => {
      if (response.status === 401) { start(); }
      return response.json();
    })
    .catch(() => ({ ok: false, error: 'Không liên lạc được với máy tính.' }));
}

function act(body) {
  return post('/api/action', body).then(result => {
    if (!result.ok) toast(result.error || 'Không thực hiện được.');
    return result.ok;
  });
}

let toastTimer;
function toast(message, good) {
  $('toast').textContent = t(message);
  $('toast').classList.toggle('good', !!good);
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}

// --- Tiles -----------------------------------------------------------------------

let points = [];

// Draws the last five minutes; dragging a finger over it reads earlier values.
function Spark(series, range) {
  const root = make('div', 'spark');
  const shapes = [];
  if (series.length === 1) shapes.push({ class: 'area s-' + series[0].color });
  series.forEach(s => shapes.push({ class: 's-' + s.color }));
  const chart = svg(shapes, '0 0 100 100');
  chart.setAttribute('preserveAspectRatio', 'none');
  const paths = chart.querySelectorAll('path');
  const cursor = make('span', 'cursor');
  cursor.hidden = true;
  root.appendChild(make('span', 'base'));
  root.appendChild(chart);
  root.appendChild(cursor);

  let touched = null;  // Horizontal position of the finger, 0..1.
  const spark = { root, past: null, age: 0, draw };

  function draw() {
    const now = points.length ? points[points.length - 1].t : Date.now();
    const limits = range();
    const x = p => 100 - (now - p.t) / WINDOW_MS * 100;
    const y = value => 100 - Math.max(0, Math.min(1, (value - limits[0]) / (limits[1] - limits[0]))) * 100;
    series.forEach((s, index) => {
      let line = '', area = '', previous = null;
      points.forEach(p => {
        const value = p[s.field];
        if (!isNumber(value) || x(p) < 0) return;
        const spot = x(p).toFixed(2) + ' ' + y(value).toFixed(2);
        // A pause in the samples leaves a gap instead of a made-up line.
        if (!previous || p.t - previous.t > 10000) {
          if (previous) area += 'L' + x(previous).toFixed(2) + ' 100Z';
          line += 'M' + spot;
          area += 'M' + x(p).toFixed(2) + ' 100L' + spot;
        } else { line += 'L' + spot; area += 'L' + spot; }
        previous = p;
      });
      if (previous) area += 'L' + x(previous).toFixed(2) + ' 100Z';
      if (series.length === 1) paths[0].setAttribute('d', area);
      paths[series.length === 1 ? 1 : index].setAttribute('d', line);
    });

    spark.past = null;
    spark.age = 0;
    cursor.hidden = true;
    if (touched !== null && points.length) {
      const time = now - (1 - touched) * WINDOW_MS;
      const nearest = points.reduce((best, p) => Math.abs(p.t - time) < Math.abs(best.t - time) ? p : best);
      cursor.style.left = Math.max(0, x(nearest)) + '%';
      cursor.hidden = false;
      spark.past = nearest;
      spark.age = now - nearest.t;
    }
  }

  const move = event => {
    const box = root.getBoundingClientRect();
    touched = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
    render();
  };
  const leave = () => { touched = null; render(); };
  root.addEventListener('pointerdown', move);
  root.addEventListener('pointermove', move);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(name => root.addEventListener(name, leave));
  return spark;
}

const minutesAgo = ms => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return '−' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

// One line per reading: name, chart or meter, value. While a finger is on the chart the
// name gives way to how long ago the shown value was.
function Metric(label, middle) {
  const root = make('div', 'metric');
  const name = make('span', 'metric-name');
  const value = make('span', 'metric-value');
  root.appendChild(name);
  root.appendChild(middle);
  root.appendChild(value);
  $('tiles').appendChild(root);
  const show = (lines, warn, age) => {
    name.textContent = age ? minutesAgo(age) : (warn ? '⚠ ' : '') + label;
    root.classList.toggle('warn', !!warn);
    value.textContent = '';
    lines.forEach(line => {
      const item = make('span', '', line.text);
      if (line.key) item.insertBefore(make('i', 'key ' + line.key), item.firstChild);
      value.appendChild(item);
    });
  };
  show.root = root;
  return show;
}

function Reading(label, field, unit, range) {
  const spark = Spark([{ field, color: 'blue' }], () => range);
  const show = Metric(label, spark.root);
  return (now, warn) => {
    spark.draw();
    const value = spark.past ? spark.past[field] : now;
    show([{ text: isNumber(value) ? decimal(value, 0) + unit : '–' }], warn, spark.age);
  };
}

const setCpu = Reading('CPU', 'cpu', '%', [0, 100]);
const setGpu = Reading('GPU', 'gpu', '%', [0, 100]);
const setMemory = Reading('RAM', 'mem', '%', [0, 100]);
const setTemperature = Reading(t('Nhiệt độ'), 'temp', '°C', [30, 100]);

const setNetwork = (() => {
  const top = () => points.reduce((max, p) => Math.max(max, p.down || 0, p.up || 0), 102400);
  const spark = Spark([{ field: 'down', color: 'blue' }, { field: 'up', color: 'orange' }], () => [0, top()]);
  const show = Metric(t('Mạng'), spark.root);
  show.root.classList.add('network');
  return now => {
    spark.draw();
    const net = spark.past || now || {};
    show([{ key: 'blue', text: '↓ ' + speed(net.down) }, { key: 'orange', text: '↑ ' + speed(net.up) }], false, spark.age);
  };
})();

const setDisks = (() => {
  let rows = [];
  let shown = '';
  return disks => {
    const signature = JSON.stringify(disks);
    if (signature === shown) return;
    shown = signature;
    rows.forEach(show => show.root.remove());
    rows = disks.slice(0, 2).map(disk => {
      const low = disk.free / disk.total < 0.1;
      const meter = make('div', low ? 'meter warn' : 'meter');
      const fill = make('i');
      fill.style.width = (1 - disk.free / disk.total) * 100 + '%';
      meter.appendChild(fill);
      const show = Metric(t('Ổ {0}', disk.name), meter);
      show([{ text: t('còn {0} GB', decimal(gigabytes(disk.free), 0)) }], low);
      return show;
    });
  };
})();

// --- Deck ------------------------------------------------------------------------

let deckView = null;
let editing = false;  // Set by editor.js, which then owns the deck.

// Some apps only have an all white or all black logo, which would vanish on a key of that
// colour. style.css inverts it there.
function markPlain(logo) {
  const canvas = make('canvas');
  const size = canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  context.drawImage(logo, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  let solid = 0, white = 0, black = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    solid++;
    if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 200) white++;
    if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 60) black++;
  }
  if (white > solid * 0.95) logo.classList.add('plain-white');
  if (black > solid * 0.95) logo.classList.add('plain-black');
}

function makeKey(button) {
  const key = make('button', 'deck-key c-' + (/^[a-z]+$/.test(button.color) ? button.color : 'blue'));
  key.type = 'button';
  if (button.icon === 'logo') {
    const target = button.action === 'claude' ? 'https://claude.ai/' : button.open || '';
    const web = button.web || /^https?:/i.test(target);
    const logo = make('img', web ? 'site' : '');
    logo.alt = '';
    logo.draggable = false;
    logo.addEventListener('load', () => markPlain(logo));
    logo.addEventListener('error', () => logo.replaceWith(icon(web ? 'globe' : 'app')));
    // The editor's drafts have no id yet.
    logo.src = '/api/logo?' + (button.id ? 'id=' + button.id : 'target=' + encodeURIComponent(target));
    key.appendChild(logo);
  } else if (button.icon && !icons[button.icon]) key.appendChild(make('span', 'glyph', button.icon));
  else key.appendChild(icon(button.icon || 'app'));
  key.appendChild(make('span', 'name', button.label));
  return key;
}

function renderDeck(view) {
  deckView = view;
  if (editing) return;
  // The sound bar only offers what the deck does not.
  const onDeck = action => view.buttons.some(button => button.action === action);
  $('play').hidden = onDeck('playpause');
  $('mute').disabled = onDeck('mute');
  $('mic').hidden = onDeck('mic');
  const deck = $('deck');
  deck.textContent = '';
  if (view.error) deck.appendChild(make('p', 'deck-note', t('Có lỗi trong {0}', t(view.error))));
  view.buttons.map(button => Object.assign({}, button, { label: t(button.label) })).forEach(button => {
    const key = makeKey(button);
    const label = key.querySelector('.name');
    if (button.teams) {
      const count = make('span', 'count');
      count.hidden = true;
      key.appendChild(count);
    }

    let askTimer = null;
    const stopAsking = () => { clearTimeout(askTimer); askTimer = null; key.classList.remove('ask'); label.textContent = key.dataset.label || button.label; };
    key.addEventListener('click', () => {
      if (button.confirm && !askTimer) {
        key.classList.add('ask');
        label.textContent = t('Chạm lần nữa');
        askTimer = setTimeout(stopAsking, 3000);
        return;
      }
      stopAsking();
      if (button.action === 'claude') openReader();
      if (button.action === 'output') showOutputs(true);
      key.classList.add('busy');
      act({ do: 'button', id: button.id }).then(ok => {
        key.classList.remove('busy');
        if (!ok || !soundKeys[button.action]) key.classList.add(ok ? 'ok' : 'failed');
        setTimeout(() => key.classList.remove('ok', 'failed'), 500);
      });
    });
    if (soundKeys[button.action]) key.dataset.sound = button.action;
    key.dataset.icon = button.icon;
    key.dataset.name = button.label;
    deck.appendChild(key);
  });
  if (current) { renderTeams(current.teams, current.t); renderSoundKeys(current); }
}

// Deck keys for sound show what is going on now.
const soundKeys = {
  mute: { on: sample => sample.muted, icon: 'muted', label: 'Đã tắt âm', style: 'off' },
  mic: { on: sample => sample.mic, icon: 'micoff', label: 'Đã tắt mic', style: 'off' },
  playpause: { on: sample => !!(sample.media && sample.media.playing), icon: 'pause', label: 'Tạm dừng', style: 'playing' },
  output: { on: sample => outputNow(sample) ? true : null },
};

function renderSoundKeys(sample) {
  document.querySelectorAll('.deck-key[data-sound]').forEach(key => {
    const kind = soundKeys[key.dataset.sound];
    const state = kind.on(sample);
    // The output key is never on or off, it shows where the sound goes.
    const shown = kind === soundKeys.output && state ? outputKinds[outputNow(sample).kind] : kind;
    const text = state === null ? t('Không đọc được') : state ? t(shown.label) : key.dataset.name;
    if (key.dataset.label === text) return;
    key.dataset.label = text;
    if (kind.style) {
      key.classList.toggle(kind.style, !!state);
      key.setAttribute('aria-pressed', String(!!state));
    }
    if (icons[key.dataset.icon]) key.replaceChild(icon(state ? shown.icon : key.dataset.icon), key.firstChild);
    if (!key.classList.contains('ask')) key.querySelector('.name').textContent = text;
  });
}

// --- Where the sound goes ---------------------------------------------------------------

const outputKinds = {
  speakers: { icon: 'sound', name: 'Loa', label: 'Đang ra loa' },
  headphones: { icon: 'headphones', name: 'Tai nghe', label: 'Đang ra tai nghe' },
  monitor: { icon: 'desktop', name: 'Màn hình', label: 'Đang ra màn hình' },
};
const outputNow = sample => (sample.outputs || []).find(output => output.on);

let outputsTimer = null;

function showOutputs(on, ms) {
  clearTimeout(outputsTimer);
  $('outputs').hidden = !on;
  if (!on) return;
  outputsTimer = setTimeout(() => showOutputs(false), ms || 8000);
  renderOutputs();
}

function renderOutputs() {
  if ($('outputs').hidden) return;
  const list = $('outputList');
  const outputs = current.outputs || [];
  const signature = JSON.stringify(outputs);
  if (list.dataset.shown === signature) return;
  list.dataset.shown = signature;
  list.textContent = '';
  outputs.forEach(output => {
    const kind = outputKinds[output.kind];
    const choice = make('button', 'output');
    choice.type = 'button';
    choice.setAttribute('aria-pressed', String(output.on));
    choice.appendChild(icon(kind.icon));
    const text = choice.appendChild(make('div'));
    text.appendChild(make('strong', '', t(kind.name)));
    text.appendChild(make('small', '', output.name));
    if (output.on) choice.appendChild(make('span', '', t('Đang dùng')));
    // Stays a moment, to show that it worked.
    choice.addEventListener('click', () => { act({ do: 'output', id: output.id }); showOutputs(true, 1500); });
    list.appendChild(choice);
  });
  if (!outputs.length) list.appendChild(make('p', 'empty', t('Không có loa hay tai nghe nào.')));
}
$('outputs').addEventListener('click', event => { if (event.target === $('outputs')) showOutputs(false); });

// --- Unread Teams messages ----------------------------------------------------------------

// Trouble is shown as loudly as a message: silence must mean that nothing is unread.
function teamsState(teams) {
  return {
    trouble: teams ? teams.failed ? t('Không đọc được Teams') : !teams.running ? t('Teams chưa chạy') : '' : '',
    unread: !!teams && !teams.failed && teams.unread !== 0,
    text: teams && teams.unread ? t('{0} tin Teams chưa đọc', teams.unread) : t('Teams có thông báo mới'),
  };
}

function renderTeams(teams, now) {
  const bar = $('teams');
  bar.hidden = !teams;
  const { trouble, unread, text } = teamsState(teams);
  bar.className = 'teams' + (unread ? ' unread' : trouble ? ' warn' : '') + (unread && now - teams.latest < 60000 ? ' new' : '');
  document.querySelectorAll('.count').forEach(count => {
    count.hidden = !unread;
    count.textContent = unread ? teams.unread === null ? '!' : teams.unread > 99 ? '99+' : teams.unread : '';
  });
  if (!teams) return;
  const main = $('teamsMain');
  if (unread) {
    setIcon(main, 'chat', text);
    $('teamsNote').textContent = (teams.from.length ? teams.from.join(', ') + ' · ' : '') + t('mới nhất {0} trước', elapsed(now - teams.latest)) + (trouble ? ' · ⚠ ' + trouble : '');
  } else {
    main.dataset.shown = '';
    main.textContent = trouble ? '⚠ ' + trouble : t('Teams: không có tin mới');
    $('teamsNote').textContent = '';
  }
}

$('teams').addEventListener('click', () => act({ do: 'teams' }));

// --- Claude topics ------------------------------------------------------------------

const TOPICS_PER_PAGE = 4;
let topicPage = 0;

function renderTopics(topics, now) {
  const rank = topic => topic.done ? 4 : { waiting: 1, busy: 2 }[topic.status] || 3;
  topics.sort((a, b) => rank(a) - rank(b) || b.since - a.since);

  const pages = Math.max(1, Math.ceil(topics.length / TOPICS_PER_PAGE));
  topicPage = Math.min(topicPage, pages - 1);
  const shown = topics.slice(topicPage * TOPICS_PER_PAGE, (topicPage + 1) * TOPICS_PER_PAGE);
  $('topicPager').hidden = pages === 1;
  $('topicPage').textContent = topicPage + 1 + ' / ' + pages;
  document.querySelectorAll('#topicPager button').forEach(button => {
    const page = topicPage + Number(button.dataset.step);
    button.disabled = page < 0 || page >= pages;
  });

  const list = $('topicList');
  while (list.children.length > shown.length || (list.firstChild && list.firstChild.className === 'empty')) list.removeChild(list.lastChild);
  shown.forEach((topic, index) => {
    let row = list.children[index];
    if (!row) {
      row = make('button');
      row.type = 'button';
      row.appendChild(make('i'));
      const text = make('div');
      text.appendChild(make('strong'));
      text.appendChild(make('span'));
      row.appendChild(text);
      row.addEventListener('click', () => {
        const topic = current.topics.find(one => one.id === row.dataset.id);
        if (topic) openTopic(topic);
      });
      list.appendChild(row);
    }
    row.dataset.id = topic.id;
    const known = ['busy', 'idle', 'waiting'].includes(topic.status);
    row.className = 'topic ' + (known ? topic.status : 'other') + (topic.done ? ' done' : '') + (topic.fresh && topic.status !== 'waiting' ? ' fresh' : '');
    const time = elapsed(now - topic.since);
    const status = topic.status === 'busy' ? t('Đang chạy {0}', time) : topic.status === 'waiting' ? t('Đang chờ bạn {0}', time) : topic.status === 'idle' ? t('Đã dừng {0} trước', time) : t('Trạng thái: {0}, {1}', topic.status, time);
    row.querySelector('strong').textContent = topic.name || t('(chưa có tên)');
    row.querySelector('span').textContent = (topic.main ? t('Ở màn chính') + ' · ' : '') + status + ' · ' + topic.folder;
  });
  if (!topics.length) list.appendChild(make('p', 'empty', t('Không có phiên Claude nào đang mở.')));

  fitTopics();

  const waiting = topics.filter(topic => rank(topic) === 1).length;
  const running = topics.filter(topic => rank(topic) === 2).length;
  const stopped = topics.filter(topic => rank(topic) === 3).length;
  $('topicSummary').textContent = topics.length ? (waiting ? t('{0} chờ', waiting) + ' · ' : '') + t('{0} chạy · {1} dừng', running, stopped) : '';
}

function openTopic(topic) {
  topic.fresh = false;
  renderTopics(current.topics, current.t);
  renderClaude(current.topics, current.t);
  act({ do: topic.vscode ? 'topic' : 'seen', id: topic.id });
}

// The sessions worth telling about: those that wait for an answer, else those that have just finished.
function claudeNews(topics, now) {
  const waiting = topics.filter(topic => topic.fresh && topic.status === 'waiting');
  const list = waiting.length ? waiting : topics.filter(topic => topic.fresh && now - topic.since < 15 * 60000).sort((a, b) => b.since - a.since);
  const names = list.map(topic => topic.name || t('(chưa có tên)'));
  return { first: list[0], waiting: !!waiting.length, isNew: !!list.length && now - list[0].since < 60000, names: names.join(', '),
    title: (waiting.length ? t('Claude chờ bạn') : t('Claude xong')) + (list.length > 1 ? ' (' + list.length + ')' : '') };
}

function renderClaude(topics, now) {
  const news = claudeNews(topics, now);
  $('claude').hidden = !news.first;
  document.querySelector('.top').classList.toggle('alerting', !!news.first || $('teams').classList.contains('unread'));
  if (!news.first) return;
  $('claude').className = 'claude' + (news.waiting ? ' waiting' : '') + (news.isNew ? ' new' : '');
  setIcon($('claudeMain'), 'chat', news.title);
  $('claudeNote').textContent = news.names;
}

$('claude').addEventListener('click', () => {
  const news = claudeNews(current.topics, current.t);
  if (news.first) openReader(news.first.id);
});

// Two lines for a name only where they fit.
function fitTopics() {
  const list = $('topicList');
  list.classList.toggle('tight', list.clientHeight < list.children.length * 78);
}
window.addEventListener('resize', fitTopics);

document.querySelectorAll('#topicPager button').forEach(button => button.appendChild(icon(button.dataset.icon)));
document.querySelectorAll('#topicPager button').forEach(button => button.addEventListener('click', () => {
  topicPage += Number(button.dataset.step);
  renderTopics(current.topics || [], current.t);
}));

// --- Reading and answering Claude ----------------------------------------------------------

// Claude writes Markdown. Built from text nodes only, so nothing in it can act as HTML.
function addInline(parent, text) {
  const pattern = /(`+)([\s\S]+?)\1|\*\*([\s\S]+?)\*\*|\[([^\]]+)\]\([^)\s]*\)|\*(\S(?:[^*]*\S)?)\*/g;
  let end = 0, match;
  while ((match = pattern.exec(text))) {
    parent.appendChild(document.createTextNode(text.slice(end, match.index)));
    end = pattern.lastIndex;
    if (match[2] !== undefined) parent.appendChild(make('code', '', match[2].trim()));
    else addInline(match[4] !== undefined ? parent : parent.appendChild(make(match[3] !== undefined ? 'strong' : 'em')), match[3] || match[4] || match[5]);
  }
  parent.appendChild(document.createTextNode(text.slice(end)));
}

function addMarkdown(root, text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const add = (tag, className, content) => { const element = root.appendChild(make(tag, className)); addInline(element, content); return element; };
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
  let paragraph = [];
  const flush = () => { if (paragraph.length) add('p', '', paragraph.join('\n')); paragraph = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^\s*(```+|~~~+)/.exec(line);
    const heading = /^#{1,6}\s+(.*)/.exec(line);
    const item = /^(\s*)([-*+]|\d+[.)])\s+(.*)/.exec(line);
    if (fence) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i]);
      root.appendChild(make('pre', '', code.join('\n')));
    } else if (/^\s*\|/.test(line) && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1] || '')) {
      flush();
      const table = root.appendChild(make('div', 'table-frame')).appendChild(make('table'));
      const row = (content, tag) => { const element = table.appendChild(make('tr')); cells(content).forEach(cell => addInline(element.appendChild(make(tag)), cell)); };
      row(line, 'th');
      for (i++; /^\s*\|/.test(lines[i + 1] || ''); i++) row(lines[i + 1], 'td');
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); root.appendChild(make('hr')); }
    else if (heading) { flush(); add('h3', '', heading[1]); }
    else if (item) {
      flush();
      const element = add('div', 'item level' + Math.min(3, Math.floor(item[1].replace(/\t/g, '  ').length / 2)), item[3]);
      element.insertBefore(make('i', '', /\d/.test(item[2]) ? item[2] : '•'), element.firstChild);
    } else if (!line.trim()) flush();
    else paragraph.push(line.trim().replace(/^>\s?/, ''));
  }
  flush();
}

const READER_MS = 2 * 60000;   // Closes this long after the last touch.
let reader = null;             // { ids, id, auto, at, reply, question, picked }
const announced = new Set();   // What has already come up by itself.

const readerTopic = () => reader && current.topics.find(topic => topic.id === reader.id);
const isFinished = topic => topic.fresh && topic.status !== 'waiting';

// Without an id: what most likely matters. Questions first, then news, then what was said last.
function openReader(id, auto) {
  const rank = topic => topic.asking ? 0 : topic.status === 'waiting' ? 1 : topic.fresh ? 2 : topic.done ? 4 : 3;
  const topics = (current && current.topics || []).slice().sort((a, b) => rank(a) - rank(b) || b.since - a.since);
  if (!topics.length) { toast('Không có phiên Claude nào đang mở.'); return; }
  reader = { ids: topics.map(topic => topic.id), auto: !!auto, at: Date.now() };
  $('reader').hidden = false;
  readTopic(id || topics[0].id);
}

function readTopic(id) {
  Object.assign(reader, { id, reply: null, question: null, picked: [], shown: null });
  $('readerText').textContent = $('readerAsk').textContent = '';
  renderReader();
  loadReply();
}

function loadReply() {
  const id = reader.id;
  fetch('/api/reply?id=' + id, { credentials: 'same-origin' }).then(response => response.json()).then(result => {
    if (!reader || reader.id !== id) return;
    if (result.locked) { closeReader(); toast('Máy tính đang khóa.'); return; }
    reader.reply = result.reply;
    const question = result.question || null;
    if ((question && question.id) !== (reader.question && reader.question.id)) {
      reader.question = question;
      reader.picked = question ? question.items.map(() => []) : [];
      renderQuestion();
    }
    const text = result.reply ? result.reply.text : t(result.error ? 'Không thực hiện được.' : 'Claude chưa nói gì trong phiên này.');
    if (text !== reader.shown) {
      reader.shown = text;
      $('readerText').textContent = '';
      addMarkdown($('readerText'), text);
      $('readerText').scrollTop = 0;
    }
    renderReader();
  }).catch(() => { });  // Tried again with the next sample.
}

function renderReader() {
  const topic = readerTopic();
  if (!topic) { closeReader(); return; }
  const { reply, question } = reader;
  const time = elapsed(current.t - topic.since);
  const status = topic.status === 'busy' ? t('Đang chạy {0}', time) : topic.status === 'waiting' ? t('Đang chờ bạn {0}', time) : t('Đã dừng {0} trước', time);
  $('readerTitle').textContent = topic.name || t('(chưa có tên)');
  $('readerNote').textContent = [topic.folder, status, reply && reply.at && t('Claude nói lúc {0}', new Date(reply.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })),
    topic.status === 'waiting' && reader.shown !== null && !question && '⚠ ' + t('Trả lời trên máy tính')].filter(Boolean).join(' · ');
  $('readerOpen').hidden = !topic.vscode;
  const ids = reader.ids.filter(id => current.topics.some(one => one.id === id));
  const place = ids.indexOf(reader.id);
  $('readerPager').hidden = ids.length < 2;
  $('readerPage').textContent = place + 1 + ' / ' + ids.length;
  document.querySelectorAll('#readerPager button').forEach(button => { button.disabled = !ids[place + Number(button.dataset.step)]; });
  $('readerSend').hidden = !question;
  $('readerSend').disabled = !question || reader.sending || reader.picked.some(picked => !picked.length);
  $('readerAsk').hidden = !question;
  document.querySelector('.reader').classList.toggle('asking', !!question);
}

function renderQuestion() {
  const root = $('readerAsk');
  root.textContent = '';
  if (!reader.question) return;
  reader.question.items.forEach((item, index) => {
    const group = root.appendChild(make('div'));
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', item.text);
    addInline(group.appendChild(make('h3')), item.text);
    if (item.multiple) group.appendChild(make('p', '', t('Chọn được nhiều câu')));
    const options = item.options.map((option, number) => {
      const choice = group.appendChild(make('button', 'option'));
      choice.type = 'button';
      choice.setAttribute('aria-pressed', 'false');
      choice.appendChild(make('strong', '', option.label));
      if (option.description) choice.appendChild(make('small', '', option.description));
      choice.addEventListener('click', () => {
        const picked = reader.picked[index];
        reader.picked[index] = picked.includes(number) ? picked.filter(other => other !== number) : item.multiple ? picked.concat(number) : [number];
        options.forEach((other, place) => other.setAttribute('aria-pressed', String(reader.picked[index].includes(place))));
        renderReader();
      });
      return choice;
    });
  });
  root.appendChild(make('p', '', t('Muốn gõ câu trả lời khác thì trả lời trên máy tính.')));
  root.scrollTop = 0;
}

function closeReader() {
  reader = null;
  $('reader').hidden = true;
}

// Closed by hand: a finished session has been seen, a question still waits.
function doneReading() {
  const topic = readerTopic();
  if (topic && isFinished(topic)) markSeen(topic);
  closeReader();
}

function markSeen(topic) {
  topic.fresh = false;
  renderTopics(current.topics, current.t);
  renderClaude(current.topics, current.t);
  act({ do: 'seen', id: topic.id });
}

function sendAnswer() {
  const { id, question, picked } = reader;
  reader.sending = true;
  renderReader();
  act({ do: 'answer', id, question: question.id, choices: picked }).then(ok => {
    if (!reader || reader.id !== id) return;
    reader.sending = false;
    if (!ok) { loadReply(); return; }
    closeReader();
    toast('Đã gửi cho Claude.', true);
  });
}

// With every sample: keeps an open reader up to date, or opens it for what has just come up.
function followClaude() {
  const now = Date.now();
  if (reader) {
    const topic = readerTopic();
    // Opened by itself and never touched: goes once the PC has dealt with it.
    const settled = reader.auto && touchedAt < reader.at && !(topic && topic.fresh);
    if (!topic || current.locked || settled || now - Math.max(reader.at, touchedAt) > READER_MS) closeReader();
    else { renderReader(); loadReply(); }
    return;
  }
  const due = current.topics.filter(topic => topic.fresh && !announced.has(topic.asking || topic.id + topic.since)
    && (topic.asking || (isFinished(topic) && current.t - topic.since < 60000)));
  if (!due.length || look.read !== 'show' || !keepAwake || editing || current.locked || now - touchedAt < 3000) return;
  if (!$('rest').hidden || [...document.querySelectorAll('.overlay')].some(overlay => !overlay.hidden)) return;
  due.forEach(topic => announced.add(topic.asking || topic.id + topic.since));
  openReader((due.find(topic => topic.asking) || due[0]).id, true);
}

// A finger already on its way to a button must not answer or close what has just come up.
$('reader').addEventListener('click', event => {
  if (reader && reader.auto && Date.now() - reader.at < 800) { event.stopPropagation(); event.preventDefault(); }
}, true);
$('reader').addEventListener('click', event => { if (event.target === $('reader')) doneReading(); });
$('closeReader').addEventListener('click', doneReading);
$('readerSend').addEventListener('click', sendAnswer);
$('readerOpen').addEventListener('click', () => {
  const topic = readerTopic();
  closeReader();
  // Opening what is already in front would send it to the other screen.
  if (topic.front && topic.main) markSeen(topic); else openTopic(topic);
});
document.querySelectorAll('#readerPager button').forEach(button => {
  button.appendChild(icon(button.dataset.icon));
  button.addEventListener('click', () => {
    const topic = readerTopic();
    if (topic && isFinished(topic)) markSeen(topic);
    const ids = reader.ids.filter(id => current.topics.some(one => one.id === id));
    readTopic(ids[ids.indexOf(reader.id) + Number(button.dataset.step)]);
  });
});

// --- Claude plan usage ------------------------------------------------------------------

let refreshingUsage = false;

function renderUsage(usage, now) {
  const root = $('usage');
  root.textContent = '';
  root.hidden = !usage;
  root.classList.toggle('busy', refreshingUsage);
  // A limit whose reset time has passed says nothing about the new period.
  const limits = usage ? usage.limits.filter(limit => !limit.resets || limit.resets > now) : [];
  if (usage && !limits.length) root.appendChild(make('div', 'limit', t(refreshingUsage ? 'đang cập nhật…' : 'Chạm để xem mức đã dùng')));
  limits.forEach((limit, index) => {
    const high = limit.percent >= 80;
    const label = t(limit.label);
    const row = make('div', 'limit');
    const head = make('div');
    head.appendChild(make('span', '', (high ? '⚠ ' : '') + t('Đã dùng, {0}', label.charAt(0).toLowerCase() + label.slice(1))));
    head.appendChild(make('strong', '', decimal(limit.percent, 0) + '%'));
    const meter = make('div', high ? 'meter warn' : 'meter');
    const fill = make('i');
    fill.style.width = Math.min(100, limit.percent) + '%';
    meter.appendChild(fill);
    row.appendChild(head);
    row.appendChild(meter);
    const notes = [];
    if (limit.resets) {
      const reset = new Date(limit.resets);
      const time = reset.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
      notes.push(t('Làm mới {0}', time + (limit.resets - now > 86400000 ? ' ' + weekday(reset) + ' ' + reset.getDate() + '/' + (reset.getMonth() + 1) : '')));
    }
    if (index === limits.length - 1) notes.push(refreshingUsage ? t('đang cập nhật…') : t('số liệu {0} trước', elapsed(now - usage.at)));
    row.appendChild(make('small', '', notes.join(' · ')));
    root.appendChild(row);
  });
}

$('usage').addEventListener('click', () => {
  if (refreshingUsage) return;
  refreshingUsage = true;
  renderUsage(current.usage, current.t);
  post('/api/action', { do: 'usage' }).then(result => {
    refreshingUsage = false;
    if (result.ok) current.usage = result.usage;
    else toast(result.error);
    renderUsage(current.usage, Date.now());
  });
});

// --- Weather -------------------------------------------------------------------------------

const weekday = date => t(['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][date.getDay()]);

// WMO weather codes.
function sky(code, day) {
  if (code === 0) return [day ? 'sun' : 'moon', 'Trời quang'];
  if (code <= 2) return [day ? 'sun' : 'moon', code === 1 ? 'Ít mây' : 'Có mây'];
  if (code === 3) return ['cloud', 'Nhiều mây'];
  if (code <= 48) return ['fog', 'Sương mù'];
  if (code <= 57) return ['rain', 'Mưa phùn'];
  if (code <= 67) return ['rain', { 61: 'Mưa nhỏ', 63: 'Mưa vừa', 65: 'Mưa to' }[code] || 'Mưa lạnh'];
  if (code <= 77 || code === 85 || code === 86) return ['cloud', 'Tuyết'];
  if (code <= 82) return ['rain', { 80: 'Mưa rào nhẹ', 81: 'Mưa rào', 82: 'Mưa rào to' }[code]];
  return ['storm', code === 95 ? 'Dông' : 'Dông, mưa đá'];
}

const skyName = (code, day) => t(sky(code, day)[1]);

let weather = null;

const comingHours = now => weather.hours.filter(hour => hour.at + 3600000 > now).slice(0, 12);
const rainLikely = hour => hour.rain >= 50;

// When it starts or stops raining within the next twelve hours, or nothing.
function rainNews(now) {
  const hours = comingHours(now);
  if (now - weather.at > 3600000 || !hours.length) return '';
  if (['rain', 'storm'].includes(sky(weather.code, true)[0])) {
    const dry = hours.slice(1).find(hour => !rainLikely(hour));
    return dry ? t('Tạnh khoảng\u00a0{0}', dry.time) : t('Còn mưa nhiều giờ nữa');
  }
  const wet = hours.find(rainLikely);
  return !wet ? '' : wet === hours[0] ? t('Sắp mưa') : t('Mưa từ khoảng\u00a0{0}', wet.time);
}

const feelsLike = () => t('Cảm giác {0}° · Ẩm\u00a0{1}%', decimal(weather.feels, 0), weather.humidity);

function renderHours() {
  if ($('hours').hidden) return;
  const now = Date.now();
  const age = now - weather.at;
  $('hoursNote').textContent = weather.place + ' · ' + (age > 3600000 ? t('Số liệu {0} trước', elapsed(age))
    : (rainNews(now) || t('Ít khả năng mưa trong 12 giờ tới')) + ' · ' + feelsLike());
  $('hoursSky').textContent = $('hoursRain').textContent = '';
  comingHours(now).forEach(hour => {
    const top = $('hoursSky').appendChild(make('div'));
    top.appendChild(make('small', '', hour.time));
    top.appendChild(icon(sky(hour.code, hour.day)[0]));
    top.appendChild(make('strong', '', decimal(hour.temperature, 0) + '°'));
    const rain = $('hoursRain').appendChild(make('div', rainLikely(hour) ? 'likely' : ''));
    rain.appendChild(make('div', 'hour-bar')).appendChild(make('i')).style.height = (hour.rain || 0) + '%';
    rain.appendChild(make('small', '', isNumber(hour.rain) ? hour.rain + '%' : '–'));
  });
}

let hoursTimer = null;

function showHours(on) {
  clearTimeout(hoursTimer);
  $('hours').hidden = !on;
  if (!on) return;
  hoursTimer = setTimeout(() => showHours(false), 30000);
  renderHours();
}
$('weather').addEventListener('click', () => showHours(true));
$('hours').addEventListener('click', () => showHours(false));

function renderWeather() {
  $('weather').hidden = !weather;
  if (!weather) { showHours(false); return; }
  renderHours();
  const age = Date.now() - weather.at;
  setIcon($('weatherIcon'), sky(weather.code, weather.day)[0], '');
  $('temperature').textContent = decimal(weather.temperature, 0) + '°C';
  $('sky').textContent = skyName(weather.code, weather.day);
  $('place').textContent = weather.place;
  const rain = rainNews(Date.now());
  $('weatherNote').className = rain ? 'rain' : '';
  $('weatherNote').textContent = rain || (age > 3600000 ? t('Số liệu {0} trước', elapsed(age)) : feelsLike());
  const forecast = $('forecast');
  forecast.textContent = '';
  weather.days.forEach((day, index) => {
    const cell = make('div');
    cell.appendChild(make('small', '', index ? weekday(new Date(day.date + 'T12:00')) : t('Hôm nay')));
    cell.appendChild(make('span', '', decimal(day.min, 0) + '–' + decimal(day.max, 0) + '°'));
    cell.appendChild(make('small', '', isNumber(day.rain) ? t('Mưa {0}%', day.rain) : skyName(day.code, true)));
    forecast.appendChild(cell);
  });
}

// --- Sound ---------------------------------------------------------------------------

let volumeHeldUntil = 0;  // Readings must not fight the finger on the slider.
let volumeTimer = null;

function showVolume() {
  $('volumeValue').textContent = $('volume').value;
  $('volume').style.setProperty('--level', $('volume').value + '%');
}

// Some apps hand Windows the picture of a new track a moment after its title.
let coverTrack = '';
let coverTimer = null;

function renderCover(track) {
  if (track === coverTrack) return;
  coverTrack = track;
  $('cover').hidden = true;
  clearTimeout(coverTimer);
  if (track) coverTimer = setTimeout(() => { $('cover').src = '/api/cover?track=' + track; }, 1000);
}
$('cover').addEventListener('load', () => { $('cover').hidden = !$('cover').src.endsWith('=' + coverTrack); });
$('cover').addEventListener('error', () => { $('cover').hidden = true; });

function renderSound(sample) {
  renderSoundKeys(sample);
  const media = sample.media;
  $('trackTitle').textContent = media ? media.title || t('Đang phát') : t('Không có gì đang phát');
  $('trackArtist').textContent = media ? media.artist : '';
  renderCover(media ? media.track : '');
  setIcon($('play'), media && media.playing ? 'pause' : 'play', '');

  if (Date.now() > volumeHeldUntil && isNumber(sample.volume)) {
    $('volume').value = sample.volume;
    showVolume();
  }
  $('volume').disabled = !isNumber(sample.volume);
  $('mute').setAttribute('aria-pressed', String(!!sample.muted));
  setIcon($('mute'), sample.muted ? 'muted' : 'sound', '');
  $('mic').disabled = sample.mic === null;
  $('mic').setAttribute('aria-pressed', String(!!sample.mic));
  setIcon($('mic'), sample.mic ? 'micoff' : 'mic', t(sample.mic === null ? 'Không có mic' : sample.mic ? 'Mic tắt' : 'Mic bật'));
}

function changeVolume() {
  volumeHeldUntil = Date.now() + 1500;
  showVolume();
  if (volumeTimer) return;
  volumeTimer = setTimeout(() => { volumeTimer = null; act({ do: 'volume', value: Number($('volume').value) }); }, 90);
}
$('volume').addEventListener('input', changeVolume);

// Swiping sideways anywhere on the bar changes the volume too, from where it is now.
(() => {
  const bar = $('volume').closest('.media');
  let swipe = null;
  let swiped = false;  // Until the next touch, so that a swipe that ends on a button does not press it.
  bar.addEventListener('pointerdown', event => {
    swiped = false;
    if (event.target === $('volume') || $('volume').disabled || event.button > 0 || !event.isPrimary) return;
    // On the slider the knob stays under the finger; elsewhere half the bar covers the whole range.
    const travel = event.target.closest('.volume') ? $('volume').clientWidth - 28 : bar.clientWidth / 2;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, volume: Number($('volume').value), travel };
  });
  bar.addEventListener('pointermove', event => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const x = event.clientX - swipe.x;
    if (!swiped) {
      if (Math.abs(x) < 10 || Math.abs(x) < Math.abs(event.clientY - swipe.y)) return;
      swiped = true;
      bar.classList.add('swiping');
      bar.setPointerCapture(swipe.id);
    }
    const volume = Math.round(Math.max(0, Math.min(100, swipe.volume + x / swipe.travel * 100)));
    if (volume === Number($('volume').value)) return;
    $('volume').value = volume;
    changeVolume();
  });
  ['pointerup', 'pointercancel'].forEach(name => bar.addEventListener(name, () => { swipe = null; bar.classList.remove('swiping'); }));
  bar.addEventListener('click', event => { if (swiped) { event.stopPropagation(); event.preventDefault(); } }, true);
})();
['cover', 'track'].forEach(name => $(name).addEventListener('click', () => { if (current && current.media) act({ do: 'source' }); }));
['mute', 'mic'].forEach(name => $(name).addEventListener('click', () => act({ do: name, value: $(name).getAttribute('aria-pressed') !== 'true' })));
document.querySelectorAll('[data-media]').forEach(button => {
  setIcon(button, button.dataset.icon, '');
  button.addEventListener('click', () => act({ do: 'media', value: button.dataset.media }));
});

// --- Teams meeting --------------------------------------------------------------------

let leaveTimer = null;

function renderMeeting(meeting) {
  $('call').hidden = !meeting;
  document.querySelector('.media').classList.toggle('in-call', !!meeting);
  clearTimeout(leaveTimer);
  leaveTimer = null;
  if (!meeting) return;
  const show = (name, on, iconOn, iconOff, textOn, textOff, unknown) => {
    const button = document.querySelector('[data-call="' + name + '"]');
    button.setAttribute('aria-pressed', String(on === false));
    setIcon(button, on === false ? iconOff : iconOn, on === null ? unknown : t(on ? textOn : textOff));
  };
  show('mic', meeting.mic, 'mic', 'micoff', 'Mic bật', 'Mic tắt', 'Mic');
  show('camera', meeting.camera, 'camera', 'cameraoff', 'Camera bật', 'Camera tắt', 'Camera');
  show('leave', true, 'leave', '', 'Rời họp');
}

document.querySelectorAll('[data-call]').forEach(button => button.addEventListener('click', () => {
  const value = button.dataset.call;
  if (value === 'leave' && !leaveTimer) {
    setIcon(button, 'leave', t('Chạm lần nữa'));
    leaveTimer = setTimeout(() => { leaveTimer = null; setIcon(button, 'leave', t('Rời họp')); }, 3000);
    return;
  }
  act({ do: 'meeting', value });
}));

// --- Rendering -------------------------------------------------------------------------

let current = null;
let receivedAt = 0;
let openedAt = Date.now();

function render() {
  const s = current;
  if (!s) return;
  const memory = s.mem.used / s.mem.total * 100;
  setCpu(s.cpu);
  setGpu(s.gpu);
  setMemory(memory, memory >= 90);
  setTemperature(s.temp, s.temp >= 85);
  setNetwork(s.net);
  setDisks(s.disks);
}

function receive(sample) {
  // Locking the PC, perhaps with a button here, shows the rest screen without the wait after a touch.
  if (sample.locked && !(current && current.locked)) touchedAt = 0;
  current = sample;
  receivedAt = Date.now();
  if (sample.point) {
    points = points.filter(p => sample.t - p.t < WINDOW_MS);
    points.push(sample.point);
  }
  render();
  renderTeams(sample.teams, sample.t);
  renderUsage(sample.usage, sample.t);
  renderTopics(sample.topics || [], sample.t);
  renderClaude(sample.topics || [], sample.t);
  followClaude();
  renderWeather();
  renderSound(sample);
  renderOutputs();
  const battery = sample.battery;
  $('battery').textContent = battery ? (battery.percent <= 20 && !battery.plugged ? '⚠ ' : '') + t('Pin {0}%', battery.percent) + (battery.plugged ? ', ' + t('đang cắm sạc') : '') : '';
  showLink();
}

function showLink() {
  const stale = Date.now() - receivedAt > 8000;
  $('board').classList.toggle('stale', stale);
  $('link').textContent = t(stale ? 'Đang kết nối lại…' : 'Đã kết nối');
}

function tickClock() {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: english ? 'short' : 'long' });
  $('date').textContent = date.charAt(0).toUpperCase() + date.slice(1);
  const lunar = lunarDate(now);
  $('lunar').textContent = lunarText(lunar, english);
  $('lunar').className = lunar.day === 1 || lunar.day === 15 ? 'special' : '';
  showLink();
  renderRest();
}
setInterval(tickClock, 1000);
setInterval(() => stayAwake(), 1000);  // Browsers sometimes pause the clip on their own.

// --- Rest screen ---------------------------------------------------------------------------
// While the PC is locked or left alone: a dim clock, plus whatever must not be missed.

let touchedAt = 0;
let wokenAt = 0;
let pcOffSince = 0;
let dark = false;  // Black, and no longer keeping the iPad awake, so that it locks itself.

function setDark(on) {
  if (dark === on) return;
  dark = on;
  $('rest').classList.toggle('dark', on);
  if (on) awake.pause(); else stayAwake();
}

function renderRest() {
  const now = Date.now();
  const offline = now - Math.max(receivedAt, openedAt) > 60000;
  const resting = keepAwake && !$('board').hidden && now - touchedAt > 120000 && (offline || !!(current && current.away));
  // PC locked, off or out of reach: nobody needs the clock for long.
  const pcOff = resting && (offline || !!current.locked);
  pcOffSince = pcOff ? pcOffSince || now : 0;
  setDark(pcOff && now - pcOffSince >= 5 * 60000);
  if (!resting) {
    // Stays a moment longer to catch the second tap of a double tap.
    if (now - wokenAt > 400) $('rest').hidden = true;
    return;
  }
  $('rest').hidden = false;
  const date = new Date(now);
  $('restClock').textContent = $('clock').textContent;
  $('restDate').textContent = $('date').textContent + ' · ' + $('lunar').textContent;
  // Nudged every minute so nothing burns into the panel.
  const minute = date.getMinutes();
  $('restContent').style.transform = 'translate(' + (minute % 5 - 2) * 8 + 'px, ' + (minute % 3 - 1) * 10 + 'px)';

  const teams = current && current.teams;
  const { trouble, unread, text } = teamsState(teams);
  const alert = $('restTeams');
  alert.hidden = offline || !(unread || trouble);
  alert.className = 'rest-teams' + (unread ? ' unread' + (now - teams.latest < 60000 ? ' new' : '') : '');
  alert.textContent = unread ? text + (teams.from.length ? ': ' + teams.from.join(', ') : '') : '⚠ ' + trouble;

  const news = claudeNews(current && current.topics || [], now);
  $('restClaude').hidden = offline || !news.first;
  $('restClaude').className = 'rest-teams' + (news.waiting ? '' : ' finished') + (news.isNew ? ' new' : '');
  $('restClaude').textContent = news.title + ': ' + news.names;

  if (weather) setIcon($('restWeather'), sky(weather.code, weather.day)[0], [decimal(weather.temperature, 0) + '°C', skyName(weather.code, weather.day), rainNews(now)].filter(Boolean).join(' · '));
  const topics = current && current.topics ? current.topics.filter(topic => !topic.done) : [];
  const running = topics.filter(topic => topic.status === 'busy').length;
  const waiting = topics.filter(topic => topic.status === 'waiting').length;
  $('restNote').textContent = offline ? '⚠ ' + t('Mất kết nối với máy tính, tin Teams mới sẽ không hiện ở đây.')
    : topics.length ? t('Claude: {0} đang chạy, {1} đã dừng', running, topics.length - running - waiting) + (waiting ? ', ' + t('{0} chờ', waiting) : '') : '';
}

// setDark at once: Safari starts the clip more readily within a touch.
$('rest').addEventListener('click', () => { touchedAt = wokenAt = Date.now(); setDark(false); setTimeout(renderRest, 450); });
document.addEventListener('pointerdown', () => { if ($('rest').hidden) touchedAt = Date.now(); }, true);
// Just opened or brought back: someone is looking.
document.addEventListener('visibilitychange', () => { if (!document.hidden) { touchedAt = openedAt = Date.now(); renderRest(); } });

// --- Keeping the screen on --------------------------------------------------------------
// The Wake Lock API needs HTTPS, which a page on the local network does not have. WebKit
// also keeps the display on while a video plays, but only if it has an audio track, is not
// muted and has no "loop" attribute (HTMLMediaElement::shouldDisableSleep). So a silent
// clip plays and is rewound by hand. Safari wants one touch before it lets it start.

const awake = $('awake');
let keepAwake = false;

function stayAwake() {
  if (!keepAwake || dark || document.hidden || !awake.paused) return;
  const started = awake.play();
  if (started) started.catch(() => { });  // Not touched yet: the hint stays.
}

function showAwakeHint() { $('awakeHint').hidden = !keepAwake || !awake.paused; }

awake.addEventListener('timeupdate', () => { if (awake.currentTime > awake.duration - 1) awake.currentTime = 0; });
awake.addEventListener('ended', stayAwake);
['playing', 'pause'].forEach(name => awake.addEventListener(name, showAwakeHint));
['touchend', 'click'].forEach(name => document.addEventListener(name, stayAwake, true));
document.addEventListener('visibilitychange', stayAwake);

// --- Theme and language --------------------------------------------------------------------

const lookChoices = {
  theme: [['dark', 'Tối'], ['light', 'Sáng'], ['glass', 'Kính'], ['darkglass', 'Kính tối'], ['auto', 'Theo thiết bị']],
  language: [['vi', 'Tiếng Việt'], ['en', 'English']],
  read: [['show', 'Tự hiện lời Claude'], ['bar', 'Chỉ báo ở đầu trang']],
};

Object.keys(lookChoices).forEach(kind => lookChoices[kind].forEach(([value, name]) => {
  const choice = make('button', '', t(name));
  choice.type = 'button';
  choice.setAttribute('aria-pressed', String(look[kind] === value));
  choice.addEventListener('click', () => {
    if (look[kind] === value) return;
    saveLook({ [kind]: value });
    if (kind === 'language') { location.reload(); return; }
    applyTheme();
    [...$(kind).children].forEach(other => other.setAttribute('aria-pressed', String(other === choice)));
  });
  $(kind).appendChild(choice);
}));
$('openLook').appendChild(icon('settings'));
$('openLook').addEventListener('click', () => { $('look').hidden = false; });
$('closeLook').addEventListener('click', () => { $('look').hidden = true; });

// --- Connection ------------------------------------------------------------------------

let events = null;
let version = null;

function connect() {
  if (events) events.close();
  events = new EventSource('/api/events');
  events.addEventListener('hello', event => {
    const data = JSON.parse(event.data);
    if (version && version !== data.version) { location.reload(); return; }
    version = data.version;
    points = data.history;
    weather = data.weather;
    renderDeck(data);
    renderMeeting(data.meeting);
    if (data.sample) { delete data.sample.point; receive(data.sample); }
  });
  events.addEventListener('sample', event => receive(JSON.parse(event.data)));
  events.addEventListener('weather', event => { weather = JSON.parse(event.data); renderWeather(); });
  events.addEventListener('meeting', event => renderMeeting(JSON.parse(event.data)));
  events.addEventListener('buttons', event => renderDeck(JSON.parse(event.data)));
  events.onerror = () => {
    // Safari gives up for good after an HTTP error or a long sleep.
    if (events.readyState === 2) { events = null; setTimeout(start, 3000); }
  };
}

function start() {
  return fetch('/api/session', { credentials: 'same-origin' }).then(r => r.json()).then(session => {
    $('pair').hidden = session.allowed;
    $('board').hidden = !session.allowed;
    if (!session.allowed) { if (events) { events.close(); events = null; } return; }
    tickClock();
    connect();
    keepAwake = !session.local;  // The PC follows its own power settings.
    stayAwake();
    showAwakeHint();
    if (session.local) {
      $('openConnect').hidden = false;
      ['/editor.js', '/stats.js'].forEach(address => {
        if (document.querySelector('script[src="' + address + '"]')) return;
        const script = make('script');
        script.src = address;
        document.body.appendChild(script);
      });
      $('addresses').textContent = session.addresses.join('\n') || t('Máy chưa vào mạng nào');
      $('pinShown').textContent = session.pin;
      $('configPath').textContent = session.folder + '\\config.json';
      if (!session.paired) $('connect').hidden = false;
    }
  }).catch(() => { setTimeout(start, 3000); });
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('board').hidden && Date.now() - receivedAt > 5000) start();
});

$('pair').addEventListener('submit', event => {
  event.preventDefault();
  post('/api/pair', { pin: $('pin').value.trim() }).then(result => {
    $('pairError').textContent = result.ok ? '' : t(result.error);
    $('pin').value = '';
    if (result.ok) { $('pin').blur(); start(); }
  });
});
$('openConnect').addEventListener('click', () => { $('connect').hidden = false; });
$('closeConnect').addEventListener('click', () => { $('connect').hidden = true; });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { $('connect').hidden = $('look').hidden = true; showHours(false); showOutputs(false); closeReader(); } });
$('quit').addEventListener('click', () => {
  post('/api/quit', {}).then(() => {
    if (events) events.close();
    document.body.textContent = t('Đã tắt. Mở lại bằng start-dashboard.vbs.');
  });
});

start();
