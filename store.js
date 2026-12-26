'use strict';
// Saving. Everything lives on this device, in the browser's own storage, split up so that
// entering a score only rewrites the match being played and not years of history.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./games.js'), require('./drills.js'));

const KEY = 'you-require', OLD_KEY = 'the-darts-hub';   // it started out as The Darts Hub, so anything saved under that name still loads
const FRESH = () => ({
  players: [], matches: [], drills: [], outs: {},
  set: { me: '', caller: false, hints: true, ask: true, pad: 'total', form: 10, setup: null, quiz: { range: '61-100', hand: 3 }, crowd: { who: null, lives: 7, wickets: 11, bowl: 'all' } },   // nobody's been picked for Killer or Cricket yet
  live: {},   // what's being played right now: { match, drill, session }
});
let db = FRESH();

/* ---------- a match, packed small ---------- */

// "T20.S5.M" for darts, "60/3/0" for a typed total, "b/3/1" for a typed bust
const packVisit = v => isTotal(v) ? `${v.bust ? 'b' : v.got}/${v.used}/${v.tries ?? 0}` : v.join('.');
function readVisit(text) {
  if (!text.includes('/')) { const darts = text.split('.'); return darts.length <= 3 && darts.every(isDart) ? darts : null; }
  const [got, used, tries] = text.split('/'), bust = got === 'b';
  if (!bust && !possibleScore(+got) || !(used >= 1 && used <= 3) || !(tries >= 0 && tries <= 3)) return null;
  return { got: bust ? 0 : +got, used: +used, tries: +tries, ...bust && { bust: true } };
}
const packMatch = ({ log, ...rest }) => ({ ...rest, log: log.map(packVisit).join(' ') });

/* ---------- checking what's read back in, because a backup file could hold anything ---------- */

const words = (v, most) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const within = (v, low, high, or) => { const n = Math.round(+v); return n >= low && n <= high ? n : or; };
const oneOf = (v, list) => list.includes(v) ? v : list[0];
const isId = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);

const OPTS = {
  x01: (o, n) => ({
    start: within(o.start, 2, 1001, 501), legs: within(o.legs, 1, 25, 1), sets: within(o.sets, 1, 13, 1),
    in: oneOf(o.in, ['straight', 'double']), out: oneOf(o.out, ['double', 'master', 'straight']),
    ...Array.isArray(o.starts) && o.starts.length === n && { starts: o.starts.map(v => within(v, 2, 1001, 501)) },
  }),
  innings: o => ({ wickets: within(o.wickets, 1, 20, 11), bowl: oneOf(o.bowl, ['all', 'one']), ...o.wides === true && { wides: true } }),
  cricket: o => ({ style: oneOf(o.style, ['standard', 'cutthroat', 'quick']), numbers: oneOf(o.numbers, ['short', 'long']) }),
  clock: o => ({ part: oneOf(o.part, ['any', 'double', 'treble']) }),
  shanghai: o => ({ rounds: within(o.rounds, 1, 20, 7) }),
  halve: () => ({}),
  killer: (o, n) => {   // everybody chooses in turn, so there might not be a number for all of them yet
    const got = Array.isArray(o.numbers) ? o.numbers : [], fine = got.length <= n && new Set(got).size === got.length && got.every(v => ORDER.includes(v));
    if (o.trebles === true) return { lives: within(o.lives, 1, 20, 7), trebles: true, numbers: fine ? [...got] : [] };
    return { lives: within(o.lives, 1, 9, 3), numbers: fine && got.length === n ? got : [...Array(n)].map((_, i) => i + 1) };
  },
  high: o => ({ rounds: within(o.rounds, 1, 30, 7) }),
};
const CROWD = 20;   // the most who can play Killer, because that's how many numbers there are. Cricket uses the same list of people
function tidyMatch(m) {
  if (!m || !isId(m.id) || !GAMES[m.game] || !Array.isArray(m.who) || m.who.length < (m.game === 'innings' ? 2 : 1) || m.who.length > (['killer', 'innings'].includes(m.game) ? CROWD : 8)) return null;
  // Somebody who's only there for the night has a name and nothing else
  const who = m.who.map(w => w && ('bot' in w ? { bot: within(w.bot, 10, 115, 40), name: words(w.name, 20) || 'Computer' } : w.guest ? { guest: true, name: words(w.name, 20) || 'Guest' } : isId(w.id) && { id: w.id, name: words(w.name, 20) || 'Player' }));
  if (!who.every(Boolean)) return null;
  const log = (Array.isArray(m.log) ? m.log.map(v => typeof v === 'string' ? v : packVisit(v)) : String(m.log ?? '').split(' ').filter(Boolean)).map(readVisit);
  if (!log.every(Boolean)) return null;
  const out = { id: m.id, at: +m.at || Date.now(), game: m.game, opt: OPTS[m.game](m.opt ?? {}, who.length), who, log, ...m.stopped && { stopped: true } };
  try { play(out); } catch { return null; }
  return out;
}
function tidyDrill(d) {
  const drill = drillOf(d?.id);
  if (!drill || !isId(d.who) || !Number.isFinite(d.score)) return null;
  return { id: d.id, who: d.who, at: +d.at || Date.now(), score: Math.round(d.score), opt: words(d.opt, 12), ...Number.isFinite(d.rate) && { rate: d.rate } };
}
function tidyOuts(outs) {
  const all = {};
  for (const [id, o] of Object.entries(outs ?? {})) {
    if (!isId(id) || !o) continue;
    const box = {}, best = {};
    for (const [n, v] of Object.entries(o.box ?? {})) if (+n >= 2 && +n <= 170 && v >= 0 && v <= 4) box[+n] = Math.round(v);
    for (const mode of ['clock', 'left', 'walk', 'bogey']) if (o.best?.[mode] > 0) best[mode] = Math.round(o.best[mode]);
    all[id] = { box, best };
  }
  return all;
}
function tidy(raw) {
  const out = FRESH(), once = (list, key) => { const seen = new Set(); return list.filter(x => x && !seen.has(x[key]) && seen.add(x[key])); };
  out.players = once((raw?.players ?? []).map(p => isId(p?.id) ? { id: p.id, name: words(p.name, 20) || 'Player', guess: within(p.guess, 10, 115, 40), like: ['D20', 'D16'].includes(p.like) ? p.like : '', at: +p.at || Date.now() } : null), 'id');
  out.matches = once((raw?.matches ?? []).map(tidyMatch), 'id').sort((a, b) => a.at - b.at);
  out.drills = (raw?.drills ?? []).map(tidyDrill).filter(Boolean).sort((a, b) => a.at - b.at);
  out.outs = tidyOuts(raw?.outs);
  const s = raw?.set ?? {}, crowd = s.crowd ?? s.killer;   // Killer had it to itself for an afternoon
  Object.assign(out.set, {
    me: out.players.some(p => p.id === s.me) ? s.me : out.players[0]?.id ?? '', caller: !!s.caller, hints: s.hints !== false, ask: s.ask !== false,
    pad: oneOf(s.pad, ['total', 'dart']), form: [5, 10, 20, 0].includes(s.form) ? s.form : 10, setup: s.setup && typeof s.setup === 'object' ? s.setup : null,
    quiz: { range: oneOf(s.quiz?.range, ['61-100', '41-60', '101-130', '131-170', 'all', 'shaky']), hand: s.quiz?.hand === 2 ? 2 : 3 },
    crowd: { lives: within(crowd?.lives, 1, 20, 7), wickets: within(crowd?.wickets, 1, 20, 11), bowl: oneOf(crowd?.bowl, ['all', 'one']), who: Array.isArray(crowd?.who) ? crowd.who.map(w => w?.bot ? { bot: true } : out.players.some(p => p.id === w?.id) ? { id: w.id } : { name: words(w?.name, 20) }).filter(w => w.bot || w.id || w.name).slice(0, CROWD) : null },
  });
  return out;
}

/* ---------- reading and writing ---------- */

// This phone's end of a match being played with another phone (online.js)
const isLink = o => o?.room?.length === 22 && (o.me === 0 || o.me === 1) && Array.isArray(o.people) && o.people.length > 0 && o.people.every(p => isId(p?.id)) && o.rev > 0 && Array.isArray(o.order);

const PARTS = {
  core: () => ({ app: KEY, version: 1, players: db.players, outs: db.outs, set: db.set }),
  matches: () => db.matches.map(packMatch),
  drills: () => db.drills,
  live: () => ({ ...db.live, ...db.live.match && { match: packMatch(db.live.match) } }),
};
const spot = part => part === 'core' ? KEY : `${KEY}-${part}`;

function load() {
  const read = part => { try { return JSON.parse(localStorage.getItem(spot(part)) ?? localStorage.getItem(spot(part).replace(KEY, OLD_KEY))); } catch { return null; } };
  const core = read('core') ?? {}, live = read('live') ?? {};
  db = tidy({ ...core, matches: read('matches') ?? [], drills: read('drills') ?? [] });
  const match = tidyMatch(live.match), drill = drillOf(live.drill?.id) && Array.isArray(live.drill.log) ? live.drill : null;
  db.live = { ...match && { match }, ...drill && { drill }, ...live.session?.steps && { session: live.session }, ...live.view && { view: live.view, seen: +live.seen || 0 }, ...isLink(live.online) && { online: live.online }, ...Array.isArray(live.wipe) && { wipe: live.wipe.filter(path => /^(codes|rooms)\/[\w-]+$/.test(path)) } };
}
function save(...parts) {
  try {
    for (const part of parts) localStorage.setItem(spot(part), JSON.stringify(PARTS[part]()));
    if (!save.asked) { save.asked = true; navigator.storage?.persist?.().catch(() => {}); }   // asks the browser not to clear this out when space is tight
    return true;
  } catch { save.failed?.(); return false; }
}
const backup = () => JSON.stringify({ ...PARTS.core(), matches: PARTS.matches(), drills: PARTS.drills() });

// Adds what's in a backup to what's here. Nothing is lost and nothing is doubled up, so it's safe to restore the same file twice.
function restore(text) {
  let raw = null;
  try { raw = JSON.parse(text); } catch { /* not a backup */ }
  if (raw?.app !== KEY && raw?.app !== OLD_KEY) return null;
  const from = tidy(raw), had = { players: db.players.length, matches: db.matches.length };
  const join = (mine, theirs, key) => [...mine, ...theirs.filter(t => !mine.some(m => key(m) === key(t)))];
  db.players = join(db.players, from.players, p => p.id);
  db.matches = join(db.matches, from.matches, m => m.id).sort((a, b) => a.at - b.at);
  db.drills = join(db.drills, from.drills, d => d.id + d.who + d.at).sort((a, b) => a.at - b.at);
  for (const id in from.outs) {
    const mine = db.outs[id] ??= { box: {}, best: {} };
    for (const n in from.outs[id].box) mine.box[n] = Math.max(mine.box[n] ?? 0, from.outs[id].box[n]);
    for (const m in from.outs[id].best) mine.best[m] = Math.max(mine.best[m] ?? 0, from.outs[id].best[m]);
  }
  db.set.me ||= from.set.me;
  save('core', 'matches', 'drills');
  return { players: db.players.length - had.players, matches: db.matches.length - had.matches };
}

const newId = kind => kind + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

if (typeof module === 'object') module.exports = { KEY, packVisit, readVisit, packMatch, tidy, tidyMatch, load, save, backup, restore, newId, isId, words, isLink, use: next => { db = next; }, data: () => db };
