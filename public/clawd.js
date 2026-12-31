'use strict';
// Clawd, the mascot of Claude Code, in a small pixel room. Fan art, drawn for this project.
// Only draws what it is told, one picture at a time; app.js decides what Clawd is doing.

const drawClawd = (() => {
  // The room is this big at least; more canvas shows more of the wall.
  const WIDTH = 76, HEIGHT = 53, FLOOR = 42;
  const SKIN = '#d97757', DARK = '#1c1512';

  const pictures = {
    question: ['.xxxxxx.', 'xxxxxxxx', 'xxx..xxx', '.....xxx', '....xxx.', '...xxx..', '...xxx..', '........', '...xxx..', '...xxx..', '...xxx..'],
    exclamation: ['xxx', 'xxx', 'xxx', 'xxx', 'xxx', 'xxx', 'xxx', '...', 'xxx', 'xxx', 'xxx'],
    check: ['............x.', '...........xxx', '..........xxxx', '.........xxxx.', '.x......xxxx..', 'xxx....xxxx...', 'xxxx..xxxx....', '.xxxxxxxx.....', '..xxxxxx......', '...xxxx.......', '....xx........'],
    letter: ['xxxxxxxxxxxx', 'x.x......x.x', 'x..x....x..x', 'x...x..x...x', 'x....xx....x', 'x..........x', 'x..........x', 'xxxxxxxxxxxx'],
    moon: ['.xxx', 'xx..', 'xx..', 'xxx.', '.xxx'],
    sun: ['.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.'],
    cloud: ['..xxxx...', '.xxxxxxx.', 'xxxxxxxxx'],
    leaves: ['..x..x.', 'x.x.xx.', 'xx.xx.x', '.xxxxx.', '..xxx..'],
    z: ['xxxx', '..x.', '.x..', 'xxxx'],
    note: ['.xxxx', '.x..x', '.x..x', 'xx.xx', 'xx.xx'],
    quaver: ['.xx.', '.x.x', '.x..', 'xx..', 'xx..'],
    heart: ['.x.x.', 'xxxxx', 'xxxxx', '.xxx.', '..x..'],
    smile: ['..x..', '.x.x.', 'x...x'],
    angles: ['.x.x.', 'x...x', '.x.x.'],
    braces: ['xx.xx', 'x...x', 'xx.xx'],
  };
  // Three by five dots, read row by row.
  const digits = ['xxxx.xx.xx.xxxx', '.x.xx..x..x.xxx', 'xxx..xxxxx..xxx', 'xxx..xxxx..xxxx', 'x.xx.xxxx..x..x',
    'xxxx..xxx..xxxx', 'xxxx..xxxx.xxxx', 'xxx..x..x.x..x.', 'xxxx.xxxxx.xxxx', 'xxxx.xxxx..xxxx'];

  const signs = {
    waiting: { board: '#fbb315', ink: '#1c1512', picture: 'question' },
    finished: { board: '#1f9d4c', ink: '#ffffff', picture: 'check' },
    failed: { board: '#d63536', ink: '#ffffff', picture: 'exclamation' },
    teams: { board: '#5b5fc7', ink: '#ffffff', picture: 'letter' },
  };

  const skies = {
    day: ['#4f9be0', '#7dbcf0', '#a9d6f7'], dusk: ['#5a478c', '#c0608a', '#f2a05c'], night: ['#111838', '#1a2550', '#28376a'],
    dull: ['#5c6b80', '#77879b', '#92a1b2'], dullNight: ['#141a2a', '#1e273a', '#2a3448'],
  };

  // scene: { pose, frame, since, x, signs, count, music, weather, day, hour, season, year, lunar }
  //   pose    'idle', 'walk', 'work', 'sign', 'dance', 'happy' or 'sleep'
  //   frame   counts up, eight a second; since is the same from the start of the pose
  //   x       how far Clawd stands from the middle
  //   season  a name from clawdSeasons, or '' for the plain room; year and lunar ([month, day]) are for those
  return (canvas, scene) => {
    const { pose, frame, since } = scene;
    const g = canvas.getContext('2d');
    const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const picture = (name, color, x, y) => pictures[name].forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === 'x') box(color, x + i, y + j, 1, 1);
    });

    const left = Math.floor((canvas.width - WIDTH) / 2), top = canvas.height - HEIGHT;
    const right = canvas.width - left;
    const night = !scene.day;
    const season = clawdSeasons[scene.season] || {};
    const dress = (part, x, y) => { if (season[part]) season[part]({ box, left, top, right, frame, night, x, y, year: scene.year, lunar: scene.lunar }); };
    g.setTransform(1, 0, 0, 1, left, top);

    // --- Room

    box(night ? '#28273a' : '#3d3c56', -left, -top, canvas.width, canvas.height);
    for (let x = 2 - Math.ceil(left / 9) * 9 - 9; x < right; x += 9) box(night ? '#2d2c41' : '#43425e', x, -top, 4, FLOOR + top);
    box(night ? '#4b332d' : '#6b483d', -left, FLOOR, canvas.width, HEIGHT - FLOOR);
    box(night ? '#5d4038' : '#83594a', -left, FLOOR, canvas.width, 1);
    [[-14, 45, 26], [22, 45, 31], [60, 45, 30], [-8, 49, 30], [30, 49, 26], [64, 49, 30]].forEach(([x, y, w]) => box(night ? '#412b26' : '#5e3e34', x, y, w, 1));

    const wet = scene.weather === 'rain' || scene.weather === 'storm';
    const dull = wet || scene.weather === 'cloud' || scene.weather === 'fog';
    const sky = night ? dull ? 'dullNight' : 'night' : dull ? 'dull' : scene.hour >= 17 || scene.hour < 6 ? 'dusk' : 'day';
    g.save();
    box('#9a6a48', 3, 4, 22, 22);
    g.beginPath(); g.rect(5, 6, 18, 18); g.clip();
    skies[sky].forEach((color, i) => box(color, 5, 6 + i * 6, 18, 6));
    if (sky === 'night') {
      [[7, 8], [11, 14], [16, 19], [20, 16], [8, 21]].forEach(([x, y], i) => { if ((frame + i * 9) % 44 > 3) box('#e8ecff', x, y, 1, 1); });
      picture('moon', '#fff3c4', 17, 8);
    }
    if (sky === 'day') picture('sun', '#ffe27a', 16, 8);
    if (sky === 'dusk') picture('sun', '#ffd98a', 16, 18);
    if (dull) [0, 15].forEach((start, i) => picture('cloud', night ? '#46526a' : '#c3ccd6', (Math.floor(frame / 10) + start) % 30 - 5, 8 + i * 4));
    if (wet) [0, 9, 4, 13, 7, 2, 16, 11, 5, 14, 1, 10].forEach((start, i) => box(night ? '#7f95bd' : '#dbe9f7', 5 + i * 3 % 18 + i % 2, 6 + (start + frame * 3) % 18, 1, 2));
    dress('outside');
    if (scene.weather === 'storm' && frame % 80 < 2) box('rgba(255, 255, 255, .5)', 5, 6, 18, 18);
    g.restore();
    box('#9a6a48', 13, 6, 2, 18);
    box('#9a6a48', 5, 14, 18, 2);
    box('#b98259', 2, 25, 24, 2);

    box('#9a6a48', 54, 20, 20, 2);
    box(night ? '#1f1e2e' : '#312f47', 54, 22, 20, 1);
    box('#5b8fd6', 65, 11, 2, 9); box('#e5c26a', 67, 13, 3, 7); box('#6fb98f', 70, 12, 2, 8);
    box('#d8cfc4', 56, 16, 5, 4);
    picture('leaves', '#3f9e63', 55, 11);
    dress('room');

    if (pose === 'sleep') box('rgba(10, 10, 30, .35)', -left, -top, canvas.width, canvas.height);

    // --- Clawd: a body of 24 by 18, arms of 6 by 6 and four legs, everything in steps of 3

    const beat = Math.floor(frame / 2) % 4;
    const middle = WIDTH / 2 + scene.x;
    const sitting = pose === 'sleep' || pose === 'work';
    const hop = pose === 'happy' ? [0, 3, 4, 3][frame % 4] : pose === 'sign' && (since < 24 || since % 120 < 8) ? [0, 2, 3, 2][frame % 4] : 0;
    const bob = pose === 'dance' ? beat % 2 : pose === 'sleep' ? Math.floor(frame / 8) % 2 : pose === 'walk' ? frame % 2 : 0;
    const sway = pose === 'dance' ? [-2, 0, 2, 0][beat] : 0;
    const x = middle - 12 + sway;
    const y = 25 - hop + bob + (pose === 'sleep' ? 5 : pose === 'work' ? 1 : 0);

    box('rgba(0, 0, 0, .28)', middle - 15, 48, 30, 2);
    if (pose === 'sleep') { box('#4c5fa8', middle - 20, 45, 40, 6); box('#6076c4', middle - 19, 44, 38, 3); }

    const legs = [0, 6, 15, 21];
    if (!sitting) legs.forEach((at, i) => {
      const lifted = pose === 'walk' ? (i + frame) % 2 * 2 : pose === 'dance' ? (i < 2) === (beat < 2) ? 2 : 0 : 0;
      box(SKIN, x + at - (pose === 'dance' ? Math.sign(sway) : 0), y + 17, 3, 7 - bob - lifted + (hop ? -1 : 0));
    });
    box(SKIN, x, y, 24, 18 - (pose === 'sleep' ? bob : 0));

    // Arms: [how far up, reaching up instead of out]
    const wave = frame % 2;
    const arms = {
      work: [[wave * 2 - 3, false], [(1 - wave) * 2 - 3, false]],
      sign: [[0, true], [0, true]],
      happy: [[4, false], [4, false]],
      dance: [[beat < 2 ? 5 : -1, false], [beat < 2 ? -1 : 5, false]],
      sleep: [[-4, false], [-4, false]],
      walk: [[wave, false], [1 - wave, false]],
    }[pose] || [[0, false], [0, false]];
    arms.forEach(([up, raised], i) => {
      if (raised) box(SKIN, i ? x + 24 : x - 4, y - 7, 4, 15);
      else box(SKIN, i ? x + 24 : x - 6, y + 6 - up, 6, 6);
    });

    // Eyes
    const looking = pose === 'work' ? [-1, 0, 1, 0][Math.floor(frame / 5) % 4] : pose === 'walk' ? Math.sign(scene.toward || 0) * 2 : pose === 'idle' ? [0, 0, 2, 2, 0, -2, -2, 0][Math.floor(since / 12) % 8] : 0;
    const blinking = frame % 34 < 2;
    [4, 17].forEach((at, i) => {
      const eye = x + at + looking;
      if (pose === 'happy' || pose === 'dance') picture('smile', DARK, eye - 1, y + 3);
      else if (pose === 'sleep') box(DARK, eye, y + 7, 3, 1);
      else if (blinking) box(DARK, eye, y + 5, 3, 1);
      else box(DARK, eye, y + (pose === 'work' ? 4 : 3), 3, 3);
      if (pose === 'happy') box('#f0a08a', eye + (i ? 2 : -1), y + 7, 2, 1);
    });

    if (scene.music && pose !== 'sleep') {
      box('#e8eaf2', x - 1, y - 2, 26, 2); box('#e8eaf2', x - 2, y, 2, 3); box('#e8eaf2', x + 24, y, 2, 3);
      box('#3f7fe0', x - 3, y + 2, 4, 6); box('#3f7fe0', x + 23, y + 2, 4, 6);
    }
    if (pose !== 'sleep') dress('hat', x, y);
    else {
      box('#4c5fa8', x + 3, y - 3, 18, 3); box('#4c5fa8', x + 8, y - 6, 14, 3); box('#4c5fa8', x + 16, y - 8, 9, 3);
      box('#e8eaf2', x + 2, y - 1, 20, 2); box('#e8eaf2', x + 24, y - 7, 3, 3);
    }

    // --- What Clawd holds or sits at

    if (pose === 'work') {
      const rise = Math.max(0, 3 - since) * 4;
      box('#7b523c', middle - 24, 46 + rise, 48, 2);
      box('#5f3e2e', middle - 21, 48 + rise, 3, 5); box('#5f3e2e', middle + 18, 48 + rise, 3, 5);
      box('#c9cedb', middle - 9, 35 + rise, 18, 10);
      box('#aab0c0', middle - 11, 45 + rise, 22, 1);
      box(SKIN, middle - 2, 39 + rise, 4, 2);
      box('rgba(150, 200, 255, ' + (frame % 6 < 3 ? '.16' : '.1') + ')', x, y + 7, 24, 2);
    }
    if (pose === 'sign') {
      const kind = scene.signs[Math.floor(since / 20) % scene.signs.length];
      const { board, ink, picture: name } = signs[kind];
      const w = 32, h = 15, bx = Math.round(middle) - 16, by = y - 20;
      box('#1c1512', bx - 1, by - 1, w + 2, h + 2);
      box(board, bx, by, w, h);
      const text = kind === 'teams' ? String(Math.min(99, scene.count)) : '';
      const wide = pictures[name][0].length + (text ? text.length * 8 + 1 : 0);
      const start = bx + Math.floor((w - wide) / 2);
      picture(name, ink, start, by + Math.floor((h - pictures[name].length) / 2));
      [...text].forEach((digit, n) => [...digits[digit]].forEach((dot, k) => {
        if (dot === 'x') box(ink, start + pictures[name][0].length + 3 + n * 8 + k % 3 * 2, by + 3 + Math.floor(k / 3) * 2, 2, 2);
      }));
    }

    // --- What floats up

    const rising = (names, color, spots, from) => spots.forEach((at, i) => {
      const age = (frame + i * Math.floor(40 / spots.length)) % 40;
      if (age > 32 || since < age - 32 + 4) return;
      g.globalAlpha = age > 22 ? (32 - age) / 10 : 1;
      picture(names[i % names.length], color, Math.round(middle + at + Math.sin((age + i * 9) / 5) * 1.5), Math.round(from - age * 0.6));
      g.globalAlpha = 1;
    });
    if (pose === 'work') rising(['angles', 'braces'], '#8fd0ff', [-25, 20], 30);
    if (scene.music && pose !== 'sleep' && pose !== 'sign') rising(['note', 'quaver'], '#ffd166', pose === 'work' ? [-32, 28] : [-26, 21, -20], 26);
    if (pose === 'happy') rising(['heart'], '#ff6b81', [-24, 19, -18, 14], 24);
    if (pose === 'sleep') rising(['z'], '#c9d3ff', [14, 18], 24);
    dress('air');
  };
})();
