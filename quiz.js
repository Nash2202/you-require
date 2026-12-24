'use strict';
// The outs trainer: which number to ask, how an answer is marked, and what "you hit" next.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./bot.js'));

const RANGES = {
  '41-60': ['41 to 60', 'a single, then a double'], '61-100': ['61 to 100', 'mostly two darts'], '101-130': ['101 to 130', 'three darts'],
  '131-170': ['131 to 170', 'the big ones'], all: ['Everything', '41 to 170'], shaky: ['My shaky ones', 'missed, or not learned yet'],
};
const OUTS = [...Array(169)].map((_, i) => 170 - i);                    // 170 down to 2, thirteen rows of thirteen
const REAL_OUTS = OUTS.filter(n => canFinish(n, 3));
const KNOWN = 3;   // box 0 is missed last time, 1 and 2 getting there, 3 and 4 known

function poolFor(range, box = {}, darts = 3) {
  const [low, high] = /^\d/.test(range) ? range.split('-').map(Number) : [41, 170];
  const pool = REAL_OUTS.filter(n => n >= low && n <= high && canFinish(n, darts));
  if (range !== 'shaky') return pool;
  const shaky = pool.filter(n => n in box && box[n] < KNOWN);
  return shaky.length >= 5 ? shaky : [...shaky, ...pool.filter(n => !(n in box))].slice(0, 40);
}
// Numbers you've missed come round more often than ones you know
function pickOut(pool, box = {}, not = [], random = Math.random) {
  const list = pool.filter(n => !not.includes(n)), from = list.length ? list : pool;
  const weights = from.map(n => [9, 6, 3, 1.5, .7][box[n]] ?? 4);
  let at = random() * weights.reduce((a, b) => a + b, 0);
  return from.find((_, i) => (at -= weights[i]) < 0) ?? from.at(-1);
}
function moveBox(box, n, grade) {
  box[n] = grade === 'no' ? 0 : grade === 'fine' ? Math.max(1, box[n] ?? 1) : Math.min(4, (box[n] ?? 1) + 1);
}
const knownCount = box => REAL_OUTS.filter(n => box[n] >= KNOWN).length;

// From 61 to 70 with two darts there's a trick to it
const BULL_RULE = 'With two darts on 61 to 70, look for the treble whose single leaves 50. Hit the single and you’ve still got the bull.';
const bullTrick = (left, darts, aim) => darts === 2 && left > 60 && aim[0] === 'T' && left - bed(aim) === 50;

// Marks an answer and explains it. "lines" say what each way it could land would leave.
// sigma is how accurate the player is, so it can say when the textbook answer makes no odds at their level.
function judge(left, darts, dart, like = '', sigma = 0) {
  const m = mark(left, darts, dart), n = bed(dart), lines = [], say = (hit, start) => lines.push(`${start} ${leaves(left, darts, hit)}`);
  if (n === 25) { say('S25', 'The 25'); say('D25', 'The bull'); }
  else if (dart[0] === 'T') { say(dart, `Treble ${n}`); say('S' + n, `Single ${n}`); }
  else if (dart[0] === 'D') {
    say(dart, `Double ${n}`);
    if (left === n * 2 && n > 1) say('S' + n, `Miss inside and single ${n}`);
  } else {
    say(dart, `Single ${n}`);
    if (left - n * 3 >= 2 && darts > 1) say('T' + n, 'Stray into the treble and it');
  }
  // Giving up a finish that's on is wrong however little it costs, apart from laying up from 50 with your last dart
  const on = canFinish(left, darts), ways = n === 25 ? ['S25', 'D25'] : [dart];
  const stillOn = ways.some(d => left === worth(d) && isDouble(d) || canFinish(left - worth(d), darts - 1));
  // If the treble and the single both leave a finish, it's never flat wrong unless something else is a lot better
  const both = on && stillOn && (dart[0] !== 'T' || canFinish(left - n, darts - 1));
  let { grade } = m, note = '';
  if (grade === 'no' && both && m.cost < .15) grade = 'fine';
  if (on && !stillOn && grade !== 'no') { grade = 'no'; note = 'That gives up the finish.'; }
  if (sigma && left === 50 && darts === 1 && solve(sigma, 'double', 260).rank(left, darts).find(r => r.aim === aimOf(dart)).cost <= .03 && n !== 25) {
    grade = 'fine'; note = 'The bull is the finish. But at your average, leaving a good double is just as sound unless your opponent is about to go out.';
  }
  let better = null;
  if (grade !== 'spot') {
    const aim = nextDart(left, darts, like), k = bed(aim);
    const why = left === worth(aim) && isDouble(aim) ? `${k === 25 ? 'The bull' : `Double ${k}`} is the finish.`
      : k === 25 ? `The 25 ${leaves(left, darts, 'S25')}.`
        : aim[0] === 'T' ? `Treble ${k} ${leaves(left, darts, aim)}. Single ${k} ${leaves(left, darts, 'S' + k)}.`
          : `${aim[0] === 'D' ? 'Double' : 'Single'} ${k} ${leaves(left, darts, aim)}.`;
    better = { aim, why };
    if (!note && bullTrick(left, darts, aim)) note = BULL_RULE;
  }
  return { ...m, grade, note, lines, better };
}

// What you hit when you went for something: often the single, because that's the bit people haven't thought about
function luck(dart, left, darts, random = Math.random) {
  const n = bed(dart), r = random();
  if (n === 25) return left === 50 && darts === 1 || r < .4 ? 'D25' : 'S25';
  if (dart[0] === 'T') return r < .35 ? dart : 'S' + n;
  if (dart[0] === 'D' && left === n * 2 && darts > 1 && n > 1 && r < .5) return 'S' + n;
  return dart;
}

// A whole route tapped in against the clock: "on" while it's still going, "out" when it's finished, "bad" when it can't be
function follow(left, darts) {
  let now = left;
  for (const dart of darts) { now -= worth(dart); if (!now) return isDouble(dart) ? 'out' : 'bad'; if (now < 2) return 'bad'; }
  return darts.length >= 3 ? 'bad' : 'on';
}

/* ---------- dodge the bogeys: one dart left, and you want a finish next time ---------- */

function pickBogey(not = [], random = Math.random) {
  const list = [...Array(20)].map((_, i) => 171 + i).filter(n => !not.includes(n));
  const hard = list.filter(n => n >= 179);
  const from = hard.length && random() < .8 ? hard : list;
  return from[Math.floor(random() * from.length)];
}
// Good if a finish is left whether it lands in the treble or the single
function judgeBogey(left, dart) {
  const n = bed(dart), ways = n === 25 ? [['The 25', 25], ['The bull', 50]] : dart[0] === 'T' ? [[`Single ${n}`, n], [`Treble ${n}`, n * 3]] : [[`${dart[0] === 'D' ? 'Double' : 'Single'} ${n}`, worth(dart)]];
  const lines = ways.map(([name, score]) => { const then = left - score; return `${name} leaves ${then}${NO_FINISH.includes(then) ? ', a bogey number' : then > 170 ? ', too many to finish' : ''}`; });
  const safe = ways.every(([, score]) => canFinish(left - score, 3));
  const best = [20, 19, 18, 25, 17, 16, 15, 14, 13, 12].find(k => canFinish(left - k, 3) && canFinish(left - (k === 25 ? 50 : k * 3), 3));
  const wise = safe && (dart[0] === 'T' || n === 25) ? 'spot' : safe ? 'fine' : 'no';
  return { grade: wise, lines, better: wise === 'spot' ? null : { aim: best === 25 ? 'D25' : 'T' + best, why: best === 25 ? `The 25 leaves ${left - 25} and the bull leaves ${left - 50}.` : `Single ${best} leaves ${left - best} and treble ${best} leaves ${left - best * 3}.` } };
}

/* ---------- what's left? ---------- */

function pickSum(random = Math.random) {
  for (;;) {
    const left = 62 + Math.floor(random() * 440), darts = [0, 1, 2].map(() => throwDart(random() < .7 ? 'T20' : random() < .5 ? 'T19' : 'T18', 13, random).dart);
    const answer = left - darts.reduce((a, d) => a + worth(d), 0);
    if (answer >= 2 && !darts.includes('M')) return { left, darts, answer };
  }
}

if (typeof module === 'object') module.exports = { BULL_RULE, bullTrick, RANGES, OUTS, REAL_OUTS, KNOWN, poolFor, pickOut, moveBox, knownCount, judge, luck, follow, pickBogey, judgeBogey, pickSum };
