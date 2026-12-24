'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { inWords, callsFor } = require('../caller.js'), { play, addDart, botDart } = require('../games.js');

const liam = { id: 'a', name: 'Liam' }, dad = { id: 'b', name: 'Dad' }, bot = { bot: 45, name: 'Shadow' };
const got = (n, used = 3) => ({ got: n, used, tries: 0 }), match = (game, opt, who, ...log) => ({ id: 'm', at: 1, game, opt, who, log });
const words = m => callsFor(m).map(c => c.words);

test('numbers are said the way a caller says them', () => {
  const says = { 1: 'one', 20: 'twenty', 26: 'twenty-six', 100: 'one hundred', 101: 'one hundred and one', 140: 'one hundred and forty', 180: 'one hundred and eighty', 1000: 'one thousand', 1005: 'one thousand and five', 1100: 'one thousand one hundred', 2345: 'two thousand three hundred and forty-five' };
  for (const [n, said] of Object.entries(says)) assert.equal(inWords(+n), said);
});

test('501: the score, then what the next player requires', () => {
  const x = (opt, who, ...log) => words(match('x01', { start: 501, legs: 2, ...opt }, who, ...log));
  assert.deepEqual(x({}, [liam, dad], got(60)), ['sixty']);
  assert.deepEqual(x({}, [liam, dad], got(0)), ['No score']);
  assert.deepEqual(callsFor(match('x01', { start: 501, legs: 2 }, [liam, dad], got(180))), [{ words: 'one hundred and eighty', loud: true }]);
  assert.deepEqual(x({ start: 201 }, [liam, dad], got(100), got(161), got(45)), ['forty-five', 'Dad, you require forty']);
  assert.deepEqual(x({ start: 201 }, [liam, dad], got(100), got(32), got(45)), ['forty-five'], '169 is a bogey number, so it’s not called');
  assert.deepEqual(x({ start: 201 }, [liam, dad], got(100), { got: 0, used: 3, tries: 0, bust: true }), ['No score', 'Liam, you require one hundred and one']);
  assert.deepEqual(x({ start: 101 }, [bot, liam], got(41)), ['forty-one', 'Liam, you require one hundred and one']);
  assert.deepEqual(x({ start: 101 }, [liam, bot], got(41)), ['forty-one'], 'the computer doesn’t need telling');
  assert.deepEqual(x({ start: 101 }, [liam], got(61)), ['sixty-one', 'Liam, you require forty'], 'on your own too');
});

test('501: winning a leg, a set and the match', () => {
  const win = [got(60), got(26), got(41, 2)], x = opt => words(match('x01', { start: 101, ...opt }, [liam, dad], ...win));
  assert.deepEqual(x({ legs: 2 }), ['Game shot, and the first leg, Liam']);
  assert.deepEqual(x({ legs: 1, sets: 2 }), ['Game shot, and the set, Liam']);
  assert.deepEqual(x({ legs: 1 }), ['Game shot, and the match, Liam']);
});

test('the other games are called too', () => {
  const x = (game, opt, ...log) => words(match(game, opt, [liam, dad], ...log));
  assert.deepEqual(x('high', { rounds: 3 }, ['T20', 'T20', 'T20']), ['one hundred and eighty'], 'the whole visit, not just the last dart');
  assert.deepEqual(x('high', { rounds: 1 }, got(60), got(45)), ['forty-five', 'Liam wins']);
  assert.deepEqual(x('high', { rounds: 1 }, got(60), got(60)), ['sixty', 'It’s a draw']);
  assert.deepEqual(x('cricket', {}, ['T20', 'S19', 'S5']), ['four marks']);
  assert.deepEqual(x('cricket', {}, ['S20', 'S5', 'M']), ['one mark']);
  assert.deepEqual(x('cricket', {}, ['S5', 'S1', 'M']), ['No score']);
  assert.deepEqual(x('clock', {}, ['S1', 'S2', 'M']), ['On to three']);
  assert.deepEqual(x('clock', {}, ['S5', 'M', 'M']), ['Still on one']);
  assert.deepEqual(x('shanghai', {}, ['T1', 'S1', 'M']), ['four']);
  assert.deepEqual(x('shanghai', {}, ['T1', 'S1', 'D1']), ['Shanghai!', 'Game shot, Liam']);
  assert.deepEqual(x('halve', {}, ['S15', 'M', 'T15']), ['sixty']);
  assert.deepEqual(x('halve', {}, ['M', 'M', 'S2']), ['Halved, down to twenty']);
  assert.deepEqual(x('killer', { numbers: [5, 9], lives: 2 }, ['D5', 'D9', 'M']), ['Liam is a killer', 'Dad, one life left']);
  assert.deepEqual(x('killer', { numbers: [5, 9], lives: 1 }, ['D5', 'D9']), ['Liam is a killer', 'Dad is out', 'Liam wins']);
});

test('whole matches of every game are called from start to finish', () => {
  const opts = { x01: { start: 501, legs: 2 }, cricket: {}, clock: {}, shanghai: {}, halve: {}, killer: { numbers: [3, 17, 11] }, high: { rounds: 7 } };
  for (const [game, opt] of Object.entries(opts)) for (let i = 0; i < 25; i++) {
    const m = match(game, opt, [{ bot: 60, name: 'One' }, { bot: 60, name: 'Two' }, { bot: 70, name: 'Three' }]);
    let last = [];
    for (let n = 0; n < 4000 && !play(m).over; n++) {
      addDart(m, botDart(m, play(m)).dart);
      const s = play(m);
      if (!s.over && s.visit.length) continue;
      last = words(m);
      if (game !== 'killer') assert.ok(last.length, `${game} went quiet`);
      for (const w of last) assert.doesNotMatch(w, /undefined|NaN|null|^\s*$| {2}|, $/, `${game}: ${w}`);
    }
    assert.match(last.at(-1), /^(Game shot|One wins|Two wins|Three wins|It’s a draw)/, `${game} ended with “${last.at(-1)}”`);
  }
});
