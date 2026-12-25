'use strict';
// The training tab: what to work on, drills, sessions and technique.

const drillsBy = (id, who, opt) => db.drills.filter(d => d.id === id && d.who === who && (opt === undefined || d.opt === opt));
const optKey = (drill, opt) => drill.opts ? String(opt?.[drill.opts.key] ?? drill.opts.list[0][0]) : '';
const minus = n => String(n).replace('-', '−');
const showScore = (drill, score) => score === undefined ? '–' : drill.unit ? plural(score, 'dart') : drill.max && drill.max <= 120 && drill.id !== 'bobs27' ? `${score} of ${drill.max}` : minus(score);
const bestOf = (drill, list) => list.length ? (drill.low ? Math.min : Math.max)(...list.map(d => d.score)) : undefined;

VIEWS.train = () => {
  const p = me();
  if (!p) return `<header class="head green"><h1>Train</h1></header>${needPlayer('Drills are scored against your own average, so this needs to know who you are.')}`;
  const live = db.live.session?.steps.some(s => !s.done) ? db.live.session : null, running = db.live.drill;
  return `<header class="head green"><div class="top"><h1>Train</h1>${whoAmI()}</div>${coachLine(p)}</header>
  ${running && playerOf(running.who) ? `<section class="strip"><div><b>${drillOf(running.id).name}</b><small>You were part way through</small></div><button class="btn" data-do="bindrill">Drop it</button><button class="btn main" data-do="redrill">Carry on</button></section>` : ''}
  ${live ? `<section class="strip"><div><b>${sessionOf(live.id).name}</b><small>${plural(live.steps.filter(s => !s.done).length, 'part')} to go</small></div><button class="btn main" data-do="session">Carry on</button></section>` : ''}
  <section><h2>Ready-made sessions</h2><ul class="plain">${SESSIONS.map(s => `<li><button class="row" data-do="startsession ${s.id}"><span><b>${s.name}</b><small>${s.about}</small></span><em>${s.mins} min</em>${icon('on')}</button></li>`).join('')}</ul></section>
  ${Object.entries(SKILLS).map(([skill, name]) => `<section><h2>${name}</h2><ul class="plain">${DRILLS.filter(d => d.skill === skill).map(d => { const best = bestOf(d, drillsBy(d.id, p.id, optKey(d, lastOpt(d, p.id)))); return `<li><button class="row" data-do="drill ${d.id}"><span><b>${d.name}</b><small>${d.what}</small></span>${best === undefined ? `<em>${d.mins} min</em>` : `<em>Best ${minus(best)}</em>`}${icon('on')}</button></li>`; }).join('')}</ul></section>`).join('')}
  <section><h2>Coaching</h2><ul class="plain"><li><button class="row" data-do="tips fix"><span><b>Fix my throw</b><small>Darts going low, high or all over? What usually causes it</small></span>${icon('on')}</button></li><li><button class="row" data-do="tips basics"><span><b>The basics</b><small>Stance, grip, release and follow-through, in the order to check them</small></span>${icon('on')}</button></li><li><button class="row" data-do="tips how"><span><b>How to practise</b><small>What’s worth doing, and how good the evidence for it is</small></span>${icon('on')}</button></li></ul></section>`;
};
const sessionOf = id => SESSIONS.find(s => s.id === id);

/* ---------- what to work on ---------- */

const advice = p => advise(figures(db.matches, p.id, 'x01', lastFew()));
function coachLine(p) {
  const a = advice(p), more = `<button class="btn" data-do="coach">Why?</button>`;
  if (a.kind === 'wait') return `<p>Play ${plural(a.need, 'more leg')} of 501 and this will tell you what to work on.</p>`;
  const [text, id, go] = { finishing: ['Work on your finishing. Your scoring is ahead of it.', 'finish', 'Finishing session'], scoring: ['Work on your scoring. Your finishing is ahead of it.', 'thirty', 'Scoring session'], even: ['Your scoring and finishing are level, so mix it up.', 'thirty', 'Start The 30'] }[a.kind];
  return `<p class="lead">${text}</p><div class="pairs"><button class="btn main" data-do="startsession ${id}">${go}</button>${more}</div>`;
}
function coachSheet() {
  const a = advice(me()), bar = (name, value, of, text) => `<div class="gauge"><span>${name}</span><div class="prog"><i style="width:${Math.min(100, value / of * 100)}%"></i></div><b>${text}</b></div>`;
  openSheet(`${sheetTop('What the numbers say')}
    <p>You average <b>${fix1(a.avg)}</b>, and <b>${fix1(a.nine)}</b> in your first nine darts, when you’re only scoring.</p>
    <p>At ${fix1(a.avg)}, somebody whose scoring and finishing are equally good would be about ${fix1(a.usualGap)} ahead in their first nine. You’re ${fix1(Math.abs(a.gap))} ${a.gap >= 0 ? 'ahead' : 'behind'}, so ${a.gap > a.usualGap + 1 ? 'you’re giving some of it back on the doubles' : a.gap < a.usualGap - 1 ? 'your doubles are making up for your scoring' : 'you’re about where you’d expect'}.</p>
    ${a.sure ? `${bar('Your doubles', a.hit, .5, percent(a.hit))}${bar('Usual at your average', a.usualHit, .5, percent(a.usualHit))}` : '<p class="soft">There aren’t enough darts at doubles on record yet to compare your hit rate. It needs 40.</p>'}
    <p class="soft">“Usual” comes from thousands of simulated legs, not from a survey of real players, so treat small differences as noise.</p>`);
}

/* ---------- a drill ---------- */

const lastOpt = (drill, who) => drill.opts ? { [drill.opts.key]: (drill.opts.list.find(([v]) => String(v) === drillsBy(drill.id, who).at(-1)?.opt) ?? drill.opts.list[0])[0] } : {};
const pars = {};
function par(drill, opt) {
  const avg = Math.round(formNow(me())), k = drill.id + optKey(drill, opt) + avg;
  return pars[k] ??= parFor(drill, drill.opts ? { [drill.opts.key]: opt[drill.opts.key] } : {}, avg);
}

VIEWS.drill = v => {
  const drill = drillOf(v.id), run = db.live.drill;
  if (v.result) return drillEnd(v, drill);
  if (run && run.id === v.id && v.running) return drillRun(drill, run);
  const who = me().id, opt = v.opt ??= lastOpt(drill, who), list = drillsBy(drill.id, who, optKey(drill, opt)), best = bestOf(drill, list), expect = par(drill, opt), outEarly = drill.id === 'bobs27' && opt.rule === 'out' && expect === 0;
  return `<header class="bar">${backButton()}<span>${SKILLS[drill.skill]}</span><span></span></header>
    <section class="intro"><h1>${drill.name}</h1><p>${drill.what}</p>
    ${drill.opts ? `<div class="opt"><span>${drill.opts.name}</span>${drill.opts.list.length > 5 ? `<div class="pick wrap small">${drill.opts.list.map(([val, t]) => `<button data-do="drillopt ${val}" aria-pressed="${String(val) === String(opt[drill.opts.key])}">${t}</button>`).join('')}</div>` : pick('drillopt', drill.opts.list, opt[drill.opts.key], drill.opts.name)}</div>` : ''}
    <dl class="trio"><div><dt>Your best</dt><dd>${best === undefined ? '–' : minus(best)}</dd></div><div><dt>Last time</dt><dd>${list.length ? minus(list.at(-1).score) : '–'}</dd></div><div><dt>Par for you</dt><dd>${outEarly ? 'Out' : minus(expect)}</dd></div></dl>
    <p class="soft">${outEarly ? 'At your average most people go out before the end, so “Play on” is the better practice for now.' : `Par is what somebody averaging ${Math.round(formNow(me()))} would usually get${drill.unit ? '. Fewer darts is better' : ''}.`}</p></section>
    <section><h2>How it works</h2><ul class="dots">${drill.how.map(h => `<li>${h}</li>`).join('')}</ul></section>
    <section><h2>Why it’s worth doing</h2><p>${drill.why}</p>${drill.par ? `<p>${drill.par}</p>` : ''}<p class="soft">${drill.from}.</p></section>
    ${list.length > 1 ? `<section><h2>How you’ve done</h2>${scoreBars(drill, list)}</section>` : ''}
    <div class="dock"><button class="btn main wide" data-do="startdrill">Start, about ${drill.mins} minutes</button></div>`;
};
function scoreBars(drill, list) {
  const last = list.slice(-12), high = Math.max(1, ...last.map(d => d.score)), low = Math.min(0, ...last.map(d => d.score)), best = bestOf(drill, last);
  return `<ol class="bars">${last.map(d => `<li><span>${when(d.at).split(',')[0]}</span><div><i class="${d.score === best ? 'top' : ''}" style="width:${Math.max(1, (d.score - low) / (high - low) * 100)}%"></i></div><b>${minus(d.score)}</b></li>`).join('')}</ol>`;
}

function drillRun(drill, run) {
  const s = drill.play(run.log, run.opt), like = me()?.like ?? '';
  const route = s.out && routes(s.out, 3, like)[0], n = s.aim ? bed(s.aim) : 0;
  const big = s.out ?? (n === 25 ? (s.aim[0] === 'D' ? 'Bull' : '25') : s.aim[0] === 'S' ? n : s.aim);
  const next = s.next?.length ? `Then ${s.next.map(short).join(', ')}` : s.note || `${drill.name}`;
  return `<div class="drill">
    <header class="bar">${backButton('Stop')}<span>${s.step + 1} of ${s.steps}</span><button class="bare undo" data-do="undo"${run.log.length ? '' : ' disabled'}>${icon('undo')} Undo</button></header>
    <div class="prog thin"><i style="width:${s.step / s.steps * 100}%"></i></div>
    <div class="ask-n green"><strong>${big}</strong><p>${next}</p><em>${drill.unit ? plural(s.score, 'dart') : `${minus(s.score)}${s.shirt ? `, ${s.shirt[1].toLowerCase()} shirt` : s.score === 1 ? ' point' : ' points'}`}</em></div>
    <div class="mid">${s.out ? `<div class="hint">${s.hide && !run.peek ? '<button class="btn" data-do="peek">Show me the route</button>' : chipRow(route)}</div>` : ''}${boardSvg({ lit: s.out ? (s.hide && !run.peek ? [] : [...new Set(route)]) : [s.aim], label: s.out ? `${s.out}` : spoken(s.aim) })}</div>
    <div class="dock"><p class="prompt">${s.ask}</p><div class="keys big n${s.keys.length}">${s.keys.map(([v, t], i) => key(`tally ${v}`, t, i ? 'hot' : '')).join('')}</div></div></div>`;
}
VIEWS.drill.after = v => { if (v.running) stayAwake(true); };
VIEWS.drill.leave = () => { stayAwake(false); save('live'); };

function tallyDrill(value) {
  const run = db.live.drill, drill = drillOf(run.id);
  run.log.push(+value); run.peek = false;
  const s = drill.play(run.log, run.opt);
  if (!s.done) { save('live'); render(); return; }
  const kept = { id: drill.id, who: run.who, at: Date.now(), score: s.score, opt: optKey(drill, run.opt), ...s.best !== undefined && { rate: Math.round(s.best * 1000) / 1000 } };
  const before = drillsBy(drill.id, run.who, kept.opt);
  db.drills.push(kept);
  delete db.live.drill;
  if (db.live.session) stepDone(drill.id);
  save('drills', 'live');
  Object.assign(view, { result: kept, end: s, was: bestOf(drill, before), opt: { ...drill.opts && { [drill.opts.key]: run.opt[drill.opts.key] } }, running: false });
  stayAwake(false); render(); $('#view').scrollTop = 0;
}
function undoDrill() { const run = db.live.drill; if (run?.log.length) { run.log.pop(); save('live'); render(); } }

function drillEnd(v, drill) {
  const { result, end, was, opt } = v, list = drillsBy(drill.id, result.who, result.opt), beat = was === undefined || (drill.low ? result.score < was : result.score > was), expect = par(drill, opt), gap = drill.low ? expect - result.score : result.score - expect;
  const shirt = end.shirt ? `<p class="lead">${end.shirt[1]} shirt, ${end.shirt[2]} standard.</p>` : '';
  const against = drill.id === 'bobs27' && end.note ? `${end.note}.` : Math.abs(gap) <= Math.max(1, Math.abs(expect) * .06) ? 'Right on par for your average.' : gap > 0 ? `Better than par for your average, which is ${minus(expect)}.` : `Below par for your average, which is ${minus(expect)}.`;
  const rate = drill.id === 'treble' ? `You hit the treble with ${percent(end.best)} of them, and the 20 bed or its like with ${percent(end.inBed)}.` : '';
  return `<header class="bar"><span></span><span>${drill.name}</span><span></span></header>
    <section class="end"><h1>${showScore(drill, result.score)}</h1>${shirt}<p>${was === undefined ? 'That’s the one to beat.' : beat ? `Your best yet. It was ${minus(was)}.` : result.score === was ? 'Level with your best.' : `Your best is ${minus(was)}.`} ${against}</p>${rate ? `<p class="soft">${rate.replace('the 20 bed or its like', `the ${opt.n ?? 20} bed as a whole`)}</p>` : ''}</section>
    ${list.length > 1 ? `<section><h2>How you’ve done</h2>${scoreBars(drill, list)}</section>` : ''}
    <div class="dock pair">${db.live.session ? '<button class="btn main" data-do="session">Back to your session</button>' : '<button class="btn" data-do="back">Done</button><button class="btn main" data-do="startdrill">Go again</button>'}</div>`;
}

/* ---------- sessions ---------- */

const stepName = what => what === 'match' ? 'One leg of 501' : drillOf(what).name;
const stepAbout = what => what === 'match' ? 'Against the computer, at your average' : drillOf(what).what;
VIEWS.session = () => {
  const live = db.live.session;
  if (!live) return `<header class="bar">${backButton()}<span>Session</span><span></span></header><section><p>That session is finished.</p></section>`;
  const s = sessionOf(live.id), next = live.steps.find(x => !x.done);
  return `<header class="bar">${backButton()}<span>About ${s.mins} minutes</span><button class="bare" data-do="binsession" aria-label="Stop this session">${icon('cross')}</button></header>
    <section class="intro"><h1>${s.name}</h1><p>${next ? s.about : 'That’s the lot. Little and often beats one long slog, so leave it there for today.'}</p></section>
    <section><ol class="steps">${live.steps.map(x => `<li class="${x.done ? 'done' : x === next ? 'next' : ''}"><i>${x.done ? icon('tick') : ''}</i><span><b>${stepName(x.what)}</b><small>${x.done ? 'Done' : stepAbout(x.what)}</small></span>${x.what !== 'match' ? `<em>${drillOf(x.what).mins} min</em>` : ''}</li>`).join('')}</ol></section>
    <div class="dock">${next ? `<button class="btn main wide" data-do="step">Start ${stepName(next.what).replace(/^One/, 'one')}</button>` : '<button class="btn main wide" data-do="binsession">Finish</button>'}</div>`;
};
function stepDone(what) {
  const step = db.live.session?.steps.find(x => !x.done);
  if (step?.what === what) step.done = true;
}

/* ---------- coaching pages ---------- */

const SOURCES = {
  harrows: ['Harrows: practice routines to try at home', 'https://www.harrowsdarts.com/blogs/guides/darts-practice-routines-to-try-at-home'],
  taylor: ['Phil Taylor on how much to practise', 'https://www.betmgm.co.uk/blog/darts/pdc-premier-league/news/phil-taylor-exclusive-double-tops-quotes'],
  mixed: ['Dos Santos and others, 2014: mixed or repeated practice', 'https://pdfs.semanticscholar.org/eac3/893b57392ca0ae63231140dcfc615b97f7f4.pdf'],
  focus: ['Neugebauer, Baker and Schorer, 2020: where to put your attention', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7739699/'],
  matt: ['DartsMatt: what a darts coach does', 'https://www.dartsmatt.com/post/what-does-a-darts-coach-do'],
  scout: ['The Dart Scout: a consistent throw', 'https://thedartscout.com/consistent-dart-throw/'],
  mistakes: ['The Dart Scout: common mistakes', 'https://thedartscout.com/common-darts-mistakes/'],
  trypro: ['Try Darts Pro: how to throw a dart', 'https://trydartspro.com/academy/technique/how-to-throw-a-dart'],
  speedy: ['Speedy Hire Darts: stance, grip and release', 'https://speedyhiredarts.com/how-to-throw-darts/'],
  va: ['DartsVA: stance, grip, aim and release', 'https://dartsva.com/blog/how-to-throw-darts'],
};
const TIPS = {
  fix: ['Fix my throw', 'What usually causes it. Change one thing, then give it a few sessions before you judge it.', [
    ['Darts landing low', 'You’re probably letting go late, or your arm is dropping early. Release a touch sooner and hold the follow-through.'],
    ['Darts landing high', 'You’re probably letting go early, or holding it too loosely. Firm up the grip a little.'],
    ['Drifting left or right', 'Usually the elbow swaying. Freeze after a throw and look where your fingers point. They should be on the target.'],
    ['Spraying everywhere', 'Usually a grip that’s too tight, or your body moving. Loosen off and check your feet are still.'],
    ['Wobbling in the air', 'Nearly always too tight a grip. Check your knuckles, and if they’ve gone white, ease off until the dart leaves your hand cleanly.'],
    ['Good start, then it goes', 'Tired or rushing. Slow down between darts, keep the same routine, or stop for the day.'],
  ], ['trypro', 'scout', 'mistakes', 'speedy', 'va']],
  basics: ['The basics', 'Coaches check these in this order, because each one affects the next.', [
    ['Stance', 'Throwing-side foot forward, with most of your weight on it. If you can’t hold still for ten seconds without wobbling, change it.'],
    ['Grip', 'Firm enough to control it, light enough that your knuckles don’t whiten. There’s no single right grip, but it has to be the same every time.'],
    ['Elbow and release', 'Keep the elbow steady while the arm goes back and forward. It’ll lift at the end, and that’s fine.'],
    ['Follow-through', 'Finish with your arm out and your fingers at the target. If it’s cut short, something earlier is usually to blame.'],
    ['Routine', 'Do the same thing before every dart: feet, breathe, look, throw. It’s what you fall back on when it matters.'],
  ], ['scout', 'speedy', 'matt', 'mistakes']],
  how: ['How to practise', 'What coaches and players say, and what the studies found where there are any.', [
    ['Little and often', 'Harrows say three short sessions beat one long one, and 20 minutes most days is enough to improve. Phil Taylor’s advice to Luke Littler was the same: 20 minute chunks.'],
    ['Put a number on everything', 'If a drill has no score you can’t tell whether it’s working. That’s why every one in here does.'],
    ['Mix your targets', 'In a study of 144 students, those who practised at mixed distances threw better the next day than those who repeated one. A week later there was no difference. So it helps, a bit.'],
    ['Look at the bed, not your arm', 'Common advice, and some studies back it. A 2020 one with 36 beginners leaned the same way but couldn’t prove it. Worth trying, not gospel.'],
    ['Finish with a leg', 'End on a real leg of 501 so the practice gets used under a bit of pressure.'],
  ], ['harrows', 'taylor', 'mixed', 'focus']],
};
VIEWS.tips = ({ page }) => {
  const [title, about, list, from] = TIPS[page];
  return `<header class="bar">${backButton()}<span>Coaching</span><span></span></header><section class="intro"><h1>${title}</h1><p>${about}</p></section>
    <section><dl class="tips">${list.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></section>
    <section><h2>Where this comes from</h2><ul class="links">${from.map(k => `<li><a href="${SOURCES[k][1]}" target="_blank" rel="noopener">${SOURCES[k][0]}</a></li>`).join('')}</ul></section>`;
};

const TRAIN_DO = {
  drill(id) { goTo('drill', { id }); },
  drillopt(v) { const drill = drillOf(view.id); view.opt = { [drill.opts.key]: drill.opts.list.find(([x]) => String(x) === v)[0] }; render(); },
  startdrill() {
    const drill = drillOf(view.id), opt = optsOf(drill, view.opt), start = () => { db.live.drill = { id: drill.id, who: me().id, opt, log: [] }; save('live'); Object.assign(view, { running: true, result: null }); render(); $('#view').scrollTop = 0; };
    if (db.live.drill?.log.length) askFirst('Start a new drill?', `You’re part way through ${drillOf(db.live.drill.id).name}. Starting this one drops it.`, 'Start this one', start); else start();
  },
  redrill() { db.set.me = db.live.drill.who; goTo('drill', { id: db.live.drill.id, running: true }); },
  bindrill() { delete db.live.drill; save('live'); render(); },
  tally(v) { tallyDrill(v); },
  peek() { db.live.drill.peek = true; render(); },
  coach: coachSheet,
  tips(page) { goTo('tips', { page }); },
  startsession(id) {
    const start = () => { db.live.session = { id, steps: sessionOf(id).steps.map(what => ({ what, done: false })) }; save('live'); goTo('session'); };
    if (db.live.session?.steps.some(s => s.done) && db.live.session.steps.some(s => !s.done)) askFirst('Start a new session?', 'You’re part way through another one.', 'Start this one', start); else start();
  },
  session() { while (trail.length && trail.at(-1).name !== 'session') trail.pop(); if (trail.length) { trail.pop(); swap('session'); } else { tab('train'); goTo('session'); } },
  binsession() { delete db.live.session; save('live'); back(); },
  step() {
    const next = db.live.session.steps.find(x => !x.done);
    if (next.what !== 'match') { goTo('drill', { id: next.what }); return; }
    const p = me(), go = () => begin({ id: newId('m'), at: Date.now(), game: 'x01', opt: { start: 501, legs: 1, sets: 1, in: 'straight', out: 'double' }, who: [{ id: p.id, name: p.name }, { bot: botAverage({ bot: 'same', avg: 45 }, [{ id: p.id }]), name: 'Shadow' }], log: [] });
    if (db.live.match) askFirst('Start a new match?', 'You’ve got one on the go. Starting another ends it. The darts you’ve thrown still count towards your average.', 'Start a new one', () => { stopLive(); go(); }); else go();
  },
};
