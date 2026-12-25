'use strict';
// The outs trainer.

const HANDS = ['', 'one dart', 'two darts', 'three darts'];
const outsOf = id => db.outs[id] ??= { box: {}, best: {} };
const mySigma = () => sigmaFor(me() ? formNow(me()) : 45);
const whoAmI = () => db.players.length > 1 ? `<button class="chip" data-do="whoami">${esc(me().name)}${icon('swap')}</button>` : '';
const needPlayer = text => `<section class="empty"><p>${text}</p><button class="btn main" data-do="tab play">Add yourself first</button></section>`;

const MODES = {
  walk: ['Call your out', 'You get a number and pick your dart. It tells you what you hit, and you pick again.', v => `Best ${v}%`],
  clock: ['Beat the clock', '60 seconds. Tap in the whole route, then on to the next.', v => `Best ${v}`],
  left: ['What’s left?', '60 seconds of taking three darts off a score. It’s the sum you do every visit.', v => `Best ${v}`],
  bogey: ['Dodge the bogeys', 'One dart left on a big number. Leave something you can finish.', v => `Best ${v} of 10`],
};

VIEWS.outs = () => {
  const p = me();
  if (!p) return `<header class="head sand"><h1>Outs</h1></header>${needPlayer('The trainer keeps track of which outs you know, so it needs to know who you are.')}`;
  const { box, best } = outsOf(p.id), known = knownCount(box);
  return `<header class="head sand"><div class="top"><h1>Outs</h1>${whoAmI()}</div><p>${known ? `You know ${known} of the ${REAL_OUTS.length} finishes` : `There are ${REAL_OUTS.length} finishes to learn`}</p></header>
  <section><ul class="plain">${Object.entries(MODES).map(([mode, [name, about, show]]) => `<li><button class="row" data-do="quizsetup ${mode}"><span><b>${name}</b><small>${about}</small></span>${best[mode] ? `<em>${show(best[mode])}</em>` : ''}${icon('on')}</button></li>`).join('')}</ul></section>
  <section><h2>Every finish</h2><p class="soft">Tap one to see the route, and what to do when you hit the single.</p>
    <div class="wall">${OUTS.map(n => canFinish(n, 3) ? `<button data-do="lookup ${n}" class="b${box[n] ?? ''}" aria-label="${n}${n in box ? box[n] >= KNOWN ? ', known' : box[n] ? ', getting there' : ', missed last time' : ''}">${n}</button>` : `<button data-do="lookup ${n}" class="bogey" aria-label="${n}, can’t be finished">${n}</button>`).join('')}</div>
    <p class="legend"><span><i class="b3"></i>Know it</span><span><i class="b1"></i>Getting there</span><span><i class="b0"></i>Missed last time</span><span><i class="bogey"></i>Can’t be done</span></p></section>`;
};

/* ---------- looking one up ---------- */

VIEWS.lookup = v => {
  const { n } = v, most = [3, 2, 1].filter(d => canFinish(n, d)), hand = v.hand && most.includes(v.hand) ? v.hand : most[0], like = me()?.like ?? '', list = hand ? routes(n, hand, like) : [], chance = hand ? solve(mySigma(), 'double', 260).chance(n, hand) : 0;
  const branch = dart => { const k = bed(dart); return (k === 25 ? ['S25', 'D25'] : dart[0] === 'T' ? [dart, 'S' + k] : dart[0] === 'D' && k > 1 ? [dart, 'S' + k] : [dart]).map(hit => { const then = n - worth(hit), more = hand - 1, next = then ? routes(then, more, like)[0] : null; return `<li><b>${short(hit)}</b><span>${!then && isDouble(hit) ? 'Out' : then < 2 ? 'Bust' : `${then} left`}</span>${next ? chipRow(next) : then > 1 && more ? `<span class="soft">no finish with ${HANDS[more]}, so throw ${short(nextDart(then, more, like))}</span>` : then > 1 ? '<span class="soft">next visit</span>' : ''}</li>`; }).join(''); };
  return `<header class="bar">${backButton()}<span>Finishes</span><span class="pairs"><button class="bare" data-do="nextout 1" aria-label="Next number up"${n >= 170 ? ' disabled' : ''}>${icon('plus')}</button><button class="bare" data-do="nextout -1" aria-label="Next number down"${n <= 2 ? ' disabled' : ''}>${icon('minus')}</button></span></header>
  <div class="ask-n sand"><strong>${n}</strong>${most.length > 1 ? pick('hand', most.map(d => [d, HANDS[d][0].toUpperCase() + HANDS[d].slice(1)]), hand, 'Darts in hand') : hand ? `<p>${hand === 3 ? 'Needs three darts' : 'One dart'}</p>` : ''}</div>
  ${hand ? `<section><div class="best">${chipRow(list[0])}</div>${boardSvg({ lit: [...new Set(list[0])], label: list[0].map(spoken).join(', ') })}
    <h2>What happens next</h2><ul class="tree">${branch(list[0][0])}</ul>
    ${list.length > 1 ? `<h2>Other ways</h2>${list.slice(1).map(r => `<p>${chipRow(r)}</p>`).join('')}` : ''}
    ${hand && bullTrick(n, hand, list[0][0]) ? `<p><b>Worth remembering.</b> ${BULL_RULE}</p>` : ''}<p class="soft">${oddsText(chance, hand)}</p></section>`
    : `<section><p><b>${n > 170 ? 'Too many' : 'A bogey number'}.</b> No three darts will finish ${n}, so use them to leave something you can. Start with ${spoken(nextDart(n, 3))}.</p></section>`}`;
};
const chipRow = route => `<span class="chips">${route.map(d => `<b>${short(d)}</b>`).join('')}</span>`;
function oddsText(chance, hand) {
  const one = Math.round(1 / chance), from = hand === 3 ? 'in a visit' : `with ${HANDS[hand]}`;
  return chance > .45 ? `At your average you’d get this ${from} about ${Math.round(chance * 100)} times in 100.` : one > 400 ? `At your average you’d hit this ${from} less than once in 400 goes. Know the route, but don’t lose sleep over it.` : `At your average you’d finish this ${from} about 1 time in ${one}.`;
}

/* ---------- the quizzes ---------- */

let tick = 0;
const stopClock = () => { clearInterval(tick); tick = 0; };
VIEWS.quiz = v => v.over ? quizEnd(v) : { walk: walkView, clock: clockView, left: leftView, bogey: bogeyView }[v.mode](v);
VIEWS.quiz.after = v => { const bar = $('#time'); if (bar && !v.over) bar.style.width = `${Math.max(0, v.ends - Date.now()) / 600}%`; };
VIEWS.quiz.leave = stopClock;

const gradeName = { spot: 'Spot on', fine: 'That works, but there’s better', no: 'Not that one' };
const verdict = g => `<h3 class="${g}">${icon(g === 'no' ? 'cross' : 'tick')}${gradeName[g]}</h3>`;
const quizBar = (v, text) => `<header class="bar">${backButton('Stop')}<span>${text}</span><span></span></header>`;
const askNumber = (n, text) => `<div class="ask-n sand"><strong>${n}</strong><p>${text}</p></div>`;

function startQuiz(mode, range = 'all', hand = 3) {
  const v = { mode, range, hand, at: 1, of: 10, points: 0, asked: 0, right: 0, missed: [], seen: [] };
  if (mode === 'clock' || mode === 'left') { v.ends = Date.now() + 60000; stopClock(); tick = setInterval(quizTick, 200); }
  nextQuestion(v);
  return v;
}
function nextQuestion(v) {
  const { box } = outsOf(me().id);
  v.answer = null; times = 'T'; typed = '';
  if (v.mode === 'left') { v.q = pickSum(); return; }
  if (v.mode === 'bogey') { v.left = pickBogey(v.seen); v.seen.push(v.left); return; }
  const n = pickOut(poolFor(v.range, box, v.hand), box, v.seen.slice(-12));
  v.seen.push(n);
  Object.assign(v, { first: n, left: n, darts: v.hand, route: [] });
  if (n <= 60) times = 'S';
}
function quizTick() {
  if (view.name !== 'quiz' || view.over) { stopClock(); return; }
  const gone = view.ends - Date.now(), bar = $('#time');
  if (bar) bar.style.width = `${Math.max(0, gone) / 600}%`;
  if (gone <= 0) { stopClock(); view.over = true; render(); $('#view').scrollTop = 0; }
}

function walkView(v) {
  const a = v.answer;
  return `<div class="quiz">${quizBar(v, `${v.at} of ${v.of}`)}${askNumber(v.left, `${HANDS[v.darts]} in hand${v.left !== v.first ? `, from ${v.first}` : ''}`)}
    <div class="mid">${boardSvg({ lit: a ? [a.better?.aim ?? a.dart] : [], label: a ? spoken(a.better?.aim ?? a.dart) : 'Dartboard' })}</div>
    <div class="dock">${a ? `<div class="told">${verdict(a.grade)}<ul>${a.note ? `<li>${a.note}</li>` : ''}${a.lines.map(l => `<li>${l}.</li>`).join('')}</ul>${a.better ? `<p><b>${short(a.better.aim)} is better.</b> ${a.better.why}</p>` : ''}</div>
      <button class="btn main wide" data-do="carryon">${a.then}</button>`
      : `<p class="prompt">${canFinish(v.left, v.darts) ? 'What are you going for?' : 'You can’t finish it now. What do you throw to leave something?'}</p>${dartPad({ visit: [] }, { quiz: true })}`}</div></div>`;
}
function answerWalk(v, dart) {
  const { box } = outsOf(me().id), j = judge(v.left, v.darts, dart, me().like, mySigma());
  if (canFinish(v.left, v.darts)) moveBox(box, v.left, j.grade);
  v.asked++; v.points += { spot: 2, fine: 1, no: 0 }[j.grade];
  if (j.grade === 'no' && !v.missed.includes(v.left) && canFinish(v.left, v.darts)) v.missed.push(v.left);
  // Carry on from what a good player would have thrown at, so a wrong answer still shows you the way out
  const aim = j.grade === 'no' ? j.better.aim : dart, hit = luck(aim, v.left, v.darts), then = v.left - worth(hit), out = !then && isDouble(hit), more = v.darts - 1;
  const what = hit === 'D25' ? 'the bull' : hit === 'S25' ? 'the 25' : aim[0] === 'T' && hit[0] === 'S' ? `the single` : spoken(hit), over = out || !more || then < 2;
  v.answer = { dart, ...j, hit, left: then, over, then: over ? (out ? `You hit ${what}. Out!` : `You hit ${what}, and that’s three darts`) + (v.at < v.of ? ' Next number' : ' See how you did') : `You hit ${what}. What now?` };
  if (over && !out) v.answer.then = `You hit ${what}. ${v.at < v.of ? 'Next number' : 'See how you did'}`;
  save('core');
}

function clockView(v) {
  return `<div class="quiz">${quizBar(v, plural(v.right, 'out'))}<div class="time"><i id="time"></i></div>${askNumber(v.first, v.flash ?? 'Finish it in three darts')}
    <div class="mid slots">${chips(v.route, 3)}${v.route.length ? `<p>${v.left} left</p>` : ''}</div>
    <div class="dock">${dartPad({ visit: [] }, { quiz: true })}<button class="text" data-do="passout">Don’t know it, skip</button></div></div>`;
}
function answerClock(v, dart) {
  const { box } = outsOf(me().id);
  v.route.push(dart); v.left -= worth(dart); v.flash = undefined;
  const how = follow(v.first, v.route);
  if (how === 'on') { times = v.left <= 40 || v.left === 50 ? 'D' : times; return; }
  if (how === 'out') { v.right++; if (!v.helped) moveBox(box, v.first, 'spot'); v.flash = `${v.first}, done`; } else { missClock(v); return; }
  save('core'); nextQuestion(v);
}
function missClock(v) {
  const { box } = outsOf(me().id), n = v.first;
  moveBox(box, n, 'no'); if (!v.missed.includes(n)) v.missed.push(n);
  save('core'); nextQuestion(v); v.flash = `${n} is ${routes(n)[0].map(short).join(', ')}`;
}

function leftView(v) {
  return `<div class="quiz">${quizBar(v, `${v.right} right`)}<div class="time"><i id="time"></i></div>${askNumber(v.q.left, 'You’re on this, and you throw')}
    <div class="mid slots">${chips(v.q.darts)}<p>${v.flash ?? '&nbsp;'}</p></div>
    <div class="dock"><div class="entry"><span></span><output id="typed" class="${typed ? '' : 'empty'}">${typed || 'What’s left?'}</output><span></span></div>
    <div class="keys sums">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(`sum ${n}`, n)).join('')}${key('sum rub', icon('rub'), '', 'Delete')}${key('sum 0', 0)}${key('sum ok', 'OK', 'hot')}</div></div></div>`;
}
function bogeyView(v) {
  const a = v.answer;
  return `<div class="quiz">${quizBar(v, `${v.at} of ${v.of}`)}${askNumber(v.left, 'one dart in hand')}
    <div class="mid">${boardSvg({ lit: a ? [a.better?.aim ?? a.dart] : [] })}</div>
    <div class="dock">${a ? `<div class="told">${verdict(a.grade)}<ul>${a.lines.map(l => `<li>${l}.</li>`).join('')}</ul>${a.better ? `<p><b>${short(a.better.aim)} is better.</b> ${a.better.why}</p>` : ''}</div><button class="btn main wide" data-do="carryon">${v.at < v.of ? 'Next' : 'See how you did'}</button>`
      : `<p class="prompt">Leave a finish, even if you only hit the single</p>${dartPad({ visit: [] }, { quiz: true })}`}</div></div>`;
}

function trainerDart(dart) {
  const v = view;
  if (v.name !== 'quiz' || v.answer) return;
  if (v.mode === 'walk') answerWalk(v, dart);
  else if (v.mode === 'clock') answerClock(v, dart);
  else if (v.mode === 'bogey') { v.answer = { dart, ...judgeBogey(v.left, dart) }; v.asked++; if (v.answer.grade !== 'no') v.right++; else v.missed.push(v.left); }
  render();
}
const trainerUndo = () => {};

function quizEnd(v) {
  const { best } = outsOf(me().id), score = v.mode === 'walk' ? Math.round(v.points / Math.max(1, v.asked * 2) * 100) : v.right, was = v.was ??= best[v.mode] ?? 0;
  if (score > (best[v.mode] ?? 0)) { best[v.mode] = score; save('core'); }
  const big = v.mode === 'walk' ? `${score}%` : v.mode === 'bogey' ? `${score} of 10` : score;
  const line = v.mode === 'walk' ? `${plural(v.asked, 'decision')} over ${v.of} outs` : v.mode === 'clock' ? 'finished in 60 seconds' : v.mode === 'left' ? 'right in 60 seconds' : 'dodged';
  return `<header class="bar">${backButton()}<span>${MODES[v.mode][0]}</span><span></span></header>
    <section class="end"><h1>${big}</h1><p>${line}. ${score > was ? was ? `Your best yet, up from ${was}${v.mode === 'walk' ? '%' : ''}.` : 'That’s the one to beat.' : `Your best is ${was}${v.mode === 'walk' ? '%' : ''}.`}</p></section>
    ${v.missed.length ? `<section><h2>Have another look at these</h2><ul class="tree">${v.missed.map(n => `<li><button data-do="lookup ${n}"><b>${n}</b>${v.mode === 'bogey' ? `<span>${short(judgeBogey(n, 'S1').better.aim)}</span>` : chipRow(routes(n)[0] ?? [])}${icon('on')}</button></li>`).join('')}</ul></section>` : ''}
    <div class="dock pair"><button class="btn" data-do="back">Done</button><button class="btn main" data-do="again">Go again</button></div>`;
}

const TRAINER_DO = {
  quizsetup(mode) {
    if (mode === 'left' || mode === 'bogey') { goTo('quiz', startQuiz(mode)); return; }
    const last = db.set.quiz;
    openSheet(`${sheetTop(MODES[mode][0])}<h3>Which numbers?</h3><div class="pick wrap">${Object.entries(RANGES).map(([k, [name, about]]) => `<label><input type="radio" name="range" value="${k}"${k === last.range ? ' checked' : ''}><span>${name}<small>${about}</small></span></label>`).join('')}</div>
      ${mode === 'walk' ? `<h3>Starting with</h3><div class="pick">${[3, 2].map(d => `<label><input type="radio" name="hand" value="${d}"${d === last.hand ? ' checked' : ''}><span>${HANDS[d][0].toUpperCase() + HANDS[d].slice(1)}</span></label>`).join('')}</div>` : ''}
      <button class="btn main wide" data-do="quizstart ${mode}">Start</button>`);
  },
  quizstart(mode) {
    const range = $('[name=range]:checked').value, hand = +($('[name=hand]:checked')?.value ?? 3);
    db.set.quiz = { range, hand }; save('core'); closeSheet();
    if (hand === 2 && range === '131-170') { toast('Nothing over 110 can be done in two darts'); return; }
    goTo('quiz', startQuiz(mode, range, hand));
  },
  again() { const { mode, range, hand } = view; swap('quiz', startQuiz(mode, range, hand)); },
  carryon() {
    const v = view, a = v.answer;
    if (v.mode === 'walk' && !a.over) { v.left = a.left; v.darts--; v.answer = null; times = v.left <= 40 && v.left % 2 === 0 || v.left === 50 ? 'D' : v.left <= 60 ? 'S' : 'T'; render(); return; }
    if (v.at >= v.of) { v.over = true; render(); $('#view').scrollTop = 0; return; }
    v.at++; nextQuestion(v); render();
  },
  passout() { missClock(view); render(); },
  sum(k) {
    const v = view;
    if (k === 'rub') setTyped(typed.slice(0, -1));
    else if (k !== 'ok') { if (typed.length < 3) setTyped(typed + k); }
    else if (typed) { const { left, darts, answer } = v.q; if (+typed === answer) { v.right++; v.flash = 'Right'; } else v.flash = `No, ${left} take away ${sum(darts.map(worth))} is ${answer}`; const flash = v.flash; nextQuestion(v); v.flash = flash; render(); }
  },
  lookup(n) { goTo('lookup', { n: +n }); },
  hand(d) { view.hand = +d; render(); },
  nextout(by) { view.n = Math.min(170, Math.max(2, view.n + +by)); render(); },
  whoami() { openSheet(`${sheetTop('Who’s practising?')}<ul class="cards">${db.players.map(p => { const now = p.id === me().id; return `<li><button class="row" data-do="iam ${p.id}" aria-pressed="${now}">${icon('t-players')}<span><b>${esc(p.name)}</b></span>${now ? icon('tick') : ''}</button></li>`; }).join('')}</ul>`); },
  iam(id) { db.set.me = id; save('core'); closeSheet(); render(); },
};
