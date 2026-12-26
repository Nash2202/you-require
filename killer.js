'use strict';
// Killer. It has a screen of its own to set up, because there can be twenty people playing and most of them are only there for
// the night. They get typed in here, and don't end up as players with stats. The rules themselves are in games.js.

/* ---------- who's playing ---------- */

// { lives, who: [...] }. Everyone in it is { id } for a saved player, { name } for anybody else, or { bot: true }.
function crowd() {
  const all = db.set.killer;
  all.who = (all.who ?? (me() ? [{ id: me().id }] : [])).filter(w => !w.id || playerOf(w.id));
  return all;
}
const crowdNames = who => who.map((w, i) => {
  const before = who.slice(0, i).filter(x => x.bot).length;
  return w.bot ? before ? `Computer ${before + 1}` : 'Computer' : w.name ?? playerOf(w.id).name;
});

// The box to type in comes after the names, so each one appears right above it and nothing jumps about between them
VIEWS.killer = () => `<header class="bar">${backButton()}<span></span><span></span></header>
  <header class="head crowd"><h1>Killer</h1><p>Last one standing wins.</p></header>
  <section><h2>Who’s playing?</h2>
    <div id="crowd">${crowdList()}</div>
    <div class="inline"${crowd().who.length < CROWD ? '' : ' hidden'}><input id="guestname" maxlength="20" placeholder="Type a name" aria-label="Type a name" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="enter"><button class="btn" data-do="guest">Add</button></div>
    <div id="spare">${crowdSpare()}</div></section>
  <section><h2>How it works</h2>
    <ol class="how"><li>Throw one dart with your weaker hand. The number it hits is yours.</li><li>Hit the double of your own number and you’re a <b>killer</b>.</li><li>Killers take lives. Somebody else’s <b>double takes one</b> and their <b>treble takes two</b>. Singles do nothing.</li><li>Lose all your lives and you’re out.</li></ol></section>
  <div class="dock"><button class="btn main wide" data-do="startkiller">Game on</button></div>`;

const crowdList = () => {
  const { who } = crowd();
  return `<ol class="crowd">${crowdNames(who).map((name, i) => `<li><i>${i + 1}</i><b>${esc(name)}</b><button class="bare" data-do="guestout ${i}" aria-label="Take ${esc(name)} out">${icon('cross')}</button></li>`).join('')}</ol>`;
};
function crowdSpare() {
  const { lives, who } = crowd(), spare = db.players.filter(p => !who.some(w => w.id === p.id)), add = (act, name) => `<button class="btn" data-do="${act}">${icon('plus')}${esc(name)}</button>`;
  return `${who.length < CROWD ? `<div class="adds">${spare.map(p => add(`guestsaved ${p.id}`, p.name)).join('')}${add('guestbot', 'Computer')}</div>` : '<p class="soft gap">That’s as many as can play, because there are 20 numbers on the board.</p>'}
    ${who.length > 2 ? '<div class="acts"><button class="text" data-do="shuffle">Mix up the order</button><button class="text" data-do="guestclear">Clear the list</button></div>' : ''}
    <p class="soft gap">Names you type here are kept for the next game of Killer, but don’t get added to Players.</p>
    <div class="opt"><span>Lives each</span>${stepper('lives', lives, 1, CROWD, 'Lives each')}</div>`;
}
// Only what's changed gets redrawn, so the keyboard stays up for the next name, and the box stays where it is on the screen
function drawCrowd() {
  const box = $('#guestname'), was = box.getBoundingClientRect().top;
  save('core');
  $('#crowd').innerHTML = crowdList(); $('#spare').innerHTML = crowdSpare();
  box.parentElement.hidden = crowd().who.length >= CROWD;
  if (document.activeElement === box) $('#view').scrollTop += box.getBoundingClientRect().top - was;
}

function killerMatch() {
  const { lives, who } = crowd(), names = crowdNames(who), bots = me() ? Math.round(Math.min(110, Math.max(15, formNow(me())))) : 45;
  return { id: newId('m'), at: Date.now(), game: 'killer', opt: { lives, trebles: true, numbers: [] }, log: [],
    who: who.map((w, i) => ({ ...w.bot ? { bot: bots } : w.id ? { id: w.id } : { guest: true }, name: names[i] })) };
}

/* ---------- playing ---------- */

// The list of players is redrawn after every throw, so this puts it back to where they'd scrolled it.
// When it's somebody else's turn, it goes to them if they're out of sight.
let foesAt = 0, foesTurn = null;
function keepPlace(list, turn) {
  list.scrollTop = foesAt;
  if (turn !== foesTurn) $('.foe.on', list)?.scrollIntoView({ block: 'nearest' });
  foesTurn = turn; foesAt = list.scrollTop;
  list.onscroll = () => { foesAt = list.scrollTop; };
}

function scoreKiller(match, s) {
  const p = bot ? bot.p : s.turn, killer = s.killer[p] && !s.choosing, hunting = killer && !s.over && !bot && !isBot(match, p) && online.mayScore(match, p);
  const lit = s.choosing ? [] : killer ? s.numbers.flatMap((n, q) => q !== p && s.lives[q] ? ['D' + n, 'T' + n] : []) : ['D' + s.numbers[p]];
  const todo = s.choosing ? 'Throw one dart with your weaker hand' : killer ? 'Killer. Hit a double or a treble' : `Hit double ${s.numbers[p]} to become a killer`;
  const hit = (q, ring, what, takes) => key(`dart ${ring}${s.numbers[q]}`, `${ring}${s.numbers[q]}<small>${takes}</small>`, ring === 'D' ? 'dbl' : 'trb', `${what} ${s.numbers[q]}, ${esc(match.who[q].name)}`);
  const foe = (w, q) => {
    if (!s.lives[q]) return '';
    const keys = hunting && q !== p, left = `<span class="left"><b>${s.lives[q]}</b>${keys ? '' : s.lives[q] === 1 ? ' life' : ' lives'}</span>`, pips = s.most > 10 ? '' : `<span class="lives" aria-hidden="true">${Array.from({ length: s.most }, (_, i) => `<i${i < s.lives[q] ? '' : ' class="lost"'}></i>`).join('')}</span>`;
    return `<div class="foe${q === p ? ' on' : ''}"${q === p ? ' aria-current="true"' : ''}><strong>${s.numbers[q] ?? ''}</strong>
      <div><p><b>${esc(w.name)}</b>${s.killer[q] ? '<em>Killer</em>' : ''}</p>${s.choosing ? '' : pips}</div>
      ${s.choosing ? '' : left}${keys ? hit(q, 'D', 'Double', '1 life') + (match.opt.trebles ? hit(q, 'T', 'Treble', '2 lives') : '') : ''}</div>`;
  };
  return `<div class="up${killer ? ' killer' : ''}"><div><h2>${esc(match.who[p].name)}</h2><p>${todo}</p></div>${s.choosing ? `<span>${p + 1} of ${match.who.length}</span>` : ''}</div>
    <div class="grid foes">${match.who.map(foe).join('')}${s.gone.length ? `<p class="soft">Out: ${s.gone.map(q => esc(match.who[q].name)).join(', ')}</p>` : ''}</div>${lit.length && !s.over ? aimBoard(lit) : ''}`;
}
function killerPad(match, s) {
  if (s.choosing) return `<div class="entry">${undoButton()}<span class="soft">Which number did it hit?</span></div>
    <div class="keys nums">${Array.from({ length: 20 }, (_, i) => `<button class="key" data-do="mynumber ${i + 1}"${s.numbers.includes(i + 1) ? ' disabled' : ''}>${i + 1}</button>`).join('')}</div>
    <div class="acts"><span class="soft">Taken or missed? Throw again</span><button class="text" data-do="deal">Deal out the rest</button></div>`;
  const killer = s.killer[s.turn];
  return `<div class="entry">${undoButton()}${s.visit.length ? `${chips(s.visit)}<span></span>` : `<span class="soft">${killer ? 'Tap everything you hit' : 'Did you hit it?'}</span>`}</div>
    <div class="keys foot next">${killer ? '' : key(`dart D${s.numbers[s.turn]}`, `Hit double ${s.numbers[s.turn]}`, 'dbl')}${key('nextup', `<span>Next: ${esc(match.who[killerNext(s)].name)}</span>`, 'hot')}</div>`;
}
// Says so when somebody's just lost their last life, because they disappear from the list
function whoIsOut(match, before, s) {
  if (match.game !== 'killer' || s.over) return;
  const out = s.gone.slice(before.gone.length).map(q => match.who[q].name);
  if (out.length) toast(`${out.join(' and ')} ${out.length > 1 ? 'are' : 'is'} out`);
}

// The same people, with somebody else going first
function killerAgain() {
  const { who } = crowd();
  if (who.length < 2) { swap('killer'); return; }   // they've changed the list since
  who.push(who.shift()); save('core');
  begin(killerMatch(), true);
}
// Goes back into a match that's only just finished. One wrong tap can knock out the last player.
function unfinish(done) {
  const match = tidyMatch(packMatch(done));   // a copy, because the sums for the finished one are remembered
  db.matches = db.matches.filter(m => m.id !== match.id); save('matches');
  undo(match);
  begin(match, true);
}

// Everyone in the order they finished
const killerTable = (match, s) => `<section class="scroll"><table class="stats"><thead><tr><th></th><th scope="col">Number</th><th scope="col">Lives taken</th></tr></thead><tbody>${[s.winner, ...[...s.gone].reverse()].filter(p => p !== null).map((p, i) => `<tr><th scope="row">${i + 1}. ${esc(match.who[p].name)}</th><td>${s.numbers[p]}</td><td>${s.taken[p]}</td></tr>`).join('')}</tbody></table></section>`;

/* ---------- buttons ---------- */

const KILLER_DO = {
  guest() {
    const box = $('#guestname'), name = words(box.value, 20), { who } = crowd(), same = n => n.toLowerCase() === name.toLowerCase();
    if (!name && document.activeElement === box) { box.blur(); return; }   // nobody else to add, so that puts the keyboard away
    box.focus({ preventScroll: true });
    if (!name || who.length >= CROWD) return;
    if (crowdNames(who).some(same)) { toast(`There’s already a ${name}. Add an initial or something`); return; }
    const saved = db.players.find(p => same(p.name));
    who.push(saved ? { id: saved.id } : { name }); box.value = ''; drawCrowd();
  },
  guestsaved(id) { crowd().who.push({ id }); drawCrowd(); },
  guestbot() { crowd().who.push({ bot: true }); drawCrowd(); },
  guestout(i) { crowd().who.splice(i, 1); drawCrowd(); },
  guestclear() { askFirst('Clear the list?', 'You’d have to add everybody again.', 'Clear it', () => { crowd().who.length = 0; drawCrowd(); }); },
  shuffle() { const { who } = crowd(); for (let i = who.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [who[i], who[j]] = [who[j], who[i]]; } drawCrowd(); },
  lives(v) { const all = crowd(); all.lives = Math.min(CROWD, Math.max(1, all.lives + +v)); drawCrowd(); },
  startkiller() {
    if (crowd().who.length < 2) { toast('Killer needs at least two of you'); $('#guestname').focus(); return; }
    if (nothingOn(KILLER_DO.startkiller)) begin(killerMatch(), true);
  },
  crowd() { swap('killer'); },   // from the end of a match
  mynumber(n) { const { who, opt: { numbers } } = db.live.match; if (numbers.length < who.length && !numbers.includes(+n)) { numbers.push(+n); go(); } },
  deal() { dealNumbers(db.live.match, true); go(); },
  nextup() { const match = db.live.match, s = play(match); if (!bot && !s.over && online.mayScore(match, s.turn)) commit(Array(s.inHand).fill('M')); },
};
document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-do=guest]')) e.preventDefault(); });   // or pressing Add puts the keyboard away
