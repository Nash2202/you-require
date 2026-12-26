'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const g = require('../games.js'), st = require('../stats.js'), store = require('../store.js'), d = require('../drills.js');
const { usual, advise } = d;

const T = (got, used = 3, tries = 0) => ({ got, used, tries });
let n = 0;
const match = (log, opt = {}, extra = {}) => ({ id: 'm' + ++n, at: n, game: 'x01', opt: { start: 501, legs: 1, sets: 1, in: 'straight', out: 'double', ...opt }, who: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], log, ...extra });
// Two computer players of the same standard, dressed up as people
function sim(average, legs) {
  const m = match([], { legs }), bots = { ...m, who: m.who.map(() => ({ bot: average, name: 'x' })) };
  for (let s = g.play(bots); !s.over; s = g.play(bots)) g.addDart(bots, g.botDart(bots, s).dart);
  return m;
}

test('a 15 dart leg is a 100.2 average', () => {
  const log = []; for (const got of [100, 100, 100, 100]) log.push(T(got), T(0));
  const t = st.tally(match([...log, T(101, 3, 1)]), 'a');
  assert.equal(st.average(t).toFixed(1), '100.2'); assert.equal(t.bestLeg, 15); assert.equal(t.highOut, 101); assert.equal(t.tonOuts, 1); assert.equal(st.checkout(t), 1);
});
test('a bust counts as three darts, and a finish only counts the darts used', () => {
  const t = st.tally(match([['S20', 'T20'], T(0), ['M', 'D20']], { start: 40 }), 'a');
  assert.equal(t.darts, 5); assert.equal(t.points, 40); assert.equal(t.tries, 4); assert.equal(st.average(t), 24);
});
test('short games don’t flatter the figures', () => {
  const t = st.tally(match([['T20', 'D20']], { start: 100 }), 'a'); assert.equal(t.bestLeg, 0); assert.equal(t.quickest, 2); assert.equal(t.darts9, 0); assert.equal(t.highOut, 100);
  const easy = st.tally(match([['S20', 'S20']], { start: 40, out: 'straight' }), 'a'); assert.equal(easy.outs, 0); assert.equal(easy.highOut, 0); assert.equal(easy.legsWon, 1);
});
test('visits are counted once each', () => {
  const t = st.tally(match([T(180), T(0), T(140), T(0), T(100), T(0), T(60)]), 'a');
  assert.deepEqual([t.max, t.from140, t.from100, t.from60], [1, 1, 1, 4]); assert.deepEqual(t.bands, [0, 0, 1, 0, 1, 1, 1]);
  assert.equal(st.average9(t), 140);
});
test('typed visits and separate darts give the same figures', () => {
  const m = sim(50, 3), typed = { ...m, id: 'typed', log: g.play(m).legs.flatMap(l => l.visits).map(v => ({ got: v.got, used: v.used, tries: v.tries, ...v.bust && { bust: true } })) };
  const a = st.tally(m, 'a'), b = st.tally(typed, 'a');
  for (const key of ['points', 'darts', 'points9', 'darts9', 'tries', 'outs', 'highOut', 'legs', 'legsWon', 'bestLeg', 'from100', 'wins']) assert.equal(a[key], b[key], key);
});
test('averages look back over the number of matches asked for, weighted by darts', () => {
  const list = [match([T(20), T(0)], {}, { stopped: true }), match([T(60), T(0)], {}, { stopped: true }), match([T(100), T(0), T(100)], {}, { stopped: true })];
  assert.equal(st.average(st.figures(list, 'a', 'x01', 1)), 100); assert.equal(st.average(st.figures(list, 'a', 'x01', 2)).toFixed(1), '86.7'); assert.equal(st.average(st.figures(list, 'a', 'x01')), 70);
  const rows = st.averagesOver(list, 'a', 2); assert.deepEqual(rows.map(r => Math.round(r.form)), [20, 40, 87]);
});
test('the graph ends on the average at the top of the page, and every point is the average at the time', () => {
  const list = [...Array(34)].map((_, i) => ({ ...sim(30 + i, 1), id: `m${i}`, at: i }));
  for (const last of [5, 10, 20, 0]) {
    const rows = st.averagesOver(list, 'a', last); assert.equal(rows.length, 34);
    rows.forEach((r, i) => {
      const then = list.slice(0, i + 1);
      assert.ok(Math.abs(r.form - st.average(st.figures(then, 'a', 'x01', last || undefined))) < 1e-9); assert.equal(r.of, last ? Math.min(last, i + 1) : i + 1); assert.equal(r.average, st.average(st.tally(list[i], 'a')));
    });
  }
});
test('a match that was over before you’d thrown a dart isn’t one of your last few', () => {
  const list = [match([T(60), T(0)], {}, { stopped: true, id: 'one', at: 1 }), match([T(100), T(0)], {}, { stopped: true, id: 'two', at: 2 }), match([], {}, { stopped: true, id: 'none', at: 3 })];
  assert.equal(st.averagesOver(list, 'a', 2).length, 2); assert.equal(st.average(st.figures(list, 'a', 'x01', 2)), 80); assert.equal(st.averagesOver(list, 'a', 2).at(-1).form, 80);
});
test('says how far an average has moved', () => {
  // Matches of one visit each, so the averages are easy to follow
  const rows = (scores, last) => st.averagesOver(scores.map((n, i) => match([T(n), T(0)], {}, { stopped: true, id: `m${i}`, at: i })), 'a', last);
  assert.deepEqual(st.trend(rows([40, 60], 10), 10), { by: 10, first: 1, from: 0 });                                    // one match to go on, then the average of both
  assert.deepEqual(st.trend(rows([20, 40, 60, 60], 2), 2), { by: 30, first: 2, from: 0 });                              // the first two together, against the last two
  assert.deepEqual(st.trend(rows([100, 20, 40, 40, 60, 60, 60, 60], 2), 2), { by: 0, first: 2, from: 1 });               // a long history leaves the first match out of the line
  assert.deepEqual(st.trend(rows([100, 20, 40, 40, 60, 60, 60, 60], 2).slice(-3), 2), { by: 0, first: 1, from: 0 });     // looking at just the end of it
  assert.equal(st.trend(rows([80, 60, 60, 40], 2).slice(-2), 2).by, -10);
  assert.equal(st.trend(rows([...Array(10).fill(30), ...Array(10).fill(50)], 0), 0).by, 10);                            // counting every match
});
test('stopped matches count towards the average but not wins', () => {
  const t = st.tally(match([T(60)], {}, { stopped: true }), 'a'); assert.equal(t.wins + t.losses, 0); assert.equal(t.points, 60);
});
test('the computer copies your guess at first, then your real average', () => {
  const p = { id: 'a', guess: 45 }; assert.equal(st.formOf([], p), 45);
  const few = st.formOf([match([T(90)], {}, { stopped: true })], p); assert.ok(few > 45 && few < 50);
  const many = [...Array(3)].map(() => sim(60, 3)); assert.equal(st.formOf(many, p), st.average(st.figures(many, 'a', 'x01', 10)));
});
test('the computer plays to the average it’s given', () => {
  for (const want of [25, 35, 45, 55, 70, 85, 100]) {
    const all = []; for (let i = 0; i < 70; i++) { const m = sim(want, 5); all.push(st.tally(m, 'a'), st.tally(m, 'b')); }
    const got = st.average(st.add(all)); assert.ok(Math.abs(got - want) < want * .045, `asked for ${want}, got ${got.toFixed(1)}`);
  }
});
test('what counts as usual matches the simulated matches', () => {
  for (const avg of [35, 50, 70, 90]) {
    const all = []; for (let i = 0; i < 80; i++) { const m = sim(avg, 5); all.push(st.tally(m, 'a'), st.tally(m, 'b')); }
    const t = st.add(all), u = usual(st.average(t));
    assert.ok(Math.abs(st.average9(t) - st.average(t) - u.gap) < 1.8, `gap at ${avg}`); assert.ok(Math.abs(st.checkout(t) - u.doubles) < .03, `doubles at ${avg}`);
  }
});
test('advice', () => {
  const t = (avg, nine, hit) => ({ legs: 20, darts: 600, points: avg * 200, points9: nine * 60, darts9: 180, tries: 100, outs: hit * 100 });
  assert.equal(advise(t(50, 62, .1)).kind, 'finishing'); assert.equal(advise(t(50, 51, .25)).kind, 'scoring'); assert.equal(advise(t(50, 56, .15)).kind, 'even'); assert.deepEqual(advise({ ...t(50, 56, .15), darts9: 18, points9: 336 }), { kind: 'wait', need: 4 });
});

test('drills: perfect scores', () => {
  const run = (id, log, opt = {}) => { const drill = d.drillOf(id); return drill.play(log, d.optsOf(drill, opt)); };
  assert.equal(run('bobs27', Array(21).fill(3)).score, 1437); assert.equal(run('catch40', [...Array(40)].map(() => 3)).score, 120);
  const jdc = []; for (let i = 0; i < 6; i++) jdc.push(1, 2, 3); jdc.push(...Array(21).fill(1)); for (let i = 0; i < 6; i++) jdc.push(3, 1, 2);
  const s = run('jdc', jdc); assert.equal(s.score, 1050 + 1100 + 1230); assert.ok(s.done); assert.equal(s.shirt[1], 'Black');
  assert.equal(run('treble', Array(30).fill(3)).score, 90); assert.equal(run('clock', [3, 3, 3, 3, 3, 3, 13]).score, 21); assert.ok(run('clock', [3, 3, 3, 3, 3, 3, 13]).done);
});
test('drills: Bob’s 27', () => {
  const drill = d.drillOf('bobs27'), out = drill.play([0, 0, 0, 0, 0], { rule: 'out' });
  assert.ok(out.done); assert.equal(out.score, 0); assert.equal(out.note, 'Out on double 5');
  const on = drill.play([0, 0, 0, 0, 0], { rule: 'on' }); assert.ok(!on.done); assert.equal(on.score, 27 - 2 - 4 - 6 - 8 - 10); assert.equal(drill.play([1], { rule: 'out' }).score, 29);
});
test('drills: The 121 goes up, down and never onto a number that can’t be finished', () => {
  const drill = d.drillOf('c121'); assert.equal(drill.play([1, 1, 0], { start: 121 }).out, 122); assert.equal(drill.play([0, 0], { start: 121 }).out, 121); assert.equal(drill.play([1, 1], { start: 121 }).score, 122);
});
test('drills: the computer can play every one, whatever the options', () => {
  for (const drill of d.DRILLS) for (const [v] of drill.opts?.list ?? [[null]]) assert.ok(Number.isFinite(d.parFor(drill, drill.opts ? { [drill.opts.key]: v } : {}, 60, 3)), drill.id);
});

test('matches survive being packed and read back', () => {
  for (const m of [sim(55, 2), match([T(60), { got: 0, used: 3, tries: 2, bust: true }, ['T20', 'M']])]) assert.deepEqual(store.tidyMatch(JSON.parse(JSON.stringify(store.packMatch(m)))), m);
});
test('killer and cricket: people who aren’t saved players, and as many as there are numbers', () => {
  const guests = n => [...Array(n)].map((_, i) => ({ guest: true, name: 'G' + i })), m = (n, opt = {}, log = 'D5.D9.M') => store.tidyMatch({ id: 'k', at: 1, game: 'killer', opt: { lives: 7, trebles: true, numbers: [...Array(n)].map((_, i) => i + 1), ...opt }, who: [{ id: 'a', name: 'A' }, ...guests(n - 1)], log });
  const seven = m(7); assert.deepEqual(seven.who[1], { guest: true, name: 'G0' }); assert.deepEqual(store.tidyMatch(JSON.parse(JSON.stringify(store.packMatch(seven)))), seven);
  assert.ok(m(20)); assert.equal(m(21), null); assert.equal(store.tidyMatch({ ...m(9), game: 'high', opt: {} }), null, 'every other game stops at eight');
  assert.deepEqual(m(3, { numbers: [4, 17] }, '').opt, { lives: 7, trebles: true, numbers: [4, 17] }, 'part way through choosing'); assert.deepEqual(m(3, { numbers: [4, 4, 21] }, '').opt.numbers, []);
  assert.deepEqual(store.tidyMatch({ id: 'k', at: 1, game: 'killer', opt: { lives: 3, numbers: [7, 16] }, who: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], log: '' }).opt, { lives: 3, numbers: [7, 16] }, 'one from before');
  const won = m(2, { lives: 1, numbers: [5, 9] }, 'D5.D9'); assert.ok(g.play(won).over); assert.deepEqual(st.headToHead([won], 'a'), [], 'a guest isn’t the computer'); assert.equal(st.tally(won, 'a').darts, 0);
  const set = who => store.tidy({ players: [{ id: 'a', name: 'A' }], set: { killer: { lives: 5, who } } }).set.crowd;
  assert.deepEqual(set([{ id: 'a' }, { id: 'gone' }, { name: ' Big  Dave ' }, { bot: true }, null, {}]), { lives: 5, wickets: 11, bowl: 'all', who: [{ id: 'a' }, { name: 'Big Dave' }, { bot: true }] }, 'the list from when it was only for Killer');
  assert.equal(set(guests(30)).who.length, 20); assert.deepEqual(store.tidy({}).set.crowd, { lives: 7, wickets: 11, bowl: 'all', who: null });
  const again = { who: [{ name: 'Jo' }], lives: 3, wickets: 5, bowl: 'one' }; assert.deepEqual(store.tidy({ set: { crowd: again, killer: { lives: 9 } } }).set.crowd, again);
  const cricket = (n, opt = {}, log = '60/3/0 S25.D25.M') => store.tidyMatch({ id: 'c', at: 1, game: 'innings', opt: { wickets: 11, bowl: 'all', ...opt }, who: [{ id: 'a', name: 'A' }, ...guests(n - 1)], log });
  assert.ok(cricket(20)); assert.equal(cricket(21), null); assert.equal(cricket(1), null, 'there has to be somebody to bowl'); assert.deepEqual(cricket(3, { wickets: 99, bowl: 'x' }).opt, { wickets: 11, bowl: 'all' });
  assert.deepEqual(store.tidyMatch(JSON.parse(JSON.stringify(store.packMatch(cricket(5))))), cricket(5));
  assert.deepEqual(st.cricketRates([cricket(2, { wickets: 2 }, '60/3/0 D25 S20.S20.S5 M.S25.M')], 'a'), { runs: 60, wickets: 1 }); assert.deepEqual(st.cricketRates([], 'a'), { runs: 0, wickets: 0 });
  assert.equal(cricket(3).opt.wides, undefined, 'saved before bowlers could give runs away'); const gifts = cricket(2, { wickets: 2, wides: true }, '60/3/0 D20.S5.M'); assert.equal(gifts.opt.wides, true); assert.equal(g.play(gifts).runs[0], 105); assert.equal(st.cricketRates([gifts], 'a').runs, 60, 'what you were given isn’t your batting');
});
test('restoring a backup twice adds nothing the second time, and junk is refused', () => {
  const fresh = () => store.use({ players: [], matches: [], drills: [], outs: {}, set: { me: '' }, live: {} });
  globalThis.localStorage = { setItem() {}, getItem: () => null };
  store.use({ ...store.tidy({ players: [{ id: 'a', name: 'A', guess: 45 }], matches: [sim(50, 1), sim(50, 1)], drills: [{ id: 'jdc', who: 'a', at: 5, score: 500, opt: '' }], outs: { a: { box: { 96: 3 }, best: { clock: 7 } } } }), live: {} });
  const text = store.backup(); fresh();
  assert.deepEqual(store.restore(text), { players: 1, matches: 2 }); assert.deepEqual(store.restore(text), { players: 0, matches: 0 });
  assert.equal(store.data().drills.length, 1); assert.equal(store.data().outs.a.box[96], 3); assert.equal(store.data().set.me, 'a');
  const old = JSON.parse(text); old.app = 'the-darts-hub'; fresh(); assert.deepEqual(store.restore(JSON.stringify(old)), { players: 1, matches: 2 }, 'backups from when it was The Darts Hub still work');
  const kept = { 'the-darts-hub': JSON.stringify({ players: [{ id: 'a', name: 'A', guess: 45 }], set: { me: 'a' } }), 'the-darts-hub-matches': JSON.stringify(old.matches) };
  globalThis.localStorage = { setItem: (k, v) => { kept[k] = v; }, getItem: k => kept[k] ?? null };
  store.load(); assert.equal(store.data().players[0].name, 'A'); assert.equal(store.data().matches.length, 2);
  store.save('core', 'matches'); assert.ok(kept['you-require'] && kept['you-require-matches']);
  store.data().matches = []; store.save('matches'); store.load(); assert.equal(store.data().matches.length, 0, 'the old copy doesn’t come back once there’s a new one');
  for (const bad of ['', '{}', 'null', '[]', '{"app":"something-else"}']) assert.equal(store.restore(bad), null);
  const odd = store.tidy({ players: [{ id: '<b>', name: 'x' }, { id: 'ok', name: '  a   b  ', guess: 9999 }, null], matches: [{ id: 'x', game: 'x01', who: [{ id: 'ok' }], log: 'T20.S5.Z' }, { id: 'y', game: 'nope' }, 7], set: { form: 3, pad: 'x' } });
  assert.deepEqual(odd.players.map(p => [p.name, p.guess]), [['a b', 40]]); assert.equal(odd.matches.length, 0); assert.equal(odd.set.form, 10);
});
