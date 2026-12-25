'use strict';
// Matches between two phones. This runs the whole app twice over, on pretend phones with a pretend database, network and clock,
// so an evening of darts takes no time at all. The database goes by the real rules, in database.rules.json.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const page = read('index.html'), rules = JSON.parse(read('database.rules.json')).rules;
const ADDRESS = /const DATABASE = '([^']*)'/, scripts = [...page.matchAll(/src="([\w-]+\.js)/g)].map(([, f]) => [f, read(f)]);
const compile = address => scripts.map(([f, text]) => new vm.Script(f === 'online.js' ? text.replace(ADDRESS, `const DATABASE = '${address}'`) : text, { filename: f }));
const app = compile('https://db');

/* ---------- the database ---------- */

const put = (tree, [key, ...rest], v) => { if (key === undefined) return v; const copy = { ...tree }, next = put(copy[key], rest, v); if (next === null || next === undefined) delete copy[key]; else copy[key] = next; return Object.keys(copy).length ? copy : null; };
const snapshot = v => ({ val: () => v ?? null, exists: () => v !== null && v !== undefined, child: key => snapshot(v?.[key]), hasChildren: keys => keys.every(k => v?.[k] !== undefined), isString: () => typeof v === 'string', isNumber: () => typeof v === 'number' });
const tests = {};
function passes(rule, vars) {
  if (typeof rule !== 'string') return rule;
  const names = Object.keys(vars), run = tests[rule + names] ??= new Function(...names, `return ${rule}`);
  try { return !!run(...Object.values(vars)); } catch { return false; }
}
// Whether the rules allow it. Leave out "v" for reading.
function allows(data, keys, now, v) {
  const writing = v !== undefined;
  let node = rules, old = data, next = writing ? put(data, keys, v) : data, vars = { now }, may = false, valid = true;
  const into = (node, key) => { if (Object.hasOwn(node, key)) return [node[key], {}]; const any = Object.keys(node).find(k => k[0] === '$'); return [node[any] ?? {}, any ? { [any]: Object.assign(new String(key), { matches: r => r.test(key) }) } : {}]; };
  const look = (node, old, next, vars) => { if (writing && next !== null && next !== undefined && '.validate' in node && !passes(node['.validate'], { ...vars, data: snapshot(old), newData: snapshot(next) })) valid = false; };
  for (const key of [null, ...keys]) {
    if (key !== null) { const [deeper, name] = into(node, key); node = deeper; vars = { ...vars, ...name }; old = old?.[key]; next = next?.[key]; }
    if (passes(node[writing ? '.write' : '.read'] ?? false, { ...vars, data: snapshot(old), newData: snapshot(next) })) may = true;
    look(node, old, next, vars);
  }
  (function under(node, old, next, vars) { if (next && typeof next === 'object') for (const key in next) { const [deeper, name] = into(node, key), all = { ...vars, ...name }; look(deeper, old?.[key], next[key], all); under(deeper, old?.[key], next[key], all); } })(node, old, next, vars);
  return may && valid;
}

/* ---------- the world ---------- */

function world(seed = 1) {
  let s = seed, clock = Date.UTC(2026, 11, 24, 18), order = 0, jobs = [];
  const random = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
  const later = (ms, run, phone) => { const job = { at: clock + ms, order: order++, run, phone, life: phone?.life }; jobs.push(job); return job; };
  // Lets some time go by. A locked phone does nothing until it's woken up, and a closed one forgets what it was doing.
  async function pass(ms) {
    const end = clock + ms;
    for (;;) {
      await new Promise(done => setImmediate(done));   // lets the app finish what it's doing first
      jobs = jobs.filter(j => !j.phone || j.life === j.phone.life);
      const [next] = jobs.filter(j => j.at <= end && !j.phone?.locked).sort((a, b) => a.at - b.at || a.order - b.order);
      if (!next) break;
      jobs.splice(jobs.indexOf(next), 1); clock = Math.max(clock, next.at); next.run();
    }
    clock = end;
  }

  const phones = [], world = { data: {}, flaky: 0, random, pass }, delay = () => 15 + random() * 90;
  const keysOf = url => new URL(url).pathname.slice(1, -5).split('/'), find = keys => keys.reduce((t, k) => t?.[k] ?? null, world.data);
  function serve(keys, method, body) {
    if (method === 'GET') return allows(world.data, keys, clock) ? [200, find(keys)] : [401];
    const v = method === 'DELETE' ? null : JSON.parse(body, (k, x) => x?.['.sv'] ? Math.round(clock) : x);
    if (!allows(world.data, keys, Math.round(clock), v)) return [401];
    world.data = put(world.data, keys, v) ?? {};
    for (const p of phones) for (const stream of p.streams) if (stream.up) {
      const same = Math.min(stream.keys.length, keys.length);
      if (stream.keys.slice(0, same).join() === keys.slice(0, same).join()) stream.send(keys.length < stream.keys.length ? { path: '/', data: find(stream.keys) } : { path: `/${keys.slice(stream.keys.length).join('/')}`, data: v });
    }
    return [200, v];
  }

  world.phone = name => {
    const id = name.toLowerCase(), disk = { 'you-require': JSON.stringify({ players: [{ id, name, guess: 45, at: 1 }], set: { me: id } }) };
    const p = { name, disk, life: 0, locked: false, signal: true, streams: new Set(), said: [] };
    phones.push(p);
    const fetch = (url, { method = 'GET', body, signal, keepalive } = {}) => new Promise((done, fail) => {
      const cut = () => fail(new TypeError('no connection')), { life } = p, how = new URL(url).searchParams.get('x-http-method-override') ?? method;
      signal?.addEventListener('abort', cut);
      if (!p.signal) { later(20, cut, p); return; }
      later(delay(), () => {
        if (p.life !== life && !keepalive) return;
        const [status, v] = serve(keysOf(url), how, body), back = p.signal && !p.locked && random() >= world.flaky;
        later(delay(), () => back && p.signal ? done({ ok: status < 300, status, json: async () => v }) : cut(), p);
      });
    });
    class EventSource {
      constructor(url) { this.keys = keysOf(url); this.on = {}; this.readyState = 0; this.last = 0; p.streams.add(this); this.dial(); }
      dial() { later(delay(), () => { if (this.readyState === 2) return; if (!p.signal) { this.drop(); return; } this.readyState = 1; this.up = true; this.send({ path: '/', data: find(this.keys) }); }, p); }
      send(d) { const data = JSON.stringify(d); this.last = Math.max(clock + delay(), this.last); later(this.last - clock, () => { if (this.up) this.on.put({ data }); }, p); }
      drop() { this.up = false; this.readyState = 0; this.onerror?.(); later(3000, () => { if (this.readyState === 0) this.dial(); }, p); }
      addEventListener(type, f) { this.on[type] = f; }
      close() { this.readyState = 2; this.up = false; p.streams.delete(this); }
    }
    p.open = (code = app) => {
      p.life++; p.locked = false; p.streams.clear();
      const found = {}, listeners = {}, listen = (type, f) => { (listeners[type] ??= []).push(f); }, storage = { getItem: k => disk[k] ?? null, setItem: (k, v) => { disk[k] = String(v); }, removeItem: k => { delete disk[k]; } };
      const element = () => ({ dataset: {}, style: {}, children: [], hidden: true, open: false, value: '', innerHTML: '', textContent: '', scrollTop: 0, setAttribute() {}, toggleAttribute() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; }, focus() {}, closest: () => null });
      const every = (ms, run) => { const job = { on: true }, go = () => { if (job.on) { run(); later(ms, go, p); } }; later(ms, go, p); return job; }, stop = job => { if (job) { job.on = false; if (job.run) job.run = () => {}; } };
      p.found = found;
      p.html = () => (found['#view']?.innerHTML ?? '') + (found['#sheet']?.open ? found['#sheet'].innerHTML : '');
      const querySelector = q => /^#(view|tabs|toast|sheet|file)$/.test(q) || p.html().includes(q[0] === '#' ? `id="${q.slice(1)}"` : `data-do="${q.slice(9, -1)}"`) ? found[q] ??= element() : null;
      const document = { hidden: false, documentElement: element(), body: element(), querySelector, querySelectorAll: () => [], addEventListener: listen, createElement: element };
      p.page = vm.createContext({
        window: {}, URL, AbortController, fetch, EventSource, document, localStorage: storage, sessionStorage: storage, navigator: {}, location: {}, history: { state: null, pushState() { throw new Error('not here'); } },
        setTimeout: (f, ms = 0, ...a) => later(ms, () => f(...a), p), clearTimeout: stop, setInterval: (f, ms) => every(ms, f), clearInterval: stop, performance: { now: () => clock }, addEventListener: listen,
        crypto: { getRandomValues: a => a.map(() => random() * 2 ** 32) }, getComputedStyle: () => ({ backgroundColor: 'rgb(0, 0, 0)' }), matchMedia: () => ({ addEventListener() {} }), pretend: { now: () => Math.floor(clock), random, said: text => p.said.push(text) },
      });
      p.do('Date.now = pretend.now; Math.random = pretend.random;');
      for (const script of code) script.runInContext(p.page);
      p.do('{ const say = toast; toast = (text, ms) => { pretend.said(text); say(text, ms); }; }');
      p.hear = type => { for (const f of listeners[type] ?? []) f({}); };
    };
    p.do = code => vm.runInContext(code, p.page);
    p.see = code => { const v = p.do(`JSON.stringify(${code})`); return v === undefined ? null : JSON.parse(v); };
    p.tap = what => { if (!p.html().includes(`data-do="${what}"`)) return false; const [act, ...rest] = what.split(' '); p.do(`DO[${JSON.stringify(act)}](...${JSON.stringify(rest)})`); return true; };
    p.close = () => { p.life++; p.streams.clear(); p.page = null; };
    p.lock = () => { p.page.document.hidden = true; p.hear('visibilitychange'); p.locked = true; for (const stream of p.streams) stream.up = false; };
    p.wake = () => { p.locked = false; p.page.document.hidden = false; for (const stream of [...p.streams]) stream.drop(); p.hear('visibilitychange'); };
    p.reach = on => { p.signal = on; if (on) p.hear('online'); else for (const stream of [...p.streams]) stream.drop(); };
    // Types in a whole visit, and answers anything it's asked with the last answer on the list
    p.score = (...totals) => { for (const n of totals) { p.do(`enterTotal(${n})`); for (let asked; (asked = p.html().match(/.*data-do="((?:used|tries) \d)"/s)); ) p.tap(asked[1]); } };
    p.log = () => p.see('db.live.match ? packMatch(db.live.match).log : null');
    p.saved = () => p.see('db.matches.map(m => [m.id, packMatch(m).log, !!m.stopped, m.who.map(w => w.name).join(" v ")])');
    p.open();
    return p;
  };
  // Two phones in a match, both scoring for themselves, with Liam throwing first
  world.pair = async (start = 301, legs = 1) => {
    const liam = world.phone('Liam'), sam = world.phone('Sam');
    liam.do(`{ const s = setup(); Object.assign(s.opt.x01, { start: ${start}, legs: ${legs} }); s.line = [{ id: 'liam' }, { away: true }]; save('core'); DO.gameon(); }`);
    await pass(2000);
    sam.do(`DO.joinsheet(); $('#joincode').value = '${liam.see('online.mine().code')}'; DO.joinin();`);
    await pass(2000);
    assert.deepEqual([liam.see('view.name'), sam.see('view.name')], ['match', 'match'], 'they’re both in');
    return [liam, sam];
  };
  return world;
}
const agree = (a, b, what) => { assert.equal(a.log(), b.log(), what); assert.deepEqual(a.saved(), b.saved(), what); };

/* ---------- the tests ---------- */

test('picking who you’re playing', () => {
  const p = world().phone('Liam'), line = () => p.see('setup().line.map(slot => slot.bot ? "computer" : slot.away ? "away" : playerOf(slot.id).name)');
  assert.deepEqual(line(), ['Liam', 'computer']);
  p.tap('versus here'); assert.deepEqual(line(), ['Liam', 'computer'], 'with nobody else on this phone, it asks for a name first');
  p.found['#seatname'].value = 'Dan'; p.tap('seatnew them'); assert.deepEqual(line(), ['Liam', 'Dan'], 'and they take the computer’s place');
  p.tap('versus away'); assert.deepEqual(line(), ['Liam', 'away']);
  assert.ok(['Get a code', 'Enter a code'].every(words => p.html().includes(words)) && !p.html().includes('Game on'));
  p.tap('versus here'); assert.deepEqual(line(), ['Liam', 'Dan'], 'with one other person saved, it has to be them');
  p.tap('versus bot'); p.tap('versus bot'); p.tap('seatbot 1 harder'); p.tap('versus away'); p.tap('versus bot');
  assert.equal(p.see('setup().line[1].bot'), 'harder', 'it remembers how good you had the computer');
  p.tap('slot 1'); p.tap(`seat 1 ${p.see('db.players[1].id')}`); assert.deepEqual(line(), ['Liam', 'Dan'], 'tapping the computer can swap it for a person');
  p.do(`addPlayer('Al', 30)`); p.tap('versus bot'); p.tap('versus here'); assert.deepEqual(line(), ['Liam', 'computer'], 'with more than one, it asks which');
  p.tap(`seat them ${p.see('db.players[2].id')}`); assert.deepEqual(line(), ['Liam', 'Al']);
  p.tap('rotate'); p.tap('versus away'); assert.deepEqual(line(), ['Liam', 'away'], 'it’s always you that stays');
});

test('a whole match, another one, and nothing left behind', async () => {
  const w = world(), [liam, sam] = await w.pair();
  liam.score(100); await w.pass(500);
  assert.equal(sam.log(), '100/3/0', 'Liam’s score turns up on Sam’s phone');
  liam.score(60); assert.equal(liam.log(), '100/3/0', 'and he can’t put Sam’s in for him');
  sam.score(45); await w.pass(500); sam.tap('undo'); sam.score(41); await w.pass(500);
  liam.score(141); await w.pass(500); sam.score(60); await w.pass(500); liam.score(60); await w.pass(3000);
  agree(liam, sam, 'both keep it');
  assert.deepEqual(sam.saved().map(m => [m[1], m[3]]), [['100/3/0 41/3/0 141/3/0 60/3/0 60/3/2', 'Liam v Sam']]);
  assert.ok(sam.html().includes('Liam wins') && liam.html().includes('Liam wins'));
  liam.tap('rematch'); await w.pass(500);
  assert.ok(sam.html().includes('ready to play again'));
  sam.tap('rematch'); sam.score(26); await w.pass(500);
  agree(liam, sam, 'the other one throws first this time');
  liam.do('stopLive(); tab("play")'); await w.pass(6000);
  assert.ok(sam.html().includes('Stopped early')); assert.equal(sam.saved().length, 1, 'one score isn’t worth keeping'); assert.deepEqual(w.data, {}, 'the database is empty');
});

test('no signal: scores wait, and a win still counts', async () => {
  const w = world(2), [liam, sam] = await w.pair();
  liam.reach(false); liam.score(100); await w.pass(8000);
  assert.equal(sam.log(), ''); assert.ok(liam.html().includes('Your score will go when it’s back'));
  liam.close(); liam.open(); liam.reach(true); await w.pass(4000);
  assert.equal(sam.log(), '100/3/0', 'even if the app was closed in between');
  sam.score(45); await w.pass(500); liam.score(141); await w.pass(500); sam.score(60); await w.pass(500);
  liam.reach(false); liam.score(60); await w.pass(5000); liam.reach(true); await w.pass(5000);
  agree(liam, sam, 'the win gets there too'); assert.equal(sam.saved().length, 1);
});

test('one phone can score for both while the other’s in a pocket', async () => {
  const w = world(3), [liam, sam] = await w.pair();
  liam.tap('matchmenu'); liam.tap('keeper'); await w.pass(500); sam.lock();
  for (let i = 0; i < 3; i++) { liam.score(100, 45, 141, 60, 60); await w.pass(4000); if (i < 2) { liam.tap('rematch'); await w.pass(1000); } }
  sam.wake(); await w.pass(8000);
  assert.equal(sam.saved().length, 3, 'it catches up on all of them'); agree(liam, sam);
  assert.equal(sam.see('figures(db.matches, "sam", "x01").matches'), 3, 'on Sam’s own stats');
});

test('if both change something at once, the first one in stands on both phones', async () => {
  const w = world(4), [liam, sam] = await w.pair(101);
  liam.score(41); await w.pass(500);
  sam.reach(false); sam.score(81); liam.tap('keeper'); liam.score(26); await w.pass(500); sam.reach(true); await w.pass(6000);
  agree(liam, sam); assert.equal(sam.log(), '41/3/0 26/3/0'); assert.ok(sam.said.some(s => s.includes('put a score in first')));
  // Sam finishes it without hearing that Liam already has, in a different way
  sam.reach(false); sam.tap('keeper'); sam.score(20, 75); liam.score(60); await w.pass(500); sam.reach(true); await w.pass(9000);
  agree(liam, sam, 'even once it’s been saved'); assert.equal(sam.saved()[0][1], '41/3/0 26/3/0 60/3/2');
});

test('one of them leaving doesn’t leave the other stuck', async () => {
  const w = world(5), [liam, sam] = await w.pair(101);
  liam.score(41); await w.pass(500); sam.score(26); await w.pass(500); liam.score(60); await w.pass(3000);
  liam.tap('rematch'); await w.pass(100); sam.do('tab("play")'); await w.pass(6000);
  assert.equal(liam.see('view.name'), 'play'); assert.equal(liam.said.at(-1), 'Sam has left'); assert.deepEqual(w.data, {});
  // Even if the match gets wiped before a phone's had the chance to say it's done with it
  const v = world(6), [a, b] = await v.pair(101);
  a.score(41); await v.pass(500); b.score(26); await v.pass(500); a.score(60);
  while (b.see('view.name') !== 'result') await v.pass(5);
  b.reach(false); await v.pass(1000); v.data = {}; b.reach(true); b.do('tab("play")'); await v.pass(9000);
  assert.equal(b.see('!!online.mine()'), false, 'it lets go');
  b.do(`{ const s = setup(); s.line = [{ id: 'sam' }, { away: true }]; save('core'); DO.gameon(); }`); await v.pass(3000);
  assert.ok(b.see('online.mine().code'), 'and can start another');
});

test('both leaving at the same moment still leaves the database empty', async () => {
  for (let seed = 1; seed <= 60; seed++) {
    const w = world(seed), [liam, sam] = await w.pair(101);
    liam.score(41); await w.pass(500); sam.score(26); await w.pass(w.random() * 150);
    sam.do('stopLive()'); await w.pass(w.random() * 150); liam.do('stopLive()'); await w.pass(9000);
    assert.deepEqual(w.data, {}, `go ${seed}`);
  }
});

test('waking up to find a leg was taken back and won again a different way', async () => {
  const w = world(8), [liam, sam] = await w.pair(101, 2);
  sam.do('db.set.caller = true'); liam.tap('matchmenu'); liam.tap('keeper');
  liam.score(41, 26, 60); await w.pass(500); sam.lock();
  liam.tap('undo'); liam.score(26, 45, 34); await w.pass(500); sam.wake(); await w.pass(6000);
  agree(liam, sam); assert.equal(sam.log().split(' ').length, 5);
});

test('a poor connection doesn’t stop you starting a match', async () => {
  for (let seed = 1; seed <= 25; seed++) {
    const w = world(seed), liam = w.phone('Liam'), sam = w.phone('Sam'), code = () => liam.see('online.mine()?.code');
    w.flaky = .25;   // a quarter of the answers never arrive
    liam.do(`{ const s = setup(); s.line = [{ id: 'liam' }, { away: true }]; save('core'); DO.gameon(); }`); await w.pass(20000);
    const got = code();
    assert.ok(got, `go ${seed}: a code`);
    sam.do('DO.joinsheet()');
    for (let go = 1; go <= 6 && sam.see('view.name') !== 'match'; go++) { sam.do(`$('#joincode').value = '${got}'; DO.joinin();`); await w.pass(15000); }
    assert.deepEqual([liam.see('view.name'), sam.see('view.name')], ['match', 'match'], `go ${seed}: ${sam.found['#joinsays']?.textContent}`);
  }
});

test('a code works once, for one person, and runs out', async () => {
  const w = world(7), liam = w.phone('Liam'), others = ['Sam', 'Dad'].map(w.phone);
  const code = async () => { liam.do(`{ const s = setup(); s.line = [{ id: 'liam' }, { away: true }]; save('core'); if (!online.mine()) DO.gameon(); }`); await w.pass(2000); return liam.see('online.mine().code'); };
  const join = async (p, code) => { p.do(`DO.joinsheet(); $('#joincode').value = '${code}'; DO.joinin();`); await w.pass(3000); return p.see('view.name') === 'match' ? 'in' : p.found['#joinsays'].textContent; };
  let c = await code(); await w.pass(16 * 6e4);
  assert.match(await join(others[0], c), /run out/); liam.do('DO.back()'); await w.pass(2000);
  c = await code();
  assert.match(await join(others[0], c === '123456' ? '123457' : '123456'), /isn’t right/);
  assert.equal(await join(others[0], c), 'in'); assert.match(await join(others[1], c), /isn’t right/);
});

// Scores, undoing, swapping who scores, locking and closing phones, losing signal and leaving, all at random
test('forty random evenings: they always end up agreeing, and nobody gets stuck', async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const w = world(seed), { random } = w, both = await w.pair(101), any = list => list[Math.floor(random() * list.length)];
    w.flaky = seed % 2 ? .05 : 0;
    for (let i = 0; i < 150; i++) {
      const p = any(both), r = random();
      if (!p.page) { if (r < .4) p.open(); } else if (p.locked) { if (r < .4) p.wake(); }
      else if (r < .04) p.close(); else if (r < .09) p.lock(); else if (r < .14) p.reach(!p.signal);
      else if (r < .18) p.tap('undo'); else if (r < .21) p.tap('keeper'); else if (r < .3) p.tap('rematch'); else if (r < .34) p.tap('resume');
      else if (r < .37 && p.see('view.name') !== 'result') p.do(`tab('${any(['play', 'outs', 'players'])}')`);
      else if (p.see('!!db.live.match')) {
        if (p.see('view.name') !== 'match') p.do('DO.resume()');
        const asked = [...p.html().matchAll(/data-do="((?:used|tries) \d)"/g)];
        if (asked.length) p.tap(any(asked)[1]); else { const left = p.see('play(db.live.match).left[play(db.live.match).turn]'); p.do(`enterTotal(${random() < .6 ? left : any([26, 41, 45, 60])})`); }
      }
      await w.pass(any([0, 50, 400, 3000]));
    }
    w.flaky = 0;
    for (const p of both) { p.reach(true); if (!p.page) p.open(); if (p.locked) p.wake(); }
    await w.pass(60000);
    const [a, b] = both.map(p => new Map(p.saved().map(m => [m[0], m])));
    for (const [id, m] of a) if (b.has(id)) assert.deepEqual(m, b.get(id), `evening ${seed}`);
    assert.equal(both[0].see('!!online.mine()'), both[1].see('!!online.mine()'), `evening ${seed}: both or neither still playing`);
    for (const p of both) p.do(`if (db.live.match) stopLive(); online.leave(); tab('play');`);
    await w.pass(60000);
    assert.deepEqual(w.data, {}, `evening ${seed}: everything wiped`);
  }
});

test('the rules only let in somebody who’s been told where to look', () => {
  const now = 1e12, room = 'r'.repeat(22), full = { rooms: { [room]: { host: 'a', guest: 'b', now: { rev: 7, match: '{}' } } }, codes: { 123456: { room, at: now - 1000 } } };
  const may = (keys, v) => allows(full, keys.split('/').filter(Boolean), now, v);
  for (const where of ['', 'rooms', 'codes', 'codes/654321', 'rooms/short', 'elsewhere']) assert.equal(may(where), false, `can’t read ${where || 'everything'}`);
  assert.ok(may('codes/123456') && may(`rooms/${room}`));
  assert.ok(may(`rooms/${room}/now`, { rev: 8, match: '{}' }));
  for (const rev of [1, 7, 9]) assert.equal(may(`rooms/${room}/now`, { rev, match: '{}' }), false, 'a change has to follow on from the last');
  assert.equal(may(`rooms/${room}/guest`, 'c'), false, 'two’s a full house'); assert.equal(may('codes/123456', { room, at: now }), false, 'that code’s taken');
  assert.equal(may('elsewhere', 'x'), false); assert.equal(may(`rooms/${room}/now`, { rev: 8, match: 'x'.repeat(60000) }), false);
});

test('without a database, it all stays hidden', () => {
  const p = world().phone('Liam');
  p.open(compile('')); p.do('DO.slot("1")');
  assert.equal(p.see('online.ready'), false); assert.ok(!/another phone|own phone/i.test(p.html()));
});

test('the page is allowed to talk to the database, and nowhere else', () => {
  const [, address] = read('online.js').match(ADDRESS), [, allowed] = page.match(/connect-src ([^;]+)/);
  assert.equal(allowed, "'self' https://*.firebasedatabase.app https://*.firebaseio.com");
  if (address) assert.match(address, /^https:\/\/[\w-]+(\.[\w-]+)?\.(firebasedatabase\.app|firebaseio\.com)$/);
});
