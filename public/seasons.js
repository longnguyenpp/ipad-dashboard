'use strict';
// How Clawd's room is dressed up around Vietnamese holidays. clawd.js calls the parts of a season
// while it draws: "outside" the window, "room" for the walls and the floor, "hat" on Clawd's head and
// "air" for what falls. app.js asks seasonOf() which one it is.

const clawdSeasons = (() => {
  const inks = {
    r: '#d8342f', R: '#a3201f', y: '#ffd23f', Y: '#e0a526', g: '#3f9e63', G: '#2c7048', w: '#f4f1ea', k: '#1c1512', p: '#ff9ebb', P: '#e86a92',
    b: '#3f7fe0', o: '#ef7d2d', O: '#c25a16', v: '#7a4fc9', n: '#7b523c', N: '#5a3a2a', s: '#ffe0b5', e: '#aab0c0', c: '#d99a4e', C: '#a86f31', t: '#2aa7a0',
  };
  const mirror = rows => rows.map(row => row + [...row].reverse().join(''));

  const pictures = {
    star: ['.....y.....', '.....y.....', '....yyy....', '....yyy....', 'yyyyyyyyyyy', '.yyyyyyyyy.', '..yyyyyyy..', '...yyyyy...', '..yyyyyyy..', '..yyy.yyy..', '.yy.....yy.'],
    smallStar: ['..y..', 'yyyyy', '.yyy.', '.y.y.'],
    heart: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
    bigHeart: mirror(['..rrrr..', '.rrrrrrr', 'rrwwrrrr', 'rrwrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrrr', '..rrrrrr', '...rrrrr', '....rrrr', '.....rrr', '......rr', '.......r']),
    lantern: ['..yy..', '.rrrr.', 'rrRRrr', 'rrRRrr', '.rrrr.', '..yy..', '..yy..'],
    scroll: ['YYYYY', 'rrrrr', 'rryrr', 'ryryr', 'rryrr', 'rrrrr', 'ryyyr', 'rryrr', 'ryyyr', 'rrrrr', 'rryrr', 'ryryr', 'rryrr', 'rrrrr', 'YYYYY'],
    luck: mirror(['......y', '.....yr', '....yrr', '...yrry', '..yrryr', '.yrryrr', 'yrryrry', '.yrryrr', '..yrryr', '...yrry', '....yrr', '.....yr', '......y']),
    peach: ['.....p...p......', '..p..n..ppp.p...', '.ppp.nn..n.ppp..', '..p.n.n.nn..p...', '...nn..n.n.n..p.', '.p..n.nnnnn..ppp', 'ppp.nn.nn.nn..p.', '.pnn.nnn...nnn..', '..p.n..nn.pn....', '......nnnppp....', '.......nn.p.....', '.......nn.......',
      '....RRRRRRRR....', '....rrryyrrr....', '....rryrryrr....', '.....rryyrr.....', '.....rrrrrr.....'],
    cakes: ['....ggRRgg....', '....gGRRGg....', '....RRRRRR....', '....gGRRGg....', '....ggRRgg....', 'gggRRgggggRRgg', 'gGGRRGGgGGRRGg', 'RRRRRRRRRRRRRR', 'gGGRRGGgGGRRGg', 'gggRRgggggRRgg'],
    gifts: ['..yy.yy.......', '...yyy........', 'bbbbybbbb.....', 'bbbbybbbbw..w.', 'bbbbybbbb.ww..', 'yyyyyyyyyrrwrr', 'bbbbybbbbrrwrr', 'bbbbybbbbwwwww', 'bbbbybbbbrrwrr'],
    tree: ['.......y.......', '......yyy......', '.......g.......', '......ggg......', '.....ggggg.....', '....gggGggg....', '......ggg......', '.....ggggg.....', '....ggGgggg....', '...ggggggGgg...', '....ggggggg....', '...gggGggggg...',
      '..ggggggggGgg..', '.gggGggggggggg.', 'gggggggGgggggGg', '......nnn......', '......nnn......', '.....RRRRR.....', '.....rrrrr.....'],
    wreath: mirror(['...gGgg', '..ggggG', '.gGgg..', 'ggg....', 'gg.....', 'Gg.....', 'gg.....', 'gG.....', 'ggg....', '.gGg..r', '..ggrrr', '...grrr', '.....r.']),
    pumpkin: ['......gg.....', '.....gg......', '..oooOoooOo..', '.oooOooooOoo.', 'ooyyOoooOyyoo', 'ooyyyoooyyyoo', 'oooOoooooOooo', 'oyoOyooyoOyoo', 'ooyyyyyyyyyoo', '.ooyOyoyOyoo.', '..oooOoooOo..'],
    ghost: ['..wwww..', '.wwwwww.', 'wwkwwkww', 'wwkwwkww', 'wwwwwwww', 'wwwkkwww', 'wwwwwwww', 'wwwwwwww', 'w.ww.ww.'],
    bat: [['v..v.v..v', 'vvvvvvvvv', '.v.vvv.v.', '....v....'], ['...v.v...', '..vvvvv..', '.vvvvvvv.', 'vv..v..vv']],
    vase: ['..p...r....', '.pyp.ryr.w.', '..p.p.r.wyw', '.g.pyp.g.w.', '..g.p.g.g..', '...g.g.g...', '...ggggg...', '....ggg....', '...ttttt...', '..ttttttt..', '..twtttwt..', '..ttttttt..', '...ttttt...'],
    moonCakes: ['....ccccc....', '...cCcCcCc...', '...ccccccc...', '...CCCCCCC...', '.ccccc.ccccc.', 'cCcCcCcCcCcCc', 'ccccccccccccc', 'CCCCCCCCCCCCC', 'wwwwwwwwwwwww', '..eeeeeeeee..'],
    starLantern: ['.......r.......', '....rrrrrrr....', '..rrr..y..rrr..', '.rr....y....rr.', '.r....yyy....r.', 'rr....yry....rr', 'ryyyyyyryyyyyyr', 'r.yyrrryrrryy.r', 'r..yyrryrryy..r', 'rr..yyryryy..rr', '.r..yryyyry..r.', '.rryyyy.yyyyrr.', '..rrr.....rrr..', '....rrrrrrr....', '...y...y...y...', '...r...r...r...', '...y...y...y...'],
    toolbox: ['.....eeeee.....', '.....e...e.....', '.rrrrrrrrrrrrr.', '.rRRRRRRRRRRRr.', '.rrrrryyyrrrrr.', '.rrrrryyyrrrrr.', '.rrrrrrrrrrrrr.', '.RRRRRRRRRRRRR.'],
    cone: ['....oo....', '....oo....', '...wwww...', '...oooo...', '..oooooo..', '..wwwwww..', '.oooooooo.', 'OOOOOOOOOO'],
    wrench: ['.ee....', 'ee..e..', 'ee.ee..', '.eeeee.', '....eee', '.....ee'],
    hammer: ['eeeeee.', 'eeeeeee', 'eennee.', '..nn...', '..nn...', '..nn...', '..nn...', '..nn...'],
    gear: ['..y.y.y..', '.yyyyyyy.', 'yyyYYYyyy', '.yY...Yy.', 'yyY...Yyy', '.yY...Yy.', 'yyyYYYyyy', '.yyyyyyy.', '..y.y.y..'],
    balloons: ['..rrr..........', '.rwrrr...bbb...', '.rrrrr..bwbbb..', '.rrrrr..bbbbb..', '..rrr.yyybbbb..', '...r.ywyyybb...', '...e.yyyyyb....', '...e.yyyyye....', '....e.yyy.e....', '....e..y.e.....', '.....e.e.e.....', '.....e.ee......', '......eee......', '.......e.......', '.......e.......', '......RRR......', '......rrr......'],
    kite: ['.....r.....', '....rry....', '...rrryy...', '..rrrryyy..', '.bbbbbgggg.', '..bbbbggg..', '...bbbgg...', '....bbg....', '.....b.....', '.....e.....', '....w.w....', '.....e.....', '......e....', '....w.w....'],
    books: ['...gg......', '...rrr.....', '..rrrrr....', '..rrrrr....', '...rrr.....', 'bbbbbbbbbb.', 'wwwwwwwwwb.', 'bbbbbbbbbb.', '.yyyyyyyyyy', '.ywwwwwwwww', '.yyyyyyyyyy'],
  };
  const digits = ['xxxx.xx.xx.xxxx', '.x.xx..x..x.xxx', 'xxx..xxxxx..xxx', 'xxx..xxxx..xxxx', 'x.xx.xxxx..x..x',
    'xxxx..xxx..xxxx', 'xxxx..xxxx.xxxx', 'xxx..x..x.x..x.', 'xxxx.xxxxx.xxxx', 'xxxx.xxxx..xxxx'];

  // --- Parts that several seasons share. k: { box, left, top, right, frame, night, x, y } and what draw() adds.

  const draw = (k, name, x, y) => (typeof name === 'string' ? pictures[name] : name).forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') k.box(inks[row[i]], x + i, y + j, 1, 1);
  });

  const number = (k, value, color, x, y, size) => [...String(value)].forEach((digit, n) => [...digits[digit]].forEach((dot, i) => {
    if (dot === 'x') k.box(color, x + (n * 4 - (size > 1 ? n * .5 : 0)) * size + i % 3 * size, y + Math.floor(i / 3) * size, size, size);
  }));

  // A string along the ceiling that sags between its nails, with something hanging every few dots.
  const string = (k, step, hang) => {
    const sag = x => Math.round(Math.sin(((x % 26 + 26) % 26) / 26 * Math.PI) * 3) - k.top;
    for (let x = -k.left; x < k.right; x++) k.box('#5d5a78', x, sag(x), 1, 1);
    for (let i = Math.ceil(-k.left / step); i * step < k.right; i++) hang(i * step, sag(i * step) + 1, (i % 60 + 60) % 60);
  };
  const flags = (k, colors) => string(k, 7, (x, y, i) => { const color = inks[colors[i % colors.length]]; k.box(color, x - 2, y, 5, 1); k.box(color, x - 1, y + 1, 3, 2); k.box(color, x, y + 3, 1, 1); });
  const lights = (k, colors) => string(k, 5, (x, y, i) => { const on = (i + Math.floor(k.frame / 5)) % 3; k.box(on ? inks[colors[i % colors.length]] : '#4a4660', x, y, 2, 2); });
  const hearts = (k, ink) => string(k, 9, (x, y) => draw(k, ['.r.r.', 'rrrrr', '.rrr.', '..r..'].map(row => row.replace(/r/g, ink)), x - 2, y));

  const fireworks = k => [[9, 11, 'y'], [18, 10, 'p'], [13, 17, 't'], [20, 19, 'r']].forEach(([x, y, ink], i) => {
    const age = (k.frame + i * 11) % 44;
    if (age < 7) k.box('#ffe9b0', x, 24 - Math.round((24 - y) * age / 7), 1, 2);
    else if (age < 22) {
      const far = Math.min(5, 1 + (age - 7) / 2.4);
      for (let ray = 0; ray < 8; ray++) {
        const across = Math.cos(ray * Math.PI / 4) * far, down = Math.sin(ray * Math.PI / 4) * far + (age > 16 ? 1 : 0);
        if (age < 18 || (ray + age) % 2) k.box(inks[ink], Math.round(x + across), Math.round(y + down), 1, 1);
        if (age < 15 && age > 9) k.box('#fff6d8', Math.round(x + across / 2), Math.round(y + down / 2), 1, 1);
      }
    }
  });

  // Small things that drift down through the whole room.
  const falling = (k, colors, count, speed) => {
    const width = k.left + k.right, height = 46 + k.top;
    for (let i = 0; i < count; i++) {
      const y = (i * 23 + k.frame * speed * (1 + i % 3 * .3)) % height;
      k.box(inks[colors[i % colors.length]], Math.round((i * 37 + Math.sin((k.frame + i * 20) / 9) * 3) % width + width) % width - k.left, Math.round(y) - k.top, 1 + i % 2, 1);
    }
  };

  const flag = k => { k.box('#9a6a48', 27, 2, 1, 18); k.box(inks.r, 28, 3, 24, 16); draw(k, 'star', 35, 5); };
  // A bronze drum seen from above: rings around a sun.
  const drum = (k, x, y) => {
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      const far = Math.sqrt(i * i + j * j);
      if (far < 9.4) k.box(far < 2.3 || (far < 3.6 && (!i || !j || Math.abs(i) === Math.abs(j))) ? inks.y : far > 8.4 || (far > 4 && far < 5) ? '#8a5526' : far > 6.2 && far < 7.4 && (i + j) % 2 ? inks.C : inks.c, x + i, y + j, 1, 1);
    }
  };
  const band = k => { k.box(inks.r, k.x, k.y - 1, 24, 3); k.box(inks.r, k.x + 24, k.y, 3, 2); k.box(inks.r, k.x + 25, k.y + 2, 2, 3); draw(k, 'smallStar', k.x + 10, k.y - 2); };
  const cone = k => { [2, 6, 10, 16, 22, 28].forEach((w, i) => k.box(i % 2 ? '#e8d3a2' : '#f3e4bd', k.x + 12 - w / 2, k.y - 6 + i, w, 1)); k.box('#c9ad74', k.x - 3, k.y, 30, 1); };
  const crown = k => { k.box(inks.g, k.x, k.y - 1, 24, 2); [0, 5, 10, 15, 20].forEach((at, i) => { const ink = inks['pywrp'[i]]; k.box(ink, k.x + at, k.y - 2, 4, 2); k.box(ink, k.x + at + 1, k.y - 3, 2, 4); k.box(i === 1 ? inks.o : inks.y, k.x + at + 1, k.y - 2, 2, 2); }); };

  // --- The seasons, in the order they are tried. "on" gets the date as [month, day], plain and lunar;
  // the lunar one is missing in a leap month, which repeats the days of the month before but not its holidays.

  const within = (date, from, to) => { if (!date) return false; const at = date[0] * 100 + date[1]; return from <= to ? at >= from && at <= to : at >= from || at <= to; };

  return {
    newyear: {
      name: 'Năm mới', on: solar => within(solar, 1231, 102),
      outside: k => { if (k.night) fireworks(k); },
      room: k => { flags(k, 'ybprt'); number(k, k.year, inks[k.frame % 12 < 6 ? 'y' : 'Y'], 27, 6, 2); draw(k, 'gifts', 61, 40); },
      hat: k => { [2, 4, 4, 6, 8, 8, 10].forEach((w, i) => k.box(inks['ybybyby'[i]], k.x + 12 - w / 2, k.y - 7 + i, w, 1)); k.box(inks.r, k.x + 11, k.y - 9, 2, 2); },
      air: k => falling(k, 'yprbt', 16, .7),
    },
    tet: {
      name: 'Tết', on: (solar, lunar) => within(lunar, 1223, 107),
      outside: k => { if (k.night && (k.lunar[0] === 1 ? k.lunar[1] === 1 : k.lunar[1] >= 29)) fireworks(k); },
      room: k => { string(k, 13, (x, y) => draw(k, 'lantern', x - 2, y)); draw(k, 'scroll', 27, 5); draw(k, 'scroll', 48, 5); draw(k, 'luck', 33, 6); draw(k, 'peach', 60, 32); draw(k, 'cakes', -3, 38); },
      hat: k => { k.box(inks.Y, k.x + 1, k.y - 1, 22, 2); k.box(inks.r, k.x + 1, k.y - 3, 22, 2); k.box(inks.Y, k.x + 2, k.y - 4, 20, 1); k.box(inks.r, k.x + 3, k.y - 6, 18, 2); k.box(inks.y, k.x + 11, k.y - 5, 2, 3); },
      air: k => falling(k, 'pPyp', 11, .35),
    },
    valentine: {
      name: 'Valentine', on: solar => within(solar, 213, 214),
      room: k => { hearts(k, 'P'); draw(k, 'bigHeart', 32, 6); draw(k, 'gifts', 61, 40); draw(k, 'vase', 0, 35); },
      hat: k => { [6, 15].forEach(at => { k.box(inks.k, k.x + at + 1, k.y - 3, 1, 3); draw(k, ['r.r', 'rrr', '.r.'], k.x + at, k.y - 6); }); },
      air: k => falling(k, 'prP', 9, .4),
    },
    women: {
      name: '8-3, 20-10', on: solar => within(solar, 306, 308) || within(solar, 1018, 1020),
      room: k => { hearts(k, 'p'); draw(k, 'bigHeart', 32, 6); draw(k, 'vase', 0, 35); draw(k, 'vase', 63, 35); },
      hat: crown,
      air: k => falling(k, 'pwP', 11, .35),
    },
    hungking: {
      name: 'Giỗ Tổ', on: (solar, lunar) => within(lunar, 309, 310),
      room: k => { flags(k, 'ry'); drum(k, 40, 11); draw(k, 'cakes', -3, 38); },
      hat: k => { k.box(inks.C, k.x + 1, k.y - 1, 22, 2); [2, 6, 10, 14, 18].forEach((at, i) => { const tall = [6, 8, 9, 8, 6][i]; k.box(inks.w, k.x + at, k.y - 1 - tall, 3, tall); k.box(inks.r, k.x + at + 1, k.y - tall, 1, tall - 2); }); },
    },
    april30: {
      name: '30-4', on: solar => within(solar, 428, 430),
      outside: k => { if (k.night) fireworks(k); },
      room: k => { flags(k, 'ry'); flag(k); draw(k, 'balloons', 61, 32); },
      hat: band,
    },
    may1: {
      name: '1-5', on: solar => within(solar, 501, 502),
      room: k => { flags(k, 'ro'); k.box('#8a6a4a', 27, 4, 26, 15); k.box('#a5835f', 28, 5, 24, 13); draw(k, 'hammer', 29, 8); draw(k, 'gear', 36, 7); draw(k, 'wrench', 45, 9); draw(k, 'toolbox', 60, 41); draw(k, 'cone', 0, 40); },
      hat: k => { k.box(inks.y, k.x + 4, k.y - 6, 16, 2); k.box(inks.y, k.x + 2, k.y - 4, 20, 4); k.box(inks.Y, k.x + 10, k.y - 7, 4, 6); k.box(inks.Y, k.x - 1, k.y - 1, 26, 2); },
    },
    children: {
      name: '1-6', on: solar => within(solar, 531, 601),
      room: k => { flags(k, 'rybgp'); draw(k, 'kite', 34 + [0, 1, 1, 0][Math.floor(k.frame / 8) % 4], 4); draw(k, 'balloons', 61, 32); draw(k, 'gifts', -3, 39); },
      hat: k => { ['r', 'y', 'b', 'g', 'r'].forEach((ink, i) => k.box(inks[ink], k.x + 2 + i * 4, k.y - (i % 4 ? 4 : 3), 4, i % 4 ? 4 : 3)); k.box(inks.k, k.x + 11, k.y - 6, 1, 2); const wide = [9, 5, 1, 5][k.frame % 4]; k.box(inks.y, k.x + 11 - (wide - 1) / 2, k.y - 7, wide, 1); },
    },
    september2: {
      name: '2-9', on: solar => within(solar, 831, 902),
      outside: k => { if (k.night) fireworks(k); },
      room: k => { flags(k, 'ry'); flag(k); draw(k, 'balloons', 61, 32); },
      hat: cone,
    },
    moon: {
      name: 'Trung thu', on: (solar, lunar) => within(lunar, 810, 816),
      outside: k => {
        if (!k.night) return;
        k.box('#131a40', 5, 6, 18, 18);
        [4, 8, 10, 12, 12, 14, 14, 14, 12, 12, 10, 8, 4].forEach((w, i) => k.box('#ffe9a3', 14 - w / 2, 8 + i, w, 1));
        k.box('#f2d47c', 10, 12, 3, 2); k.box('#f2d47c', 15, 16, 4, 2); k.box('#f2d47c', 13, 10, 2, 1);
      },
      room: k => { string(k, 13, (x, y, i) => { const [ink, dark] = [['o', 'O'], ['r', 'R'], ['t', 'b'], ['p', 'P']][i % 4]; draw(k, pictures.lantern.map(row => row.replace(/r/g, ink).replace(/R/g, dark)), x - 2, y); }); draw(k, 'starLantern', 33, 3); draw(k, 'moonCakes', -1, 38); },
      hat: k => [3, 16].forEach(at => { k.box(inks.w, k.x + at, k.y - 9, 5, 9); k.box(inks.p, k.x + at + 1, k.y - 7, 3, 6); }),
    },
    halloween: {
      name: 'Halloween', on: solar => within(solar, 1026, 1031),
      outside: k => {
        if (k.night) {
          [['#2b1747', 6], ['#4a2266', 12], ['#8a3a5c', 18]].forEach(([color, y]) => k.box(color, 5, y, 18, 6));
          [3, 5, 7, 7, 7, 5, 3].forEach((w, i) => k.box('#ffb347', 18 - (w - 1) / 2, 8 + i, w, 1));
        }
        draw(k, pictures.bat[Math.floor(k.frame / 3) % 2].map(row => row.replace(/v/g, 'k')), k.frame % 40 - 5, 11 + Math.round(Math.sin(k.frame / 4)));
      },
      room: k => {
        flags(k, 'ok'); draw(k, pictures.bat[Math.floor(k.frame / 4) % 2], 30, 9); draw(k, pictures.bat[Math.floor(k.frame / 4 + 1) % 2], 41, 13);
        draw(k, 'pumpkin', -2, 38); if (k.frame % 9 < 2) k.box('rgba(0, 0, 0, .25)', -2, 41, 13, 7);
        draw(k, 'ghost', 65, 33 + Math.round(Math.sin(k.frame / 6) * 2));
      },
      hat: k => { [2, 3, 5, 7, 9, 11].forEach((w, i) => k.box('#6a4bb0', k.x + 13 - Math.floor(w / 2) + (i < 2 ? 2 : 0), k.y - 9 + i, w, 1)); k.box('#6a4bb0', k.x + 6, k.y - 3, 13, 2); k.box(inks.o, k.x + 6, k.y - 2, 13, 1); k.box('#6a4bb0', k.x, k.y - 1, 24, 2); },
    },
    teacher: {
      name: '20-11', on: solar => within(solar, 1118, 1120),
      room: k => {
        flags(k, 'ybp'); k.box('#8a6a4a', 27, 4, 26, 15); k.box('#23523f', 28, 5, 24, 13); number(k, 20, '#e9f0ea', 31, 8, 1); k.box('#e9f0ea', 40, 10, 2, 1); number(k, 11, '#e9f0ea', 43, 8, 1); k.box('#e9f0ea', 31, 15, 17, 1);
        draw(k, 'vase', 0, 35); draw(k, 'books', 63, 38);
      },
      hat: k => { k.box('#3f4a80', k.x + 9, k.y - 7, 6, 1); k.box('#3f4a80', k.x + 3, k.y - 6, 18, 1); k.box('#3f4a80', k.x - 2, k.y - 5, 28, 2); k.box('#55629c', k.x + 3, k.y - 3, 18, 3); k.box(inks.y, k.x + 24, k.y - 4, 1, 6); k.box(inks.o, k.x + 23, k.y + 2, 3, 2); },
    },
    noel: {
      name: 'Noel', on: solar => within(solar, 1218, 1226),
      outside: k => { for (let i = 0; i < 16; i++) k.box('#ffffff', 5 + (i * 7 + Math.floor((k.frame + i * 5) / 9) % 2) % 18, 6 + (i * 5 + Math.floor(k.frame / 3)) % 18, 1, 1); k.box('#ffffff', 5, 22, 18, 2); },
      room: k => {
        k.box('#f4f7ff', 2, 24, 24, 1); lights(k, 'rygbo'); draw(k, 'wreath', 33, 6); draw(k, 'tree', 60, 30);
        [[66, 35], [68, 38], [64, 40], [70, 42], [66, 43], [62, 44]].forEach(([x, y], i) => k.box(inks[(i + Math.floor(k.frame / 6)) % 3 ? 'ryb'[i % 3] : 'w'], x, y, 1, 1)); draw(k, 'gifts', -3, 39);
      },
      hat: k => { k.box(inks.r, k.x + 4, k.y - 4, 16, 3); k.box(inks.r, k.x + 8, k.y - 6, 13, 2); k.box(inks.r, k.x + 14, k.y - 8, 10, 2); k.box(inks.R, k.x + 14, k.y - 5, 6, 1); k.box(inks.w, k.x + 2, k.y - 1, 20, 2); k.box(inks.w, k.x + 23, k.y - 7, 3, 3); },
    },
  };
})();

// The season of a day, or '' for an ordinary one.
function seasonOf(date) {
  const lunar = lunarDate(date);
  const plain = [date.getMonth() + 1, date.getDate()], moon = lunar.leap ? null : [lunar.month, lunar.day];
  return Object.keys(clawdSeasons).find(name => clawdSeasons[name].on(plain, moon)) || '';
}
