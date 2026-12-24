'use strict';
// Averages and everything else on a profile, worked out from the matches themselves.
// Deleting a match, or undoing a visit, therefore puts every figure right without anything else to update.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./bot.js'), require('./games.js'));

const blank = () => ({
  matches: 0, wins: 0, losses: 0, legs: 0, legsWon: 0, first: 0, firstWon: 0,   // "first" is legs where you threw first
  points: 0, darts: 0, points9: 0, darts9: 0,
  tries: 0, outs: 0, highOut: 0, tonOuts: 0,                                   // finishes, from double-out games only
  quickest: 0, bestLeg: 0, long: 0, longDarts: 0,                              // fewest darts to win a leg of anything, and of 501
  top: 0, visits: 0, from60: 0, from100: 0, from140: 0, max: 0, bands: [0, 0, 0, 0, 0, 0, 0],
  doubles: {}, treble: [0, 0], bestAverage: 0,
});

// Visits are counted the way televised darts does it: a 140 is a 140+, not a 100+ as well
const BANDS = [[0, 'Under 40'], [40, '40 to 59'], [60, '60 to 79'], [80, '80 to 99'], [100, '100 to 139'], [140, '140 to 179'], [180, '180']];

// One player's figures from one game of 501, 301 and so on
function readX01(match, p) {
  const s = play(match), t = blank(), rule = match.opt.out ?? 'double', start = match.opt.starts?.[p] ?? match.opt.start;
  for (const leg of s.legs) {
    const mine = leg.visits.filter(v => v.p === p);
    if (s.live && leg === s.legs.at(-1) && s.live.p === p) mine.push(s.live);
    if (!mine.length) continue;
    if (leg.won !== null) { t.legs++; if (leg.first === p) t.first++; }
    let darts = 0;
    mine.forEach((v, i) => {
      t.points += v.got; t.darts += v.used; darts += v.used;
      if (i < 3 && start >= 501) { t.points9 += v.got; t.darts9 += v.used; }
      t.tries += v.tries; t.visits++;
      t.top = Math.max(t.top, v.got);
      t.bands[BANDS.findLastIndex(([from]) => v.got >= from)]++;
      if (v.got >= 60) t.from60++;
      if (v.got === 180) t.max++; else if (v.got >= 140) t.from140++; else if (v.got >= 100) t.from100++;
      if (v.out && rule === 'double') { t.outs++; t.highOut = Math.max(t.highOut, v.from); if (v.from >= 100) t.tonOuts++; }
      if (v.darts) readDarts(t, v, rule);
      else if (v.out && v.from <= 40 && v.from % 2 === 0 && v.used === 1) count(t.doubles, 'D' + v.from / 2, 1, 1);
    });
    if (leg.won === p) {
      t.legsWon++;
      if (leg.first === p) t.firstWon++;
      t.quickest = Math.min(t.quickest || Infinity, darts);
      if (start === 501) { t.long++; t.longDarts += darts; t.bestLeg = Math.min(t.bestLeg || Infinity, darts); }
    }
  }
  return t;
}
const count = (into, key, hit, of) => { const row = into[key] ??= [0, 0]; row[0] += hit; row[1] += of; };

// Darts entered one at a time say more: which doubles you hit, and how often treble 20 goes in
function readDarts(t, v, rule) {
  let left = v.from;
  v.darts.slice(0, v.used).forEach((dart, i) => {
    if (left > 180) { t.treble[1]++; if (dart === 'T20') t.treble[0]++; }
    if (rule === 'double' && atDouble(left, dart, 3 - i)) { const want = left === 50 ? 'D25' : 'D' + left / 2; count(t.doubles, want, dart === want ? 1 : 0, 1); }
    left -= worth(dart);
  });
}

const cache = new WeakMap();
function tally(match, id) {
  const p = match.who.findIndex(w => w.id === id);
  if (p < 0) return null;
  let kept = cache.get(match);
  if (!kept) cache.set(match, kept = {});
  if (kept[id]) return kept[id];
  const t = match.game === 'x01' ? readX01(match, p) : blank();
  t.matches = 1;
  if (match.who.length > 1 && !match.stopped) { const { winner } = play(match); if (winner === p) t.wins = 1; else if (winner !== null) t.losses = 1; }
  if (match.game === 'x01' && t.darts) t.bestAverage = t.points / t.darts * 3;
  return kept[id] = t;
}

const MOST = ['highOut', 'top', 'bestAverage'];
function add(list) {
  const all = blank();
  for (const t of list) for (const key in t) {
    if (key === 'bestLeg' || key === 'quickest') all[key] = t[key] && all[key] ? Math.min(t[key], all[key]) : t[key] || all[key];
    else if (key === 'doubles') for (const d in t.doubles) count(all.doubles, d, ...t.doubles[d]);
    else if (Array.isArray(t[key])) t[key].forEach((v, i) => all[key][i] += v);
    else all[key] = MOST.includes(key) ? Math.max(all[key], t[key]) : all[key] + t[key];
  }
  return all;
}
const per3 = (points, darts) => darts ? points / darts * 3 : 0;
const average = t => per3(t.points, t.darts);
const average9 = t => per3(t.points9, t.darts9);
const checkout = t => t.tries ? t.outs / t.tries : 0;

// Every match a player has been in, oldest first. With "last", only the most recent few.
function played(matches, id, game, last) {
  const list = matches.filter(m => m.who.some(w => w.id === id) && (!game || m.game === game)).sort((a, b) => a.at - b.at);
  return last ? list.slice(-last) : list;
}
const figures = (matches, id, game, last) => add(played(matches, id, game, last).map(m => tally(m, id)));

const FORM = 10;   // how many matches count towards an average, unless the player picks another number

// The average the computer copies: your recent matches, topped up with your own estimate until there are 90 darts to go on
function formOf(matches, player, last = FORM) {
  const t = figures(matches, player.id, 'x01', last), missing = Math.max(0, 90 - t.darts);
  return per3(t.points + (player.guess ?? 40) / 3 * missing, t.darts + missing);
}

// One dot per match for the chart, with the average of the matches up to and including it. Only the latest "most" are worked out
function averagesOver(matches, id, last = FORM, most = 60) {
  const list = played(matches, id, 'x01').filter(m => tally(m, id).darts), from = Math.max(0, list.length - most);
  return list.slice(from).map((m, j) => {
    const i = from + j, few = last ? list.slice(Math.max(0, i - last + 1), i + 1) : list.slice(0, i + 1);
    return { match: m, at: m.at, average: average(tally(m, id)), form: average(add(few.map(x => tally(x, id)))) };
  });
}

function headToHead(matches, id) {
  const rows = {};
  for (const m of played(matches, id)) {
    if (m.who.length !== 2 || m.stopped) continue;
    const other = m.who.find(w => w.id !== id), key = other.id ?? 'bot', { winner } = play(m);
    const row = rows[key] ??= { id: other.id, name: other.id ? other.name : 'The computer', won: 0, lost: 0 };
    if (winner !== null) row[m.who[winner].id === id ? 'won' : 'lost']++;
  }
  return Object.values(rows).sort((a, b) => b.won + b.lost - a.won - a.lost);
}

// Cricket is measured in marks per visit instead of an average
function marksPerVisit(matches, id) {
  let marks = 0, darts = 0;
  for (const m of played(matches, id, 'cricket')) { const p = m.who.findIndex(w => w.id === id), s = play(m); marks += s.hits[p]; darts += s.thrown[p]; }
  return darts ? marks / darts * 3 : 0;
}

if (typeof module === 'object') module.exports = { BANDS, FORM, tally, add, average, average9, checkout, played, figures, formOf, averagesOver, headToHead, marksPerVisit };
