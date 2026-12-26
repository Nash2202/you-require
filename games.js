'use strict';
// The rules of every game.
//
// A match is its settings plus a list of visits, in the order they were thrown:
//   { id, at, game, opt: { settings }, who: [{ id, name } or { bot: average, name }], log: [visit, ...] }
// A visit is a list of darts, ['T20', 'S5', 'M'], or a total typed in one go, { got: 60, used: 3, tries: 0 },
// where "tries" is how many of the darts were thrown at a double to finish.
//
// Nothing else is stored. Whose turn it is, the scores and the averages are all worked out by replaying the list,
// so undo is just taking the last dart off it.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./bot.js'));

const GAMES = {
  x01: { name: '501', about: '' },
  innings: { name: 'Cricket', about: 'You bat once each while the other one bowls. The batter scores as many as they can. The bowler goes for the bull: one wicket for the outer, two for the bull. If they hit a big single or a double, the batter gets those points. Most runs wins.' },
  cricket: { name: 'American cricket', about: 'Hit 20, 19, 18, 17, 16, 15 and the bull three times each to close them. Score points on any you’ve closed that somebody else hasn’t. Close the lot without being behind on points and you win.' },
  clock: { name: 'Round the clock', about: 'Hit 1 to 20 in order, then the bull. First one there wins.' },
  shanghai: { name: 'Shanghai', about: 'Everyone throws at 1, then 2, then 3 and so on, scoring only that number. A single, double and treble of it in one visit is a Shanghai and wins on the spot.' },
  halve: { name: 'Halve it', about: 'Start on 40. Each round has its own target. Hit it and add what you score. Miss with all three and your score is cut in half, rounded up.' },
  killer: { name: 'Killer', about: '' },
  high: { name: 'High score', about: 'No doubles, no bust. Score as many as you can and the highest total wins.' },
};

const HALVE = [15, 16, 'D', 17, 18, 'T', 19, 20, 'B'];
const CRICKET = { short: [20, 19, 18, 17, 16, 15, 25], long: [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 25] };

const isTotal = visit => typeof visit === 'object' && !Array.isArray(visit);
const sum = list => list.reduce((a, b) => a + b, 0);

/* ---------- 501 ---------- */

// Whether a dart was thrown at a double to win the leg. On 50 it only counts if it went for the bull, or it was the last dart.
const atDouble = (left, dart, inHand) => left <= 40 ? left > 0 && left % 2 === 0 : left === 50 && (bed(dart) === 25 || inHand === 1);

function playX01(match) {
  const { start = 501, starts, legs: need = 1, sets: needSets = 1, in: into = 'straight', out = 'double' } = match.opt;
  const n = match.who.length, from = p => starts?.[p] ?? start, least = lowest(out);
  const s = { legs: [], legsWon: Array(n).fill(0), setsWon: Array(n).fill(0), left: [], started: [], over: false, winner: null, turn: 0, inHand: 3, visit: [], set: 0, leg: 0 };
  let leg;
  const begin = () => {
    s.turn = (s.set + s.leg) % n;
    s.left = match.who.map((_, p) => from(p));
    s.started = match.who.map(() => into === 'straight');
    leg = { first: s.turn, set: s.set, visits: [], won: null };
    s.legs.push(leg);
  };
  begin();
  for (const entry of match.log) {
    if (s.over) break;
    const p = s.turn, before = s.left[p], v = { p, from: before, got: 0, used: 0, tries: 0, bust: false, out: false, darts: isTotal(entry) ? null : entry };
    if (isTotal(entry)) {
      v.used = entry.used; v.tries = entry.tries ?? 0; v.bust = !!entry.bust; v.got = v.bust ? 0 : entry.got;
      v.out = !v.bust && v.got === before;
      if (v.got) s.started[p] = true;
    } else {
      let left = before, open = s.started[p];
      for (const dart of entry) {
        const inHand = 3 - v.used++;
        if (!open) { if (isDouble(dart)) open = true; else continue; }
        if (out === 'double' && atDouble(left, dart, inHand)) v.tries++;
        const then = left - worth(dart);
        if (!then && endsOn[out](dart)) { left = 0; v.out = true; break; }
        if (then < least) { v.bust = true; break; }
        left = then;
      }
      if (!v.out && !v.bust && v.used < 3) { s.visit = entry; s.inHand = 3 - v.used; s.left[p] = left; s.live = { ...v, got: before - left }; s.open = open; return s; }   // still throwing
      v.got = v.bust ? 0 : before - left;
      if (!v.bust) s.started[p] = open;
      if (v.bust) v.used = 3;   // a bust uses up the whole visit
    }
    s.left[p] = v.to = before - v.got;
    leg.visits.push(v);
    if (!v.out) { s.turn = (p + 1) % n; continue; }
    leg.won = p;
    s.leg++;
    if (++s.legsWon[p] >= need) {
      s.setsWon[p]++; s.set++; s.leg = 0;
      if (s.setsWon[p] >= needSets) { s.over = true; s.winner = p; break; }
      s.legsWon = Array(n).fill(0);
    }
    begin();
  }
  return s;
}

// How many darts could have been thrown at a double in a visit typed in as a total, so the app only asks when it can't tell.
// Returns every possible answer, such as [0, 1].
function possibleTries(left, got, used, { out = false, bust = false } = {}) {
  const found = new Set();
  const aims = r => r <= 40 ? r % 2 === 0 ? [1] : [0] : r === 50 ? [0, 1] : [0];
  const walk = (r, gone, tries) => {
    if (found.size === 4) return;
    if (gone === used) { if (bust || (out ? r === 0 : r === left - got)) found.add(tries); return; }
    if (bust && gone) found.add(tries);
    const final = gone === used - 1;
    for (const score of [0, ...SCORES]) {
      const then = r - score;
      if (then < 0 || !bust && !out && then < left - got) continue;
      if (out && then === 0 !== final) continue;
      if (final && !bust && then !== (out ? 0 : left - got)) continue;
      if (then === 1 || !out && then === 0) continue;
      if (out && final && !LAST.double.has(r)) continue;
      for (const t of out && final ? [1] : aims(r)) walk(then, gone + 1, tries + t);
    }
  };
  walk(left, 0, 0);
  return [...found].sort();
}
// How many darts it could have taken to finish from here
const possibleDarts = left => [1, 2, 3].filter(darts => canFinish(left, darts));
const possibleScore = got => got >= 0 && got <= 180 && ![179, 178, 176, 175, 173, 172, 169, 166, 163].includes(got);

/* ---------- the other games: one dart at a time ---------- */

// Deals the darts out in threes, calling hit() for each, until somebody wins. If hit() gives back true, that's the visit over early.
function playDarts(match, s, hit, next = p => (p + 1) % match.who.length, visitOver = () => {}) {
  Object.assign(s, { over: false, winner: null, turn: 0, inHand: 3, visit: [], round: 0, thrown: match.who.map(() => 0), visits: [] });
  for (const entry of match.log) {
    if (s.over) break;
    const p = s.turn, darts = isTotal(entry) ? [entry] : entry;
    let early = false;
    s.visit = [];
    for (const dart of darts) { s.visit.push(dart); s.thrown[p] += isTotal(entry) ? 3 : 1; early = hit(p, dart, s) === true; if (s.over || early) break; }
    const done = s.over || early || isTotal(entry) || darts.length >= 3;
    if (!done) { s.inHand = 3 - darts.length; return s; }
    visitOver(p, s.visit, s);
    s.visits.push({ p, darts: s.visit });
    if (s.over) break;
    s.visit = [];
    const then = next(p, s);
    if (then <= p) s.round++;
    s.turn = then;
    if (s.end?.(s)) break;
  }
  return s;
}
// The best of a list of scores. Nobody wins a draw.
function leader(scores, low) {
  const best = low ? Math.min(...scores) : Math.max(...scores), who = scores.flatMap((v, p) => v === best ? [p] : []);
  return who.length === 1 ? who[0] : null;
}

// Cricket the way it's played in pubs. Everybody bats in turn, while all the others bowl. The batter scores what they can. For a
// bowler, the outer bull takes a wicket and the bull takes two. Once they've all gone the next one's in, and the most runs wins,
// so whoever's last to bat only has to pass the best so far. Either everyone bowls between the batter's goes, or one of them does.
// A bowler who lands outside the treble ring gives the batter what they hit. Matches from before that was the rule don't have
// opt.wides, and nothing a bowler hit in those gave anything away.
const isWide = dart => bed(dart) > 0 && bed(dart) < 25 && dart[0] !== 'T';   // a bowler's single is always a big one. A small one goes down as a miss
function playInnings(match) {
  const { wickets = 11, bowl = 'all', wides } = match.opt, n = match.who.length, each = () => match.who.map(() => 0);
  // "faced" is darts thrown while batting, "gave" is runs a bowler gave away, and "extras" is how many of a batter's came from that
  const s = { wickets, batter: 0, bowler: 1, best: 0, runs: each(), lost: each(), taken: each(), faced: each(), gave: each(), extras: each() };
  let goes = 0;   // how many the bowlers have had at this batter
  const bowling = () => (s.batter + 1 + goes % (n - 1)) % n;
  const score = (b, runs) => { s.runs[b] += runs; if (b === n - 1 && s.runs[b] > s.best) { s.over = true; s.winner = b; } };
  s.end = () => { if (s.batter < n) return false; s.batter = n - 1; s.over = true; s.winner = leader(s.runs); return true; };
  return playDarts(match, s, (p, dart) => {
    const b = s.batter;
    if (p === b) { score(b, isTotal(dart) ? dart.got : worth(dart)); s.faced[b] += isTotal(dart) ? 3 : 1; return false; }
    if (wides && isWide(dart)) { score(b, worth(dart)); s.extras[b] += worth(dart); s.gave[p] += worth(dart); return false; }
    const took = Math.min(s.wickets - s.lost[b], dart === 'D25' ? 2 : dart === 'S25' ? 1 : 0);
    s.lost[b] += took; s.taken[p] += took;
    return s.lost[b] === s.wickets;
  }, p => {
    if (s.lost[s.batter] === s.wickets) { s.best = Math.max(s.best, s.runs[s.batter]); s.batter++; goes = 0; s.bowler = bowling(); return s.batter % n; }
    if (p === s.batter) return s.bowler;
    goes++; s.bowler = bowling();
    return bowl === 'all' && goes % (n - 1) ? s.bowler : s.batter;
  });
}
// What the winner won by. The last to bat has wickets to spare, and anybody else has more runs.
function winBy({ runs, lost, wickets, winner }) {
  return winner === runs.length - 1 ? [wickets - lost[winner], 'wicket'] : [runs[winner] - Math.max(...runs.filter((_, p) => p !== winner)), 'run'];
}

// The American one, with 15 to 20 and the bull. It isn't on the Play screen any more, but matches of it that were saved still open.
function playCricket(match) {
  const { style = 'standard', numbers = 'short' } = match.opt, list = CRICKET[numbers], n = match.who.length;
  const s = { list, marks: match.who.map(() => Object.fromEntries(list.map(x => [x, 0]))), points: Array(n).fill(0), hits: Array(n).fill(0) };
  const closed = (p, x) => s.marks[p][x] >= 3;
  return playDarts(match, s, (p, dart) => {
    const x = bed(dart);
    if (!list.includes(x)) return;
    const count = TIMES[dart[0]], use = Math.min(count, 3 - s.marks[p][x]), over = count - use;
    s.marks[p][x] += use;
    const open = match.who.map((_, q) => q).filter(q => q !== p && !closed(q, x));
    s.hits[p] += use + (open.length ? over : 0);
    if (over && style === 'standard' && open.length) s.points[p] += over * x;
    if (over && style === 'cutthroat') for (const q of open) s.points[q] += over * x;
    if (!list.every(y => closed(p, y))) return;
    const ahead = style === 'quick' || match.who.every((_, q) => q === p || (style === 'standard' ? s.points[p] >= s.points[q] : s.points[p] <= s.points[q]));
    if (ahead) { s.over = true; s.winner = p; }
  });
}

function playClock(match) {
  const { part = 'any' } = match.opt;
  const s = { at: match.who.map(() => 1), part };
  return playDarts(match, s, (p, dart) => {
    const want = s.at[p] === 21 ? 25 : s.at[p];
    const right = part === 'any' ? dart !== 'M' : want === 25 ? dart === 'D25' : dart[0] === (part === 'double' ? 'D' : 'T');
    if (bed(dart) !== want || !right) return;
    if (++s.at[p] > 21) { s.over = true; s.winner = p; }
  });
}
// The dart that counts as a hit in round the clock
const clockDart = (at, part) => at >= 21 ? part === 'any' ? 'S25' : 'D25' : { any: 'S', double: 'D', treble: 'T' }[part] + at;

function playShanghai(match) {
  const { rounds = 7 } = match.opt;
  const s = { points: match.who.map(() => 0), rounds, table: match.who.map(() => []) };
  s.end = () => { if (s.round < rounds) return false; s.over = true; s.winner = leader(s.points); return true; };
  return playDarts(match, s, (p, dart) => {
    const want = s.round + 1;
    if (bed(dart) !== want) return;
    s.points[p] += worth(dart);
    s.table[p][s.round] = (s.table[p][s.round] ?? 0) + worth(dart);
    if (new Set(s.visit.filter(d => bed(d) === want).map(d => d[0])).size === 3) { s.over = true; s.winner = p; s.shanghai = true; }
  }, undefined, p => { s.table[p][s.round] ??= 0; });
}

const halveHit = (want, dart) => dart !== 'M' && (want === 'D' ? isDouble(dart) : want === 'T' ? dart[0] === 'T' : bed(dart) === (want === 'B' ? 25 : want));
function playHalve(match) {
  const s = { points: match.who.map(() => 40), rounds: HALVE.length, targets: HALVE, table: match.who.map(() => []) };
  s.end = () => { if (s.round < HALVE.length) return false; s.over = true; s.winner = leader(s.points); return true; };
  return playDarts(match, s, (p, dart) => { if (halveHit(HALVE[s.round], dart)) s.points[p] += worth(dart); }, undefined, (p, visit) => {
    if (!visit.some(dart => halveHit(HALVE[s.round], dart))) s.points[p] = Math.ceil(s.points[p] / 2);
    s.table[p][s.round] = s.points[p];
  });
}

// Everybody throws for a number first, so until they've all got one that's as far as it goes. A killer's double takes a life
// and their treble takes two. Matches saved before that was the rule don't have opt.trebles. In those only doubles counted, and
// a killer who hit their own lost a life.
function playKiller(match) {
  const { lives = 7, numbers, trebles } = match.opt, n = match.who.length, each = v => match.who.map(() => v);
  const s = { numbers, most: lives, lives: each(lives), killer: each(false), taken: each(0), gone: [] };   // "gone" is who's out, in order
  if (numbers.length < n) return { ...s, choosing: true, turn: numbers.length, over: false, winner: null, inHand: 3, visit: [], thrown: each(0), visits: [] };
  const next = p => { do p = (p + 1) % n; while (!s.lives[p]); return p; };
  return playDarts(match, s, (p, dart) => {
    const q = numbers.indexOf(bed(dart)), takes = isDouble(dart) ? 1 : trebles && dart[0] === 'T' ? 2 : 0;
    if (q < 0 || !takes) return;
    if (q === p && (trebles || !s.killer[p])) { if (isDouble(dart)) s.killer[p] = true; return; }
    if (!s.killer[p] || !s.lives[q]) return;
    const took = Math.min(takes, s.lives[q]);
    s.lives[q] -= took; if (q !== p) s.taken[p] += took;
    if (s.lives[q]) return;
    s.gone.push(q);
    if (s.gone.length >= n - 1) { s.over = true; s.winner = s.lives.findIndex(Boolean); }
  }, next);
}
// The computer players get whatever's left, as soon as it's their go to choose
function dealNumbers(match, all, random = Math.random) {
  const { numbers } = match.opt;
  while (numbers.length < match.who.length && (all || 'bot' in match.who[numbers.length])) {
    const free = ORDER.filter(n => !numbers.includes(n));
    numbers.push(free[Math.floor(random() * free.length)]);
  }
}

function playHigh(match) {
  const { rounds = 7 } = match.opt;
  const s = { points: match.who.map(() => 0), rounds, best: match.who.map(() => 0) };
  s.end = () => { if (s.round < rounds) return false; s.over = true; s.winner = leader(s.points); return true; };
  return playDarts(match, s, (p, dart) => { s.points[p] += isTotal(dart) ? dart.got : worth(dart); }, undefined,
    (p, visit) => { s.best[p] = Math.max(s.best[p], sum(visit.map(d => isTotal(d) ? d.got : worth(d)))); });
}

const PLAY = { x01: playX01, innings: playInnings, cricket: playCricket, clock: playClock, shanghai: playShanghai, halve: playHalve, killer: playKiller, high: playHigh };
const play = match => PLAY[match.game]({ ...match, log: match.log.map(visit => Array.isArray(visit) ? [...visit] : visit) });

/* ---------- adding to a match, and taking back ---------- */

const addTotal = (match, entry) => { match.log.push(entry); };
function addDart(match, dart) {
  const { visit, over } = play(match);
  if (over) return;
  if (visit.length) match.log.at(-1).push(dart); else match.log.push([dart]);
}
// In Killer, and for the bowlers in Cricket, you only tap what you hit. The misses go in together when it's passed on to the next
// player, so they come out together too.
const hitsOnly = (match, s) => match.game === 'killer' || match.game === 'innings' && s.turn !== s.batter;

// Takes back the last thing a person entered, along with anything the computer has thrown since. If only the computer has thrown
// there's nothing to take back, or you could keep making it try again. In Killer, before the first throw, it takes back the last
// number somebody chose.
function undo(match) {
  const before = match.log.map(visit => Array.isArray(visit) ? [...visit] : visit);
  while (match.log.length) {
    const last = match.log.at(-1), s = play({ ...match, log: match.log.slice(0, -1) }), isBot = 'bot' in match.who[s.turn];
    if (isBot || isTotal(last)) match.log.pop();
    else {
      if (hitsOnly(match, s) && last.at(-1) === 'M') while (last.at(-1) === 'M') last.pop(); else last.pop();
      if (!last.length) match.log.pop();
    }
    if (!isBot) return true;
  }
  const mine = match.game === 'killer' ? match.opt.numbers.findLastIndex((_, p) => !('bot' in match.who[p])) : -1;
  if (mine >= 0) { match.opt.numbers.length = mine; return true; }
  match.log = before;
  return false;
}
// Who throws after this one
function nextUp(match, s) {
  const log = s.visit.length ? match.log.slice(0, -1) : match.log;
  return play({ ...match, log: [...log, [...s.visit, ...Array(s.inHand).fill('M')]] }).turn;
}
// Whose visit the last one in the list was
function whoThrew(match) {
  const before = { ...match, log: match.log.slice(0, -1) };
  return play(before).turn;
}

/* ---------- what the computer aims at ---------- */

function botAim(match, s, random = Math.random) {
  const p = s.turn, sigma = sigmaFor(match.who[p].bot);
  switch (match.game) {
    case 'x01': return aimAtScore({ left: s.left[p], darts: s.inHand, started: s.started[p] || s.open && s.visit.length > 0, rule: match.opt.out, sigma, last: s.visit.at(-1) }, random);
    case 'high': return 'T20';
    case 'innings': return p === s.batter ? 'T20' : 'D25';
    case 'clock': { const want = clockDart(s.at[p], s.part); return want === 'S25' ? 'D25' : want; }
    case 'shanghai': {
      const n = s.round + 1, had = s.visit.filter(d => bed(d) === n).map(d => d[0]);
      return had.includes('T') ? (had.includes('D') ? 'S' : 'D') + n : 'T' + n;
    }
    case 'halve': {
      const want = HALVE[s.round], safe = s.visit.some(d => halveHit(want, d));
      if (want === 'D') return 'D16';
      if (want === 'T') return 'T20';
      if (want === 'B') return 'D25';
      return !safe && s.inHand === 1 ? 'S' + want : 'T' + want;   // last dart and nothing yet: go for the big part
    }
    case 'killer': {
      if (!s.killer[p]) return 'D' + s.numbers[p];
      const others = s.lives.map((l, q) => [q, l]).filter(([q, l]) => q !== p && l).sort((a, b) => s.killer[b[0]] - s.killer[a[0]] || a[1] - b[1]);
      const [q, left] = others[0];
      return (match.opt.trebles && left > 1 ? 'T' : 'D') + s.numbers[q];   // two lives beat one, even though it's a smaller target
    }
    case 'cricket': {
      const { list, marks, points } = s, rivals = match.who.map((_, q) => q).filter(q => q !== p);
      const mine = list.filter(x => marks[p][x] < 3), at = x => x === 25 ? 'D25' : 'T' + x;
      const style = match.opt.style ?? 'standard';
      const behind = style === 'standard' ? points[p] < Math.max(...rivals.map(q => points[q])) : style === 'cutthroat' && points[p] > Math.min(...rivals.map(q => points[q]));
      const pays = list.filter(x => marks[p][x] >= 3 && rivals.some(q => marks[q][x] < 3));
      if (pays.length && behind && (!mine.length || random() < .75)) return at(pays[0]);
      return at(mine[0] ?? pays[0] ?? 20);
    }
  }
}
function botDart(match, s, random = Math.random) {
  const thrown = throwDart(botAim(match, s, random), sigmaFor(match.who[s.turn].bot), random);
  if (match.opt.wides && s.turn !== s.batter && isWide(thrown.dart) && Math.hypot(...thrown.at) < RING.treble[0]) thrown.dart = 'M';   // a small single
  return thrown;
}

if (typeof module === 'object') module.exports = { GAMES, HALVE, CRICKET, atDouble, play, addTotal, addDart, undo, botAim, botDart, possibleTries, possibleDarts, possibleScore, isWide, hitsOnly, nextUp, winBy, dealNumbers, clockDart, halveHit, isTotal, sum, leader };
