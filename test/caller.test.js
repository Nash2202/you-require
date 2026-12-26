'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { inWords, callsFor, together } = require('../caller.js'), { play, addDart, botDart } = require('../games.js');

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
  assert.deepEqual(x('killer', { numbers: [5, 9], lives: 2 }, ['D5', 'D9', 'M']), ['Liam is a killer', 'Dad, one life left', 'Dad, you require double nine']);
  assert.deepEqual(x('killer', { numbers: [5, 9], lives: 7, trebles: true }, ['D5', 'T9', 'M'], ['D9', 'M', 'M']), ['Dad is a killer', 'Liam to throw']);
  assert.deepEqual(x('killer', { numbers: [5, 9], lives: 1 }, ['D5', 'D9']), ['Liam is a killer', 'Dad is out', 'Liam wins']);
});

test('cricket is called', () => {
  const x = (log, opt = {}, who = [liam, dad]) => callsFor(match('innings', { wickets: 3, ...opt }, who, ...log)).map(c => c.words), tom = { guest: true, name: 'Tom' };
  assert.deepEqual(x([got(60)]), ['sixty']); assert.deepEqual(x([got(60), ['S25', 'M', 'M']]), ['one wicket']); assert.deepEqual(x([got(60), ['M', 'M', 'M']]), ['No wickets']);
  assert.deepEqual(x([got(60), ['D25', 'S25']]), ['three wickets', 'Liam is all out for sixty', 'Dad, you require sixty-one']);
  assert.deepEqual(x([got(60), ['D25', 'S25'], got(41), ['M', 'M', 'M']]), ['No wickets', 'Dad, you require twenty']);
  assert.deepEqual(x([got(60), ['D25', 'S25'], got(41), ['D25', 'S25']]), ['three wickets', 'Dad is all out for forty-one', 'Liam wins by nineteen runs']);
  assert.deepEqual(x([got(60), ['D25', 'S25'], got(100)]), ['one hundred', 'Dad wins by three wickets']);
  assert.deepEqual(x([got(60)], {}, [liam, dad, tom]), ['sixty', 'Dad to bowl']); assert.deepEqual(x([got(60), ['M', 'M', 'M'], ['S25', 'M', 'M']], {}, [liam, dad, tom]), ['one wicket', 'Liam to bat']);
  assert.deepEqual(x([got(60), ['S12', 'S25', 'M']], { wides: true }), ['one wicket', 'twelve to Liam']); assert.deepEqual(x([got(60), ['S12', 'M', 'M']], { wides: true }, [liam, dad, tom]), ['twelve to Liam', 'Tom to bowl']);
  assert.deepEqual(x([got(60), ['D25', 'S25'], got(41), ['D20']], { wides: true }), ['forty to Dad', 'Dad wins by three wickets']);
  assert.deepEqual(x([got(0), ['D25', 'D25']], {}, [liam, dad, tom]), ['three wickets', 'Liam is all out for nothing', 'Dad to bat']);
});

test('whole matches of every game are called from start to finish', () => {
  const opts = { x01: { start: 501, legs: 2 }, cricket: {}, innings: {}, clock: {}, shanghai: {}, halve: {}, killer: { numbers: [3, 17, 11] }, high: { rounds: 7 } };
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

test('lines that are said the same way are said in one go', () => {
  assert.deepEqual(together(callsFor(match('x01', { start: 201, legs: 2 }, [liam, dad], got(100), got(161), got(45)))), [{ words: 'forty-five. Dad, you require forty', loud: false }]);
  assert.deepEqual(together([{ words: 'one hundred and eighty', loud: true }, { words: 'Dad, you require forty' }]).map(l => l.words), ['one hundred and eighty', 'Dad, you require forty'], 'a 180 gets shouted, so it stands on its own');
  assert.deepEqual(together([{ words: 'Shanghai!', loud: true }, { words: 'Game shot, Liam', loud: true }]).map(l => l.words), ['Shanghai! Game shot, Liam']);
});

// The caller on a pretend phone, with a pretend clock. "slow" is how long the voice takes to start. "forgets" is what iPhones do
// now and then: it never says it's finished, and won't start anything else until it's told to cancel. The first few can be "stuck".
const caller = new vm.Script(fs.readFileSync(path.join(__dirname, '../caller.js'), 'utf8'));
function voice({ slow = 300, forgets = false, stuck = 0 } = {}) {
  let clock = 0, jobs = [], talking = null, queue = [], tap;
  const heard = [], toasts = [], clearTimeout = job => { jobs = jobs.filter(j => j !== job); }, setTimeout = (run, ms = 0) => { const job = { at: clock + ms, run }; jobs.push(job); return job; };
  const pass = ms => { const end = clock + ms; for (let next; (next = jobs.filter(j => j.at <= end).sort((a, b) => a.at - b.at)[0]);) { clearTimeout(next); clock = next.at; next.run(); } clock = end; };
  const go = () => {
    if (talking || !queue.length) return;
    const talk = talking = queue.shift(), mine = run => () => { if (talking === talk) run(); };
    if (stuck > 0) { stuck--; return; }
    setTimeout(mine(() => { heard.push({ words: talk.text, at: clock }); talk.onstart(); setTimeout(mine(() => { if (forgets) return; talking = null; talk.onend(); go(); }), 300 + talk.text.length * 65); }), slow);
  };
  const phone = vm.createContext({ setTimeout, clearTimeout, Date: { now: () => clock }, navigator: {}, document: { hidden: false, addEventListener() {} }, addEventListener: (type, run) => { tap = run; },
    speechSynthesis: { getVoices: () => [], speak(talk) { queue.push(talk); go(); }, cancel() { queue = []; talking = null; } }, SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    db: { set: { caller: true } }, view: { name: 'match' }, toast: words => toasts.push(words) });
  caller.runInContext(phone); tap();
  // Calls a score, waits a while, and gives back how long it was before anybody heard it
  const score = (n, wait) => { const at = clock, before = heard.length; vm.runInContext('call', phone)([{ words: inWords(n) }, { words: 'Dad, you require one hundred and one' }]); pass(wait); return () => (heard.slice(before).find(h => h.words.startsWith(inWords(n)))?.at ?? Infinity) - at; };
  return { heard, toasts, score };
}

test('a new score never waits for an old one, even when the phone doesn’t say it’s finished', () => {
  // Straight away if the last one's had time to be said. If not it gets a moment to finish, and a quarter of a second after that.
  for (const slow of [40, 300, 700]) for (const forgets of [false, true]) for (const [wait, most] of [[1000, 950], [3000, 950], [5000, 950], [7000, 250], [20000, 0]]) {
    const v = voice({ slow, forgets }), waits = [60, 45, 100, 26, 85, 41].map(n => v.score(n, wait)), worst = () => Math.max(...waits.map(w => w()).filter(w => w < Infinity));
    v.score(60, 20000);
    assert.ok(worst() <= slow + most, `${worst()} is too long to wait, with ${JSON.stringify({ slow, forgets, wait })}`); assert.deepEqual(v.toasts, []);
    if (wait > 5000) assert.equal(v.heard.length, 7, 'every one of them, once each');
  }
});

test('has another go when the voice sticks, and owns up if it won’t work', () => {
  const once = voice({ stuck: 1 }); assert.ok(once.score(60, 9000)() < 4000); assert.equal(once.heard.length, 1); assert.deepEqual(once.toasts, []);
  const broken = voice({ stuck: 99 }); broken.score(60, 9000); broken.score(45, 9000); assert.equal(broken.toasts.length, 1);
});
