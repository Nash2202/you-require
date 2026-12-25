'use strict';
// Playing someone on another phone. Both phones keep the whole match, and a small Firebase database passes the changes
// between them. It's the only part of the app that uses the internet.
//
//   codes/482917     which room a code is for. It lasts 15 minutes, and goes as soon as somebody's joined
//   rooms/<name>     { host, guest, now: { rev, match }, got }
//
// A room's name is 22 random characters, so only the two phones that have been told it can get in. "match" is the whole
// match as text, and "rev" goes up by one with every change. The database turns down any change that doesn't follow on from
// the last one (database.rules.json), so two phones can't overwrite each other. Once both have got the result, it's wiped.

if (typeof module === 'object') Object.assign(globalThis, require('./board.js'), require('./games.js'), require('./store.js'));

// The address of the Firebase database. Without one, the two-phone options stay hidden. It isn't a secret (see the README).
const DATABASE = 'https://you-require-default-rtdb.europe-west1.firebasedatabase.app';

const online = (() => {
  const VERSION = 1;               // goes up when a change to the app means an older version couldn't follow a match
  const CODE_LASTS = 15 * 6e4;
  const LINGER = 2 * 36e5;         // how long after a match a phone still listens out for another
  const LEFT = 1e9;                // what a phone says it's got once it has gone for good

  // This phone's end of it, kept with the match so that closing the app doesn't lose it:
  // { room, me: 0 for the host or 1, people: [host, guest], rev, id: the match, order: who throws first, one: the phone that
  //   keeps score for both, base: what both phones last agreed on, want: a change that hasn't been sent, code, until,
  //   next: another match they've started, past: finished matches they may not have yet, over: when it finished, leaving }
  const mine = () => db.live.online;
  const forMatch = match => match && mine()?.id === match.id ? mine() : null;
  const following = own => own.one !== null && own.one !== own.me;   // the other phone's keeping score for both
  const them = () => mine()?.people[1 - mine().me]?.name ?? 'the other player';

  /* ---------- talking to the database ---------- */

  const at = path => `${DATABASE.replace(/\/+$/, '')}/${path}.json`;
  async function reach(url, how) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
    try {
      const reply = await fetch(url, { cache: 'no-store', signal: stop.signal, ...how });
      if (!reply.ok) throw Object.assign(new Error(`The database said ${reply.status}`), { refused: reply.status === 401 || reply.status === 403 });
      return reply.status === 204 ? null : await reply.json();
    } finally { clearTimeout(timer); }
  }
  // Writes go as a POST with the real method in the address. Browsers send that straight off, instead of asking permission first.
  const read = path => reach(at(path));
  const put = (path, value) => reach(`${at(path)}?x-http-method-override=PUT&print=silent`, { method: 'POST', body: JSON.stringify(value), keepalive: true });
  const wipe = path => reach(`${at(path)}?x-http-method-override=DELETE`, { method: 'POST', keepalive: true });
  // For something nobody needs any more. It stays on a list until it's definitely been wiped, in case there's no signal.
  function clear(path) {
    db.live.wipe = [...new Set([...db.live.wipe ?? [], path])]; save('live');
    wipe(path).then(() => { db.live.wipe = db.live.wipe?.filter(p => p !== path); save('live'); }).catch(() => {});
  }
  const pause = ms => new Promise(done => setTimeout(done, ms));
  // For setting a match up, where each thing can only be stored once. If it seems to fail, it could have got there with only the
  // answer going astray, so it looks. Then it has another go, for a few seconds.
  async function putOnce(path, value, arrived) {
    for (const end = Date.now() + 8000; ;) {
      let problem;
      try { await put(path, value); return; } catch (p) { problem = p; }
      try { if (arrived(await read(path))) return; } catch (p) { problem.refused &&= !!p.refused; }
      if (problem.refused || Date.now() > end) throw problem;
      await pause(900);
    }
  }

  /* ---------- a match as text, and back again ---------- */

  const record = match => ({ id: match.id, at: match.at, game: match.game, opt: match.opt, log: packMatch(match).log, order: mine().order, ...match.stopped && { stop: true } });
  const asText = (match, more) => JSON.stringify({ ...record(match), one: mine().one, by: mine().me, ...mine().past?.length && { past: mine().past }, ...more });
  const parse = text => { try { return JSON.parse(text) ?? {}; } catch { return {}; } };
  function person(text) { const p = parse(text); return isId(p.id) ? { v: p.v, id: p.id, name: words(p.name, 20) || 'Player' } : null; }

  // Checks what the other phone sent, and puts the right people in it. Someone here with the same name is taken to be the same person.
  function readMatch(text, own = mine()) {
    const raw = parse(text), order = raw.order?.[0] === 1 ? [1, 0] : [0, 1], self = own.people[own.me], other = own.people[1 - own.me];
    if (!other) return null;
    const known = db.players.find(p => p.id !== self.id && p.name.toLowerCase() === other.name.toLowerCase());
    const who = order.map(i => i === own.me ? { id: self.id, name: self.name } : { id: known?.id ?? (other.id === self.id ? `${other.id}x` : other.id), name: other.name });
    const match = tidyMatch({ id: raw.id, at: raw.at, game: raw.game, opt: raw.opt, log: raw.log, who });
    return match && { match, order, one: raw.one === 0 || raw.one === 1 ? raw.one : null, stop: !!raw.stop && !play(match).over, past: Array.isArray(raw.past) ? raw.past.slice(-20) : [] };
  }

  /* ---------- keeping the two phones in step ---------- */

  let source = null, room = null, heard = 0, live = false;   // the stream of changes, what's in the room, when it last said anything, and whether it's up
  let sending = null, tick = 0, lost = false;                // the change on its way out, the timer that keeps an eye on it all, and whether there's no connection

  // Puts one change from the stream into our copy of the room
  function merge(tree, path, value, whole) {
    const [key, ...rest] = path;
    if (key === undefined) return whole || !value || typeof value !== 'object' ? value : Object.entries(value).reduce((t, [k, v]) => merge(t, k.split('/'), v, true), tree);
    const copy = { ...tree }, now = merge(copy[key], rest, value, whole);
    if (now === null || now === undefined) delete copy[key]; else copy[key] = now;
    return Object.keys(copy).length ? copy : null;
  }

  function connect() {
    disconnect();
    if (!mine()) return;
    const stream = source = new EventSource(at(`rooms/${mine().room}`));
    const change = whole => e => {
      if (source !== stream) return;
      const { path, data } = JSON.parse(e.data);
      room = merge(room, path.split('/').filter(Boolean), data, whole);
      heard = Date.now(); live = true; connection(true); look();
    };
    stream.addEventListener('put', change(true));
    stream.addEventListener('patch', change(false));
    stream.addEventListener('keep-alive', () => { heard = Date.now(); });
    stream.addEventListener('cancel', () => { live = false; stream.close(); });
    stream.onerror = () => { if (source === stream) live = false; };
    heard = Date.now();
    tick ||= setInterval(watch, 3000);
  }
  function disconnect() { source?.close(); source = null; room = null; live = false; }
  function connection(ok) { if (lost === !ok) return; lost = !ok; refresh(); if (view.name === 'invite') render(); }

  // Every few seconds, sends anything that's waiting. If the stream has gone quiet it asks outright, and tries to get it going again.
  async function watch() {
    const own = mine();
    if (!own) { clearInterval(tick); tick = 0; disconnect(); return; }
    if (document.hidden) return;
    if (view.name === 'invite' && own.code && own.until < Date.now() && $('[data-do=sendcode]')) render();
    send();
    if (live && Date.now() - heard < 70000) return;
    if (source?.readyState === 2 || Date.now() - heard > 70000) { connect(); live = false; }
    try { const now = await read(`rooms/${own.room}`); if (mine() === own && !live) { room = now; connection(true); look(); } } catch { connection(false); }
  }

  // Sends the latest change. If it doesn't work, it looks to see why: it could have got there anyway, or they could have got in first.
  async function send() {
    const own = mine();
    if (!own || sending !== null || own.code) return;
    if (own.want === undefined) { signOff(own); return; }
    const text = sending = own.want, rev = own.rev + 1, spot = `rooms/${own.room}/now`;
    let there = true;
    try { await put(spot, { rev, match: text }); } catch {
      try {
        const now = await read(spot);
        there = now?.rev === rev && now.match === text;
        if (mine() === own && !there && now === null) { gone(); }
        else if (mine() === own && !there && now.rev >= rev) { sending = null; take(now); return; }
      } catch { there = false; connection(false); }
    }
    sending = null;
    if (mine() !== own || !there) return;   // watch() tries again
    connection(true);
    own.rev = Math.max(own.rev, rev); own.base = parse(text);
    for (const { id } of own.base.past ?? []) { const kept = own.past?.find(r => r.id === id); if (kept) kept.since ??= rev; }
    if (own.want === text) delete own.want;
    save('live');
    send();
  }
  // Tells the other phone about a change to the match
  function tell(match, more) {
    if (!forMatch(match)) return;
    mine().want = asText(match, more);
    save('live'); send();
  }

  // With nothing left to send, says how much this phone has got, so that the other one can stop holding on to it.
  // When it's time to go, the last one out wipes the room.
  async function signOff(own) {
    if (signOff.busy || !own.over && !own.owe) return;
    signOff.busy = true;
    let more = false;
    try {
      const spot = `rooms/${own.room}`, rev = own.rev, got = now => now?.got?.[1 - own.me] ?? 0;
      if (own.told !== rev) try { await put(`${spot}/got/${own.me}`, rev); own.told = rev; } catch (problem) { if (!problem.refused) throw problem; }   // it's refused if they've wiped the room
      delete own.owe;
      if (own.leaving) {
        let now = await read(spot);
        if (now?.now.rev === rev && got(now) < rev) { await put(`${spot}/got/${own.me}`, LEFT); now = await read(spot); }   // they've still to catch up, so it's left to them
        if (mine() !== own) return;
        if (now?.now.rev > own.rev) take(now.now);   // there's something new to take down first
        if (own.want !== undefined || own.rev !== rev || !own.leaving) more = true;
        else {
          if (got(now) >= rev) await wipe(spot);
          if (mine() === own) { delete db.live.online; disconnect(); if (view.name === 'result') render(); }
        }
      }
      save('live');
    } catch { /* watch() tries again */ } finally { signOff.busy = false; }
    if (more) send();
  }
  function leave() { const own = mine(); if (own) { own.leaving = true; own.over ??= Date.now(); save('live'); send(); } }

  // Something in the room has changed
  function look() {
    const own = mine();
    if (!own) return;
    if (!room) { gone(); return; }
    if (own.leaving) return;
    if (own.code && room.guest) {
      const guest = person(room.guest), code = own.code;
      if (!guest) return;
      own.people[1] = guest; delete own.code;
      clear(`codes/${code}`);
      own.rev = room.now.rev;
      start(room.now.match);
      return;
    }
    if (own.code) return;
    if (room.now) take(room.now);
    const theirs = room?.got?.[1 - own.me] ?? 0;
    if (own.past) own.past = own.past.filter(r => !(r.since <= theirs));
    if (mine() !== own) return;
    if (theirs === LEFT && !own.over) { clear(`rooms/${own.room}`); gone(); }
    else if (theirs === LEFT || own.over && Date.now() - own.over > LINGER && !atResult()) leave();
  }
  function take({ rev, match: text }) {
    const own = mine();
    if (rev <= own.rev) return;
    const unsent = own.want, base = own.base;
    own.rev = rev; own.base = parse(text);
    if (text === unsent || text === sending) { if (text === unsent) delete own.want; save('live'); return; }   // that was us
    delete own.want;
    const both = unsent && combine(parse(unsent), own.base, base);
    changed(both || text);
    if (both && mine() === own) own.want = both;
    save('live');
    if (both) send();
  }
  // They changed something while we had a change of our own waiting. If it was to something different, both can stand.
  // If not, theirs got there first. Gives back the match with both in, or nothing if there's nothing of ours to add.
  function combine(ours, theirs, base) {
    if (ours.past?.some(r => r.id === theirs.id)) {   // they hadn't heard that match was over, and we've started another since
      const sent = readMatch(JSON.stringify(theirs)), { past, one, by, ...old } = theirs, fix = list => list.map(r => r.id === old.id ? old : r);
      if (sent && play(sent.match).over) { file(sent); mine().past = fix(mine().past ?? []); ours.past = fix(ours.past); }   // they'd finished it as well
      return JSON.stringify(ours);
    }
    if (ours.id !== theirs.id || base?.id !== theirs.id) return '';
    const log = theirs.log === base.log ? ours.log : theirs.log, one = theirs.one === base.one ? ours.one : theirs.one, stop = !!(ours.stop || theirs.stop);
    if (log !== ours.log && ours.log.length > base.log.length) toast(`${them()} put a score in first, so check yours`, 5000);
    return log === theirs.log && one === theirs.one && stop === !!theirs.stop ? '' : JSON.stringify({ ...theirs, log, one, ...stop && { stop }, by: mine().me });
  }

  const atResult = () => view.name === 'result' && !!view.away;   // the one that's just finished, not an old one from the history
  const visits = match => { const s = play(match); return match.log.length - (s.visit.length && !s.over ? 1 : 0); };
  // They've scored, taken one back, changed who's keeping score, stopped, or started another
  function changed(text) {
    const own = mine(), sent = readMatch(text), match = db.live.match;
    if (!sent) { toast(`${them()}’s phone sent something this version can’t follow. Update both and try again.`, 6000); return; }
    const playing = match?.id === own.id;
    if (own.leaving) { catchUp(sent.past); if (sent.match.id === own.id || sent.stop || play(sent.match).over) correct(sent); return; }   // on the way out, so just take down the results
    if (sent.match.id !== own.id) {
      if (playing && !sent.past.some(r => r.id === match.id)) { start(text); return; }   // we both started another, and theirs got there first
      catchUp(sent.past);
      if (atResult() && !(sent.one !== null && sent.one !== own.me)) { own.next = text; render(); return; }   // says so, next to the button for it
      start(text, true);
      return;
    }
    if (sent.one !== own.one) { own.one = sent.one; if (playing && !sent.stop) toast(own.one === null ? 'You each keep your own score now' : `${own.one === own.me ? 'This phone' : `${them()}’s phone`} keeps score for both of you now`); }
    if (!playing) { correct(sent); return; }
    const before = play(match), had = visits(match), old = match.log, was = packMatch(match).log, is = packMatch(sent.match).log;
    if (is !== was) { match.log = sent.match.log; asking = null; typed = ''; }
    const s = play(match), now = visits(match);
    if (asking && !mayScore(match, s.turn)) { asking = null; typed = ''; }
    if (now > had) { if (now === had + 1 && is.startsWith(was)) announce(match, before, s); settle(); } else if (match.log.flat().length < old.flat().length) toast(`${them()} took back a score`);
    if (sent.stop || s.over) settleUp(match, sent.stop); else refresh();
  }
  // Matches that finished while this phone wasn't listening come along with the next one
  function catchUp(past) {
    const own = mine();
    let saved = 0;
    for (const r of past) {
      const sent = readMatch(JSON.stringify(r)), match = db.live.match;
      if (!sent) continue;
      if (match?.id === r.id) { match.log = sent.match.log; settleUp(match, sent.stop); } else if (file(sent)) saved++;
    }
    if (past.length) own.owe = true;
    if (saved) toast(`Caught up. ${plural(saved, 'match', 'matches')} saved from ${them()}’s phone`, 5000);
  }
  // Saves a finished match, in place of any different copy that's here already. Gives back whether it's one this phone didn't have.
  function file({ match, stop }) {
    const kept = db.matches.find(m => m.id === match.id);
    if (kept && packMatch(kept).log === packMatch(match).log && !!kept.stopped === stop) return false;
    if (kept) { db.matches = db.matches.filter(m => m !== kept); save('matches'); }
    if (stop) match.stopped = true;
    const saved = keepMatch(match);
    if (view.name === 'result' && view.match.id === match.id) { view.match = match; render(); }
    return saved && !kept;
  }
  // This phone had already finished with that match, but the other one got in first with something different. Theirs is the one
  // that counts, even if it means the match isn't over after all.
  function correct(sent) {
    if (sent.stop || play(sent.match).over) { file(sent); return; }
    if (db.live.match) return;   // busy with something else by now
    const own = mine();
    db.matches = db.matches.filter(m => m.id !== sent.match.id); save('matches');
    delete own.over; delete own.leaving;
    show(sent.match, `The match with ${them()} isn’t over after all. It’s on the Play screen`);
  }
  // Puts a match on the screen, unless this phone's busy with something else. Then it waits on the Play screen.
  function show(match, news) {
    if (view.name === 'match' || atResult()) { begin(match, true); return; }
    db.live.match = match; save('live');
    if (news) toast(news, 5000);
    if (view.name === 'play') render();
  }
  // A match nobody's thrown in yet isn't worth keeping
  function drop(name) {
    delete db.live.match; delete db.live.view; save('live');
    if (view.name === 'match') { closeSheet(); tab('play'); } else if (view.name === 'play') render();
    toast(`${name} has left`, 5000);
  }
  function settleUp(match, stop) {
    const other = them();
    if (stop && !match.log.length) { done(match); drop(other); return; }
    if (stop) { match.stopped = true; if (view.name !== 'match') toast(`${other} ended the match early`, 5000); }   // the result says so itself
    finished();
  }
  // The other phone has left, or the room's not there any more. That's normal once a match is over. If they went without
  // starting this one there's nothing to keep. Otherwise it carries on as an ordinary match on this phone.
  function gone() {
    const own = mine(), match = db.live.match;
    if (!own) return;
    delete db.live.online; disconnect();
    if (view.name === 'result') render();
    if (!own.over) {
      if ('code' in own || !own.people[1]) { if (view.name === 'invite') back(); toast('That match has gone. Start another'); }
      else if (match?.id === own.id) {
        const { name } = own.people[1 - own.me];
        if (!match.log.length) drop(name); else { toast(`${name} has left. You can carry on scoring here.`, 6000); refresh(); }
      }
    }
    save('live');
  }

  /* ---------- getting started ---------- */

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const random = n => crypto.getRandomValues(new Uint32Array(n));
  const card = p => JSON.stringify({ v: VERSION, id: p.id, name: p.name });
  const why = problem => problem.open ? `Your last match with ${them()} isn’t over after all. It’s on the Play screen` : problem.refused ? 'The database turned that down. Its rules may need publishing' : 'That needs a connection, and there isn’t one just now';

  async function getCode(own) {
    for (let i = 1; ; i++) {
      const code = String(random(1)[0] % 1e6).padStart(6, '0');
      try { await putOnce(`codes/${code}`, { room: own.room, at: { '.sv': 'timestamp' } }, there => there?.room === own.room); own.until = Date.now() + CODE_LASTS; return code; } catch (problem) { if (!problem.refused) clear(`codes/${code}`); if (!problem.refused || i === 5) throw problem; }   // it's refused if that one's in use
    }
  }
  // Opens a room, and gets a code to give to the other player
  async function host(match, order) {
    if (host.busy) return;
    host.busy = true;
    if (mine()) toast('Getting a code');
    try { await clearOut(); } catch (problem) { toast(why(problem), 5000); return; } finally { host.busy = false; }
    const self = playerOf(match.who[order.indexOf(0)].id), own = { room: [...random(22)].map(n => letters[n % 64]).join(''), me: 0, people: [{ id: self.id, name: self.name }], rev: 1, id: match.id, order, one: null, about: describe(match) };
    db.live.online = own; own.code = '';
    goTo('invite');
    try {
      const text = asText(match);
      await putOnce(`rooms/${own.room}`, { host: card(self), now: { rev: 1, match: text } }, there => there?.now?.match === text);
      own.code = await getCode(own);
    } catch (problem) {
      clear(`rooms/${own.room}`);
      if (mine() === own) { delete db.live.online; if (view.name === 'invite') back(); toast(why(problem), 5000); }
      return;
    }
    if (mine() !== own) { clear(`codes/${own.code}`); clear(`rooms/${own.room}`); return; }   // changed their mind while it was busy
    save('live'); render(); connect();
  }
  // The last code ran out before anybody used it
  async function newCode() {
    const own = mine();
    own.code = ''; render();
    try { own.code = await getCode(own); save('live'); if (mine() === own) { render(); connect(); } } catch (problem) { if (mine() === own) { back(); toast(why(problem), 5000); } }
  }
  function cancel() {
    const own = mine();
    if (!own || !('code' in own)) return;
    delete db.live.online; disconnect(); save('live');
    if (own.code) clear(`codes/${own.code}`);
    clear(`rooms/${own.room}`);
  }

  // Goes in with a code. Gives back a message if it doesn't work.
  async function join(code, self) {
    try {
      await clearOut();
      let entry = null;
      try { entry = await read(`codes/${code}`); } catch (problem) { if (!problem.refused) throw problem; }
      if (!entry && join.tried?.code === code) entry = join.tried;   // the last go could have worked, with only the answer going astray
      if (!entry?.room) return 'That code isn’t right, or it’s run out';
      const there = await read(`rooms/${entry.room}`), hosting = person(there?.host);
      if (!hosting || !there.now) return 'That match has gone. Ask for a new code';
      const mycard = card(self);
      if (there.guest && there.guest !== mycard) return 'Somebody’s already joined that match';
      if (hosting.v !== VERSION) return 'You’re on different versions of the app. Close it and open it again on both phones, then try a new code';
      const own = { room: entry.room, me: 1, people: [hosting, { id: self.id, name: self.name }], rev: there.now.rev, order: [0, 1], one: null };
      if (!readMatch(there.now.match, own)) return 'This version of the app can’t play that match. Update both phones and try again';
      join.tried = { code, room: entry.room };
      if (!there.guest) try { await putOnce(`rooms/${entry.room}/guest`, mycard, guest => guest === mycard); } catch (problem) { if (problem.refused) return 'Somebody’s already joined that match'; throw problem; }
      db.live.online = own;
      start(there.now.match);
      connect();
      return '';
    } catch (problem) { return `${why(problem)}.`.replace('..', '.'); }
  }

  function start(text, follow) {
    const own = mine(), { match, order, one, past, stop } = readMatch(text);
    if (parse(text).by !== own.me) { catchUp(past); delete own.past; }
    Object.assign(own, { id: match.id, order, one, base: parse(text) });
    delete own.next; delete own.over; delete own.until; delete own.about;
    if (follow) show(match, !stop && !play(match).over && `${them()} has started another match. It’s on the Play screen`); else begin(match, view.name !== 'play');
    if (stop || play(match).over) settleUp(match, stop);   // it finished while this phone wasn't listening
  }
  // Another one straight away, with the other player throwing first. If they've already started it, this joins in.
  function again(match) {
    const own = mine();
    if (!own || own.leaving) return false;
    if (own.next) { const next = own.next; start(next); return true; }
    const opt = { ...match.opt, ...match.opt.starts && { starts: [...match.opt.starts].reverse() }, ...match.game === 'killer' && { numbers: [...match.opt.numbers].reverse() } };
    own.past = [...own.past ?? [], record(match)].slice(-20);
    while (JSON.stringify(own.past).length > 40000) own.past.shift();   // the database only takes so much at once
    own.order = [...own.order].reverse(); own.id = newId('m'); delete own.over;
    const text = own.want = asText({ id: own.id, at: Date.now(), game: match.game, opt, log: [] });
    start(text); send();
    return true;
  }
  // Before starting something new, makes sure the end of the last match has gone
  async function clearOut() {
    const own = mine();
    if (!own) return;
    leave();
    for (let i = 0; i < 20 && mine() === own && own.leaving; i++) await pause(150);
    if (mine() === own) throw Object.assign(new Error('still busy with the last one'), { open: !own.leaving });
  }

  // Changes who keeps score: one phone for both, or each their own
  function keep(one) {
    const own = mine(), match = db.live.match;
    own.one = one;
    if (own.code) { reroom(); return; }
    if (forMatch(match)) tell(match); else save('live');
    refresh();
  }
  // Changing it before anybody's joined
  async function reroom() {
    const own = mine();
    save('live'); render();
    try { const now = await read(`rooms/${own.room}/now`), text = JSON.stringify({ ...parse(now.match), one: own.one }); await put(`rooms/${own.room}/now`, { rev: now.rev + 1, match: text }); } catch { /* it can be changed again once they've joined */ }
  }

  const seat = match => match.who.findIndex(w => w.id === mine().people[mine().me].id);
  // Whether this phone enters the scores for player p
  const mayScore = (match, p) => { const own = forMatch(match); return !own || (own.one === null ? seat(match) === p : own.one === own.me); };

  function wake() {
    if (document.hidden) return;
    for (const path of db.live.wipe ?? []) clear(path);
    if (mine()) { connect(); send(); }
  }
  // Picks up where it left off when the app's opened
  function resume() {
    const own = mine();
    if (!DATABASE) return;
    if (own && 'code' in own) {
      if (!own.code || own.until < Date.now()) cancel(); else goTo('invite');
    } else if (own && !own.leaving) {
      if (own.next) start(own.next, true); else if (!own.over && !forMatch(db.live.match)) leave();
    }
    wake();
  }
  // The match on this phone is over
  function done(match) { const own = forMatch(match); if (own) { own.over = Date.now(); save('live'); send(); } }
  if (typeof document === 'object' && DATABASE) { document.addEventListener('visibilitychange', wake); addEventListener('online', wake); }

  return { ready: DATABASE !== '', mine, forMatch, them, host, newCode, join, cancel, tell, done, leave, again, keep, seat, mayScore, resume, following: () => !!mine() && following(mine()), merge, readMatch, get lost() { return lost; } };
})();

if (typeof module === 'object') module.exports = { online };
