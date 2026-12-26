'use strict';
// Killer and Cricket are for a crowd, and most of them are only there for the night. So those two have a screen of their own to set
// up, where people get typed in without ending up as players with stats. They share one list, because it'll be the same people.

/* ---------- what's different about each ---------- */

const CROWDS = {
  killer: {
    line: 'Last one standing wins.',
    how: ['Throw one dart with your weaker hand. The number it hits is yours.', 'Hit the double of your own number and you’re a <b>killer</b>.', 'Killers take lives. Somebody else’s <b>double takes one</b> and their <b>treble takes two</b>. Singles do nothing.', 'Lose all your lives and you’re out.'],
    house: all => house('Lives each', stepper('house lives', all.lives, 1, 20, 'Lives each')),
    opt: all => ({ lives: all.lives, trebles: true, numbers: [] }),
  },
  innings: {
    line: 'Everybody bats once. Most runs wins.',
    how: ['One player bats and everybody else bowls.', 'The batter scores as many as they can. Every point’s a run.', 'Bowlers go for the bull. The <b>outer bull takes one wicket</b> and the <b>bull takes two</b>.', 'If a bowler hits a <b>big single or a double</b>, the batter gets those points.', 'When the wickets have gone, the next player bats.'],
    house: all => house('Wickets each', stepper('house wickets', all.wickets, 1, 20, 'Wickets each'))
      + (all.who.length > 2 ? house('After the batter', pick('house bowl', [['all', 'Everyone bowls'], ['one', 'One bowls']], all.bowl, 'After the batter')) : ''),
    opt: all => ({ wickets: all.wickets, bowl: all.bowl, wides: true }),
  },
};
const house = (name, control) => `<div class="opt"><span>${name}</span>${control}</div>`;
// The two of them are set up on that screen, except for Cricket on two phones, where there's nobody else to add
const forCrowd = (game, away) => game in CROWDS && !(game === 'innings' && away);

/* ---------- who's playing ---------- */

// { who: [...], lives, wickets, bowl }. Everyone in "who" is { id } for a saved player, { name } for anybody else, or { bot: true }.
function crowd() {
  const all = db.set.crowd;
  all.who = (all.who ?? (me() ? [{ id: me().id }] : [])).filter(w => !w.id || playerOf(w.id));
  return all;
}
const crowdNames = who => who.map((w, i) => {
  const before = who.slice(0, i).filter(x => x.bot).length;
  return w.bot ? before ? `Computer ${before + 1}` : 'Computer' : w.name ?? playerOf(w.id).name;
});

// The box to type in comes after the names, so each one appears right above it and nothing jumps about between them
VIEWS.crowd = ({ game }) => `<header class="bar">${backButton()}<span></span><span></span></header>
  <header class="head crowd"><h1>${GAMES[game].name}</h1><p>${CROWDS[game].line}</p></header>
  <section><h2>Who’s playing?</h2>
    <div id="crowd">${crowdList()}</div>
    <div class="inline"${crowd().who.length < CROWD ? '' : ' hidden'}><input id="guestname" maxlength="20" placeholder="Type a name" aria-label="Type a name" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="enter"><button class="btn" data-do="guest">Add</button></div>
    <div id="spare">${crowdSpare()}</div></section>
  <section><h2>How it works</h2><ol class="how">${CROWDS[game].how.map(line => `<li>${line}</li>`).join('')}</ol></section>
  <div class="dock"><button class="btn main wide" data-do="startcrowd">Game on</button></div>`;

const crowdList = () => {
  const { who } = crowd();
  return `<ol class="crowd">${crowdNames(who).map((name, i) => `<li><i>${i + 1}</i><b>${esc(name)}</b><button class="bare" data-do="guestout ${i}" aria-label="Take ${esc(name)} out">${icon('cross')}</button></li>`).join('')}</ol>`;
};
function crowdSpare() {
  const all = crowd(), { who } = all, spare = db.players.filter(p => !who.some(w => w.id === p.id)), add = (act, name) => `<button class="btn" data-do="${act}">${icon('plus')}${esc(name)}</button>`;
  return `${who.length < CROWD ? `<div class="adds">${spare.map(p => add(`guestsaved ${p.id}`, p.name)).join('')}${add('guestbot', 'Computer')}</div>` : `<p class="soft gap">That’s as many as can play${view.game === 'killer' ? ', because there are 20 numbers on the board' : ''}.</p>`}
    ${who.length > 2 ? '<div class="acts"><button class="text" data-do="shuffle">Mix up the order</button><button class="text" data-do="guestclear">Clear the list</button></div>' : ''}
    <p class="soft gap">Names you type here are kept for the next game of Killer or Cricket, but don’t get added to Players.</p>
    ${CROWDS[view.game].house(all)}`;
}
// Only what's changed gets redrawn, so the keyboard stays up for the next name, and the box stays where it is on the screen
function drawCrowd() {
  const box = $('#guestname'), was = box.getBoundingClientRect().top;
  save('core');
  $('#crowd').innerHTML = crowdList(); $('#spare').innerHTML = crowdSpare();
  box.parentElement.hidden = crowd().who.length >= CROWD;
  if (document.activeElement === box) $('#view').scrollTop += box.getBoundingClientRect().top - was;
}

function crowdMatch(game) {
  const all = crowd(), names = crowdNames(all.who), bots = me() ? Math.round(Math.min(110, Math.max(15, formNow(me())))) : 45;
  return { id: newId('m'), at: Date.now(), game, opt: CROWDS[game].opt(all), log: [],
    who: all.who.map((w, i) => ({ ...w.bot ? { bot: bots } : w.id ? { id: w.id } : { guest: true }, name: names[i] })) };
}
// The same people, with somebody else going first
function crowdAgain(game) {
  const { who } = crowd();
  if (who.length < 2) { swap('crowd', { game }); return; }   // they've changed the list since
  who.push(who.shift()); save('core');
  begin(crowdMatch(game), true);
}
// Goes back into a match that's only just finished. One wrong tap can knock out the last player.
function unfinish(done) {
  const match = tidyMatch(packMatch(done));   // a copy, because the sums for the finished one are remembered
  db.matches = db.matches.filter(m => m.id !== match.id); save('matches');
  undo(match);
  begin(match, true);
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

// Only the hits get tapped, so this puts the rest of the visit in as misses
const nextKey = (match, s) => key('nextup', `<span>Next: ${esc(match.who[nextUp(match, s)].name)}</span>`, 'hot');

// Puts up a message when something big has just happened, because it changes what's on the screen
function shout(match, before, s) {
  if (s.over) return;
  const name = p => match.who[p].name;
  if (match.game === 'killer') { const out = s.gone.slice(before.gone.length).map(name); if (out.length) toast(`${out.join(' and ')} ${out.length > 1 ? 'are' : 'is'} out`); }
  if (match.game === 'innings' && s.batter > before.batter) toast(`${name(before.batter)} is all out for ${s.runs[before.batter]}. ${name(s.batter)} to bat`, 5000);
}

/* ---------- buttons ---------- */

const CROWD_DO = {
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
  house(what, v) { const all = crowd(); all[what] = what === 'bowl' ? v : Math.min(20, Math.max(1, all[what] + +v)); drawCrowd(); },
  startcrowd() {
    if (crowd().who.length < 2) { toast(`${GAMES[view.game].name} needs at least two of you`); $('#guestname').focus(); return; }
    if (nothingOn(CROWD_DO.startcrowd)) begin(crowdMatch(view.game), true);
  },
  crowd() { swap('crowd', { game: view.match.game }); },   // from the end of a match
  nextup() { const match = db.live.match, s = play(match); if (!bot && !s.over && online.mayScore(match, s.turn)) commit(Array(s.inHand).fill('M')); },
};
document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-do=guest]')) e.preventDefault(); });   // or pressing Add puts the keyboard away
