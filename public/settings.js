'use strict';
// Theme, language and whether Claude's words come up by themselves. Each device remembers its own. Loaded in the head, so the page never
// shows in the wrong colours first.

const look = { theme: 'dark', language: 'vi', read: 'show' };
try { Object.assign(look, JSON.parse(localStorage.getItem('look'))); } catch (error) { }  // Storage may be off.

function saveLook(change) {
  Object.assign(look, change);
  try { localStorage.setItem('look', JSON.stringify(look)); } catch (error) { }
}

const systemLight = matchMedia('(prefers-color-scheme: light)');

function applyTheme() {
  const theme = look.theme === 'auto' ? (systemLight.matches ? 'light' : 'dark') : look.theme;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = { light: '#f0f0f0', glass: '#191c42' }[theme] || '#0b0b0b';
}
systemLight.addListener(applyTheme);
applyTheme();

const english = look.language === 'en';
const locale = english ? 'en-GB' : 'vi-VN';

// The code is written with the Vietnamese texts; english.js maps them. {0}, {1}... stand for values.
function t(text, ...values) {
  let result = text;
  if (english) {
    result = Object.prototype.hasOwnProperty.call(englishTexts, text) ? englishTexts[text]
      : englishPatterns.reduce((changed, [pattern, translation]) => changed.replace(pattern, translation), String(text));
  }
  return values.length ? result.replace(/\{(\d)\}/g, (all, index) => values[index]) : result;
}

// The texts written in index.html.
function translatePage() {
  if (!english) return;
  document.documentElement.lang = 'en';
  document.title = t(document.title);
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode;
    const text = node.data.trim();
    if (text) node.data = node.data.replace(text, () => t(text));
  }
  ['aria-label', 'title'].forEach(name => document.querySelectorAll('[' + name + ']').forEach(element => {
    element.setAttribute(name, t(element.getAttribute(name)));
  }));
}
