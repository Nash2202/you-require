'use strict';
// Bits every screen uses: finding things, icons, the drawn dartboard, sheets, messages and moving between screens.

const $ = (s, from = document) => from.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const fix1 = n => (Math.round(n * 10) / 10).toFixed(1);
const percent = n => `${Math.round(n * 100)}%`;
const icon = name => `<svg class="i" aria-hidden="true"><use href="#${name}"/></svg>`;
const when = at => {
  const d = new Date(at), now = new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days === 0) return `Today, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...d.getFullYear() !== now.getFullYear() && { year: 'numeric' } });
};

/* ---------- people ---------- */

const playerOf = id => db.players.find(p => p.id === id);
const me = () => playerOf(db.set.me) ?? db.players[0];
const lastFew = () => db.set.form || undefined;   // how many matches an average looks back over. 0 is all of them
const formNow = player => formOf(db.matches, player, lastFew());

/* ---------- the dartboard ---------- */

// A ring segment, drawn with 20 at the top
function wedge(i, r1, r2) {
  const p = (r, a) => { const t = (a - 9) * Math.PI / 180; return `${(r * Math.sin(t)).toFixed(2)} ${(-r * Math.cos(t)).toFixed(2)}`; };
  const a = i * 18, b = a + 18;
  return `M${p(r1, a)}L${p(r2, a)}A${r2} ${r2} 0 0 1 ${p(r2, b)}L${p(r1, b)}A${r1} ${r1} 0 0 0 ${p(r1, a)}Z`;
}
const WIRE = [RING.outer, ...RING.treble, ...RING.double];
const boardParts = (() => {
  let paint = '', numbers = '';
  ORDER.forEach((n, i) => {
    const dark = i % 2 === 0;
    paint += `<path class="${dark ? 'bk' : 'sl'}" d="${wedge(i, RING.outer, RING.double[0])}"/><path class="${dark ? 'rd' : 'gn'}" d="${wedge(i, ...RING.treble)}"/><path class="${dark ? 'rd' : 'gn'}" d="${wedge(i, ...RING.double)}"/>`;
    const a = i * Math.PI / 10;
    numbers += `<text x="${(194 * Math.sin(a)).toFixed(1)}" y="${(-194 * Math.cos(a)).toFixed(1)}">${n}</text>`;
  });
  return { paint: paint + `<circle class="gn" r="${RING.outer}"/><circle class="rd" r="${RING.bull}"/>`, numbers };
})();
function bedShape(dart) {
  const n = bed(dart), i = ORDER.indexOf(n);
  if (dart === 'D25') return `<circle r="${RING.bull + 1}"/>`;
  if (dart === 'S25') return `<circle r="${RING.outer}"/>`;
  if (dart[0] === 'T') return `<path d="${wedge(i, ...RING.treble)}"/>`;
  if (dart[0] === 'D') return `<path d="${wedge(i, ...RING.double)}"/>`;
  return `<path d="${wedge(i, RING.outer, RING.treble[0])}"/><path d="${wedge(i, RING.treble[1], RING.double[0])}"/>`;
}
// lit: beds to pick out. darts: where darts landed, [[x, y], ...]
function boardSvg({ lit = [], darts = [], label = 'Dartboard' } = {}) {
  return `<svg class="board${lit.length ? ' lit' : ''}" viewBox="-226 -226 452 452" role="img" aria-label="${esc(label)}">
    <circle class="rim" r="225"/><g class="beds">${boardParts.paint}</g><g class="nums">${boardParts.numbers}</g>
    ${lit.length ? `<g class="glow">${lit.map(bedShape).join('')}</g>` : ''}
    ${darts.map(([x, y], i) => `<g class="dart" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"${i === darts.length - 1 ? ' data-new' : ''}><circle r="9"/><path d="M-5.500 -5.500L5.500 5.500M5.500 -5.500L-5.500 5.500"/></g>`).join('')}
  </svg>`;
}
const chips = (darts, slots = 0) => `<span class="chips">${[...darts.map(d => `<b>${short(d)}</b>`), ...Array(Math.max(0, slots - darts.length)).fill('<b class="none"></b>')].join('')}</span>`;

/* ---------- controls ---------- */

// A row of choices where one is picked. "act" is what to do, and the choice is added to the end of it.
const pick = (act, list, now, label) => `<div class="pick" role="group" aria-label="${esc(label)}">${list.map(([v, text]) => `<button data-do="${act} ${v}" aria-pressed="${String(v) === String(now)}">${esc(text)}</button>`).join('')}</div>`;
const stepper = (act, value, low, high, label) => `<div class="step" role="group" aria-label="${esc(label)}"><button data-do="${act} -1" aria-label="Fewer"${value <= low ? ' disabled' : ''}>${icon('minus')}</button><output>${value}</output><button data-do="${act} 1" aria-label="More"${value >= high ? ' disabled' : ''}>${icon('plus')}</button></div>`;
const toggle = (act, on, title, about = '') => `<button class="row toggle" role="switch" aria-checked="${on}" data-do="${act}"><span><b>${title}</b>${about ? `<small>${about}</small>` : ''}</span><i></i></button>`;
const backButton = (label = 'Back') => `<button class="bare" data-do="back" aria-label="${label}">${icon('back')}</button>`;

/* ---------- messages and sheets ---------- */

function toast(text, ms = 3200) {
  clearTimeout(toast.timer);
  $('#toast').textContent = text; $('#toast').hidden = false;
  toast.timer = setTimeout(() => { $('#toast').hidden = true; }, ms);
}
const sheet = () => $('#sheet');
function openSheet(html) {
  sheet().innerHTML = html;
  if (!sheet().open) sheet().showModal();
  sheet().scrollTop = 0;
  colourClock();
}
const closeSheet = () => { if (sheet().open) sheet().close(); };
const sheetTop = title => `<header><h2>${title}</h2><button class="bare" data-do="shut" aria-label="Close">${icon('cross')}</button></header>`;
// Asks before doing something that can't be undone
let sure = null;
function askFirst(title, text, yes, then) {
  sure = then;
  openSheet(`${sheetTop(title)}<p>${text}</p><div class="pair"><button class="btn" data-do="shut">Cancel</button><button class="btn danger" data-do="sure">${yes}</button></div>`);
}

// The strip behind the phone's clock isn't part of the page, so tell it to match whatever is at the top of the screen
function colourClock() {
  const shade = el => (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number), head = $('#view header');
  let colour = head ? shade(head) : [];
  if (colour.length < 3 || colour[3] === 0) colour = shade(document.body);   // the header is see-through
  const light = sheet().open ? 1 / 3 : 1;   // the page is dimmed behind a sheet
  $('meta[name=theme-color]')?.setAttribute('content', `rgb(${colour.slice(0, 3).map(v => Math.round(v * light)).join(', ')})`);
}

/* ---------- moving between screens ---------- */

const TABS = ['play', 'outs', 'train', 'players'];
const VIEWS = {};                 // name: args => html. Each screen adds itself
let view = { name: 'play' };      // the screen being shown
const trail = [];                 // the ones behind it
let canGoBack = true;
let newVersion = false, madeOn = '';   // set by app.js when an update is waiting, and when this version was published

function render() {
  const { name } = view, root = document.documentElement;
  root.dataset.view = name;
  root.dataset.tab = view.tab ?? (TABS.includes(name) ? name : root.dataset.tab);
  $('#view').innerHTML = VIEWS[name](view);
  $('#tabs').hidden = !TABS.includes(name) && !view.keepTabs;
  for (const b of $('#tabs').children) b.toggleAttribute('aria-current', b.dataset.do === 'tab ' + root.dataset.tab);
  colourClock();
  VIEWS[name].after?.(view);
}
function goTo(name, args = {}) {
  VIEWS[view.name].leave?.(view);
  $('#toast').hidden = true;
  view.scroll = $('#view').scrollTop;
  trail.push(view);
  try { history.pushState({ at: trail.length }, ''); } catch { canGoBack = false; }
  view = { name, ...args };
  render(); $('#view').scrollTop = 0;
}
// Swaps the screen for another without adding to the way back
function swap(name, args = {}) {
  VIEWS[view.name].leave?.(view);
  view = { name, ...args };
  render(); $('#view').scrollTop = 0;
}
function goBack() {
  VIEWS[view.name].leave?.(view);
  view = trail.pop() ?? { name: document.documentElement.dataset.tab ?? 'play' };
  render(); $('#view').scrollTop = view.scroll ?? 0;
}
function back() {
  if (canGoBack && trail.length && history.state?.at === trail.length) history.back(); else goBack();
}
// The phone's own back button or swipe
addEventListener('popstate', () => { if (sheet().open) { closeSheet(); try { history.pushState({ at: trail.length }, ''); } catch { /* not allowed here */ } } else if (trail.length) goBack(); });
function tab(name) {
  VIEWS[view.name].leave?.(view);
  trail.length = 0;
  view = { name };
  render(); $('#view').scrollTop = 0;
}

/* ---------- keeping the screen on, and the caller ---------- */

let lock = null, wantLock = false;
async function stayAwake(on) {
  wantLock = on;
  if (!on) { lock?.release?.().catch(() => {}); lock = null; return; }
  if (lock || document.hidden) return;
  try { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantLock) stayAwake(true); });

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function inWords(n) {
  if (n >= 100) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ' and ' + inWords(n % 100) : ''}`;
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
}
let voice = null;
function findVoice() {
  const all = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('en'));
  voice = all.find(v => /en-GB/i.test(v.lang.replace('_', '-')) && /daniel|arthur|male|ryan|george/i.test(v.name)) ?? all.find(v => /en-GB/i.test(v.lang.replace('_', '-'))) ?? all[0] ?? null;
}
function say(text, loud) {
  if (!db.set.caller || !('speechSynthesis' in window)) return;
  try {
    if (!voice) findVoice();
    const line = new SpeechSynthesisUtterance(text);
    Object.assign(line, { lang: 'en-GB', rate: loud ? .85 : 1, pitch: loud ? 1.15 : 1 });
    if (voice) line.voice = voice;
    speechSynthesis.speak(line);
  } catch { /* no voices here */ }
}
const hush = () => { try { speechSynthesis.cancel(); } catch { /* no voices here */ } };
