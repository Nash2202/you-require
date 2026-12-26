'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const g = require('../games.js');

const people = n => [...Array(n)].map((_, i) => ({ id: 'p' + i, name: 'P' + i }));
const x01 = (log, opt = {}, n = 2) => ({ game: 'x01', opt: { start: 501, legs: 1, sets: 1, in: 'straight', out: 'double', ...opt }, who: people(n), log });
const T = (got, used = 3, tries = 0) => ({ got, used, tries });

test('501: scoring, turns and finishing', () => {
  let s = g.play(x01([T(60), T(100), ['T20', 'S5', 'M']]));
  assert.deepEqual(s.left, [376, 401]); assert.equal(s.turn, 1);
  s = g.play(x01([['T20', 'D20']], { start: 100 }, 1));
  assert.ok(s.over); assert.equal(s.winner, 0); assert.equal(s.legs[0].visits[0].used, 2); assert.equal(s.legs[0].visits[0].tries, 1);
});
test('501: every kind of bust puts you back where you started and costs the visit', () => {
  for (const darts of [['T20'], ['S20', 'S19'], ['S20', 'S20']]) {   // too many, leaving 1, and nothing left but not on a double
    const s = g.play(x01([darts, T(20)], { start: 40 })), [v] = s.legs[0].visits;
    assert.ok(v.bust, String(darts)); assert.equal(v.used, 3); assert.equal(v.got, 0); assert.equal(s.left[0], 40); assert.equal(s.left[1], 20); assert.equal(s.turn, 0);
  }
});
test('501: a visit part way through', () => {
  const s = g.play(x01([['T20', 'S20']]));
  assert.equal(s.turn, 0); assert.equal(s.inHand, 1); assert.equal(s.left[0], 421); assert.deepEqual(s.visit, ['T20', 'S20']);
});
test('501: double in', () => {
  let s = g.play(x01([['T20', 'S20', 'S5'], T(0), ['S20', 'D10', 'S5']], { in: 'double' }));
  assert.equal(s.left[0], 501 - 25); assert.equal(s.legs[0].visits[0].used, 3);
  s = g.play(x01([['T20', 'T20']], { in: 'double' })); assert.equal(s.left[0], 501);
});
test('501: other ways to finish', () => {
  assert.ok(g.play(x01([['S20', 'S20']], { start: 40, out: 'straight' })).over);
  assert.ok(g.play(x01([['T20']], { start: 60, out: 'master' })).over);
  assert.ok(!g.play(x01([['S20', 'S20', 'S20']], { start: 60, out: 'master' })).over);
  assert.equal(g.play(x01([['S19']], { start: 20, out: 'straight' })).left[0], 1);
});
test('501: legs, sets and who starts', () => {
  const win = T(40, 1, 1);
  let s = g.play(x01([win], { start: 40, legs: 2 })); assert.deepEqual(s.legsWon, [1, 0]); assert.equal(s.turn, 1);
  s = g.play(x01([win, win], { start: 40, legs: 2 })); assert.deepEqual(s.legsWon, [1, 1]); assert.equal(s.turn, 0);
  s = g.play(x01([win, T(0), win], { start: 40, legs: 2 })); assert.ok(s.over); assert.equal(s.winner, 0);
  s = g.play(x01([win, T(0), win], { start: 40, legs: 2, sets: 2 })); assert.deepEqual(s.setsWon, [1, 0]); assert.deepEqual(s.legsWon, [0, 0]); assert.equal(s.turn, 1, 'the other player starts the next set');
});
test('501: head starts', () => assert.deepEqual(g.play(x01([T(60), T(60)], { starts: [501, 301] })).left, [441, 241]));
test('darts at a double: only the possible answers are offered', () => {
  assert.deepEqual(g.possibleTries(40, 40, 2, { out: true }), [2]); assert.deepEqual(g.possibleTries(60, 60, 3, { out: true }), [1, 2]);
  assert.deepEqual(g.possibleTries(121, 121, 3, { out: true }), [1]); assert.deepEqual(g.possibleTries(501, 60, 3), [0]);
  assert.deepEqual(g.possibleTries(100, 20, 3), [0]); assert.deepEqual(g.possibleTries(40, 0, 3), [3]);
  assert.deepEqual(g.possibleTries(121, 0, 3, { bust: true }), [0, 1]);
});
test('possible scores', () => {
  assert.deepEqual([...Array(181).keys()].filter(n => !g.possibleScore(n)), [163, 166, 169, 172, 173, 175, 176, 178, 179]);
});
test('undo takes back one dart, or one typed visit, and anything the computer did after it', () => {
  const m = x01([['T20', 'S5', 'S1'], T(45)]);
  g.undo(m); assert.equal(m.log.length, 1); g.undo(m); assert.deepEqual(m.log, [['T20', 'S5']]);
  const bot = { ...x01([T(60), ['S20', 'S20', 'S20']]), who: [{ id: 'a', name: 'A' }, { bot: 40, name: 'B' }] };
  g.undo(bot); assert.deepEqual(bot.log, []); assert.equal(g.undo(bot), false);
  const first = { ...x01([['T20', 'S20', 'S20']]), who: [{ bot: 40, name: 'B' }, { id: 'a', name: 'A' }] };
  assert.equal(g.undo(first), false); assert.deepEqual(first.log, [['T20', 'S20', 'S20']], 'you can’t make the computer throw again');
});
const dart = (game, opt, log, n = 2) => g.play({ game, opt, who: people(n), log });
test('American cricket, for the matches that were saved', () => {
  let s = dart('cricket', { style: 'standard', numbers: 'short' }, [['T20', 'T20', 'S20'], ['S20', 'M', 'M'], ['S20']]);
  assert.equal(s.points[0], 100); assert.equal(s.marks[1][20], 1);
  s = dart('cricket', { style: 'standard', numbers: 'short' }, [['T20', 'M', 'M'], ['T20', 'M', 'M'], ['T20']]); assert.equal(s.points[0], 0, 'nothing scores once everyone has closed it');
  s = dart('cricket', { style: 'cutthroat', numbers: 'short' }, [['T20', 'T20', 'M']]); assert.deepEqual(s.points, [0, 60]);
  const all = [['T20', 'T19', 'T18'], ['M', 'M', 'M'], ['T17', 'T16', 'T15'], ['M', 'M', 'M'], ['D25', 'S25']];
  s = dart('cricket', { style: 'standard', numbers: 'short' }, all); assert.ok(s.over); assert.equal(s.winner, 0);
  s = dart('cricket', { style: 'standard', numbers: 'short' }, [['T20', 'T20', 'M'], ['T19', 'T18', 'T17'], ['M', 'M', 'M'], ['T16', 'T15', 'T20'], ['M', 'M', 'M'], ['D25', 'S25']]);
  assert.ok(!s.over, 'closing everything isn’t enough if you’re behind');
});
test('round the clock', () => {
  let s = dart('clock', { part: 'any' }, [['S1', 'D2', 'S5'], ['M', 'M', 'M'], ['T3']]); assert.equal(s.at[0], 4);
  s = dart('clock', { part: 'double' }, [['S1', 'D1', 'D2']]); assert.equal(s.at[0], 3);
  const log = []; for (let i = 0; i < 20; i += 3) log.push([1, 2, 3].map(k => i + k <= 20 ? 'S' + (i + k) : 'S25'));
  s = dart('clock', { part: 'any' }, log, 1); assert.ok(s.over); assert.equal(s.thrown[0], 21);
});
test('shanghai', () => {
  let s = dart('shanghai', { rounds: 7 }, [['S1', 'D1', 'T1']]); assert.ok(s.over && s.shanghai); assert.equal(s.winner, 0);
  s = dart('shanghai', { rounds: 2 }, [['S1', 'S1', 'M'], ['T1', 'M', 'M'], ['S2', 'M', 'M'], ['M', 'M', 'M']]); assert.ok(s.over); assert.deepEqual(s.points, [4, 3]); assert.equal(s.winner, 0);
});
test('halve it', () => {
  const s = dart('halve', {}, [['S15', 'D15', 'S1'], ['M', 'M', 'M'], ['M', 'S1', 'S2'], ['S16', 'M', 'M'], ['D3', 'S20', 'M']]);
  assert.deepEqual(s.points, [Math.ceil((40 + 45) / 2) + 6, 36]);
});
const killer = (log, opt = {}, n = 3) => dart('killer', { lives: 7, trebles: true, numbers: [5, 9, 20, 1].slice(0, n), ...opt }, log, n);
test('killer: a double makes you one, then doubles take one life, trebles two and singles none', () => {
  let s = killer([['D9', 'T9', 'T5']]); assert.deepEqual(s.lives, [7, 7, 7], 'you can’t hurt anybody yet'); assert.ok(!s.killer[0], 'it has to be the double');
  s = killer([['D5', 'D9', 'T20']]); assert.deepEqual(s.killer, [true, false, false]); assert.deepEqual(s.lives, [7, 6, 5]); assert.equal(s.taken[0], 3); assert.equal(s.turn, 1);
  s = killer([['D5', 'S9', 'S20'], ['M', 'M', 'M'], ['M', 'M', 'M'], ['D5', 'T5', 'D1']]); assert.deepEqual(s.lives, [7, 7, 7], 'nor do singles, your own number, or one that isn’t anybody’s');
});
test('killer: when your lives have gone you’re out, and the last one left wins', () => {
  let s = killer([['D5', 'T9', 'M']], { lives: 1 }); assert.deepEqual(s.lives, [1, 0, 1]); assert.equal(s.taken[0], 1, 'a treble can’t take more than there are'); assert.equal(s.turn, 2, 'whoever’s out is skipped'); assert.equal(g.nextUp({ game: 'killer', opt: { lives: 1, trebles: true, numbers: [5, 9, 20] }, who: people(3), log: [['D5', 'T9', 'M']] }, s), 0);
  s = killer([['D5', 'T9', 'T9'], ['D20', 'D5', 'M'], ['T20', 'T1', 'M'], ['D1', 'D5']], { lives: 2 }, 4);   // the second one's out before they've thrown
  assert.deepEqual(s.lives, [1, 0, 2, 1]); assert.deepEqual(s.gone, [1]); assert.equal(s.taken[0], 3); assert.equal(s.turn, 0); assert.ok(!s.over);
  s = killer([['D5', 'T9', 'T20']], { lives: 2 }); assert.ok(s.over); assert.equal(s.winner, 0); assert.deepEqual(s.gone, [1, 2]);
});
test('killer: everybody gets a number of their own first', () => {
  const m = { game: 'killer', opt: { lives: 7, trebles: true, numbers: [] }, who: [...people(2), { bot: 40, name: 'B' }, { id: 'z', name: 'Z' }], log: [] };
  let s = g.play(m); assert.ok(s.choosing); assert.equal(s.turn, 0); g.dealNumbers(m); assert.equal(m.opt.numbers.length, 0, 'people pick their own');
  m.opt.numbers.push(20, 5); g.dealNumbers(m); s = g.play(m); assert.equal(m.opt.numbers.length, 3, 'and the computer gets what’s left'); assert.equal(s.turn, 3);
  g.undo(m); assert.deepEqual(m.opt.numbers, [20], 'undo goes back to the last person’s'); g.undo(m); assert.deepEqual(m.opt.numbers, []); assert.equal(g.undo(m), false);
  for (let i = 0; i < 200; i++) { const all = { ...m, who: people(20), opt: { ...m.opt, numbers: [] } }; g.dealNumbers(all, true); assert.deepEqual([...all.opt.numbers].sort((a, b) => a - b), [...Array(20)].map((_, n) => n + 1)); }
});
test('killer: undo takes back one hit, or all the misses that were put in together', () => {
  const m = { game: 'killer', opt: { lives: 7, trebles: true, numbers: [5, 9] }, who: people(2), log: [['D5', 'D9', 'M'], ['M', 'M', 'M'], ['T9']] };
  g.undo(m); assert.deepEqual(m.log, [['D5', 'D9', 'M'], ['M', 'M', 'M']]); g.undo(m); assert.deepEqual(m.log, [['D5', 'D9', 'M']]);
  g.undo(m); assert.deepEqual(m.log, [['D5', 'D9']]); g.undo(m); g.undo(m); assert.deepEqual(m.log, []); g.undo(m); assert.deepEqual(m.opt.numbers, [5], 'and then the numbers');
  const bot = { ...m, opt: { ...m.opt, numbers: [5, 9] }, who: [people(1)[0], { bot: 40, name: 'B' }], log: [['D5', 'M', 'M'], ['D9', 'D5', 'M']] };
  g.undo(bot); assert.deepEqual(bot.log, [['D5']], 'along with whatever the computer’s done since');
});
test('killer: twenty can play it, and one of them wins', () => {
  for (let i = 0; i < 12; i++) {
    const m = { game: 'killer', opt: { lives: 1 + i, trebles: true, numbers: [] }, who: [...Array(20)].map((_, p) => ({ bot: 30 + p * 3, name: 'B' + p })), log: [] };
    g.dealNumbers(m); let s = g.play(m), darts = 0;
    for (; !s.over; s = g.play(m)) { assert.ok(s.lives[s.turn], 'nobody throws once they’re out'); g.addDart(m, g.botDart(m, s).dart); assert.ok(++darts < 20000); }
    assert.equal(s.gone.length, 19); assert.ok(s.lives[s.winner]); assert.ok(!s.gone.includes(s.winner)); assert.equal(s.lives.reduce((a, b) => a + b) + s.taken.reduce((a, b) => a + b), 20 * (1 + i), 'every life’s accounted for');
  }
});
test('killer: a match saved under the old rules still comes out the way it did', () => {
  let s = dart('killer', { lives: 2, numbers: [7, 16] }, [['D16', 'D7', 'D16']]); assert.deepEqual(s.lives, [2, 1]); assert.deepEqual(s.killer, [true, false]);
  s = dart('killer', { lives: 2, numbers: [7, 16] }, [['D7', 'D16', 'D16']]); assert.ok(s.over); assert.equal(s.winner, 0);
  s = dart('killer', { lives: 1, numbers: [7, 16, 3] }, [['D7', 'D16', 'M']], 3); assert.equal(s.turn, 2, 'players who are out are skipped');
  s = dart('killer', { lives: 2, numbers: [7, 16] }, [['D7', 'D7', 'M']]); assert.deepEqual(s.lives, [1, 2], 'hitting your own used to cost you');
  s = dart('killer', { lives: 2, numbers: [7, 16] }, [['D7', 'T16', 'M']]); assert.deepEqual(s.lives, [2, 2], 'and trebles didn’t count');
});
const innings = (log, opt = {}, n = 3) => dart('innings', { wickets: 11, ...opt }, log, n), MISS = ['M', 'M', 'M'];
test('cricket: the batter scores, and the bowlers take one for the outer bull and two for the bull', () => {
  let s = innings([T(60), ['S25', 'D25', 'T20']]); assert.deepEqual(s.runs, [60, 0, 0]); assert.deepEqual(s.lost, [3, 0, 0]); assert.deepEqual(s.taken, [0, 3, 0]);
  s = innings([['S25', 'D25', 'T20']]); assert.equal(s.runs[0], 135); assert.equal(s.lost[0], 0, 'the bull’s only runs when you’re batting');
  const order = (opt, n) => innings(Array(9).fill(MISS), opt, n).visits.map(v => v.p);
  assert.deepEqual(order({}, 4), [0, 1, 2, 3, 0, 1, 2, 3, 0], 'everyone bowls between the batter’s goes'); assert.deepEqual(order({ bowl: 'one' }, 4), [0, 1, 0, 2, 0, 3, 0, 1, 0], 'or one of them does');
  assert.deepEqual(order({}, 2), order({ bowl: 'one' }, 2));
});
test('cricket: when the wickets have gone, the next one’s in', () => {
  const opt = { wickets: 3 }, gone = ['D25', 'D25'];   // three wickets with two darts, so the third isn't thrown
  let s = innings([T(60), gone], opt); assert.deepEqual(s.lost, [3, 0, 0]); assert.equal(s.taken[1], 3, 'there was only one left to take'); assert.equal(s.batter, 1); assert.equal(s.turn, 1); assert.deepEqual(s.visit, []); assert.equal(s.inHand, 3); assert.equal(s.best, 60);
  s = innings([T(60), gone, T(100)], opt); assert.equal(s.turn, 2, 'whoever’s after the batter bowls first'); s = innings([T(60), gone, T(100), MISS], opt); assert.equal(s.turn, 0, 'and round to the start');
  s = innings([T(60), MISS, T(60), gone, T(100), gone], { ...opt, bowl: 'one' }); assert.deepEqual(s.visits.map(v => v.p), [0, 1, 0, 2, 1, 2], 'one at a time starts afresh for each batter'); assert.equal(s.batter, 2);
});
test('cricket: the most runs wins, and whoever’s last only has to pass the best', () => {
  const opt = { wickets: 2 }, out = ['D25'], two = (...log) => innings(log, opt, 2);
  let s = two(T(60), out, T(41), out); assert.ok(s.over); assert.equal(s.winner, 0); assert.deepEqual(g.winBy(s), [19, 'run']);
  s = two(T(60), out, T(60), ['S25', 'M', 'M']); assert.ok(!s.over, 'level isn’t enough'); s = two(T(60), out, T(60), ['S25', 'M', 'M'], ['S1']); assert.ok(s.over); assert.equal(s.winner, 1); assert.deepEqual(g.winBy(s), [1, 'wicket']);
  s = two(T(60), out, T(60), out); assert.ok(s.over); assert.equal(s.winner, null, 'a tie');
  s = innings([T(60), out, T(100), out], opt); assert.ok(!s.over, 'passing it before everyone’s batted doesn’t end it'); assert.equal(s.best, 100); assert.equal(s.turn, 2);
});
test('cricket: a bowler who hits a big single or a double gives those runs to the batter', () => {
  const wides = (log, opt = {}, n = 3) => innings(log, { wides: true, ...opt }, n);
  let s = wides([T(60), ['S12', 'D20', 'S25'], ['T20', 'M', 'D25']]); assert.deepEqual(s.runs, [112, 0, 0]); assert.deepEqual(s.gave, [0, 52, 0], 'a treble gives nothing away'); assert.deepEqual(s.extras, [52, 0, 0]); assert.deepEqual(s.taken, [0, 1, 2]);
  s = wides([T(60), ['S12', 'D20', 'M']], { wickets: 2 }, 2); assert.equal(s.turn, 0, 'they still only get three darts');
  const chase = [T(60), ['D25'], T(50), ['M', 'M', 'M'], T(5)]; s = wides([...chase, ['S5']], { wickets: 2 }, 2); assert.ok(!s.over, 'level'); s = wides([...chase, ['S5', 'S1']], { wickets: 2 }, 2);
  assert.ok(s.over, 'and it can win it for them'); assert.equal(s.winner, 1); assert.deepEqual(g.winBy(s), [2, 'wicket']); assert.deepEqual(s.gave, [6, 0]);
  s = innings([T(60), ['S12', 'D20', 'M']]); assert.equal(s.runs[0], 60, 'matches from before that was the rule'); assert.deepEqual(s.gave, [0, 0, 0]);
  const m = { game: 'innings', opt: { wickets: 11, wides: true }, who: people(3), log: [T(60), ['S12', 'D20', 'M']] }; g.undo(m); assert.equal(g.play(m).runs[0], 112); g.undo(m); assert.equal(g.play(m).runs[0], 72, 'they undo one at a time');
});
test('cricket: when the computer bowls, a small single is only a miss', () => {
  const m = wides => ({ game: 'innings', opt: { wickets: 11, ...wides && { wides } }, who: [{ id: 'a', name: 'A' }, { bot: 15, name: 'B' }], log: [T(60)] }), seen = {};
  for (let i = 0; i < 6000; i++) {
    const { dart, at } = g.botDart(m(true), g.play(m(true))), r = Math.hypot(...at); seen[dart[0]] = true;
    if (g.isWide(dart)) assert.ok(r > 107 && r <= 170, `${dart} at ${r}`); else if (dart === 'M') assert.ok(r < 99 || r > 170, `a miss at ${r}`);
  }
  assert.deepEqual(Object.keys(seen).sort(), ['D', 'M', 'S', 'T']); assert.ok([...Array(400)].some(() => { const { dart, at } = g.botDart(m(), g.play(m())); return dart[0] === 'S' && dart !== 'S25' && Math.hypot(...at) < 99; }), 'matches from before are left alone');
});
test('cricket: undo takes back a hit, a bowler’s misses together, or the batter’s whole score', () => {
  const m = { game: 'innings', opt: { wickets: 3 }, who: people(3), log: [['T20', 'M', 'M'], ['S25', 'M', 'M'], MISS, T(45), ['D25']] };
  g.undo(m); assert.equal(m.log.length, 4); assert.equal(g.play(m).batter, 0, 'the innings is back on'); g.undo(m); assert.equal(m.log.length, 3); g.undo(m); assert.equal(m.log.length, 2);
  g.undo(m); assert.deepEqual(m.log[1], ['S25']); g.undo(m); assert.equal(m.log.length, 1); g.undo(m); assert.deepEqual(m.log, [['T20', 'M']], 'the batter’s misses are put in one at a time, so they come out like that');
  assert.equal(g.nextUp(m, g.play(m)), 1);
});
test('cricket: any number of people, and it all adds up', () => {
  for (const bowl of ['all', 'one']) for (const n of [2, 3, 7, 20]) {
    const m = { game: 'innings', opt: { wickets: 11, bowl, wides: true }, who: [...Array(n)].map((_, p) => ({ bot: 18 + p * 4, name: 'B' + p })), log: [] };
    let s = g.play(m), at = 0;
    for (let darts = 0; !s.over; s = g.play(m)) { assert.ok(s.batter === at || s.batter === at + 1); at = s.batter; g.addDart(m, g.botDart(m, s).dart); assert.ok(++darts < 40000); }
    assert.equal(g.sum(s.taken), g.sum(s.lost)); assert.equal(g.sum(s.gave), g.sum(s.extras)); assert.ok(s.lost.slice(0, -1).every(l => l === 11)); assert.equal(s.winner === n - 1, s.lost[n - 1] < 11 || s.runs[n - 1] > s.best);
    for (const [p, v] of s.runs.entries()) if (s.winner !== null && p !== s.winner) assert.ok(v < s.runs[s.winner]);
  }
});
test('high score', () => {
  const s = dart('high', { rounds: 2 }, [T(60), T(45), ['T20', 'S20', 'S20'], T(180)]); assert.ok(s.over); assert.deepEqual(s.points, [160, 225]); assert.equal(s.winner, 1);
});
test('the computer can finish every game', () => {
  const cases = [['x01', { start: 301, legs: 2, in: 'double', out: 'double' }], ['x01', { start: 170, out: 'master' }], ['x01', { start: 170, out: 'straight' }], ['cricket', { style: 'standard', numbers: 'short' }], ['cricket', { style: 'cutthroat', numbers: 'long' }], ['cricket', { style: 'quick', numbers: 'short' }], ['clock', { part: 'any' }], ['clock', { part: 'treble' }], ['shanghai', { rounds: 7 }], ['halve', {}], ['killer', { lives: 3, numbers: [7, 16, 3] }], ['killer', { lives: 7, trebles: true, numbers: [7, 16, 3] }], ['innings', { wickets: 11 }], ['high', { rounds: 7 }]];
  for (const [game, opt] of cases) {
    const m = { game, opt, who: [40, 60, 90].map(bot => ({ bot, name: 'B' })), log: [] };
    let darts = 0;
    for (let s = g.play(m); !s.over; s = g.play(m)) { g.addDart(m, g.botDart(m, s).dart); assert.ok(++darts < 6000, game); }
  }
});
