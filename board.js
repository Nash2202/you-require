'use strict';
// The dartboard: where everything is, and where a thrown dart ends up.
// Distances are millimetres from the middle of the bull, x to the right and y down.
//
// A dart is written as a letter and a number: S20 single 20, D16 double 16, T19 treble 19,
// S25 the outer bull, D25 the bull (it counts as a double), and M for a miss.

const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RING = { bull: 6.35, outer: 15.9, treble: [99, 107], double: [162, 170] };

const TIMES = { S: 1, D: 2, T: 3 };
const worth = dart => dart === 'M' ? 0 : TIMES[dart[0]] * +dart.slice(1);
const bed = dart => dart === 'M' ? 0 : +dart.slice(1);
const isDouble = dart => dart[0] === 'D';
const isDart = dart => dart === 'M' || /^([SDT]([1-9]|1\d|20)|[SD]25)$/.test(dart);

// How a dart is written on screen
const short = dart => dart === 'M' ? 'Miss' : dart === 'D25' ? 'Bull' : dart[0] === 'S' ? dart.slice(1) : dart;
function spoken(dart) {
  if (dart === 'M') return 'a miss';
  if (dart === 'D25') return 'the bull';
  if (dart === 'S25') return 'the 25';
  return `${{ S: 'single', D: 'double', T: 'treble' }[dart[0]]} ${dart.slice(1)}`;
}

// Which bed a point is in
function landed(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RING.bull) return 'D25';
  if (r <= RING.outer) return 'S25';
  if (r > RING.double[1]) return 'M';
  const n = ORDER[Math.floor(((Math.atan2(x, -y) * 180 / Math.PI + 369) % 360) / 18)];
  if (r >= RING.treble[0] && r <= RING.treble[1]) return 'T' + n;
  return (r >= RING.double[0] ? 'D' : 'S') + n;
}

// The middle of a bed. Singles are aimed at the big part, between the treble and the double.
function middle(dart) {
  const n = bed(dart);
  if (!n || n === 25) return [0, 0];
  const r = { S: 134.5, D: 166, T: 103 }[dart[0]], a = ORDER.indexOf(n) * Math.PI / 10;
  return [r * Math.sin(a), -r * Math.cos(a)];
}

/* ---------- throwing ---------- */

// Darts scatter round the target in a bell curve. sigma is how widely, in mm: about 8 for a top professional, 25 for a pub player.
function bell(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}
function throwDart(target, sigma, random = Math.random) {
  const [x, y] = middle(target);
  const at = [x + sigma * bell(random), y + sigma * bell(random)];
  return { dart: landed(...at), at };
}

// The chance of every result when aiming at a bed: [[dart, chance], ...], likeliest first.
// The board looks the same from every number, so each kind is only worked out once.
function odds(sigma) {
  const kinds = {}, kept = {}, reach = 4 * sigma, step = Math.min(1.5, sigma / 6);
  const work = kind => {
    const [cx, cy] = middle(kind === 'B' ? 'D25' : kind + '20'), sums = {};
    let total = 0;
    for (let dx = -reach + step / 2; dx < reach; dx += step) {
      const px = Math.exp(-(dx ** 2) / (2 * sigma ** 2));
      for (let dy = -reach + step / 2; dy < reach; dy += step) {
        const p = px * Math.exp(-(dy ** 2) / (2 * sigma ** 2)), hit = landed(cx + dx, cy + dy);
        sums[hit] = (sums[hit] ?? 0) + p;
        total += p;
      }
    }
    return Object.entries(sums).map(([dart, p]) => [dart, p / total]);
  };
  return target => {
    if (kept[target]) return kept[target];
    const n = bed(target), kind = n === 25 ? 'B' : target[0], turn = n === 25 ? 0 : ORDER.indexOf(n);
    const list = (kinds[kind] ??= work(kind)).map(([dart, p]) => {
      const m = bed(dart);
      return [!m || m === 25 ? dart : dart[0] + ORDER[(ORDER.indexOf(m) + turn) % 20], p];
    });
    return kept[target] = list.filter(([, p]) => p > 1e-6).sort((a, b) => b[1] - a[1]);
  };
}

if (typeof module === 'object') module.exports = { ORDER, RING, TIMES, worth, bed, isDouble, isDart, short, spoken, landed, middle, throwDart, odds };
