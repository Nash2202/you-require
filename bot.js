'use strict';
// The computer player. It throws real darts at a real board: it picks a target the way a person would,
// then the dart scatters. How widely it scatters is set so that its average comes out at the one you ask for.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'));

// The average each scatter (in mm) produces over 501, double out, when two players of the same standard race each other.
// Worked out by playing 15,000 legs at each. The tests check that it still holds.
const SKILL = [
  [115, 5.5], [105.4, 6.5], [97.6, 7.5], [90.7, 8.5], [84.3, 9.5], [78.5, 10.5], [70.8, 12], [64.3, 13.5], [58.8, 15], [52.7, 17],
  [47.4, 19], [43.7, 21], [38.9, 24], [35.3, 27], [31.5, 31], [27.6, 36], [23.9, 42], [20.2, 49], [16.8, 58], [13.6, 68],
];

function sigmaFor(average) {
  const list = SKILL, a = Math.min(Math.max(average, list.at(-1)[0]), list[0][0]);
  const i = Math.max(1, list.findIndex(([avg]) => avg <= a)), [a1, s1] = list[i - 1], [a2, s2] = list[i];
  return s1 * (s2 / s1) ** ((a1 - a) / (a1 - a2));
}

// 501 and its relations. "started" is false until a double has been hit, in a double-in game.
function aimAtScore({ left, darts, started = true, rule = 'double', sigma, last }, random = Math.random) {
  if (!started) return 'D20';
  if (left > 190) return last === 'S20' && sigma < 16 && random() < .15 ? 'T19' : 'T20';   // good players switch when a dart is in the way
  if (rule === 'double' && canFinish(left, darts)) return aimOf(routes(left, darts)[0][0]);
  return solve(sigma, rule).best(left, darts);
}

if (typeof module === 'object') module.exports = { SKILL, sigmaFor, aimAtScore };
