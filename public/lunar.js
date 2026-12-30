'use strict';
// Vietnamese lunar calendar, after Ho Ngoc Duc's algorithm. The browser's own Chinese
// calendar uses Beijing time and is a day or a month off in some years.

const lunarDate = (() => {
  const ZONE = 7 / 24;
  const RAD = Math.PI / 180;
  const EPOCH = 2415021.076998695;  // New moon number 0
  const MONTH = 29.530588853;

  function dayNumber(day, month, year) {
    const a = Math.floor((14 - month) / 12);
    const y = year + 4800 - a;
    const m = month + 12 * a - 3;
    return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  }

  function newMoonDay(k) {
    const t = k / 1236.85;
    const t2 = t * t;
    const t3 = t2 * t;
    const sin = degrees => Math.sin(degrees * RAD);
    const mean = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3 + 0.00033 * sin(166.56 + 132.87 * t - 0.009173 * t2);
    const sun = 359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3;
    const moon = 306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3;
    const node = 21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3;
    const correction = (0.1734 - 0.000393 * t) * sin(sun) + 0.0021 * sin(2 * sun) - 0.4068 * sin(moon) + 0.0161 * sin(2 * moon)
      - 0.0004 * sin(3 * moon) + 0.0104 * sin(2 * node) - 0.0051 * sin(sun + moon) - 0.0074 * sin(sun - moon)
      + 0.0004 * sin(2 * node + sun) - 0.0004 * sin(2 * node - sun) - 0.0006 * sin(2 * node + moon)
      + 0.001 * sin(2 * node - moon) + 0.0005 * sin(2 * moon + sun);
    const clockDrift = -0.000278 + 0.000265 * t + 0.000262 * t2;
    return Math.floor(mean + correction - clockDrift + 0.5 + ZONE);
  }

  // Which twelfth of its yearly path the sun is in at the start of the day.
  function sunSector(day) {
    const t = (day - 0.5 - ZONE - 2451545) / 36525;
    const t2 = t * t;
    const m = (357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2) * RAD;
    const longitude = 280.46645 + 36000.76983 * t + 0.0003032 * t2 + (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(m)
      + (0.019993 - 0.000101 * t) * Math.sin(2 * m) + 0.00029 * Math.sin(3 * m);
    return Math.floor((longitude % 360 + 360) % 360 / 30);
  }

  // First day of lunar month 11, the month of the winter solstice.
  function month11(year) {
    const k = Math.floor((dayNumber(31, 12, year) - 2415021) / MONTH);
    const start = newMoonDay(k);
    return sunSector(start) >= 9 ? newMoonDay(k - 1) : start;
  }

  // The leap month is the first in which the sun stays in one sector.
  function leapOffset(start) {
    const k = Math.floor((start - EPOCH) / MONTH + 0.5);
    let i = 1;
    let last;
    let sector = sunSector(newMoonDay(k + i));
    do {
      last = sector;
      i++;
      sector = sunSector(newMoonDay(k + i));
    } while (sector !== last && i < 14);
    return i - 1;
  }

  return date => {
    const solarYear = date.getFullYear();
    const today = dayNumber(date.getDate(), date.getMonth() + 1, solarYear);
    const k = Math.floor((today - EPOCH) / MONTH);
    let start = newMoonDay(k + 1);
    if (start > today) start = newMoonDay(k);
    let from = month11(solarYear);
    let to = from;
    let year = solarYear;
    if (from >= start) from = month11(solarYear - 1);
    else { year++; to = month11(solarYear + 1); }

    const offset = Math.floor((start - from) / 29);
    let month = offset + 11;
    let leap = false;
    if (to - from > 365) {
      const leapAt = leapOffset(from);
      if (offset >= leapAt) { month--; leap = offset === leapAt; }
    }
    if (month > 12) month -= 12;
    if (month >= 11 && offset < 4) year--;
    return { day: today - start + 1, month, leap, year };
  };
})();

function lunarText({ day, month, leap, year }, english) {
  if (english) {
    const animals = ['Rat', 'Buffalo', 'Tiger', 'Cat', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
    return 'Lunar ' + day + '/' + month + (leap ? ' (leap)' : '') + ', ' + animals[(year + 8) % 12] + ' year';
  }
  const stems = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  const branches = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  return (day === 15 ? 'Rằm' : day <= 10 ? 'Mùng ' + day : day) + ' tháng ' + month + (leap ? ' nhuận' : '')
    + ' âm, ' + stems[(year + 6) % 10] + ' ' + branches[(year + 8) % 12];
}
