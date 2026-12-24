'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const b = require('../board.js'), o = require('../outs.js'), q = require('../quiz.js');
const { sigmaFor } = require('../bot.js');

test('every bed is where it should be', () => {
  for (let n = 1; n <= 20; n++) for (const kind of 'SDT') assert.equal(b.landed(...b.middle(kind + n)), kind + n);
  assert.equal(b.landed(0, 0), 'D25'); assert.equal(b.landed(0, 10), 'S25'); assert.equal(b.landed(0, -171), 'M');
  assert.equal(b.landed(103, 0), 'T6'); assert.equal(b.landed(-103, 0), 'T11'); assert.equal(b.landed(0, 103), 'T3');
});
test('the chances of hitting each bed add up to 1', () => {
  for (const sigma of [7, 20, 45]) { const odds = b.odds(sigma); for (const aim of ['T20', 'D16', 'S7', 'D25']) assert.ok(Math.abs(odds(aim).reduce((a, [, p]) => a + p, 0) - 1) < .001); }
});
test('every route adds up, ends on a double and fits the darts in hand', () => {
  for (const [darts, card] of [[3, o.THREE_DARTS], [2, o.TWO_DARTS]]) for (const [left, list] of Object.entries(card)) for (const route of list) {
    assert.equal(route.reduce((a, d) => a + b.worth(d), 0), +left, `${left}: ${route}`);
    assert.ok(b.isDouble(route.at(-1)) && route.length <= darts && route.every(b.isDart), `${left}: ${route}`);
  }
});
test('every number that can be finished has a route, and only the bogeys can’t be', () => {
  const none = [];
  for (let n = 2; n <= 170; n++) for (const darts of [1, 2, 3]) {
    if (!o.canFinish(n, darts)) { if (darts === 3) none.push(n); assert.equal(o.routes(n, darts).length, 0); continue; }
    assert.ok(o.routes(n, darts).length, `${n} with ${darts}`);
  }
  assert.deepEqual(none, [159, 162, 163, 165, 166, 168, 169]);
  assert.equal(o.canFinish(171, 3), false); assert.equal(o.canFinish(1, 3), false);
});
test('the solver agrees with the checkout card', () => {
  const s = o.solve(o.GOOD, 'double', 260);
  for (const [left, [route]] of Object.entries(o.THREE_DARTS)) assert.ok(s.rank(+left, 3).find(r => r.aim === o.aimOf(route[0])).cost < .09, `${left}: ${route[0]}`);
});
test('a favourite double moves its routes to the front', () => {
  assert.deepEqual(o.routes(52, 3, 'D16')[0], ['S20', 'D16']); assert.deepEqual(o.routes(52, 3, 'D20')[0], ['S12', 'D20']);
});
test('answers are marked sensibly', () => {
  const grade = (...a) => q.judge(...a).grade;
  for (const n of q.REAL_OUTS) assert.equal(grade(n, 3, o.THREE_DARTS[n][0][0]), 'spot', `main route for ${n}`);
  assert.equal(grade(66, 2, 'T16'), 'spot'); assert.equal(grade(66, 2, 'T10'), 'fine');   // only T16 leaves the bull if you hit the single
  assert.equal(grade(170, 3, 'T19'), 'no'); assert.equal(grade(60, 3, 'T20'), 'no'); assert.equal(grade(40, 3, 'S20'), 'no');
  assert.equal(q.judge(50, 1, 'S18', '', sigmaFor(45)).grade, 'fine');
  for (const n of q.REAL_OUTS) for (const darts of [3, 2, 1]) if (o.canFinish(n, darts)) for (const aim of ['T20', 'T5', 'S1', 'D16', 'D25', 'S25']) { const j = q.judge(n, darts, aim); assert.ok(j.grade === 'spot' ? !j.better : j.better.why); }
});
test('dodging the bogeys', () => {
  assert.equal(q.judgeBogey(179, 'T20').grade, 'no'); assert.equal(q.judgeBogey(179, 'T19').grade, 'spot');
  assert.equal(q.judgeBogey(185, 'D25').grade, 'spot'); assert.equal(q.judgeBogey(188, 'T18').grade, 'spot');
  for (let n = 171; n <= 190; n++) { const { better } = q.judgeBogey(n, 'S1'); if (better) assert.equal(q.judgeBogey(n, better.aim).grade, 'spot'); }
});
test('questions', () => {
  for (let i = 0; i < 300; i++) { const s = q.pickSum(); assert.equal(s.left - s.darts.reduce((a, d) => a + b.worth(d), 0), s.answer); assert.ok(s.answer >= 2); }
  assert.ok(q.poolFor('61-100', {}, 2).every(n => o.canFinish(n, 2)));
  assert.equal(q.follow(96, ['T20', 'D18']), 'out'); assert.equal(q.follow(96, ['T20']), 'on'); assert.equal(q.follow(96, ['T20', 'S18', 'S18']), 'bad'); assert.equal(q.follow(41, ['S1', 'D20']), 'out');
  const box = {}; q.moveBox(box, 96, 'spot'); q.moveBox(box, 96, 'spot'); assert.equal(q.knownCount(box), 1); q.moveBox(box, 96, 'no'); assert.equal(q.knownCount(box), 0);
});
