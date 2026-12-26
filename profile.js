'use strict';
// Players and their stats.

VIEWS.players = () => {
  const count = db.matches.length;
  return `<header class="head black"><h1>Players</h1></header>
  <section>${db.players.length ? `<ul class="plain">${db.players.map(p => { const t = figures(db.matches, p.id, 'x01', lastFew()); return `<li><button class="row" data-do="profile ${p.id}"><span><b>${esc(p.name)}</b><small>${t.darts ? `${plural(played(db.matches, p.id).length, 'match', 'matches')}, ${t.bestLeg ? `best leg ${t.bestLeg} darts` : 'no 501 legs won yet'}` : 'No matches yet'}</small></span>${spark(averagesOver(db.matches, p.id, db.set.form))}<strong>${t.darts ? fix1(average(t)) : '–'}</strong>${icon('on')}</button></li>`; }).join('')}</ul>` : '<p>Nobody here yet. Add yourself and your stats will build up as you play.</p>'}
    <button class="row add" data-do="newplayer">${icon('plus')}<span>Add a player</span></button></section>
  <section><h2>Settings</h2>
    ${callerToggle()}
    ${toggle('flip hints', db.set.hints, 'Show finishes', 'The route when you’re on one')}
    ${toggle('flip ask', db.set.ask, 'Ask about doubles', 'When you type a whole visit, asks how many darts were at a double. Your checkout percentage needs it')}</section>
  <section><h2>Backup</h2><p>${count ? `${plural(count, 'match', 'matches')} saved on this device and nowhere else. ` : 'Everything is saved on this device and nowhere else. '}Save a backup now and then in case you lose it.</p>
    <div class="pair"><button class="btn" data-do="savebackup">Save a backup</button><button class="btn" data-do="pickbackup">Restore one</button></div>${madeOn ? `<p class="soft gap">Version from ${madeOn}</p>` : ''}</section>`;
};

const SPANS = [[5, 'Last 5'], [10, 'Last 10'], [20, 'Last 20'], [0, 'All']];
VIEWS.profile = v => {
  const p = playerOf(v.id);
  if (!p) return `<header class="bar">${backButton()}<span></span><span></span></header><section><p>This player has been deleted.</p></section>`;
  const now = figures(db.matches, p.id, 'x01', lastFew()), all = figures(db.matches, p.id, 'x01'), every = figures(db.matches, p.id), list = played(db.matches, p.id).reverse(), rows = averagesOver(db.matches, p.id, db.set.form), heads = headToHead(db.matches, p.id), rates = cricketRates(db.matches, p.id), mpv = marksPerVisit(db.matches, p.id);
  const reaches = REACH.filter(n => rows.length >= n * 1.5), reach = reaches.includes(v.reach) ? v.reach : 0;
  const stat = (name, get) => `<tr><th scope="row">${name}</th><td>${get(now)}</td><td>${get(all)}</td></tr>`;
  const doubles = Object.entries(all.doubles).filter(([, [, of]]) => of >= 5).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][1] - a[1][1]).slice(0, 8);
  const drills = DRILLS.map(d => [d, drillsBy(d.id, p.id)]).filter(([, l]) => l.length);
  return `<header class="bar">${backButton()}<span></span><button class="bare" data-do="editplayer ${p.id}" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button></header>
  <header class="head black prof"><h1>${esc(p.name)}</h1>
    ${now.darts ? `<strong>${fix1(average(now))}</strong><p>Three-dart average over ${db.set.form && rows.length > db.set.form ? `the last ${db.set.form} matches` : plural(rows.length, 'match', 'matches')}</p>
    ${rows.length > SPANS[0][0] ? pick('form', SPANS, db.set.form, 'How many matches to average over') : ''}` : `<p>No matches yet. Play a leg of 501 and the stats turn up here. Until then the computer goes on your guess of ${p.guess}.</p>`}</header>
  ${now.darts ? `<section><h2>Average over time</h2>${graph(p.id, rows, reach)}
    ${reaches.length ? `<div class="opt"><span>Show</span>${pick('reach', [...reaches.map(n => [n, `Last ${n}`]), [0, `All ${rows.length}`]], reach, 'How many matches the graph shows')}</div>` : ''}</section>
  <section><table class="stats"><thead><tr><th></th><th scope="col">${db.set.form ? `Last ${db.set.form}` : 'All'}</th><th scope="col">All time</th></tr></thead><tbody>
    ${stat('Three-dart average', t => fix1(average(t)))}${stat('First nine average', t => t.darts9 ? fix1(average9(t)) : '–')}
    ${stat('Checkouts', t => t.tries ? `${percent(checkout(t))}<small>${t.outs} of ${t.tries}</small>` : '–')}${stat('Highest checkout', t => t.highOut || '–')}${stat('100+ checkouts', t => t.tonOuts)}
    ${stat('180s', t => t.max)}${stat('140+', t => t.from140)}${stat('100+', t => t.from100)}${stat('60+, share of visits', t => percent(t.from60 / Math.max(1, t.visits)))}
    ${stat('Highest visit', t => t.top)}${stat('Best leg of 501', t => t.bestLeg ? `${t.bestLeg} darts` : '–')}${stat('Darts per 501 leg won', t => t.long ? fix1(t.longDarts / t.long) : '–')}
    ${stat('Best match average', t => fix1(t.bestAverage))}
    ${stat('Matches won', t => t.wins + t.losses ? `${t.wins} of ${t.wins + t.losses}` : '–')}${stat('Legs won', t => t.legs ? `${t.legsWon} of ${t.legs}` : '–')}
    ${stat('Won with the throw', t => t.first ? percent(t.firstWon / t.first) : '–')}${stat('Won against it', t => t.legs - t.first ? percent((t.legsWon - t.firstWon) / (t.legs - t.first)) : '–')}
    ${all.treble[1] >= 30 ? stat('Treble 20s', t => t.treble[1] ? percent(t.treble[0] / t.treble[1]) : '–') : ''}
  </tbody></table><p class="soft">140+ means 140 to 179 and 100+ means 100 to 139, the way it’s counted on the telly.${all.treble[1] >= 30 ? ' Treble 20s and doubles come from matches entered dart by dart.' : ''}</p></section>
  <section><h2>Where your visits land</h2>${bandBars(now)}</section>` : ''}
  ${doubles.length ? `<section><h2>Your doubles</h2><ol class="bars">${doubles.map(([d, [hit, of]]) => `<li><span>${short(d)}</span><div><i style="width:${hit / of * 100}%"></i></div><b>${percent(hit / of)}<small>${hit}/${of}</small></b></li>`).join('')}</ol></section>` : ''}
  ${heads.length ? `<section><h2>Head to head</h2><ul class="plain">${heads.map(h => `<li class="row"><span><b>${esc(h.name)}</b></span><strong>${h.won}–${h.lost}</strong></li>`).join('')}</ul></section>` : ''}
  ${rates.runs || mpv || every.wins + every.losses > all.wins + all.losses ? `<section><h2>Other games</h2><ul class="plain">${rates.runs || rates.wickets ? `<li class="row"><span><b>Cricket</b><small>${fix1(rates.runs)} runs a visit</small></span><strong>${rates.wickets.toFixed(2)}<small> wickets a visit</small></strong></li>` : ''}${mpv ? `<li class="row"><span><b>American cricket</b></span><strong>${mpv.toFixed(2)}<small> marks a visit</small></strong></li>` : ''}<li class="row"><span><b>Won</b></span><strong>${every.wins - all.wins} of ${every.wins + every.losses - all.wins - all.losses}</strong></li></ul></section>` : ''}
  ${drills.length ? `<section><h2>Drill bests</h2><ul class="plain">${drills.map(([d, l]) => `<li class="row"><span><b>${d.name}</b><small>${plural(l.length, 'go', 'goes')}, last ${when(l.at(-1).at).split(',')[0].replace(/^[TY]/, c => c.toLowerCase())}</small></span><strong>${showScore(d, bestOf(d, l))}</strong></li>`).join('')}</ul></section>` : ''}
  ${list.length ? `<section><h2>Matches</h2><ul class="plain">${list.slice(0, v.all ? undefined : 10).map(m => matchRow(m, p.id)).join('')}</ul>${list.length > 10 && !v.all ? `<button class="text" data-do="allmatches">Show all ${list.length}</button>` : ''}</section>` : ''}`;
};
function matchRow(m, id) {
  const s = play(m), p = m.who.findIndex(w => w.id === id), others = listNames(m.who.filter((_, i) => i !== p)), t = tally(m, id);
  const how = m.who.length === 1 ? 'On your own' : m.stopped ? `v ${esc(others)}, stopped early` : s.winner === p ? `Beat ${esc(others)}` : s.winner === null ? `Drew with ${esc(others)}` : `Lost to ${esc(m.who[s.winner].name)}`;
  return `<li><button class="row" data-do="showmatch ${m.id}"><span><b>${how}</b><small>${when(m.at)}. ${describe(m)}</small></span>${t.darts ? `<strong>${fix1(average(t))}</strong>` : ''}${icon('on')}</button></li>`;
}
function bandBars(t) {
  const most = Math.max(1, ...t.bands);
  return `<ol class="bars">${BANDS.map(([, name], i) => `<li><span>${name}</span><div><i style="width:${t.bands[i] / most * 100}%"></i></div><b>${t.bands[i]}</b></li>`).join('')}</ol>`;
}

/* ---------- the average over time ---------- */

const REACH = [30, 100];   // once there's a long history, the graph can show just this many of the latest

// A dot for each match, a line for the average over the last few, and what it all comes to in words. "reach" is how many of
// the latest matches to show, or nothing for the lot. drawGraphs() fills it in once it's on the screen.
function graph(id, rows, reach = 0) {
  if (rows.length < 2) return '<p>One more match and the graph starts here.</p>';
  const shown = rows.slice(-reach), few = db.set.form, { by, first, from } = trend(shown, few), best = Math.max(...shown.map(r => r.average));
  const same = Math.abs(by) < 1, since = shown[0].of > 1 ? `over the last ${shown.length} matches` : `${same ? 'as' : 'since'} the first ${first === 1 ? 'match' : `${first} matches`}`;
  return `<p>${same ? 'Much the same' : `<b>${by > 0 ? 'Up' : 'Down'} ${fix1(Math.abs(by))}</b>`} ${since}.</p>
    <figure class="chart" data-id="${id}" data-reach="${reach}"><figcaption class="legend"><span><i class="dot"></i>Each match</span><span><i class="line"></i>${few && rows.length > few ? `Average of the last ${few}` : 'Average so far'}</span></figcaption>
    <div class="plot"><svg role="img" aria-label="Three-dart average over ${shown.length} matches. ${fix1(shown[from].form)} at the start, ${fix1(shown.at(-1).form)} now. The best match was ${fix1(best)}."></svg><div class="tip"></div></div></figure>`;
}
function drawGraphs(from) {
  for (const box of from.querySelectorAll('.chart')) {
    const plot = $('.plot', box), rows = averagesOver(db.matches, box.dataset.id, db.set.form).slice(-box.dataset.reach);
    const watch = new ResizeObserver(() => plot.isConnected ? drawGraph(plot, rows) : watch.disconnect());
    drawGraph(plot, rows); watch.observe(plot);
  }
}
VIEWS.profile.after = () => drawGraphs($('#view'));

const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...new Date(at).getFullYear() !== new Date().getFullYear() && { year: 'numeric' } });
function drawGraph(plot, rows) {
  const svg = $('svg', plot), tip = $('.tip', plot), W = svg.clientWidth, H = svg.clientHeight, n = rows.length, frame = `0 0 ${W} ${H}`;
  if (!W || svg.getAttribute('viewBox') === frame) return;   // it's off the screen, or already drawn at this size
  // As tight as it can be, or an average that's crept up looks flat. But not so tight that a wobble looks like a leap.
  const all = rows.flatMap(r => [r.average, r.form]);
  let low = Math.min(...all), high = Math.max(...all);
  if (high - low < 20) { low = Math.min(160, Math.max(0, (low + high) / 2 - 10)); high = low + 20; }
  const L = high < 100 ? 28 : 36, R = rows[n - 1].form < 99.95 ? 42 : 50, T = 8, B = 28;   // room for the writing at each edge
  const step = high - low > 60 ? 20 : high - low > 25 ? 10 : 5, gap = (W - L - R) / (n - 1), x = i => L + gap * i, y = a => T + (H - T - B) * (high - a) / (high - low);
  const lines = []; for (let a = Math.ceil(low / step) * step; a <= high; a += step) lines.push(a);
  // The first date, the latest, and each new month in between where there's room for it. Or each new year, once months would repeat.
  const first = day(rows[0].at), last = day(rows[n - 1].at), dates = [], wide = text => text.length * 7;
  const years = rows[n - 1].at - rows[0].at > 5e10, period = i => { const d = new Date(rows[i].at); return years ? d.getFullYear() : d.getMonth(); };
  let free = L + wide(first) + 10;
  for (let i = 1; i < n; i++) if (period(i) !== period(i - 1)) {
    const name = new Date(rows[i].at).toLocaleDateString('en-GB', years ? { year: 'numeric' } : { month: 'short' }), half = wide(name) / 2;
    if (x(i) - half >= free && x(i) + half <= W - R - (last === first ? 0 : wide(last)) - 10) { dates.push([x(i), name]); free = x(i) + half + 10; }
  }
  const line = rows.slice(trend(rows, db.set.form).from), at = (r, i) => `${x(i).toFixed(1)} ${y(r).toFixed(1)}`;
  svg.setAttribute('viewBox', frame);
  svg.innerHTML = `${lines.map(a => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}"/><text x="${L - 8}" y="${y(a) + 4.5}" text-anchor="end">${a}</text>`).join('')}
    <text x="${L}" y="${H - 6}">${first}</text>${dates.map(([at, name]) => `<text x="${at}" y="${H - 6}" text-anchor="middle">${name}</text>`).join('')}${last === first ? '' : `<text x="${W - R}" y="${H - 6}" text-anchor="end">${last}</text>`}
    <line class="cross" y1="0" y2="${H - B}"/>
    <path class="each" stroke-width="${Math.max(2.4, Math.min(6, gap * .8)).toFixed(1)}" d="${rows.map((r, i) => `M${at(r.average, i)}h.01`).join('')}"/>
    <path class="form" d="${line.map((r, i) => `${i ? 'L' : 'M'}${at(r.form, n - line.length + i)}`).join('')}"/><circle class="tipdot" cx="${x(n - 1)}" cy="${y(rows[n - 1].form)}" r="5"/>
    <text class="end" x="${x(n - 1) + 10}" y="${y(rows[n - 1].form) + 5}">${fix1(rows[n - 1].form)}</text><circle class="here" r="5.500"/>`;
  // Touch or slide along it to see any match. The box sits above the graph, so it never covers what it's about.
  const show = e => {
    const box = svg.getBoundingClientRect(), i = Math.min(n - 1, Math.max(0, Math.round((e.clientX - box.left - L) / gap))), r = rows[i], cross = $('.cross', svg), here = $('.here', svg);
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); here.setAttribute('cx', x(i)); here.setAttribute('cy', y(r.average));
    tip.innerHTML = `<b>${fix1(r.average)}</b> in this match<br><b>${fix1(r.form)}</b> average after it<br><small>${when(r.at)}</small>`;
    plot.classList.add('on');
    tip.style.left = `${Math.min(W - tip.offsetWidth, Math.max(0, x(i) - tip.offsetWidth / 2))}px`;
  };
  svg.onpointerdown = svg.onpointermove = show;
  svg.onpointercancel = () => plot.classList.remove('on');   // it turned out to be a scroll
  svg.onpointerleave = e => { if (e.pointerType === 'mouse') plot.classList.remove('on'); };   // a finger lifts off to read it, so that one stays
}
document.addEventListener('pointerdown', e => { for (const plot of document.querySelectorAll('.plot.on')) if (!plot.contains(e.target)) plot.classList.remove('on'); });

// The line on its own, for the list of players
function spark(rows) {
  if (rows.length < 2) return '';
  rows = rows.slice(trend(rows, db.set.form).from);
  const W = 60, H = 26, edge = 4, all = rows.map(r => r.form), mid = (Math.min(...all) + Math.max(...all)) / 2, span = Math.max(10, Math.max(...all) - Math.min(...all));
  const x = i => edge + (W - edge * 2) * i / (rows.length - 1), y = a => H / 2 - (a - mid) / span * (H - edge * 2);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="form" d="${rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.form).toFixed(1)}`).join('')}"/><circle class="tipdot" cx="${x(rows.length - 1)}" cy="${y(all.at(-1)).toFixed(1)}" r="3.500"/></svg>`;
}

/* ---------- buttons ---------- */

// Phones get the share sheet, which can save to Files. Computers get a download.
async function give(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (window.saveFile) return window.saveFile(file);
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (problem) { if (problem.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

const PROFILE_DO = {
  profile(id) { goTo('profile', { id }); },
  form(n) { db.set.form = +n; save('core'); const top = $('#view').scrollTop; render(); $('#view').scrollTop = top; },
  reach(n) { view.reach = +n; const top = $('#view').scrollTop; render(); $('#view').scrollTop = top; },
  // From the end of a match. It's a sheet and not another screen, because leaving that one ends a match with another phone.
  averages() {
    const people = view.match.who.filter(w => playerOf(w.id));
    openSheet(`${sheetTop('Average over time')}${people.map(w => `${people.length > 1 ? `<h3>${esc(playerOf(w.id).name)}</h3>` : ''}${graph(w.id, averagesOver(db.matches, w.id, db.set.form))}`).join('')}`);
    drawGraphs(sheet());
  },
  allmatches() { view.all = true; const top = $('#view').scrollTop; render(); $('#view').scrollTop = top; },
  showmatch(id) { goTo('result', { match: db.matches.find(m => m.id === id) }); },
  newplayer() {
    openSheet(`${sheetTop('Add a player')}<label>Name<input id="pname" maxlength="20" autocapitalize="words" autocomplete="off" enterkeyhint="done"></label>
      <fieldset><legend>How good are they?</legend><div class="pick wrap">${GUESSES.map(([v, t], i) => `<label><input type="radio" name="guess" value="${v}"${i === 2 ? ' checked' : ''}><span>${t}<small>about ${v}</small></span></label>`).join('')}</div></fieldset>
      <button class="btn main wide" data-do="saveplayer">Add</button>`);
  },
  editplayer(id) {
    const p = playerOf(id);
    openSheet(`${sheetTop('Edit player')}<label>Name<input id="pname" maxlength="20" autocapitalize="words" autocomplete="off" enterkeyhint="done" value="${esc(p.name)}"></label>
      <h3>Favourite double</h3><p class="soft">Where there’s a choice of route, finishes will head for this one.</p><div class="pick">${[['', 'No preference'], ['D20', 'Tops, D20'], ['D16', 'D16']].map(([v, t]) => `<label><input type="radio" name="like" value="${v}"${p.like === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <button class="btn main wide" data-do="saveplayer ${id}">Save</button><button class="btn danger wide" data-do="binplayer ${id}">Delete ${esc(p.name)}</button>`);
  },
  saveplayer(id) {
    const name = words($('#pname').value, 20);
    if (!name) { $('#pname').focus(); return; }
    if (id) Object.assign(playerOf(id), { name, like: $('[name=like]:checked').value }); else addPlayer(name, +$('[name=guess]:checked').value);
    save('core'); closeSheet(); render();
  },
  binplayer(id) {
    const p = playerOf(id);
    askFirst(`Delete ${esc(p.name)}?`, 'Their profile, drill scores and outs progress go for good. Matches they played stay in other people’s stats.', 'Delete', () => {
      db.players = db.players.filter(x => x.id !== id); db.drills = db.drills.filter(d => d.who !== id); delete db.outs[id];
      db.matches = db.matches.filter(m => m.who.some(w => w.id && db.players.some(x => x.id === w.id)));
      if (db.set.me === id) db.set.me = db.players[0]?.id ?? '';
      save('core', 'matches', 'drills'); tab('players'); toast(`${p.name} deleted`);
    });
  },
  savebackup() { give(new Blob([backup()], { type: 'application/json' }), `you-require-backup-${today()}.json`); },
  pickbackup() { $('#file').click(); },
};
