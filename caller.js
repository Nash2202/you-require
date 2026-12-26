'use strict';
// The caller: what gets called after each visit, and getting the phone to say it out loud.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./outs.js'), require('./bot.js'), require('./games.js'));

/* ---------- the words ---------- */

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
function inWords(n) {
  const rest = n >= 1000 ? n % 1000 : n % 100, and = rest && rest < 100 ? ' and ' : ' ';
  if (n >= 100) return (n >= 1000 ? `${inWords(Math.floor(n / 1000))} thousand` : `${ONES[Math.floor(n / 100)]} hundred`) + (rest ? and + inWords(rest) : '');
  return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
}

// What to call for the visit that's just finished, as a list of { words, loud }
function callsFor(match) {
  const s = play(match), was = play({ ...match, log: match.log.slice(0, -1) }), p = was.turn, named = q => match.who[q].name;
  const calls = [], add = (words, loud = false) => calls.push({ words, loud }), score = (n, loud) => add(n ? inWords(n) : 'No score', loud);

  if (match.game === 'x01') {
    const leg = s.legs.at(s.legs.length > was.legs.length ? -2 : -1), v = leg.visits.at(-1), next = s.turn;
    if (v.out) {
      const what = s.over ? 'match' : match.opt.sets > 1 && s.setsWon[p] > was.setsWon[p] ? 'set' : NTH[was.leg] ? `${NTH[was.leg]} leg` : 'leg';
      add(`Game shot, and the ${what}, ${named(p)}`, true);
      return calls;
    }
    score(v.got, v.got === 180);
    if (!('bot' in match.who[next]) && s.started[next] && canFinish(s.left[next], 3, match.opt.out)) add(`${named(next)}, you require ${inWords(s.left[next])}`);
    return calls;
  }

  const gained = s.points && s.points[p] - was.points[p];
  if (match.game === 'high') score(gained, gained === 180);
  if (match.game === 'shanghai') if (s.shanghai) add('Shanghai!', true); else score(gained);
  if (match.game === 'halve') if (gained > 0) score(gained); else add(`Halved, down to ${inWords(s.points[p])}`);
  if (match.game === 'cricket') { const marks = s.hits[p] - was.hits[p]; add(marks ? `${inWords(marks)} mark${marks > 1 ? 's' : ''}` : 'No score', marks === 9); }
  if (match.game === 'clock' && !s.over) add(`${s.at[p] > was.at[p] ? 'On to' : 'Still on'} ${s.at[p] > 20 ? 'the bull' : inWords(s.at[p])}`);
  if (match.game === 'killer') {
    if (s.killer[p] && !was.killer[p]) add(`${named(p)} is a killer`);
    s.lives.forEach((left, q) => { if (left < was.lives[q]) add(left ? `${named(q)}, ${inWords(left)} ${left > 1 ? 'lives' : 'life'} left` : `${named(q)} is out`); });
    // With a crowd, half the job is remembering whose throw it is and what they're after
    if (!s.over && !('bot' in match.who[s.turn])) add(s.killer[s.turn] ? `${named(s.turn)} to throw` : `${named(s.turn)}, you require double ${inWords(s.numbers[s.turn])}`);
  }
  if (match.game === 'innings') {
    const b = was.batter, took = s.taken[p] - was.taken[p], gave = s.gave[p] - was.gave[p], next = s.turn, fresh = s.batter !== b, last = s.batter === match.who.length - 1;
    if (p === b) score(s.runs[p] - was.runs[p], s.runs[p] - was.runs[p] === 180); else if (took || !gave) add(took ? `${inWords(took)} wicket${took > 1 ? 's' : ''}` : 'No wickets');
    if (gave) add(`${inWords(gave)} to ${named(b)}`);
    if (s.lost[b] === s.wickets) add(`${named(b)} is all out for ${inWords(s.runs[b]) || 'nothing'}`);
    if (!s.over && !('bot' in match.who[next])) {
      const need = s.best + 1 - s.runs[next];
      if (next !== s.batter) { if (match.who.length > 2) add(`${named(next)} to bowl`); }
      else if (last && (fresh || need <= 180)) add(`${named(next)}, you require ${inWords(need)}`);
      else if (fresh || match.who.length > 2) add(`${named(next)} to bat`);
    }
  }
  if (s.over) {
    const [by, what] = match.game === 'innings' && s.winner !== null ? winBy(s) : [];
    if (s.winner === null) add('It’s a draw', true);
    else if (by) add(`${named(s.winner)} wins by ${inWords(by)} ${what}${by > 1 ? 's' : ''}`, true);
    else if (['cricket', 'clock'].includes(match.game) || s.shanghai) add(`Game shot, ${named(s.winner)}`, true);
    else add(match.who.length > 1 ? `${named(s.winner)} wins` : `Finished on ${inWords(s.points[0]) || 'nothing'}`, true);
  }
  return calls;
}

/* ---------- saying it ---------- */

// Phones are awkward about this, and iPhones most of all. They:
//   - only let a page talk once a tap has set it off
//   - mute it when the phone's on silent, unless the page says it's playing media and has just played something
//   - can come back from the background paused, or stuck
//   - lose anything said straight after something else has been cut off
//   - take up to a second to start each line
//   - sometimes don't say when they've finished one, and then won't start another until they're told to stop
// So this says as much as it can in one go, works out for itself when that ought to be finished, and never keeps a new score
// waiting for an old one. If a line doesn't start, it has another go.
const together = calls => calls.reduce((lines, { words, loud = false }) => {
  const last = lines.at(-1);
  if (last?.loud === loud) last.words += (/[.!]$/.test(last.words) ? ' ' : '. ') + words; else lines.push({ words, loud });
  return lines;
}, []);
const { call, hush, wakeCaller, callerLag } = (() => {
  const phone = globalThis.speechSynthesis, iPhone = 'standalone' in (globalThis.navigator ?? {});
  let waiting = [], now = null, timer = 0, clearAt = 0, awake = false, media = false, warned = false, silence = null;
  let tapping = false, allowed = false;   // whether a tap is being dealt with right now, and whether one has set the voice off yet
  let due = 0, hurry = false;             // when this line ought to be finished, and whether there's a newer one waiting for it
  let lag = 0, deaf = false;              // how long the last line took to start, and whether the phone has stopped telling us anything
  const after = (ms, then) => { clearTimeout(timer); timer = setTimeout(then, ms); };

  // Gets it past the silent switch, by playing a twentieth of a second of nothing
  function openUp() {
    if (!iPhone) return;
    media = true;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      const head = ['RIFF', 68, 3, 0, 0, 'WAVEfmt ', 16, 0, 0, 0, 1, 0, 1, 0, 64, 31, 0, 0, 128, 62, 0, 0, 2, 0, 16, 0, 'data', 32, 3, 0, 0];
      silence ??= new Audio('data:audio/wav;base64,' + btoa(head.map(v => typeof v === 'string' ? v : String.fromCharCode(v)).join('') + '\0'.repeat(800)));
      silence.play().catch(() => {});
    } catch { /* it can still talk if the phone isn't on silent */ }
  }
  // A British one, and a man if there's a choice. iPhones do better picking their own.
  function findVoice() {
    const all = phone.getVoices().map(v => [v, v.lang.replace('_', '-')]), british = all.filter(([, lang]) => /^en-GB/i.test(lang));
    return (british.find(([v]) => /\b(daniel|arthur|male|ryan|george)\b/i.test(v.name)) ?? british[0])?.[0];
  }
  function clear() { clearTimeout(timer); now = null; phone.cancel(); clearAt = Date.now() + 250; }
  function stop() { if (now) clear(); else clearTimeout(timer); }
  function next() {
    clearTimeout(timer); now = null;
    if (!waiting.length) return;
    if (Date.now() < clearAt) after(clearAt - Date.now(), next); else start(waiting.shift());
  }
  const skip = () => { stop(); next(); };
  const longest = line => 1500 + line.words.length * 120;   // plenty for even a slow voice
  function start(line, again) {
    const talk = now = new SpeechSynthesisUtterance(line.words), voice = again || iPhone ? null : findVoice(), asked = Date.now();
    due = Infinity; hurry = false;
    Object.assign(talk, { lang: 'en-GB', rate: line.loud ? .85 : 1, pitch: line.loud ? 1.15 : 1 }, voice && { voice });
    const failed = () => {
      stop();
      if (!again && !deaf) { after(250, () => start(line, true)); return; }
      if (!warned) toast('The caller isn’t working. Try closing the app and opening it again.', 6000);
      warned = deaf = true;   // it could still be talking, so from now on give it time to, and don't say anything twice
      next();
    };
    talk.onstart = () => {
      if (now !== talk) return;
      deaf = false; lag = Date.now() - asked; due = Date.now() + 600 + line.words.length * 80;
      if (!hurry) after(longest(line), skip);   // in case it never says it's finished
    };
    talk.onend = () => { if (now === talk) next(); };
    talk.onerror = () => { if (now === talk) failed(); };
    openUp();
    if (tapping) allowed = true;
    phone.speak(talk);
    if (phone.paused) phone.resume();
    after(deaf ? longest(line) : 3000, failed);
  }

  // Says these next. Anything still waiting its turn is out of date by now, so it's dropped, and whatever's being said gets a
  // moment to finish and no more. Anything the phone wouldn't say yet is dropped too, because it doesn't let on, and everything
  // after it would be stuck in the queue.
  function call(calls) {
    if (!phone || !db.set.caller || document.hidden || !calls.length || !(allowed || tapping)) return;
    waiting = together(calls);
    if (!now) next(); else { hurry = true; after(Math.min(700, Math.max(0, due - Date.now())), skip); }
  }
  const hush = () => { waiting = []; stop(); };
  // Run at the end of every tap, so that the first one in a match gets the voice going, ready to call the computer's scores.
  // Not before then, because it's likely to stop any music that's playing. "soon" is for when a match is about to start by itself.
  function wakeCaller(soon) {
    if (!phone) return;
    if (media && !db.set.caller) { media = false; try { navigator.audioSession.type = 'auto'; } catch { /* an older iPhone */ } }
    if (awake || !db.set.caller || !soon && view.name !== 'match') return;
    awake = true;
    if (now || !iPhone) return;
    openUp();
    allowed = true;
    phone.speak(new SpeechSynthesisUtterance(''));
    if (phone.paused) phone.resume();
  }
  if (phone) {
    for (const type of ['click', 'keydown']) addEventListener(type, () => { tapping = true; allowed ||= !iPhone; setTimeout(() => { tapping = false; }); }, { capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { waiting = []; clear(); awake = false; } });
  }
  return { call, hush, wakeCaller, callerLag: () => lag };
})();

if (typeof module === 'object') module.exports = { inWords, callsFor, together };
