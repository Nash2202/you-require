'use strict';
// The practice drills, and what each one is for.
//
// A drill is replayed from a list of button presses, the same way a match is replayed from its darts.
// play(log, opt) says what to throw at next, which buttons to show, and the score so far.
// auto(state, throwAt, sigma) plays one step as the computer, which is how "par for your average" is worked out.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./bot.js'));

const SKILLS = { warm: 'Warm up', scoring: 'Scoring', doubles: 'Doubles', finishing: 'Finishing', test: 'The full test' };
const HITS = [[0, 'None'], [1, '1 hit'], [2, '2 hits'], [3, '3 hits']];
const nameOf = n => n === 25 ? 'Bull' : String(n);

// Working through a list of targets in order. Buttons above 10 mean "finished on dart 1, 2 or 3".
function inOrder(list) {
  return {
    play(log) {
      let at = 0, darts = 0;
      for (const v of log) if (v > 10) { at = list.length; darts += v - 10; } else { at += v; darts += 3; }
      const togo = list.length - at, keys = [];
      if (togo > 3) keys.push(...HITS);
      else { for (let i = 0; i < togo; i++) keys.push(HITS[i]); for (let d = Math.max(1, togo); d <= 3; d++) keys.push([10 + d, `Done, dart ${d}`]); }
      return { aim: list[at], next: list.slice(at + 1, at + 3), step: at, steps: list.length, score: darts, done: !togo, keys, ask: 'How many did you hit this visit?' };
    },
    auto(s, throwAt) {
      let at = s.step;
      for (let d = 1; d <= 3; d++) if (counts(list[at], throwAt(list[at])) && ++at === list.length) return 10 + d;
      return at - s.step;
    },
  };
}
// Whether a dart did the job: any part of the number for a single, the right ring for the rest
const counts = (want, dart) => want === dart || want === 'S25' && dart === 'D25' || want[0] === 'S' && want !== 'S25' && bed(want) === bed(dart);

// A fixed number of darts at targets that repeat, scored for a treble and a single (or a bull and a 25)
function block(darts, targets, points, keysFor) {
  return {
    play(log, opt) {
      const list = targets(opt), i = log.length, aim = list[i % list.length];
      const of = kind => log.filter((v, j) => v === kind && list[j % list.length] === list[0]).length;
      return { aim, step: i, steps: darts, score: log.reduce((a, v) => a + v, 0), done: i >= darts, keys: keysFor(aim), best: of(points[0]) / Math.max(1, log.length), inBed: log.filter(Boolean).length / Math.max(1, log.length), ask: `Dart ${i % 3 + 1} of 3` };
    },
    auto(s, throwAt) {
      const hit = throwAt(s.aim);
      return hit === s.aim ? points[0] : bed(hit) === bed(s.aim) ? points[1] : 0;
    },
  };
}

// Trying to finish a number in so many darts, as the computer would. Gives the darts used, or 0 if it didn't.
function tryOut(left, darts, throwAt, sigma) {
  for (let used = 0; used < darts;) {
    const before = left;
    for (let hand = 3; hand; hand--) {
      const hit = throwAt(aimAtScore({ left, darts: hand, sigma })), then = left - worth(hit);
      used++;
      if (!then && isDouble(hit)) return used;
      if (then < 2) { left = before; used += hand - 1; break; }
      left = then;
    }
  }
  return 0;
}

const JDC = [];
for (let n = 10; n <= 15; n++) JDC.push(...['', '', ''].map(() => ({ part: 1, n })));
for (let n = 1; n <= 20; n++) JDC.push({ part: 2, n });
JDC.push({ part: 2, n: 25 });
for (let n = 15; n <= 20; n++) JDC.push(...['', '', ''].map(() => ({ part: 3, n })));
const SHIRTS = [[0, 'White', 'beginner'], [150, 'Purple', 'finding your feet'], [300, 'Yellow', 'improver'], [450, 'Green', 'league'], [600, 'Blue', 'league, division 1'], [700, 'Red', 'super league'], [850, 'Black', 'county']];

const DRILLS = [
  {
    id: 'line', name: 'Line check', skill: 'warm', mins: 3, darts: 21, max: 21,
    what: '21 darts at the 20 bed. Any part of it counts.',
    how: ['Seven visits, all at the 20.', 'Don’t chase the treble. You’re checking that the dart goes where you look.', 'Enter how many of the three landed anywhere in the 20.'],
    why: 'It shows whether your line is straight before you start working on anything smaller. If it isn’t, fix that first.',
    par: '15 or more is the mark to aim for.', from: 'A routine passed round the DartsNutz forum',
    play: log => ({ aim: 'S20', step: log.length, steps: 7, score: sum(log), done: log.length >= 7, keys: HITS, ask: 'How many landed in the 20?' }),
    auto: (s, throwAt) => [1, 2, 3].filter(() => bed(throwAt('T20')) === 20).length,
  },
  {
    id: 'clock', name: 'Round the clock', skill: 'warm', mins: 6, low: true, unit: 'darts',
    what: 'Hit 1 to 20 in order, then the bull.',
    how: ['You can’t move on until you’ve hit the number you’re on.', 'Any part of the number counts, and the 25 counts as the bull.', 'Fewest darts wins.'],
    why: 'It gets your arm loose and makes you move your aim round the whole board, not just the 20.',
    from: 'Recommended as a five minute warm-up by Harrows',
    opts: { key: 'part', name: 'Aim for', list: [['S', 'Singles'], ['D', 'Doubles'], ['T', 'Trebles']] },
    ...(() => {
      const list = part => [...Array(20)].map((_, i) => part + (i + 1)).concat(part === 'S' ? 'S25' : 'D25'), kinds = { S: inOrder(list('S')), D: inOrder(list('D')), T: inOrder(list('T')) };
      return { play: (log, opt) => kinds[opt.part ?? 'S'].play(log), auto: (s, throwAt, sigma, opt) => kinds[opt.part ?? 'S'].auto(s, throwAt) };
    })(),
  },
  {
    id: 'treble', name: 'Treble block', skill: 'scoring', mins: 6, darts: 30, max: 90,
    what: '30 darts at one treble. 3 points for the treble, 1 for the single.',
    how: ['Ten visits, all at the same treble.', 'Enter each dart as you pull it out.', 'Write nothing off: a single is still a point.'],
    why: 'This is where most of your average comes from. Turn one more single into a treble every ten visits and your scoring goes up by 4 points a visit.',
    from: 'Harrows and others: count your hits, then beat the number next week',
    opts: { key: 'n', name: 'Treble', list: [[20, '20'], [19, '19'], [18, '18'], [17, '17']] },
    ...block(30, opt => ['T' + (opt.n ?? 20)], [3, 1], aim => [[0, 'Miss'], [1, `Single ${bed(aim)}`], [3, `Treble ${bed(aim)}`]]),
  },
  {
    id: 'big167', name: 'The 167', skill: 'scoring', mins: 6, darts: 30, max: 90,
    what: 'Treble 20, treble 19, bull. Ten visits, a different target every dart.',
    how: ['First dart at treble 20, second at treble 19, third at the bull, whatever the last one did.', '3 points for a treble or the bull, 1 for the single or the 25.', 'Reset your feet and eyes each time you switch.'],
    why: 'In a match you almost never throw three darts at the same thing. This practises the switch, and it’s the 167 finish.',
    from: 'Used by GoDartsPro as a switching game',
    ...block(30, () => ['T20', 'T19', 'D25'], [3, 1], aim => aim === 'D25' ? [[0, 'Miss'], [1, '25'], [3, 'Bull']] : [[0, 'Miss'], [1, `Single ${bed(aim)}`], [3, `Treble ${bed(aim)}`]]),
  },
  {
    id: 'bull', name: 'Bull block', skill: 'scoring', mins: 6, darts: 30, max: 60,
    what: '30 darts at the bull. 2 points for the bull, 1 for the 25.',
    how: ['Ten visits, all at the middle.', 'Enter each dart as you pull it out.'],
    why: 'It wins you the throw at the start of a match, and it’s the way out when a single leaves you 50.',
    from: 'A standard 30 dart bull drill',
    ...block(30, () => ['D25'], [2, 1], () => [[0, 'Miss'], [1, '25'], [2, 'Bull']]),
  },
  {
    id: 'bobs27', name: 'Bob’s 27', skill: 'doubles', mins: 8, darts: 63, max: 1437,
    what: 'Three darts at every double from 1 to 20, then the bull. Misses cost you.',
    how: ['Start on 27 points.', 'Each hit adds the value of the double, so double 7 is worth 14.', 'Miss with all three and that value comes off.', 'The classic rule is that you’re out if you drop below zero. Choose Play on to practise every double regardless.'],
    why: 'Doubles practice with something at stake on every visit, which is as close as you’ll get to match pressure on your own.',
    par: 'Getting to double 20 without going out is solid league standard.', from: 'Named after Bob Anderson, the 1988 world champion',
    opts: { key: 'rule', name: 'Below zero', list: [['out', 'You’re out'], ['on', 'Play on']] },
    play(log, opt) {
      let score = 27, i = 0, out = false;
      for (const hits of log) { const v = i === 20 ? 50 : (i + 1) * 2; score += hits ? hits * v : -v; i++; if (score < 0 && opt.rule !== 'on') { out = true; break; } }
      const n = i >= 20 ? 25 : i + 1;
      return { aim: 'D' + n, step: i, steps: 21, score: out ? 0 : score, done: out || i >= 21, keys: HITS, ask: `Each hit is worth ${n === 25 ? 50 : n * 2}`, note: out ? `Out on double ${i}` : '' };
    },
    auto: (s, throwAt) => [1, 2, 3].filter(() => throwAt(s.aim) === s.aim).length,
  },
  {
    id: 'one', name: 'One double', skill: 'doubles', mins: 5, darts: 30, max: 30,
    what: '30 darts at your favourite double. Count the hits.',
    how: ['Pick the double you like to finish on.', 'Ten visits, all at that double.', 'Do the doubles either side another day, so you’re not stuck when yours is blocked.'],
    why: 'You need one double you trust. This tells you which one that really is, instead of which one you think it is.',
    from: 'Harrows call this the drill that wins the most legs',
    opts: { key: 'n', name: 'Double', list: [[20, '20'], [16, '16'], [18, '18'], [12, '12'], [10, '10'], [8, '8'], [25, 'Bull']] },
    play: (log, opt) => ({ aim: 'D' + (opt.n ?? 20), step: log.length, steps: 10, score: sum(log), done: log.length >= 10, keys: HITS, ask: 'How many did you hit this visit?' }),
    auto: (s, throwAt) => [1, 2, 3].filter(() => throwAt(s.aim) === s.aim).length,
  },
  {
    id: 'ladder', name: 'Down the ladder', skill: 'doubles', mins: 8, low: true, unit: 'darts',
    what: 'Double 20, 10, 5, then 16, 8, 4, 2, 1. Hit each one to move on.',
    how: ['Start on double 20 and stay there until you hit it.', 'Then 10 and 5, then 16, 8, 4, 2 and 1.', 'Fewest darts wins.'],
    why: 'These are the doubles you land on when you miss inside. Hit single 20 going for tops and you’re on double 10. It’s also why 32 is such a good number: you can miss inside four times and still have a shot.',
    from: 'Based on the Doubles Breakdown from Darts Checkout Assistant',
    ...inOrder(['D20', 'D10', 'D5', 'D16', 'D8', 'D4', 'D2', 'D1']),
  },
  {
    id: 'c121', name: 'The 121', skill: 'finishing', mins: 10, max: 170,
    what: 'Nine darts to finish 121. Do it and go up one, miss and drop back one.',
    how: ['Three visits at each number. If you bust, start the next visit from where that one began.', 'Finish it and the next number is one higher. Miss and it’s one lower, but never below where you started.', 'Ten goes. Your score is the highest number you finish.'],
    why: 'It includes the set-up darts, which is how doubles really turn up in a match.',
    from: 'One of the best known finishing routines. The nine dart version is from DartsPal',
    opts: { key: 'start', name: 'Start on', list: [[121, '121'], [101, '101'], [81, '81'], [61, '61']] },
    play(log, opt) {
      const start = opt.start ?? 121;
      let n = start, best = 0;
      for (const got of log) { if (got) best = Math.max(best, n); n = nextOut(n, got ? 1 : -1, start); }
      return { out: n, aim: routes(n)[0]?.[0], step: log.length, steps: 10, score: best, done: log.length >= 10, keys: [[0, 'Missed'], [1, 'Got it']], ask: 'Did you finish it in nine darts?' };
    },
    auto: (s, throwAt, sigma) => tryOut(s.out, 9, throwAt, sigma) ? 1 : 0,
  },
  {
    id: 'catch40', name: 'Catch 40', skill: 'finishing', mins: 30, max: 120,
    what: 'Finish every number from 61 to 100, six darts at each. Quicker finishes score more.',
    how: ['Two visits at each number.', 'Out in two darts scores 3, in three darts 2, in four to six darts 1.', 'On 99 a three dart finish scores 3, because it can’t be done in two.', 'Short on time? Stop at 80.'],
    why: 'Every two dart finish you’ll need, including all the ones you avoid.',
    par: '40 is the target the drill is named after. Over 60 is strong and 80 is exceptional.', from: 'John Part, three times world champion',
    opts: { key: 'to', name: 'Go up to', list: [[100, '100'], [80, '80']] },
    play(log, opt) {
      const to = opt.to ?? 100, n = Math.min(61 + log.length, to);
      return { out: n, aim: routes(n)[0]?.[0], step: log.length, steps: to - 60, score: sum(log), done: log.length >= to - 60, keys: [[0, 'Missed'], [1, '4 to 6 darts'], ...n === 99 ? [[3, '3 darts']] : [[2, '3 darts'], [3, '2 darts']]], ask: 'How many darts did it take?' };
    },
    auto(s, throwAt, sigma) { const used = tryOut(s.out, 6, throwAt, sigma); return !used ? 0 : used > 3 ? 1 : used === 3 ? s.out === 99 ? 3 : 2 : 3; },
  },
  {
    id: 'ten', name: 'Ten outs', skill: 'finishing', mins: 8, max: 10,
    what: 'Ten finishes picked at random, six darts at each.',
    how: ['Two visits at each number. You won’t know what’s coming next.', 'Work out the route yourself before you look at the hint.'],
    why: 'Random numbers make you think on the oche the way a match does, and mixing targets seems to stick better the next day than repeating one.',
    from: 'DartsPal suggest a random 41 to 100 like this for the finishing part of a session',
    opts: { key: 'range', name: 'Between', list: [['61-100', '61 and 100'], ['41-60', '41 and 60'], ['101-170', '101 and 170']] },
    deal(opt, random = Math.random) {
      const [low, high] = (opt.range ?? '61-100').split('-').map(Number), list = [];
      while (list.length < 10) { const n = low + Math.floor(random() * (high - low + 1)); if (canFinish(n, 3) && !list.includes(n)) list.push(n); }
      return list;
    },
    play: (log, opt) => ({ out: opt.list[Math.min(log.length, 9)], aim: routes(opt.list[Math.min(log.length, 9)])[0][0], step: log.length, steps: 10, score: sum(log), done: log.length >= 10, keys: [[0, 'Missed'], [1, 'Got it']], ask: 'Did you finish it in six darts?', hide: true }),
    auto: (s, throwAt, sigma) => tryOut(s.out, 6, throwAt, sigma) ? 1 : 0,
  },
  {
    id: 'jdc', name: 'JDC Challenge', skill: 'test', mins: 10, darts: 57, max: 3380,
    what: 'The test used to grade juniors, from a white shirt to a black one. 57 darts.',
    how: ['Part 1: three darts at each number from 10 to 15. Singles, doubles and trebles score their value, and one of each is a Shanghai for 100 extra.', 'Part 2: one dart at every double from 1 to 20, then the bull. 50 for each double, 100 for the bull.', 'Part 3: the same as part 1, from 15 to 20.'],
    why: 'It covers scoring, switching and doubles in ten minutes, so it’s the fairest single number for whether you’re getting better. Do it once a week.',
    from: 'Junior Darts Corporation',
    play(log) {
      let score = 0;
      log.forEach((v, i) => {
        const { part, n } = JDC[i];
        if (part === 2) { score += v ? (n === 25 ? 100 : 50) : 0; return; }
        score += v * n;
        const first = i - (part === 1 ? i % 3 : (i - 39) % 3);
        if (i - first === 2 && new Set(log.slice(first, i + 1)).size === 3 && !log.slice(first, i + 1).includes(0)) score += 100;
      });
      const at = JDC[Math.min(log.length, 56)], shirt = SHIRTS.findLast(([from]) => score >= from);
      return {
        aim: (at.part === 2 ? 'D' : 'T') + at.n, step: log.length, steps: 57, score, done: log.length >= 57, shirt,
        keys: at.part === 2 ? [[0, 'Miss'], [1, at.n === 25 ? 'Bull' : `Double ${at.n}`]] : [[0, 'Miss'], [1, `Single ${at.n}`], [2, `Double ${at.n}`], [3, `Treble ${at.n}`]],
        ask: at.part === 2 ? 'One dart only' : `Dart ${(at.part === 1 ? log.length : log.length - 39) % 3 + 1} of 3`, note: `Part ${at.part} of 3`,
      };
    },
    auto(s, throwAt) { const hit = throwAt(s.aim); return s.aim[0] === 'D' ? +(hit === s.aim) : bed(hit) === bed(s.aim) ? TIMES[hit[0]] : 0; },
  },
];
const drillOf = id => DRILLS.find(d => d.id === id);

// The next number up or down that can actually be finished
function nextOut(n, by, least) {
  let then = n;
  do then += by; while (then < 170 && then > least && !canFinish(then, 3));
  return Math.min(170, Math.max(least, then));
}
const optsOf = (drill, opt = {}) => ({ ...drill.opts && { [drill.opts.key]: drill.opts.list[0][0] }, ...opt, ...drill.deal && !opt.list && { list: drill.deal(opt) } });

// What somebody with this average would usually score: the middle result of a few hundred tries by the computer
function parFor(drill, opt, averageNow, tries = 121) {
  const sigma = sigmaFor(averageNow), throwAt = aim => throwDart(aimOf(aim), sigma).dart, scores = [];
  for (let i = 0; i < tries; i++) {
    const o = optsOf(drill, { ...opt, list: undefined }), log = [];
    for (let s = drill.play(log, o); !s.done && log.length < 400; s = drill.play(log, o)) log.push(drill.auto(s, throwAt, sigma, o));
    scores.push(drill.play(log, o).score);
  }
  return scores.sort((a, b) => a - b)[tries >> 1];
}

/* ---------- sessions ---------- */

// Ready-made practice. "match" is a leg against the computer.
const SESSIONS = [
  { id: 'quick', name: 'Quick 15', mins: 15, steps: ['line', 'one', 'match'], about: 'For a weeknight. Straighten up, hit some doubles, play a leg.' },
  { id: 'thirty', name: 'The 30', mins: 30, steps: ['clock', 'treble', 'bobs27', 'match'], about: 'Warm up, scoring, doubles, then a leg to put it all together. Based on the split Harrows suggest.' },
  { id: 'finish', name: 'Finishing 30', mins: 30, steps: ['line', 'ladder', 'c121', 'ten'], about: 'When you’re getting down to a double first and still losing.' },
];

/* ---------- what to work on ---------- */

// For each average: how far a player's first nine darts are usually ahead of it, and how often they hit a double.
// From the same simulated matches as SKILL, where scoring and finishing are equally good.
const USUAL = [[20, 13.5, .026], [28, 10, .046], [35, 7.8, .077], [44, 6.4, .119], [53, 6, .162], [64, 6, .217], [78, 6.7, .29], [91, 7.5, .354], [105, 7.7, .458]];
function usual(avg) {
  const i = Math.min(USUAL.length - 1, Math.max(1, USUAL.findIndex(([a]) => a >= avg) < 0 ? USUAL.length - 1 : USUAL.findIndex(([a]) => a >= avg)));
  const [a1, g1, d1] = USUAL[i - 1], [a2, g2, d2] = USUAL[i], k = Math.min(1, Math.max(0, (avg - a1) / (a2 - a1)));
  return { gap: g1 + (g2 - g1) * k, doubles: d1 + (d2 - d1) * k };
}

// t is a player's figures. Says which half of the game is holding the average back, or that there isn't enough to go on.
function advise(t) {
  const played = Math.floor(t.darts9 / 9);   // legs of 501, going by the first nines
  if (played < 6) return { kind: 'wait', need: 6 - played };
  const avg = t.points / t.darts * 3, nine = t.points9 / t.darts9 * 3, u = usual(avg), gap = nine - avg, hit = t.tries ? t.outs / t.tries : 0;
  const sure = t.tries >= 40, low = sure && hit < u.doubles * .75, high = sure && hit > u.doubles * 1.3;
  const base = { avg, nine, gap, hit, usualGap: u.gap, usualHit: u.doubles, sure };
  if (gap > u.gap + 3 || low && gap > u.gap - 2) return { kind: 'finishing', ...base };
  if (gap < u.gap - 3 || high && gap < u.gap + 2) return { kind: 'scoring', ...base };
  return { kind: 'even', ...base };
}

if (typeof module === 'object') module.exports = { SKILLS, DRILLS, SHIRTS, SESSIONS, drillOf, optsOf, parFor, usual, advise };
