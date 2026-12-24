'use strict';
// Checkouts: the usual routes, which numbers can be finished, and a solver that works out
// the best thing to aim at from any score, for any standard of player.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'));

/* ---------- the usual routes ---------- */

// From three darts, as printed on most checkout cards. The first route is the main one, the rest are common alternatives.
// A bare number is a single, 25 the outer bull and B the bull.
const CARD = `170 T20 T20 B
167 T20 T19 B
164 T20 T18 B|T19 T19 B
161 T20 T17 B
160 T20 T20 D20
158 T20 T20 D19
157 T20 T19 D20
156 T20 T20 D18
155 T20 T19 D19
154 T20 T18 D20|T19 T19 D20
153 T20 T19 D18
152 T20 T20 D16
151 T20 T17 D20
150 T20 T18 D18|T19 T19 D18
149 T20 T19 D16
148 T20 T20 D14|T19 T17 D20
147 T20 T17 D18|T19 T18 D18
146 T20 T18 D16|T19 T19 D16
145 T20 T19 D14|T20 T15 D20
144 T20 T20 D12
143 T20 T17 D16|T19 T18 D16
142 T20 T14 D20|T19 T19 D14
141 T20 T19 D12|T20 T15 D18
140 T20 T20 D10|T20 T16 D16
139 T20 T13 D20|T19 T14 D20
138 T20 T18 D12|T19 T19 D12
137 T20 T19 D10|T19 T16 D16
136 T20 T20 D8
135 T20 T17 D12|25 T20 B|B T15 D20
134 T20 T14 D16|T20 T16 D13
133 T20 T19 D8
132 T20 T16 D12|25 T19 B|B B D16
131 T20 T13 D16|T19 T14 D16
130 T20 T20 D5|T20 20 B
129 T19 T16 D12|T19 T20 D6|25 T18 B
128 T18 T14 D16|T20 T20 D4|T18 T18 D10
127 T20 T17 D8
126 T19 T19 D6|T19 19 B
125 25 T20 D20|T20 T19 D4|B 25 B
124 T20 T16 D8|T20 T14 D11
123 T19 T16 D9
122 T18 T18 D7|T18 18 B
121 T20 T11 D14|25 T20 D18|T17 T20 D5
120 T20 20 D20
119 T19 T12 D13|T20 19 D20|T19 T10 D16
118 T20 18 D20
117 T20 17 D20|T19 20 D20
116 T20 16 D20|T19 19 D20
115 T20 15 D20|T19 18 D20
114 T20 14 D20|T19 17 D20
113 T20 13 D20|T19 16 D20
112 T20 12 D20|T20 20 D16
111 T20 11 D20|T20 19 D16
110 T20 10 D20|T20 18 D16|T20 B
109 T20 9 D20|T20 17 D16
108 T20 16 D16|T19 19 D16|T20 8 D20
107 T19 18 D16|T20 15 D16|T19 B
106 T20 14 D16|T20 10 D18|T20 6 D20
105 T20 13 D16|T19 16 D16|T20 5 D20
104 T18 18 D16|T19 15 D16|T18 B
103 T19 10 D18|T20 11 D16|T19 6 D20
102 T20 10 D16|T19 13 D16|T20 6 D18
101 T17 10 D20|T20 9 D16|T19 12 D16|T17 B
100 T20 D20
99 T19 10 D16|T19 6 D18
98 T20 D19
97 T19 D20
96 T20 D18
95 T19 D19|T20 3 D16|B 13 D16
94 T18 D20
93 T19 D18
92 T20 D16
91 T17 D20
90 T18 D18|T20 D15
89 T19 D16
88 T20 D14|T16 D20
87 T17 D18
86 T18 D16
85 T15 D20|T19 D14
84 T20 D12|T16 D18
83 T17 D16
82 B D16|T14 D20
81 T19 D12|T15 D18
80 T20 D10|T16 D16
79 T19 D11|T13 D20
78 T18 D12
77 T19 D10|T15 D16
76 T20 D8|T16 D14
75 T17 D12
74 T14 D16|T18 D10
73 T19 D8
72 T16 D12|T20 D6
71 T13 D16
70 T18 D8|T10 D20|20 B
69 T19 D6|T15 D12
68 T20 D4|T16 D10
67 T17 D8|T9 D20
66 T10 D18|T14 D12|T16 D9
65 25 D20|T19 D4|T15 D10
64 T16 D8|T14 D11
63 T13 D12|T17 D6
62 T10 D16|T12 D13
61 T15 D8|25 D18|T7 D20
60 20 D20
59 19 D20
58 18 D20
57 17 D20
56 16 D20
55 15 D20
54 14 D20
53 13 D20
52 12 D20|20 D16
51 11 D20|19 D16
50 10 D20|18 D16|B
49 9 D20|17 D16
48 16 D16|8 D20
47 15 D16|7 D20
46 6 D20|14 D16|10 D18
45 13 D16|5 D20
44 12 D16|4 D20
43 11 D16|3 D20
42 10 D16|6 D18
41 9 D16|1 D20
39 7 D16
37 5 D16
35 3 D16
33 1 D16
31 15 D8
29 13 D8
27 11 D8|19 D4
25 9 D8
23 7 D8
21 5 D8
19 3 D8|11 D4
17 1 D8|9 D4
15 7 D4
13 5 D4
11 3 D4
9 1 D4
7 3 D2
5 1 D2
3 1 D1`;

// With two darts in hand, 61 to 70 is different: pick the treble whose single leaves 50, so a single still gives you a shot at the bull.
const TWO = `70 T20 D5|T18 D8|T10 D20
69 T19 D6|T15 D12
68 T18 D7|T20 D4|T12 D16
67 T17 D8|T9 D20
66 T16 D9|T14 D12|T10 D18
65 25 D20|T15 D10|T11 D16
64 T14 D11|T16 D8
63 T13 D12|25 D19
62 T12 D13|T10 D16
61 25 D18|T11 D14|T15 D8`;

const dartOf = text => text === 'B' ? 'D25' : /^\d/.test(text) ? 'S' + text : text;
const readCard = card => Object.fromEntries(card.split('\n').map(line => {
  const [left, ...rest] = line.split(' ');
  return [left, rest.join(' ').split('|').map(route => route.split(' ').map(dartOf))];
}));
const THREE_DARTS = readCard(CARD), TWO_DARTS = readCard(TWO);
for (let n = 1; n <= 20; n++) THREE_DARTS[n * 2] = [['D' + n]];

const NO_FINISH = [169, 168, 166, 165, 163, 162, 159];   // the bogey numbers: under 170, but no three darts will do it

/* ---------- what can be finished ---------- */

const EVERY = ['M', 'S25', 'D25'];
for (let n = 1; n <= 20; n++) EVERY.push('S' + n, 'D' + n, 'T' + n);
const SCORES = [...new Set(EVERY.map(worth))].filter(Boolean);

const endsOn = { double: isDouble, master: dart => 'DT'.includes(dart[0]), straight: dart => dart !== 'M' };
const lowest = rule => rule === 'straight' ? 1 : 2;   // the least you can leave without being bust

const LAST = Object.fromEntries(Object.keys(endsOn).map(rule => [rule, new Set(EVERY.filter(endsOn[rule]).map(worth))]));
const kept = new Map();
function canFinish(left, darts, rule = 'double') {
  if (left < lowest(rule) || darts < 1 || left > 180) return false;
  if (LAST[rule].has(left)) return true;
  if (darts === 1) return false;
  const key = left + '/' + darts + '/' + rule;
  if (!kept.has(key)) kept.set(key, SCORES.some(score => canFinish(left - score, darts - 1, rule)));
  return kept.get(key);
}

/* ---------- the solver ---------- */

const AIMS = [];
for (const kind of 'TSD') for (let n = 20; n; n--) AIMS.push(kind + n);
AIMS.push('D25');   // aiming at the 25 and at the bull are the same throw
const FAR_AIMS = ['T20', 'T19', 'T18', 'T17', 'D25'];
const aimOf = dart => dart === 'S25' ? 'D25' : dart;

// Works out, from every score with one, two or three darts in hand, the target that finishes the leg in the fewest visits on average,
// allowing for how often a player of this standard misses and where those misses go.
function solver(sigma, rule = 'double', top = 501) {
  const spread = odds(sigma), least = lowest(rule), aims = {};
  for (const aim of AIMS) aims[aim] = spread(aim).map(([dart, p]) => [worth(dart), endsOn[rule](dart), p]);
  const visits = [0, 1, 2, 3].map(() => new Float64Array(top + 1));   // visits[darts in hand][score]: visits still to come after this one
  const chance = [0, 1, 2, 3].map(() => new Float64Array(top + 1));   // the chance of finishing in this visit
  const pick = [0, 1, 2, 3].map(() => []);
  const choices = left => left > 190 ? FAR_AIMS : AIMS;

  // The visits still to come if you aim here, written as a + b × (what it would be from this same score next visit),
  // because a miss or a bust brings you back to where you were
  function look(aim, left, darts, now) {
    let a = 0, b = 0;
    for (const [score, ends, p] of aims[aim]) {
      const then = left - score;
      if (!then && ends) continue;
      if (then < least) { a += p; b += p; }
      else if (darts === 1) { a += p; if (score) a += p * visits[3][then]; else b += p; }
      else if (score) a += p * visits[darts - 1][then];
      else { a += p * now[darts - 1][0]; b += p * now[darts - 1][1]; }
    }
    return [a, b];
  }
  function finish(aim, left, darts) {
    let c = 0;
    for (const [score, ends, p] of aims[aim]) {
      const then = left - score;
      if (!then && ends) c += p; else if (then >= least && darts > 1) c += p * chance[darts - 1][then];
    }
    return c;
  }
  for (let left = least; left <= top; left++) {
    let again = left > least ? visits[3][left - 1] + 1 : 20, before = '';
    for (let round = 0; round < 40; round++) {
      const now = [], best = [];
      for (let darts = 1; darts <= 3; darts++) {
        let low = Infinity;
        for (const aim of choices(left)) {
          const [a, b] = look(aim, left, darts, now), v = a + b * again;
          if (v < low - 1e-12) { low = v; now[darts] = [a, b]; best[darts] = aim; }
        }
      }
      again = now[3][0] / (1 - now[3][1]);
      for (let darts = 1; darts <= 3; darts++) { visits[darts][left] = now[darts][0] + now[darts][1] * again; pick[darts][left] = best[darts]; }
      if (best.join() === before) break;
      before = best.join();
    }
    for (let darts = 1; darts <= 3; darts++) chance[darts][left] = finish(pick[darts][left], left, darts);
  }
  return {
    sigma, rule,
    best: (left, darts) => pick[darts][left],
    visits: (left, darts = 3) => visits[darts][left] + 1,
    chance: (left, darts = 3) => chance[darts][left] ?? 0,
    // Every target, best first: how many extra visits it costs against the best one, and the chance of finishing in this visit
    rank(left, darts) {
      const now = [0, 1, 2].map(d => [visits[d][left], 0]);
      return choices(left).map(aim => {
        const [a, b] = look(aim, left, darts, now);
        return { aim, cost: Math.max(0, a + b * visits[3][left] - visits[darts][left]), chance: finish(aim, left, darts) };
      }).sort((x, y) => x.cost - y.cost);
    },
  };
}
const solved = new Map();
function solve(sigma, rule = 'double', top = 501) {
  const key = sigma.toFixed(2) + rule + top;
  if (!solved.has(key)) { if (solved.size > 12) solved.clear(); solved.set(key, solver(sigma, rule, top)); }
  return solved.get(key);
}

/* ---------- which route to show ---------- */

const GOOD = 9;   // the standard the outs are taught at: a strong county player, for whom the choice of route matters

// The routes worth knowing with this many darts in hand, best known first. An empty list means it can't be finished from here.
function routes(left, darts = 3, like = '') {
  if (!canFinish(left, darts)) return [];
  const list = (darts === 2 && TWO_DARTS[left] || THREE_DARTS[left] || []).filter(route => route.length <= darts);
  if (!like) return list;
  return [...list].sort((a, b) => (b.at(-1) === like) - (a.at(-1) === like));   // routes ending on a favourite double go first
}

// What to throw next: the first dart of the route if it's on, or the best way to leave something
function nextDart(left, darts, like = '') {
  return routes(left, darts, like)[0]?.[0] ?? solve(GOOD, 'double', 260).best(Math.min(left, 260), darts);
}

// Marks an answer in the outs trainer. "spot" is as good as it gets, "fine" works but gives something away, "no" is a poor choice.
function mark(left, darts, dart) {
  const ranked = solve(GOOD, 'double', 260).rank(left, darts), mine = ranked.find(r => r.aim === aimOf(dart));
  const on = canFinish(left, darts), listed = routes(left, darts).findIndex(route => aimOf(route[0]) === aimOf(dart));
  const kills = left - worth(dart) < 2 && !(left === worth(dart) && isDouble(dart));
  const spot = mine.cost <= .02 || listed === 0 || listed > 0 && mine.cost <= .045;
  const grade = kills ? 'no' : spot ? 'spot' : mine.cost <= (on ? .085 : .06) ? 'fine' : 'no';
  return { grade, cost: mine.cost, chance: mine.chance, best: ranked[0] };
}

// What a dart leaves, in words
function leaves(left, darts, dart) {
  const then = left - worth(dart), more = darts - 1;
  if (!then) return isDouble(dart) ? 'is the finish' : 'is bust, because you have to end on a double';
  if (then < 2) return then === 1 ? 'leaves 1, so you’re bust' : 'is bust';
  const count = ['', 'one dart', 'two darts'][more];
  if (!more) return NO_FINISH.includes(then) ? `leaves ${then}, a bogey number` : then > 170 ? `leaves ${then}, too many to finish next time` : `leaves ${then} for next time`;
  const [route] = routes(then, more);
  if (!route && !canFinish(left, darts)) return `leaves ${then}`;   // it was never on, so don't harp on about it
  return route ? `leaves ${then}: ${route.map(short).join(', ')}` : `leaves ${then}, no finish with ${count}`;
}

if (typeof module === 'object') module.exports = { THREE_DARTS, TWO_DARTS, NO_FINISH, GOOD, SCORES, LAST, canFinish, solver, solve, routes, nextDart, mark, leaves, aimOf, lowest, endsOn };
