'use strict';
// Setting up a match, playing it, and how it finished.

/* ---------- setting up ---------- */

const TILES = [['x01 501', '501'], ['x01 301', '301'], ['innings', 'Cricket<small>Bat and bowl</small>'], ['clock', 'Round the clock'], ['shanghai', 'Shanghai'], ['halve', 'Halve it'], ['killer', 'Killer<small>For a crowd</small>'], ['high', 'High score'], ['x01 701', '701']];
const GUESSES = [[20, 'New to it'], [35, 'Now and then'], [45, 'Pub player'], [60, 'League'], [80, 'County']];
const LEVELS = { easier: ['A bit easier', .88, 'a bit under yours'], same: ['Same as me', 1, 'same as you'], harder: ['A bit harder', 1.12, 'a bit over yours'], set: ['Pick an average', 1, 'set by you'] };

function setup() {
  const kept = db.set.setup ?? {}, line = (Array.isArray(kept.line) ? kept.line : []).filter(slot => slot && (slot.bot ? LEVELS[slot.bot] : slot.away ? online.ready : playerOf(slot.id))).slice(0, 8);
  const s = {
    game: GAMES[kept.game] && kept.game !== 'cricket' && !forCrowd(kept.game, line.some(slot => slot.away)) ? kept.game : 'x01', line,   // the others are set up on their own screen, in crowd.js
    opt: { x01: { start: 501, legs: 3, sets: 1, in: 'straight', out: 'double' }, innings: { wickets: 11 }, clock: { part: 'any' }, shanghai: { rounds: 7 }, halve: {}, high: { rounds: 7 }, ...kept.opt },
  };
  if (!line.length && me()) line.push({ id: me().id }, { bot: 'same', avg: 45 });
  if (me() && line.some(slot => slot.away) && !(line.length === 2 && line.some(slot => playerOf(slot.id)))) line.splice(0, 8, { id: me().id }, { away: true });   // on two phones it's one person each
  if (LEVELS[kept.bot?.bot]) s.bot = kept.bot;   // the last computer player they had, for when they go back to it
  db.set.setup = s;
  return s;
}
// Who they're up against: the computer, someone sharing this phone, or someone on another one. Blank if they're on their own.
const AWAY = 'Someone on another phone', GET = 'Get a code', ENTER = 'Enter a code';   // the directions for joining use these too
const VERSUS = [['bot', 'screen', 'The computer'], ['here', 't-players', 'Someone on this phone'], ['away', 'mobile', AWAY]];
const versusNow = ({ line }) => line.some(slot => slot.away) ? 'away' : line.filter(slot => playerOf(slot.id)).length > 1 ? 'here' : line.some(slot => slot.bot) ? 'bot' : '';
const ownSeat = ({ line }) => line.find(slot => slot.id === me().id) ?? line.find(slot => playerOf(slot.id)) ?? { id: me().id };
const firstPerson = line => line.map(slot => playerOf(slot.id)).find(Boolean);
function botAverage(slot, line) {
  const person = firstPerson(line), base = slot.bot === 'set' || !person ? slot.avg ?? 45 : formNow(person);
  return Math.round(Math.min(110, Math.max(15, base * LEVELS[slot.bot][1])));
}
const botName = slot => slot.away ? 'The other phone' : slot.bot === 'set' ? 'Computer' : 'Shadow';
const sideColour = i => 'p' + i % 4;

function describe(match) {
  const { opt, game } = match;
  if (game === 'x01') return `${opt.starts ? opt.starts.join(' v ') : opt.start}, ${match.who.length === 1 && opt.legs === 1 ? 'one leg' : opt.sets > 1 ? `first to ${plural(opt.sets, 'set')}` : `first to ${plural(opt.legs, 'leg')}`}`;
  if (game === 'cricket') return { standard: 'American cricket', cutthroat: 'Cut-throat cricket', quick: 'American cricket, no points' }[opt.style];
  if (game === 'clock') return { any: 'Round the clock', double: 'Round the clock, doubles', treble: 'Round the clock, trebles' }[opt.part];
  return game in CROWDS ? `${GAMES[game].name}, ${plural(match.who.length, 'player')}` : GAMES[game].name;
}

VIEWS.play = () => {
  const live = db.live.match, art = `<div class="art" aria-hidden="true">${boardSvg()}${heroDarts()}</div>`;
  if (!db.players.length) return `<header class="hero">${art}<h1>You<br>Require</h1></header>${firstRun()}`;
  const s = setup(), many = s.line.length, kind = versusNow(s), away = kind === 'away', on = online.forMatch(live);
  return `<header class="hero">${art}<h1>You<br>Require</h1></header>
  ${newVersion ? '<section class="strip"><div><b>There’s a new version</b><small>It takes a second</small></div><button class="btn main" data-do="update">Update</button></section>' : ''}
  ${live ? `<section class="strip"><div><b>${esc(scoreLine(live))}</b><small>${describe(live)}${on ? `, with ${esc(online.them())} on the other phone` : ''}</small></div><button class="btn" data-do="binlive">End it</button><button class="btn main" data-do="resume">Carry on</button></section>` : ''}
  <section>
    <h2>Who are you playing?</h2>
    <div class="tiles versus">${VERSUS.filter(([k]) => k !== 'away' || online.ready).map(([k, art, name]) => `<button data-do="versus ${k}" aria-pressed="${k === kind}">${icon(art)}${name}</button>`).join('')}</div>
    ${away ? `<ol class="how"><li>One of you picks the game and taps <b>${GET}</b>.</li><li>On the other phone, open this same screen, tap <b>${ENTER}</b> and type it in.</li></ol>` : ''}
    <div class="lineup">${s.line.map((slot, i) => {
      const p = playerOf(slot.id), avg = p ? formNow(p) : slot.away ? 0 : botAverage(slot, s.line), name = esc(p ? p.name : slot.away ? AWAY : botName(slot));
      const row = `<i class="tag"></i><span><b>${name}</b><small>${slot.away ? 'You both see the match and keep the stats' : p ? played(db.matches, p.id, 'x01').length ? `Averages ${fix1(avg)}` : `About ${p.guess}, going by your guess` : `Computer, averages ${avg}, ${LEVELS[slot.bot][2]}`}</small></span>${i === 0 && many > 1 ? '<em>Throws first</em>' : ''}`;
      return `<div class="who ${sideColour(i)}">${slot.away ? `<div class="row">${row}</div>` : `<button class="row" data-do="slot ${i}">${row}${icon('on')}</button>`}${many > 2 || many === 2 && !away && slot.id !== me().id ? `<button class="bare" data-do="unslot ${i}" aria-label="Take ${name} out">${icon('cross')}</button>` : ''}</div>`;
    }).join('')}</div>
    <div class="acts">${many < 8 && !away ? `<button class="btn" data-do="slot ${many}">${icon('plus')}Add a player</button>` : ''}${many > 1 ? `<button class="text" data-do="rotate">${many === 2 ? 'Swap who starts' : 'Change who starts'}</button>` : '<span class="soft">Or play on your own</span>'}</div>
  </section>
  <section>
    <h2>Game</h2>
    <div class="tiles">${TILES.map(([act, name]) => { const [game, start] = act.split(' '), on = s.game === game && (!start || +start === s.opt.x01.start); return `<button data-do="game ${act}"${forCrowd(game, away) ? '' : ` aria-pressed="${on}"`}${/^\d/.test(name) ? ' class="num"' : ''}>${name}</button>`; }).join('')}</div>
    ${GAMES[s.game].about ? `<p class="soft">${GAMES[s.game].about}</p>` : ''}
    ${options(s)}
  </section>
  ${away ? `<div class="dock pair"><button class="btn wide" data-do="joinsheet">${ENTER}</button><button class="btn main wide" data-do="gameon">${GET}</button></div>` : '<div class="dock"><button class="btn main wide" data-do="gameon">Game on</button></div>'}`;
};
function firstRun() {
  return `<section class="first"><h2>Who’s throwing?</h2>
    <label>Your name<input id="newname" maxlength="20" autocomplete="given-name" autocapitalize="words" enterkeyhint="done"></label>
    <fieldset><legend>How would you describe yourself?</legend><div class="pick wrap">${GUESSES.map(([v, t], i) => `<label><input type="radio" name="guess" value="${v}"${i === 2 ? ' checked' : ''}><span>${t}<small>about ${v}</small></span></label>`).join('')}</div></fieldset>
    <p class="soft">This is only so the computer has something to go on. After your first couple of legs it uses your real three-dart average.</p>
    <button class="btn main wide" data-do="makefirst">Get started</button>
    <button class="text" data-do="pickbackup">I have a backup to restore</button></section>`;
}
// Three darts in treble 20
const heroDarts = () => `<svg class="darts" viewBox="-226 -226 452 452">${[[-10, -101, 55], [1, -104, 61], [11, -100, 67]].map(([x, y, turn]) => `<g transform="translate(${x} ${y})"><path class="shade" d="M0 0L-3 60L-18 128L6 138L20 126L10 60Z" transform="rotate(${turn - 13}) scale(.86)"/><g transform="rotate(${turn}) scale(.86)"><path class="tip" d="M-.9 0h1.800l1.600 24h-5Z"/><path class="barrel" d="M-4.500 24h9l1 46q-5.500 5-11 0Z"/><path class="grip" d="M-5 33h10M-5 40h10M-5.300 47h10.600M-5.300 54h10.600"/><path class="stem" d="M-2.200 71h4.400l.800 34h-6Z"/><path class="fly" d="M0 92L18 110V148L0 160L-18 148V110Z"/><path class="fold" d="M0 92L18 110V148L0 160Z"/></g></g>`).join('')}</svg>`;

function options(s) {
  const o = s.opt[s.game], row = (name, control) => `<div class="opt"><span>${name}</span>${control}</div>`;
  if (s.game === 'x01') {
    const more = view.more || o.in !== 'straight' || o.out !== 'double' || o.sets > 1 || o.heads;
    return row(o.sets > 1 ? 'Legs to win a set' : 'Legs to win', stepper('opt legs', o.legs, 1, 25, 'Legs to win'))
      + (more ? row('Sets to win', stepper('opt sets', o.sets, 1, 13, 'Sets to win'))
        + row('Start on', stepper('opt start', o.start, 101, 1001, 'Start on'))
        + row('To start', pick('opt in', [['straight', 'Anything'], ['double', 'Double in']], o.in, 'To start scoring'))
        + row('To finish', pick('opt out', [['double', 'Double'], ['master', 'Double or treble'], ['straight', 'Anything']], o.out, 'To finish'))
        + (s.line.length > 1 ? `<div class="opt tall"><span>Head start<small>Level up a stronger and a weaker player</small></span>${s.line.map((slot, i) => `<div class="opt"><span>${esc(playerOf(slot.id)?.name ?? botName(slot))}</span>${stepper(`head ${i}`, o.heads?.[i] ?? o.start, 101, o.start, 'Starts on')}</div>`).join('')}</div>` : '')
        : `<button class="text" data-do="more">Sets, double in, head starts</button>`);
  }
  if (s.game === 'innings') return row('Wickets each', stepper('opt wickets', o.wickets, 1, 20, 'Wickets each'));
  if (s.game === 'clock') return row('Aim for', pick('opt part', [['any', 'Singles'], ['double', 'Doubles'], ['treble', 'Trebles']], o.part, 'Aim for'));
  if (s.game === 'shanghai') return row('Play', pick('opt rounds', [[7, '1 to 7'], [20, '1 to 20']], o.rounds, 'Rounds'));
  if (s.game === 'high') return row('Visits each', stepper('opt rounds', o.rounds, 3, 20, 'Visits each'));
  return '';
}

function newMatch() {
  const s = setup(), n = s.line.length, o = s.opt[s.game], opt = { ...o };
  if (s.game === 'x01') { delete opt.heads; if (n === 1) opt.sets = 1; if (o.heads && n > 1 && s.line.some((_, i) => (o.heads[i] ?? o.start) !== o.start)) opt.starts = s.line.map((_, i) => o.heads[i] ?? o.start); }
  if (s.game === 'innings') opt.wides = true;
  const names = {};
  const who = s.line.map(slot => {
    const p = playerOf(slot.id);
    if (p) return { id: p.id, name: p.name };
    if (slot.away) return { id: 'away', name: 'Them' };
    const name = botName(slot), k = names[name] = (names[name] ?? 0) + 1;
    return { bot: botAverage(slot, s.line), name: k > 1 ? `${name} ${k}` : name };
  });
  return { id: newId('m'), at: Date.now(), game: s.game, opt, who, log: [] };
}

/* ---------- playing ---------- */

let typed = '', times = 'S', asking = null;   // what's been keyed in so far
let bot = null;                               // the computer's visit while it's being shown: { p, marks, darts }
let turnId = 0;                               // goes up whenever a running computer visit should stop
let calm = 0;                                 // score keys are ignored until this time, so a double tap can't score for the next player too
const SCORE_KEYS = ['digit', 'enter', 'bust', 'outshot', 'dart', 'mynumber', 'deal', 'nextup'];
const settle = () => { calm = performance.now() + 350; };

const isBot = (match, p) => 'bot' in match.who[p];
function scoreLine(match) {
  const s = play(match), name = p => match.who[p].name;
  if (match.game === 'x01') {
    if (match.who.length === 1) return `${name(0)}, ${s.left[0]} left`;
    const by = match.opt.sets > 1 ? s.setsWon : s.legsWon;
    return match.who.map((w, p) => `${w.name} ${by[p]}`).join(', ');
  }
  if (match.game === 'innings') return `${name(s.batter)} ${s.runs[s.batter]} for ${s.lost[s.batter]}`;
  return match.who.length > 4 ? listNames(match.who) : match.who.map(w => w.name).join(' v ');
}
// "Sam, Tom and 5 others", once there are too many to read
const listNames = who => who.length > 4 ? `${who.slice(0, 2).map(w => w.name).join(', ')} and ${who.length - 2} others` : who.map(w => w.name).join(', ');

VIEWS.match = () => {
  const match = db.live.match, s = play(match), n = match.who.length;
  return `<div class="match ${match.game}">
    <header class="bar">${backButton('Leave the match')}<span>${describe(match)}</span><button class="bare" data-do="matchmenu" aria-label="Match options">${icon('dots')}</button></header>
    ${{ x01: scoreX01, innings: scoreInnings, cricket: scoreCricket, clock: scoreClock, shanghai: scoreRounds, halve: scoreRounds, killer: scoreKiller, high: scoreRounds }[match.game](match, s, n)}
    <div class="dock">${bot ? botPad(match, s) : asking ? askPad() : online.mayScore(match, s.turn) ? padFor(match, s) : awayPad(match, s)}</div>
  </div>`;
};
VIEWS.match.after = () => {
  const list = $('.marker'), foes = $('.foes');
  if (list) list.scrollTop = list.scrollHeight;
  if (foes) keepPlace(foes, bot ? bot.p : play(db.live.match).turn);
  stayAwake(true);
};
VIEWS.match.leave = () => { turnId++; bot = null; if (db.live.match) hush(); stayAwake(false); delete db.live.view; save('live'); };   // the call for a match that's just been won gets to finish

function scoreX01(match, s, n) {
  const leg = s.legs.at(-1), sets = match.opt.sets > 1;
  const side = (w, p, big = true) => {
    const t = tallyLive(match, p), mine = leg.visits.filter(v => v.p === p), last = mine.at(-1), on = p === s.turn && !s.over, darts = mine.reduce((a, v) => a + v.used, 0) + (on ? s.visit.length : 0);
    const won = n > 1 ? `<em title="Legs">${s.legsWon[p]}</em>` : '';
    if (!big) return `<div class="other ${sideColour(p)}"><i class="tag"></i><b>${esc(w.name)}</b><span class="soft">${[t.darts && fix1(average(t)), sets && plural(s.setsWon[p], 'set')].filter(Boolean).join(', ')}</span>${won}<strong>${s.left[p]}</strong></div>`;
    return `<section class="side ${sideColour(p)}${on ? ' on' : ''}"${on ? ' aria-current="true"' : ''}>
      <h2>${leg.first === p && n > 1 ? '<i class="throw" title="Threw first"></i>' : ''}<span>${esc(w.name)}</span>${won}</h2>
      <strong class="${s.left[p] > 999 ? 'long' : ''}">${s.left[p]}</strong>
      <p>${[sets && `<b>${s.setsWon[p]}</b> ${s.setsWon[p] === 1 ? 'set' : 'sets'}`, t.darts && `<b>${fix1(average(t))}</b> average`].filter(Boolean).join(', ') || '&nbsp;'}</p>
      <p>${last ? `${last.bust ? 'Bust' : `Scored ${last.got}`}, ` : ''}${plural(darts, 'dart')}</p>
    </section>`;
  };
  const show = n <= 2 ? match.who.map((w, p) => side(w, p)).join('') : side(match.who[s.turn], s.turn);
  return `<div class="score ${n === 2 ? 'two' : ''}">${show}</div>
    ${n > 2 ? `<div class="others">${match.who.map((w, p) => p === s.turn ? '' : side(w, p, false)).join('')}</div>` : marker(match, leg, n)}
    ${routeLine(match, s)}`;
}
const tallyLive = (match, p) => readX01(match, p);

// The leg so far, chalked up the way a marker would: scored, what's left, and how many darts down the middle
function marker(match, leg, n) {
  const rows = [], starts = match.who.map((_, p) => match.opt.starts?.[p] ?? match.opt.start), by = match.who.map((_, p) => leg.visits.filter(v => v.p === p));
  const count = Math.max(...by.map(l => l.length));
  for (let i = 0; i < count; i++) rows.push(by.map(l => l[i]));
  const cell = v => v ? `<td${v.got >= 100 ? ' class="ton"' : ''}>${v.bust ? 'Bust' : v.got}</td><td class="togo">${v.to}</td>` : '<td></td><td></td>';
  return `<div class="marker"><table><caption class="hide">This leg</caption><thead class="hide"><tr>${match.who.map((w, p) => p ? `<th>${esc(w.name)} scored</th><th>Left</th>` : `<th>${esc(w.name)} scored</th><th>Left</th><th>Darts</th>`).join('')}</tr></thead><tbody>
    <tr class="start"><td></td><td class="togo">${starts[0]}</td><th></th>${n > 1 ? `<td></td><td class="togo">${starts[1]}</td>` : ''}</tr>
    ${rows.map((r, i) => `<tr>${cell(r[0])}<th scope="row">${(i + 1) * 3}</th>${n > 1 ? cell(r[1]) : ''}</tr>`).join('')}</tbody></table></div>`;
}
// The finish, if there's one on
function wayOut(left, darts, rule, like) {
  if (!canFinish(left, darts, rule)) return null;
  if (rule === 'double') return routes(left, darts, like)[0] ?? null;
  const route = [];
  for (let now = left, d = darts; now && d; d--) { const aim = solve(GOOD, rule, 260).best(now, d); route.push(aim); now -= worth(aim); if (now < 0) return null; }
  return sum(route.map(worth)) === left ? route : null;
}
function routeLine(match, s) {
  const p = s.turn, rule = match.opt.out ?? 'double', like = playerOf(match.who[p].id)?.like ?? '';
  const on = !s.over && (s.started[p] || s.open) && !bot && !asking && wayOut(s.left[p], s.inHand, rule, like);
  if (!on) return '<div class="route"></div>';
  const show = db.set.hints ? `<span class="chips">${on.map(d => `<b>${short(d)}</b>`).join('')}</span>` : `<b>You require ${s.left[p]}</b>`;
  return `<div class="route">${show}${db.set.pad === 'total' && !s.visit.length && online.mayScore(match, p) ? '<button class="btn go" data-do="outshot">Got it</button><button class="btn" data-do="bust">Bust</button>' : ''}</div>`;
}

function scoreCricket(match, s, n) {
  const mark = m => `<svg class="mk" viewBox="0 0 24 24" aria-hidden="true">${m > 0 ? '<path d="M5 19L19 5"/>' : ''}${m > 1 ? '<path d="M5 5l14 14"/>' : ''}${m > 2 ? '<circle cx="12" cy="12" r="10"/>' : ''}</svg><span class="hide">${m} of 3</span>`;
  const head = p => `<th class="${sideColour(p)}${p === s.turn && !s.over ? ' on' : ''}" scope="col"><span>${esc(match.who[p].name)}</span>${match.opt.style === 'quick' ? '' : `<strong>${s.points[p]}</strong>`}</th>`;
  const mid = n === 2 ? 1 : 0, cols = n === 2 ? [0, 'n', 1] : ['n', ...match.who.keys()];
  return `<div class="grid"><table class="crick${mid ? ' two' : ''}"><thead><tr>${cols.map(c => c === 'n' ? '<th></th>' : head(c)).join('')}</tr></thead><tbody>${s.list.map(x => {
    const dead = match.who.every((_, p) => s.marks[p][x] >= 3);
    return `<tr${dead ? ' class="dead"' : ''}>${cols.map(c => c === 'n' ? `<th scope="row">${x === 25 ? 'Bull' : x}</th>` : `<td>${mark(s.marks[c][x])}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table></div>${thisVisit(s)}`;
}
function scoreClock(match, s) {
  return `<div class="grid lanes">${match.who.map((w, p) => { const at = Math.min(21, s.at[p]); return `<div class="lane ${sideColour(p)}${p === s.turn && !s.over ? ' on' : ''}"><b>${esc(w.name)}</b><strong>${s.at[p] > 21 ? 'Home' : at === 21 ? 'Bull' : at}</strong><div class="prog"><i style="width:${(s.at[p] - 1) / 21 * 100}%"></i></div><small>${plural(s.thrown[p], 'dart')}</small></div>`; }).join('')}</div>${s.over ? '' : aimBoard(s.at[s.turn] > 20 ? s.part === 'any' ? ['S25', 'D25'] : ['D25'] : s.part === 'any' ? halveAim(s.at[s.turn]) : [clockDart(s.at[s.turn], s.part)])}${thisVisit(s)}`;
}
const targetName = t => ({ D: 'Any double', T: 'Any treble', B: 'Bull' })[t] ?? String(t);
function scoreRounds(match, s) {
  const total = s.rounds, now = match.game === 'shanghai' ? String(s.round + 1) : match.game === 'halve' ? targetName(HALVE[s.round] ?? 'B') : `Visit ${Math.min(total, s.round + 1)}`;
  return `<div class="now"><strong>${now}</strong><span>${match.game === 'high' ? `of ${total}` : `Round ${Math.min(total, s.round + 1)} of ${total}`}</span></div>
    <div class="grid lanes">${match.who.map((w, p) => `<div class="lane ${sideColour(p)}${p === s.turn && !s.over ? ' on' : ''}"><b>${esc(w.name)}</b><strong>${s.points[p]}</strong>${s.table ? `<small>${s.table[p].map((v, i) => `<span>${match.game === 'halve' ? targetName(HALVE[i]).replace('Any ', '') : i + 1}: ${v}</span>`).join(' ')}</small>` : `<small>Best visit ${s.best[p]}</small>`}</div>`).join('')}</div>${match.game === 'high' || s.over ? '' : aimBoard(halveAim(match.game === 'halve' ? HALVE[s.round] : s.round + 1))}${match.game === 'high' && db.set.pad === 'total' && !isBot(match, s.turn) ? '' : thisVisit(s)}`;
}
const thisVisit = s => `<div class="route">${chips(bot ? bot.darts : s.visit, 3)}</div>`;
const aimBoard = lit => bot ? '' : `<div class="mid">${boardSvg({ lit, label: lit.map(spoken).join(', ') })}</div>`;
function halveAim(t) {
  if (t === 'B') return ['S25', 'D25'];
  if (t === 'D' || t === 'T') return ORDER.map(n => t + n);
  return ['S' + t, 'D' + t, 'T' + t];
}

/* ---------- entering scores ---------- */

const key = (act, text, cls = '', label = '') => `<button class="key ${cls}" data-do="${act}"${label ? ` aria-label="${label}"` : ''}>${text}</button>`;

function padFor(match, s) {
  if (s.over) return '';
  const p = s.turn;
  if (match.game === 'x01' || match.game === 'high') return db.set.pad === 'total' && !s.visit.length ? totalPad() : dartPad(s, { swap: !s.visit.length });
  if (match.game === 'clock') { const want = clockDart(s.at[p], s.part), n = s.at[p]; return bigKeys([['M', 'Miss'], [want, n === 21 ? 'Bull' : s.part === 'any' ? String(n) : short(want)]]); }
  if (match.game === 'shanghai') { const n = s.round + 1; return bigKeys([['M', 'Miss'], ['S' + n, String(n)], ['D' + n, 'D' + n], ['T' + n, 'T' + n]]); }
  if (match.game === 'halve') {
    const t = HALVE[s.round];
    if (t === 'D') return dartPad(s, { only: 'D' });
    if (t === 'T') return dartPad(s, { only: 'T' });
    return bigKeys(t === 'B' ? [['M', 'Miss'], ['S25', '25'], ['D25', 'Bull']] : [['M', 'Miss'], ['S' + t, String(t)], ['D' + t, 'D' + t], ['T' + t, 'T' + t]]);
  }
  if (match.game === 'killer') return killerPad(match, s);
  if (match.game === 'innings') return inningsPad(match, s);
  return dartPad(s, { list: s.list.filter(x => x !== 25), wide: true });
}
const bigKeys = list => `<div class="keys big n${list.length}">${list.map(([d, text], i) => key(`dart ${d}`, text, i ? 'hot' : '')).join('')}</div><div class="keys foot">${key('undo', `${icon('undo')} Undo`)}</div>`;

const undoButton = (label = '') => `<button class="bare undo" data-do="undo"${label ? ` aria-label="${label}"` : ''}>${icon('undo')} Undo</button>`;

function totalPad() {
  return `<div class="entry">${undoButton()}<output id="typed" class="${typed ? '' : 'empty'}">${typed || 'Type your score'}</output><button class="text" data-do="padmode">Each dart</button></div>
    <div class="keys sums">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(`digit ${n}`, n)).join('')}${key('rub', icon('rub'), '', 'Delete')}${key('digit 0', 0)}${key('enter', 'OK', 'hot')}</div>`;
}
// Every number, with single, double and treble across the top. "only" fixes it to one of those.
function dartPad(s, { list, only, swap, wide, quiz } = {}) {
  const now = only ?? times, nums = list ?? [...Array(20)].map((_, i) => i + 1);
  return `${swap ? `<div class="entry">${undoButton()}${chips(s.visit, 3)}<button class="text" data-do="padmode">Whole visit</button></div>` : only || wide || quiz ? '' : `<div class="entry">${undoButton()}${chips(s.visit, 3)}<span class="sum">${sum(s.visit.map(worth)) || ''}</span></div>`}
    ${only ? '' : `<div class="pick times" role="group" aria-label="Ring">${[['S', 'Single'], ['D', 'Double'], ['T', 'Treble']].map(([v, t]) => `<button data-do="times ${v}" aria-pressed="${now === v}">${t}</button>`).join('')}</div>`}
    <div class="keys ${wide ? 'few' : 'nums'}">${nums.map(n => key(`dart ${now}${n}`, n, now === 'S' ? '' : now === 'D' ? 'dbl' : 'trb')).join('')}${only ? '' : wide ? key('dart S25', '25') + key('dart D25', 'Bull') : key('dart S25', '25')}</div>
    <div class="keys foot">${only || wide ? key('undo', `${icon('undo')} Undo`) : ''}${quiz ? '' : key('dart M', 'Miss')}${only === 'T' || wide ? '' : key('dart D25', 'Bull')}</div>`;
}

function askPad() {
  if (asking.wide) return widePad();
  const { title, list, act } = asking;
  return `<div class="ask"><h3>${title}</h3><div class="keys big n${list.length}">${list.map(([v, t]) => key(`${act} ${v}`, t, 'hot')).join('')}</div><button class="text" data-do="unask">Go back</button></div>`;
}
function botPad(match, s) {
  const { p, marks, darts } = bot, total = sum(darts.map(worth)), bust = bot.done && match.game === 'x01' && bot.got === 0 && total > 0;
  return `<button class="bots" data-do="hurry" aria-label="Skip ahead">${boardSvg({ darts: marks, label: 'Where the computer’s darts landed' })}</button>
    <div class="entry">${undoButton('Undo your last score')}${match.game === 'x01' ? chips(darts, 3) : `<span class="soft">${esc(match.who[p].name)} is throwing</span>`}<strong>${match.game === 'x01' || match.game === 'high' || p === s.batter ? bust ? 'Bust' : bot.done ? bot.got ?? total : total || '' : ''}</strong></div>`;
}

// While the score's coming from the other phone
function awayPad(match, s) {
  const link = online.forMatch(match), them = esc(online.them()), stuck = link.want !== undefined;
  return `<div class="away">${s.visit.length && ['x01', 'high', 'innings'].includes(match.game) ? chips(s.visit, 3) : ''}
    <h2>${link.one === null ? `${esc(match.who[s.turn].name)}’s throw` : `${them}’s phone is keeping score`}</h2>
    <p class="soft" role="status">${online.lost ? stuck ? 'No connection. Your score will go when it’s back' : 'No connection. It’ll catch up when it’s back' : link.one === null ? `${them}’s score will turn up here` : 'Every score turns up here too'}</p>
    <div class="pair">${mayUndo(match) ? '<button class="btn" data-do="undo">Undo my score</button>' : ''}<button class="btn" data-do="keeper">${link.one === null ? 'Score for both' : 'Score here instead'}</button></div></div>`;
}
// In a match on two phones you can only take back what this phone put in, and only if nobody's thrown since
const mayUndo = match => match.log.length > 0 && online.mayScore(match, whoThrew(match));

const refresh = () => { if (view.name === 'match') render(); };
function setTyped(text) { typed = text; const box = $('#typed'); if (box) { box.textContent = typed || (view.name === 'quiz' ? 'What’s left?' : 'Type your score'); box.className = typed ? '' : 'empty'; } }

// A whole visit typed in. Asks about the darts only when it can't work it out.
function enterTotal(got, isBust) {
  const match = db.live.match, s = play(match);
  if (s.over || s.visit.length || bot || !online.mayScore(match, s.turn)) return;
  if (match.game !== 'x01') { if (!possibleScore(got)) return wrong(got); commit({ got, used: 3, tries: 0 }); return; }
  const p = s.turn, left = s.left[p], rule = match.opt.out ?? 'double', then = left - got;
  if (!isBust && !possibleScore(got)) return wrong(got);
  const bust = isBust || then < 0 || then > 0 && then < lowest(rule) || then === 0 && !canFinish(left, 3, rule);
  if (!bust && then === 0) {
    const ways = [1, 2, 3].filter(d => canFinish(left, d, rule));
    if (ways.length > 1) { asking = { title: 'Game shot! Which dart was it?', act: 'used', list: ways.map(d => [d, ['', 'First', 'Second', 'Third'][d]]), left, got }; setTyped(''); refresh(); return; }
    askTries(left, got, ways[0], true); return;
  }
  if (bust) toast(isBust ? `Bust. Still ${left}` : `${got} is bust from ${left}. Still ${left}`);
  askTries(left, bust ? 0 : got, 3, false, bust);
}
const wrong = got => { toast(`You can’t score ${got} with three darts`); setTyped(''); };
function askTries(left, got, used, out, bust) {
  const match = db.live.match, may = (match.opt.out ?? 'double') === 'double' && left <= 170 ? possibleTries(left, got, used, { out, bust }) : [0];
  const send = tries => commit({ got, used, tries, ...bust && { bust: true } });
  if (may.length < 2 || !db.set.ask) { send(may.length ? Math.max(...may) : 0); return; }
  asking = { title: 'How many darts at a double?', act: 'tries', list: may.map(v => [v, v || 'None']), send }; setTyped(''); refresh();
}
// Adds a visit, a dart or a few darts to the match, then sees what happens next
function commit(entry) {
  const match = db.live.match, before = play(match);
  for (const one of [entry].flat()) if (typeof one === 'string') addDart(match, one); else addTotal(match, one);
  typed = ''; times = 'S'; asking = null;
  save('live');
  online.tell(match);
  afterThrow(before);
}
function afterThrow(before) {
  const match = db.live.match, s = play(match), ended = s.over || !s.visit.length;
  shout(match, before, s);
  if (hitsOnly(match, before)) settle();   // or a double tap would count as two hits
  if (ended) { announce(match, before, s); settle(); }
  if (s.over) return finished();
  refresh();
  if (isBot(match, s.turn)) botTurn();
}

// Calls the visit, and puts up a message when a leg is won
function announce(match, before, s) {
  if (db.set.caller) call(callsFor(match));
  if (match.game !== 'x01' || s.over) return;
  const leg = s.legs.at(s.legs.length > before.legs.length ? -2 : -1), v = leg.visits.at(-1), name = match.who[v.p].name;
  if (v.out) toast(`Leg to ${name}, ${plural(sum(leg.visits.filter(x => x.p === v.p).map(x => x.used)), 'dart')}, finishing on ${v.from}`, 4200);
}

const wait = ms => new Promise(done => setTimeout(done, ms));
async function botTurn() {
  const id = ++turnId;
  let hurry = false;
  botTurn.hurry = () => { hurry = true; };
  const pause = async ms => { for (let t = 0; t < ms && !hurry; t += 50) { await wait(50); if (id !== turnId) return false; } return id === turnId; };
  for (;;) {
    const match = db.live.match;
    if (!match) return;
    const s = play(match), p = s.turn;
    if (s.over || !isBot(match, p)) break;
    if (!bot || bot.done) { bot = { p, marks: s.visit.map(middle), darts: [...s.visit] }; refresh(); if (!await pause(550)) return; }
    const { dart, at } = botDart(match, s);
    addDart(match, dart);
    bot.marks.push(at); bot.darts.push(dart);
    save('live');
    const now = play(match);
    shout(match, s, now);
    if (now.over || !now.visit.length) {
      bot.done = true;
      if (match.game === 'x01') bot.got = now.legs.at(now.legs.length > s.legs.length ? -2 : -1).visits.at(-1).got;
      refresh(); announce(match, s, now); hurry = false;
      if (!await pause(now.over ? 1300 : 1100)) return;
      hurry = false;
      if (now.over) { bot = null; finished(); return; }
    } else { refresh(); if (!await pause(650)) return; }
  }
  bot = null;
  settle();
  refresh();
}

// Saves a match, if there's enough of it to mean anything. A match that was stopped early still counts towards averages.
function keepMatch(match) {
  if (db.matches.some(m => m.id === match.id) || !match.who.some(w => w.id) || match.log.length < (match.stopped ? 2 : 1) || match.stopped && match.game !== 'x01') return false;
  db.matches.push(match); db.matches.sort((a, b) => a.at - b.at); save('matches');
  return true;
}
function finished() {
  const match = db.live.match, link = online.forMatch(match), watching = view.name === 'match';
  turnId++; bot = null; stayAwake(false);
  delete db.live.match; delete db.live.view;
  keepMatch(match);
  if (db.live.session) stepDone('match');
  save('live');
  online.done(match);
  if (watching) { closeSheet(); swap('result', { match, fresh: true, away: link && online.them() }); return; }
  // The last score came in from the other phone while something else was on the screen
  const { winner } = play(match);
  if (!match.stopped) toast(winner === null ? 'Your match was a draw. It’s saved' : `${match.who[winner].name} won your match. It’s saved`, 5000);
  if (view.name === 'play') render();
}

const callerToggle = () => toggle('flip caller', db.set.caller, 'Caller', db.set.caller && callerLag() > 1200 ? `Your phone took ${fix1(callerLag() / 1000)} seconds to start the last call, so it can sound behind` : 'Calls every score, in your phone’s own voice. If you can’t hear it, turn your phone up');

/* ---------- how it finished ---------- */

VIEWS.result = ({ match, fresh, away }) => {
  const s = play(match), n = match.who.length, won = s.winner !== null && !match.stopped ? match.who[s.winner] : null, mine = match.who.find(w => w.id === db.set.me) ?? match.who.find(w => w.id);
  const by = match.opt.sets > 1 ? s.setsWon : s.legs ? match.who.map((_, p) => s.legs.filter(l => l.won === p).length) : s.points;
  const title = match.stopped ? 'Stopped early' : n === 1 ? 'Done' : won ? `${esc(won.name)} wins` : 'A draw';
  const gone = match.stopped || !online.mine(), next = online.mine()?.next;
  const line = n > 1 && by ? match.who.map((w, p) => `<span class="${sideColour(p)}"><i class="tag"></i>${esc(w.name)} <strong>${by[p]}</strong></span>`).join('') : '';
  return `<header class="bar">${!fresh ? backButton() : match.game in CROWDS && !away ? undoButton() : '<span></span>'}<span>${describe(match)}</span>${fresh ? '<span></span>' : `<button class="bare" data-do="binmatch ${match.id}" aria-label="Delete this match">${icon('bin')}</button>`}</header>
    <section class="end"><h1>${title}</h1>${match.game === 'innings' && won ? inningsMargin(s) : ''}<div class="final">${line}</div>${fresh && mine ? newBests(match, mine.id) + graphButton(match) : `<p class="soft">${when(match.at)}</p>`}${fresh && away && (gone || next) ? `<p class="soft" role="status">${esc(away)}${match.stopped ? ' ended it' : gone ? ' has left' : ' is ready to play again'}</p>` : ''}</section>
    ${match.game === 'x01' ? resultTable(match) : match.game === 'cricket' ? cricketTable(match, s) : match.game === 'killer' ? killerTable(match, s) : match.game === 'innings' ? inningsTable(match, s) : ''}
    ${match.game in CROWDS && fresh && !away ? '<section><button class="text" data-do="crowd">Change who’s playing</button></section>' : ''}
    ${match.game === 'x01' && s.legs.filter(l => l.won !== null).length > 1 ? legList(match, s) : ''}
    ${fresh ? `<div class="dock pair">${db.live.session ? '<button class="btn main" data-do="session">Back to your session</button>' : `<button class="btn" data-do="tab play">Done</button>${away && gone ? '' : '<button class="btn main" data-do="rematch">Play again</button>'}`}</div>` : ''}`;
};
// Going back to the Play screen means they've had enough, unless the other phone's keeping score. That one decides.
VIEWS.result.leave = ({ away }) => { if (away && online.mine()?.over && !online.following()) online.leave(); };
const RESULT = [
  ['Three-dart average', t => t.darts ? fix1(average(t)) : '–'], ['First nine average', t => t.darts9 ? fix1(average9(t)) : '–'],
  ['Checkouts', t => t.tries ? `${percent(checkout(t))}<small>${t.outs} of ${t.tries}</small>` : '–'], ['Highest checkout', t => t.highOut || '–'],
  ['Best leg', t => t.quickest ? `${t.quickest} darts` : '–'], ['Highest visit', t => t.top || '–'], ['180s', t => t.max], ['140+', t => t.from140], ['100+', t => t.from100],
];
const resultTable = match => `<section class="scroll"><table class="stats"><thead><tr><th></th>${match.who.map(w => `<th scope="col">${esc(w.name)}</th>`).join('')}</tr></thead><tbody>${(() => { const all = match.who.map((_, p) => readX01(match, p)); return RESULT.map(([name, get]) => `<tr><th scope="row">${name}</th>${all.map(t => `<td>${get(t)}</td>`).join('')}</tr>`).join(''); })()}</tbody></table></section>`;
const cricketTable = (match, s) => `<section class="scroll"><table class="stats"><thead><tr><th></th>${match.who.map(w => `<th scope="col">${esc(w.name)}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Marks per visit</th>${match.who.map((_, p) => `<td>${s.thrown[p] ? (s.hits[p] / s.thrown[p] * 3).toFixed(2) : '–'}</td>`).join('')}</tr><tr><th scope="row">Darts</th>${match.who.map((_, p) => `<td>${s.thrown[p]}</td>`).join('')}</tr></tbody></table></section>`;
const legList = (match, s) => `<section><h2>Leg by leg</h2><ol class="legs">${s.legs.filter(l => l.won !== null).map(l => { const v = l.visits.filter(x => x.p === l.won); return `<li class="${sideColour(l.won)}"><i class="tag"></i><b>${esc(match.who[l.won].name)}</b><span>${plural(sum(v.map(x => x.used)), 'dart')}, finished ${v.at(-1).from}${l.first !== l.won && match.who.length > 1 ? ', against the throw' : ''}</span></li>`; }).join('')}</ol></section>`;

// One honest line about how it went, and any records broken
function newBests(match, id) {
  if (match.game !== 'x01') return '';
  const p = match.who.findIndex(w => w.id === id), t = readX01(match, p), before = db.matches.filter(m => m !== match), old = figures(before, id, 'x01'), few = figures(before, id, 'x01', lastFew()), now = average(t), lines = [];
  if (old.matches >= 2 && few.darts > 60 && t.darts) {
    const gap = now - average(few), name = match.who.filter(w => w.id).length > 1 ? `${esc(match.who[p].name)} averaged` : 'You averaged';
    lines.push(`${name} ${fix1(now)}, ${Math.abs(gap) < 1 ? 'right on usual form' : `${fix1(Math.abs(gap))} ${gap > 0 ? 'up on' : 'down on'} recent form`}.`);
  }
  if (old.matches >= 1) {
    if (t.highOut > old.highOut && old.highOut) lines.push(`New highest checkout: ${t.highOut}.`);
    if (t.bestLeg && old.bestLeg && t.bestLeg < old.bestLeg) lines.push(`New best leg: ${t.bestLeg} darts.`);
    if (old.matches >= 5 && now > old.bestAverage && t.darts >= 27) lines.push('Your best match average yet.');
    if (t.max && !old.max) lines.push('Your first 180. Screenshot this.');
  }
  return lines.length ? `<p>${lines.join(' ')}</p>` : '';
}

// Straight after a match is when you want to know what it's done to your average
function graphButton(match) {
  const ready = match.game === 'x01' ? match.who.filter(w => playerOf(w.id) && averagesOver(db.matches, w.id).length > 1).length : 0;
  return ready ? `<button class="text" data-do="averages">${ready > 1 ? 'Averages' : 'Your average'} over time</button>` : '';
}

/* ---------- buttons ---------- */

const change = then => { then(setup()); save('core'); render(); };

// Picking who's in a seat: which one it is, or "them" for whoever you're playing
const sit = (s, i, slot) => { if (i !== 'them') { s.line[i] = slot; return; } s.bot = s.line.find(x => x.bot) ?? s.bot; s.line = [ownSeat(s), slot]; delete s.opt.x01.heads; };
function choose(i) {
  const s = setup(), slot = s.line[i], taken = i === 'them' ? [ownSeat(s).id] : s.line.map(x => x.id).filter(id => id !== slot?.id);
  const people = db.players.filter(p => !taken.includes(p.id)), bots = i !== 'them' && !s.line.some(x => x.away);
  openSheet(`${sheetTop(i === 'them' ? 'Who are you playing?' : slot ? 'Change player' : 'Add a player')}
    ${bots ? '<h3>Someone on this phone</h3>' : ''}
    <ul class="cards">${people.map(p => { const now = p.id === slot?.id; return `<li><button class="row" data-do="seat ${i} ${p.id}" aria-pressed="${now}">${icon('t-players')}<span><b>${esc(p.name)}</b><small>Averages ${fix1(formNow(p))}</small></span>${now || !slot ? icon(now ? 'tick' : 'plus') : ''}</button></li>`; }).join('')}</ul>
    <div class="inline"><input id="seatname" maxlength="20" placeholder="Type a new name" aria-label="Type a new name" autocapitalize="words" autocomplete="off" enterkeyhint="done"><button class="btn" data-do="seatnew ${i}">Add</button></div>
    ${bots ? `<h3>The computer</h3>
    <div class="tiles levels">${Object.entries(LEVELS).filter(([k]) => k !== 'set').map(([k, [name]]) => `<button data-do="seatbot ${i} ${k}" aria-pressed="${slot?.bot === k}">${name}<small>About ${botAverage({ bot: k, avg: slot?.avg ?? 45 }, s.line.filter((_, j) => j !== +i || !slot?.id))}</small></button>`).join('')}</div>
    <div class="opt tall"><label for="botavg">Or pick an average: <output id="botavgout">${slot?.avg ?? 45}</output></label><input id="botavg" type="range" min="15" max="110" value="${slot?.avg ?? 45}"><button class="btn" data-do="seatbot ${i} set">Use this average</button></div>` : ''}`);
  if (!people.length && !bots) $('#seatname').focus();
}
const STEPS = { start: 100, legs: 1, sets: 1, rounds: 1 };
// Checks there isn't a match on the go. If there is it asks, and carries on once that one's ended.
function nothingOn(then) {
  if (!db.live.match) return true;
  askFirst('Start a new match?', `You’ve got one on the go. Starting another ends it.${db.live.match.game === 'x01' ? ' The darts you’ve thrown still count towards your average.' : ''}`, 'Start a new one', () => { stopLive(); then(); });
  return false;
}

const PLAY_DO = {
  makefirst() {
    const name = words($('#newname').value, 20);
    if (!name) { $('#newname').focus(); toast('Type a name first'); return; }
    addPlayer(name, +$('[name=guess]:checked').value); render();
  },
  game(game, start) { if (forCrowd(game, setup().line.some(slot => slot.away))) { goTo('crowd', { game }); return; } change(s => { s.game = game; if (start) { s.opt.x01.start = +start; delete s.opt.x01.heads; } }); },
  opt(name, v) {
    change(s => {
      const o = s.opt[s.game];
      if (['legs', 'sets', 'wickets'].includes(name) || name === 'rounds' && s.game === 'high') o[name] += +v;
      else if (name === 'start') { o.start = Math.min(1001, Math.max(101, o.start + v * STEPS.start)); delete o.heads; }
      else o[name] = /^\d+$/.test(v) ? +v : v;
      view.more = true;
    });
  },
  head(i, v) { change(s => { const o = s.opt.x01; (o.heads ??= {})[i] = Math.min(o.start, Math.max(101, (o.heads[i] ?? o.start) + v * 50)); if (Object.values(o.heads).every(h => h === o.start)) delete o.heads; }); },
  more() { view.more = true; render(); },
  rotate() { change(s => { s.line.push(s.line.shift()); delete s.opt.x01.heads; }); },
  unslot(i) { change(s => { s.line.splice(i, 1); delete s.opt.x01.heads; }); },
  versus(kind) {
    const now = setup(), own = ownSeat(now).id, others = db.players.filter(p => p.id !== own);
    if (kind === versusNow(now)) { if (kind !== 'away') choose(now.line.findIndex(slot => kind === 'bot' ? slot.bot : slot.id && slot.id !== own)); return; }   // so it's a different one they're after
    if (kind === 'here' && others.length !== 1) { choose('them'); return; }
    change(s => {
      s.bot = s.line.find(slot => slot.bot) ?? s.bot;
      s.line = [ownSeat(s), kind === 'away' ? { away: true } : kind === 'here' ? { id: others[0].id } : s.bot ?? { bot: 'same', avg: 45 }];
      delete s.opt.x01.heads;
    });
  },
  slot(i) { choose(i); },
  seat(i, id) { closeSheet(); change(s => sit(s, i, { id })); },
  seatbot(i, level) { const avg = +$('#botavg').value; closeSheet(); change(s => sit(s, i, { bot: level, avg })); },
  seatnew(i) { const name = words($('#seatname').value, 20); if (!name) { $('#seatname').focus(); return; } const p = addPlayer(name, 40); closeSheet(); change(s => sit(s, i, { id: p.id })); },

  gameon() {
    if (!nothingOn(PLAY_DO.gameon)) return;
    const s = setup();
    if (s.line.some(slot => slot.away)) { wakeCaller(true); online.host(newMatch(), s.line.map(slot => slot.away ? 1 : 0)); return; }
    begin(newMatch());
  },
  resume() { begin(db.live.match); },
  binlive() { askFirst('End this match?', endText(), 'End it', () => { stopLive(); render(); }); },
  rematch() {
    if (view.away) { if (!online.again(view.match)) render(); return; }
    if (view.match.game in CROWDS) { crowdAgain(view.match.game); return; }
    const s = setup(); if (s.line.length > 1) { s.line.push(s.line.shift()); delete s.opt.x01.heads; } save('core'); const match = newMatch(); db.live.match = match; save('live'); swap('match'); go();
  },

  digit(d) { if (typed.length < 3) setTyped(typed === '0' ? d : typed + d); },
  rub() { setTyped(typed.slice(0, -1)); },
  enter() { if (typed) enterTotal(+typed); else toast('Type your score, or 0 for a miss'); },
  bust() { enterTotal(0, true); },
  outshot() { const match = db.live.match, s = play(match); enterTotal(s.left[s.turn]); },
  used(d) { const { left, got } = asking; asking = null; askTries(left, got, +d, true); },
  tries(v) { const { send } = asking; asking = null; send(+v); },
  unask() { asking = null; refresh(); },
  times(v) { times = v; render(); },
  dart(d) { if (view.name === 'match') { if (!bot && online.mayScore(db.live.match, play(db.live.match).turn)) commit(d); } else trainerDart(d); },
  undo() {
    if (view.name === 'drill') { undoDrill(); return; }
    if (view.name === 'result') { unfinish(view.match); return; }
    if (view.name !== 'match') { trainerUndo(); return; }
    if (typed && $('#typed')) { setTyped(''); return; }   // half a score goes first, so this can't take back the last one by surprise
    turnId++; bot = null; asking = null; typed = ''; hush();
    const match = db.live.match;
    if (online.forMatch(match) && match.log.length && !mayUndo(match)) toast(`${online.them()}’s phone put that one in, so it has to be undone there`);
    else if (undo(match)) online.tell(match); else toast('There’s nothing of yours to undo');
    save('live'); render();
    if (isBot(match, play(match).turn)) botTurn();
  },
  hurry() { botTurn.hurry?.(); },
  padmode() { db.set.pad = db.set.pad === 'total' ? 'dart' : 'total'; typed = ''; save('core'); render(); },
  matchmenu() {
    const match = db.live.match, x01 = match.game === 'x01', link = online.forMatch(match);
    openSheet(`${sheetTop('This match')}
      ${link ? toggle('keeper', link.one === link.me, 'Score for both of you here', `For when you’re at the same board. ${esc(online.them())}’s phone follows along`) : ''}
      ${callerToggle()}
      ${x01 ? toggle('flip hints', db.set.hints, 'Show finishes', 'The route when you’re on one') + toggle('flip ask', db.set.ask, 'Ask about doubles', 'Needed for your checkout percentage when you type whole visits') : ''}
      <button class="btn danger wide" data-do="endmatch">End this match early</button>`);
  },
  flip(what) { db.set[what] = !db.set[what]; save('core'); if (what === 'caller') if (db.set.caller) call([{ words: 'Game on' }]); else hush(); for (const b of sheet().querySelectorAll(`[data-do="flip ${what}"]`)) b.setAttribute('aria-checked', db.set[what]); if (!sheet().open) render(); else { const top = sheet().scrollTop; render(); sheet().scrollTop = top; } },
  endmatch() { askFirst('End this match?', endText(), 'End it', () => { stopLive(); back(); }); },
  binmatch(id) { askFirst('Delete this match?', 'It comes out of everyone’s stats. This can’t be undone.', 'Delete', () => { db.matches = db.matches.filter(m => m.id !== id); save('matches'); back(); toast('Match deleted'); }); },
};

const endText = () => `${online.forMatch(db.live.match) ? `It ends on ${esc(online.them())}’s phone too. ` : ''}It won’t count as a win or a loss.${db.live.match.game === 'x01' ? ' The darts you’ve thrown still count towards your average.' : ''}`;

function begin(match, instead) { closeSheet(); foesAt = 0; foesTurn = null; if (online.mine() && !online.forMatch(match)) online.leave(); db.live.match = match; typed = ''; times = 'S'; asking = null; bot = null; db.live.view = 'match'; db.live.seen = Date.now(); save('live'); if (instead) swap('match'); else goTo('match'); go(); }
function go() {
  const match = db.live.match;
  db.live.view = 'match';
  if (match.game === 'killer') { dealNumbers(match); save('live'); render(); settle(); }   // this runs again after each number's been chosen
  const s = play(match);
  if (s.choosing) call([{ words: `${match.who[s.turn].name}, throw for your number` }]);
  else if (!match.log.length) call([{ words: match.who.length > 1 ? `${match.who[s.turn].name} to throw first. Game on` : 'Game on' }]);
  if (!s.choosing && isBot(match, s.turn)) botTurn();
}
// Ends a match early. What's been thrown is kept if there's enough of it to mean anything.
function stopLive() {
  const match = db.live.match;
  if (!match) return;   // the other phone's just ended it
  turnId++; bot = null; hush();
  if (online.forMatch(match)) { online.tell(match, { stop: true }); online.leave(); }
  delete db.live.match; delete db.live.view;
  match.stopped = true; keepMatch(match);
  save('live');
}
function addPlayer(name, guess) {
  const p = { id: newId('p'), name, guess, like: '', at: Date.now() };
  db.players.push(p); db.set.me ||= p.id; save('core');
  return p;
}
