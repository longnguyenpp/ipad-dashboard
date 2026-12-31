'use strict';
// Button editor. app.js loads this only on the PC itself; the server refuses these
// requests from any other device. Works on a draft, nothing changes until it is saved.

(() => {
  const kinds = { app: 'Mở app', web: 'Mở trang web', path: 'Mở thư mục, file', keys: 'Bấm phím tắt', mute: 'Tắt / bật âm', mic: 'Tắt / bật mic', playpause: 'Phát / dừng nhạc', output: 'Đổi loa / tai nghe', claude: 'Đọc lời Claude', lock: 'Khóa máy', clawd: 'Không làm gì: hình Clawd' };
  const kindIcons = { mute: 'sound', mic: 'mic', playpause: 'play', output: 'headphones', claude: 'chat', lock: 'lock' };
  const logoKinds = ['app', 'web', 'path', 'claude'];
  const kindFields = ['open', 'args', 'process', 'tab', 'keys', 'action', 'season'];
  const colors = { blue: 'Xanh dương', aqua: 'Xanh ngọc', violet: 'Tím', green: 'Xanh lá', yellow: 'Vàng', orange: 'Cam', red: 'Đỏ', magenta: 'Hồng' };
  const iconChoices = ['app', 'code', 'terminal', 'globe', 'chat', 'mail', 'folder', 'board', 'clipboard', 'crop', 'desktop', 'screens', 'windows', 'left', 'right',
    'play', 'video', 'record', 'sound', 'headphones', 'mic', 'gauge', 'settings', 'lock', 'zalo', 'facebook', 'sun'];
  const modifiers = { ctrl: 'Ctrl', shift: 'Shift', alt: 'Alt', win: 'Win' };
  const keyNames = {
    enter: 'Enter', tab: 'Tab', esc: 'Esc', space: 'Dấu cách', backspace: 'Backspace', delete: 'Delete', insert: 'Insert', home: 'Home', end: 'End',
    pageup: 'Page Up', pagedown: 'Page Down', left: '←', up: '↑', right: '→', down: '↓', printscreen: 'Print Screen', plus: '+', minus: '-',
    comma: ',', period: '.', slash: '/', backquote: '`', playpause: 'Phát / dừng nhạc', next: 'Bài sau', previous: 'Bài trước',
  };
  const appPrefix = 'shell:AppsFolder\\';

  const deck = $('deck');
  const panel = $('editor');
  let draft = [];
  let revision = '';
  let saved = '';          // The draft as loaded, to tell whether anything changed.
  let selected = null;
  let choices = { apps: [], processes: [] };
  const remembered = new WeakMap();  // Fields of the other kinds, in case the user switches back.

  const changed = () => JSON.stringify(draft) !== saved;

  function kindOf(button) {
    if (button.action) return button.action;
    if (typeof button.keys === 'string') return 'keys';
    if (/^https?:/i.test(button.open)) return 'web';
    return String(button.open || '').startsWith(appPrefix) ? 'app' : 'path';
  }

  function setKind(button, kind) {
    const memory = remembered.get(button) || {};
    memory[kindOf(button)] = Object.fromEntries(kindFields.filter(name => name in button).map(name => [name, button[name]]));
    remembered.set(button, memory);
    kindFields.forEach(name => delete button[name]);
    if (button.icon === 'logo' && !logoKinds.includes(kind)) button.icon = 'app';
    if (button.icon === 'app' || Object.values(kindIcons).includes(button.icon)) button.icon = kindIcons[kind] || 'app';
    Object.assign(button, memory[kind] || { app: { open: appPrefix }, web: { open: 'https://' }, path: { open: '' }, keys: { keys: '' }, mute: { action: 'mute' }, mic: { action: 'mic' }, playpause: { action: 'playpause' }, output: { action: 'output' }, claude: { action: 'claude' }, lock: { action: 'lock', confirm: true }, clawd: { action: 'clawd' } }[kind]);
    if (kind === 'clawd' && button.label === t('Nút mới')) button.label = 'Clawd';
  }

  function useLogo(button) {
    if (button.icon !== 'app') return;
    button.icon = 'logo';
    panel.querySelectorAll('.icons [aria-pressed]').forEach((choice, index) => choice.setAttribute('aria-pressed', String(index === 0)));
  }

  function setOptional(button, name, value) {
    if (value) button[name] = value;
    else delete button[name];
  }

  function problemOf(button) {
    if (!button.label.trim()) return 'Nút này chưa có tên.';
    const kind = kindOf(button);
    if (kind === 'app' && button.open === appPrefix) return 'Chọn một app trong danh sách.';
    if (kind === 'web' && !/^https?:\/\/[^\s/]+/i.test(button.open)) return 'Nhập địa chỉ trang web, bắt đầu bằng https://';
    if (kind === 'path' && !button.open.trim()) return 'Nhập đường dẫn thư mục hoặc file.';
    if (kind === 'keys' && !splitKeys(button.keys).key) return 'Chọn phím chính của phím tắt.';
    return '';
  }

  // --- Deck ---------------------------------------------------------------------

  function drawDeck() {
    deck.textContent = '';
    draft.forEach(button => deck.appendChild(drawKey(button)));
    const add = make('button', 'deck-add', t('+ Thêm nút'));
    add.type = 'button';
    add.addEventListener('click', () => {
      const button = { label: t('Nút mới'), icon: 'app', color: 'blue', open: appPrefix };
      draft.push(button);
      select(button);
      deck.lastChild.scrollIntoView({ block: 'nearest' });
      const name = panel.querySelector('input');
      name.focus();
      name.select();
    });
    deck.appendChild(add);
  }

  function drawKey(button) {
    const key = makeKey(button);
    key.classList.toggle('selected', button === selected);
    key.setAttribute('aria-pressed', String(button === selected));
    key.addEventListener('pointerdown', event => { if (event.button === 0) drag(event, key, button); });
    // Keyboard only: with the mouse, drag() selects on release.
    key.addEventListener('click', event => { if (event.detail === 0) { select(button); deck.children[draft.indexOf(button)].focus(); } });
    return key;
  }

  function redrawKey(button) {
    const index = draft.indexOf(button);
    if (index >= 0) deck.replaceChild(drawKey(button), deck.children[index]);
  }

  function move(button, to) {
    const from = draft.indexOf(button);
    if (to < 0 || to >= draft.length || to === from) return;
    draft.splice(to, 0, draft.splice(from, 1)[0]);
    const key = deck.children[from];
    deck.insertBefore(key, deck.children[to > from ? to + 1 : to]);
  }

  function drag(start, key, button) {
    const box = key.getBoundingClientRect();
    const grip = { x: start.clientX - box.left, y: start.clientY - box.top };
    let dragging = false;

    const follow = event => {
      if (!dragging && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 6) return;
      if (!dragging) { dragging = true; key.classList.add('dragging'); }
      const target = [...deck.children].slice(0, draft.length).findIndex(other => {
        if (other === key) return false;
        const r = other.getBoundingClientRect();
        // Past the middle of the wide one, or the two would swap back and forth under the pointer.
        const middle = (r.left + r.right) / 2, after = key.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING;
        const wide = other.classList.contains('clawd');
        return event.clientX >= (wide && after ? middle : r.left) && event.clientX <= (wide && !after ? middle : r.right) && event.clientY >= r.top && event.clientY <= r.bottom;
      });
      if (target >= 0) move(button, target);
      // Its place in the grid may just have changed, so measure without the offset.
      key.style.transform = 'none';
      const place = key.getBoundingClientRect();
      key.style.transform = `translate(${event.clientX - grip.x - place.left}px, ${event.clientY - grip.y - place.top}px)`;
    };
    const drop = () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
      select(button);
    };
    // Not on the key: changing its place in the page would end a pointer capture.
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  }

  // --- Panel --------------------------------------------------------------------

  const note = text => make('p', 'intro field', t(text));

  let nextId = 0;
  function field(label, control) {
    const root = make('div', 'field');
    const caption = make('label', '', t(label));
    control.id = 'edit' + nextId++;
    caption.htmlFor = control.id;
    root.append(caption, control);
    return root;
  }

  function textField(label, value, placeholder, change, options) {
    const input = make('input');
    input.type = 'text';
    input.value = value || '';
    input.placeholder = t(placeholder);
    input.spellcheck = false;
    input.addEventListener('input', () => change(input.value));
    const root = field(label, input);
    if (options) {
      const list = make('datalist');
      list.id = input.id + 'list';
      options.forEach(text => { const option = make('option'); option.value = text; list.appendChild(option); });
      input.setAttribute('list', list.id);
      root.appendChild(list);
    }
    return root;
  }

  function optionRow(label, entries, isOn, pick, className) {
    const root = make('fieldset');
    root.appendChild(make('legend', '', t(label)));
    const row = make('div', 'choices ' + (className || ''));
    entries.forEach(([value, name, fill]) => {
      const button = make('button');
      button.type = 'button';
      button.title = t(name);
      button.setAttribute('aria-label', t(name));
      button.setAttribute('aria-pressed', String(isOn(value)));
      fill(button);
      button.addEventListener('click', () => {
        pick(value);
        [...row.children].forEach((other, index) => other.setAttribute('aria-pressed', String(isOn(entries[index][0]))));
      });
      row.appendChild(button);
    });
    root.appendChild(row);
    return root;
  }

  function splitKeys(combo) {
    const parts = combo.toLowerCase().split('+').map(part => part.trim()).filter(Boolean);
    return { held: Object.keys(modifiers).filter(name => parts.includes(name)), key: parts.filter(name => !modifiers[name]).join('+') };
  }

  const kindEditors = {
    app(button) {
      const id = button.open.slice(appPrefix.length);
      const known = choices.apps.find(app => app.id === id);
      const process = textField('Nếu đang mở thì nhảy tới cửa sổ của', button.process, 'Tên tiến trình, ví dụ: Code',
        value => setOptional(button, 'process', value.trim()), choices.processes);
      const app = textField('App', known ? known.name : id, 'Gõ để tìm', value => {
        const match = choices.apps.find(entry => entry.name.toLowerCase() === value.trim().toLowerCase());
        button.open = appPrefix + (match ? match.id : '');
        if (!match) return;
        useLogo(button);
        const program = /([\w-]+)\.exe(?:\.\d+)?$/i.exec(match.id);
        process.querySelector('input').value = program ? program[1] : '';
        setOptional(button, 'process', program && program[1]);
        if (button.label === t('Nút mới')) { button.label = match.name; panel.querySelector('input').value = match.name; }
        redrawKey(button);
      }, choices.apps.map(entry => entry.name));
      return [app, process];
    },
    web(button) {
      const address = textField('Địa chỉ', button.open, 'https://', value => { button.open = value.trim(); });
      // Once the address is complete, not on every letter.
      address.querySelector('input').addEventListener('change', () => {
        useLogo(button);
        redrawKey(button);
      });
      return [address,
        textField('Nếu có tab chứa chữ này thì nhảy tới', button.tab, 'Để trống: luôn mở tab mới', value => setOptional(button, 'tab', value.trim()))];
    },
    path(button) {
      const args = make('textarea');
      args.value = (button.args || []).join('\n');
      args.placeholder = t('Mỗi dòng một tham số, thường để trống');
      args.addEventListener('input', () => {
        const lines = args.value.split('\n').map(line => line.trim()).filter(Boolean);
        setOptional(button, 'args', lines.length && lines);
      });
      return [textField('Đường dẫn', button.open, 'C:\\Projects', value => { button.open = value.trim().replace(/^"(.*)"$/, '$1'); }), field('Tham số', args)];
    },
    keys(button) {
      const current = splitKeys(button.keys);
      const write = () => { button.keys = current.key ? [...current.held, current.key].join('+') : ''; };
      const key = make('select');
      const names = [...'abcdefghijklmnopqrstuvwxyz0123456789'].map(name => [name, name.toUpperCase()])
        .concat(Array.from({ length: 24 }, (_, i) => ['f' + (i + 1), 'F' + (i + 1)]), Object.entries(keyNames));
      if (current.key && !names.some(([name]) => name === current.key)) names.unshift([current.key, current.key]);
      names.unshift(['', 'Chọn phím']);
      names.forEach(([name, text]) => { const option = make('option', '', t(text)); option.value = name; key.appendChild(option); });
      key.value = current.key;
      key.addEventListener('change', () => { current.key = key.value; write(); });
      const held = optionRow('Giữ cùng lúc', Object.entries(modifiers).map(([name, text]) => [name, text, root => { root.textContent = text; }]),
        name => current.held.includes(name),
        name => {
          current.held = Object.keys(modifiers).filter(other => (other === name) !== current.held.includes(other));
          write();
        }, 'modifiers');
      return [held, field('Phím chính', key), note('Phím được gửi vào cửa sổ đang mở trên PC.')];
    },
    mute: () => [note('Nút chuyển đỏ khi đang tắt âm.')],
    mic: () => [note('Nút chuyển đỏ khi đang tắt mic.')],
    playpause: () => [note('Nút hiện đang phát hay đang dừng.')],
    output: () => [note('Bấm là quay về loa hoặc tai nghe vừa dùng trước đó, rồi hiện danh sách để chọn.')],
    claude: () => [note('Hiện đoạn Claude vừa nói, và câu Claude đang hỏi để trả lời.')],
    lock: () => [],
    clawd(button) {
      const season = make('select');
      [['', 'Tự đổi theo ngày lễ'], ['none', 'Không trang trí'], ...Object.entries(clawdSeasons).map(([value, { name }]) => [value, name])]
        .forEach(([value, text]) => { const option = make('option', '', t(text)); option.value = value; season.appendChild(option); });
      season.value = button.season || '';
      season.addEventListener('change', () => { setOptional(button, 'season', season.value); redrawKey(button); });
      return [field('Trang trí', season), note('Clawd cho thấy Claude đang chạy, chờ hay xong, tin Teams chưa đọc và nhạc. Rộng bằng hai nút.')];
    },
  };

  // What a button looks like; Clawd has none of it.
  function drawLook(form, button, paint) {
    form.appendChild(optionRow('Màu', Object.entries(colors).map(([value, name]) => [value, name, root => root.classList.add('swatch', 'c-' + value)]),
      value => (button.color || 'blue') === value, value => { button.color = value; paint(); redrawKey(button); }));
    const hasLogo = logoKinds.includes(kindOf(button));
    const emoji = textField('Hoặc dán một emoji', icons[button.icon] || button.icon === 'logo' ? '' : button.icon, '🎮', value => {
      button.icon = [...value.trim()].length ? value.trim().slice(0, 12) : 'app';
      redrawKey(button);
      form.querySelectorAll('.icons [aria-pressed]').forEach(other => other.setAttribute('aria-pressed', 'false'));
    });
    form.append(optionRow('Biểu tượng', [...(hasLogo ? [['logo', 'Logo của app hoặc trang web', root => { root.textContent = 'Logo'; root.classList.add('wide'); }]] : []),
      ...iconChoices.map(name => [name, name, root => root.appendChild(tile(name))])],
      name => (button.icon || 'app') === name,
      name => { button.icon = name; emoji.querySelector('input').value = ''; redrawKey(button); }, 'icons'), emoji);

    const confirm = make('label', 'check');
    const box = make('input');
    box.type = 'checkbox';
    box.checked = !!button.confirm;
    box.addEventListener('change', () => setOptional(button, 'confirm', box.checked));
    confirm.append(box, t('Phải chạm 2 lần mới chạy'));
    form.appendChild(confirm);
  }

  function drawPanel(problem) {
    panel.textContent = '';
    const form = make('form');
    form.addEventListener('submit', event => { event.preventDefault(); save(); });
    const button = selected;
    if (!button) {
      form.appendChild(make('p', 'intro', t('Kéo một nút để đổi chỗ. Bấm vào nút để sửa. Thứ tự ở đây cũng là thứ tự trên iPad.')));
    } else {
      if (problem) form.appendChild(make('p', 'problem', t(problem)));
      const paint = () => { form.className = 'c-' + (button.color || 'blue'); };
      paint();
      form.appendChild(textField('Tên nút', button.label, '', value => { button.label = value; redrawKey(button); }));

      const kind = make('select');
      Object.entries(kinds).forEach(([value, text]) => { const option = make('option', '', t(text)); option.value = value; kind.appendChild(option); });
      kind.value = kindOf(button);
      kind.addEventListener('change', () => {
        setKind(button, kind.value);
        redrawKey(button);
        drawPanel();
        panel.querySelector('select').focus();
      });
      form.append(field('Khi bấm', kind), ...kindEditors[kindOf(button)](button));
      if (kindOf(button) !== 'clawd') drawLook(form, button, paint);

      const actions = make('div', 'actions');
      const action = (text, run) => {
        const root = make('button', 'ghost', t(text));
        root.type = 'button';
        root.addEventListener('click', run);
        actions.appendChild(root);
      };
      action('← Lên trước', () => move(button, draft.indexOf(button) - 1));
      action('Ra sau →', () => move(button, draft.indexOf(button) + 1));
      action('Xóa nút', () => { draft.splice(draft.indexOf(button), 1); select(null); });
      form.appendChild(actions);
    }

    const footer = make('footer');
    const cancel = make('button', 'ghost', t('Hủy'));
    cancel.type = 'button';
    cancel.addEventListener('click', () => { if (!changed() || window.confirm(t('Bỏ các thay đổi chưa lưu?'))) close(); });
    const done = make('button', 'primary', t('Lưu'));
    done.type = 'button';
    done.addEventListener('click', save);
    footer.append(cancel, done);
    panel.append(form, footer);
  }

  function select(button, problem) {
    selected = button;
    drawDeck();
    drawPanel(problem);
  }

  // --- Opening and saving -----------------------------------------------------------

  const get = url => fetch(url).then(response => response.json());

  async function open() {
    $('openEditor').disabled = true;
    try {
      const [loaded, offered] = await Promise.all([get('/api/config'), get('/api/choices').catch(() => choices)]);
      if (!loaded.ok) { toast(loaded.error); return; }
      draft = loaded.buttons;
      revision = loaded.rev;
      saved = JSON.stringify(draft);
      // Two apps can share a name, such as the two Outlooks.
      const twice = name => offered.apps.filter(app => app.name === name).length > 1;
      choices = { ...offered, apps: offered.apps.map(app => twice(app.name) ? { ...app, name: `${app.name} (${app.id})` } : app) };
      editing = true;
      $('board').classList.add('editing');
      panel.hidden = false;
      select(null);
    } catch { toast('Không liên lạc được với bàn điều khiển.'); } finally { $('openEditor').disabled = false; }
  }

  function close() {
    editing = false;
    selected = null;
    $('board').classList.remove('editing');
    panel.hidden = true;
    renderDeck(deckView);
  }

  async function save() {
    const wrong = draft.find(problemOf);
    if (wrong) { select(wrong, problemOf(wrong)); return; }
    const result = await post('/api/config', { rev: revision, buttons: draft });
    if (!result.ok) { toast(result.error); return; }
    close();
    toast('Đã lưu. iPad đã được cập nhật.', true);
  }

  window.addEventListener('beforeunload', event => { if (editing && changed()) event.preventDefault(); });
  $('openEditor').addEventListener('click', open);
  $('openEditor').hidden = false;
})();
