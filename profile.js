'use strict';
// Players and their stats.

VIEWS.players = () => {
  const count = db.matches.length;
  return `<header class="head black"><h1>Players</h1></header>
  <section>${db.players.length ? `<ul class="plain">${db.players.map(p => { const t = figures(db.matches, p.id, 'x01', lastFew()); return `<li><button class="row" data-do="profile ${p.id}"><span><b>${esc(p.name)}</b><small>${t.darts ? `${plural(played(db.matches, p.id).length, 'match', 'matches')}, ${t.bestLeg ? `best leg ${t.bestLeg} darts` : 'no 501 legs won yet'}` : 'No matches yet'}</small></span><strong>${t.darts ? fix1(average(t)) : '–'}</strong>${icon('on')}</button></li>`; }).join('')}</ul>` : '<p>Nobody here yet. Add yourself and your stats will build up as you play.</p>'}
    <button class="row add" data-do="newplayer">${icon('plus')}<span>Add a player</span></button></section>
  <section><h2>Settings</h2>
    ${toggle('flip caller', db.set.caller, 'Caller', 'Reads out every score, in your phone’s own voice')}
    ${toggle('flip hints', db.set.hints, 'Show finishes', 'The route when you’re on one')}
    ${toggle('flip ask', db.set.ask, 'Ask about doubles', 'When you type a whole visit, asks how many darts were at a double. Your checkout percentage needs it')}</section>
  <section><h2>Backup</h2><p>${count ? `${plural(count, 'match', 'matches')} saved on this device and nowhere else. ` : 'Everything is saved on this device and nowhere else. '}Save a backup now and then in case you lose it.</p>
    <div class="pair"><button class="btn" data-do="savebackup">Save a backup</button><button class="btn" data-do="pickbackup">Restore one</button></div>${madeOn ? `<p class="soft gap">Version from ${madeOn}</p>` : ''}</section>`;
};

const SPANS = [[5, 'Last 5'], [10, 'Last 10'], [20, 'Last 20'], [0, 'All']];
VIEWS.profile = v => {
  const p = playerOf(v.id);
  if (!p) return `<header class="bar">${backButton()}<span></span><span></span></header><section><p>This player has been deleted.</p></section>`;
  const now = figures(db.matches, p.id, 'x01', lastFew()), all = figures(db.matches, p.id, 'x01'), every = figures(db.matches, p.id), list = played(db.matches, p.id).reverse(), rows = averagesOver(db.matches, p.id, lastFew()), heads = headToHead(db.matches, p.id), mpv = marksPerVisit(db.matches, p.id);
  const inPlay = db.set.form ? Math.min(db.set.form, all.matches) : all.matches;
  const stat = (name, get) => `<tr><th scope="row">${name}</th><td>${get(now)}</td><td>${get(all)}</td></tr>`;
  const doubles = Object.entries(all.doubles).filter(([, [, of]]) => of >= 5).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][1] - a[1][1]).slice(0, 8);
  const drills = DRILLS.map(d => [d, drillsBy(d.id, p.id)]).filter(([, l]) => l.length);
  return `<header class="bar">${backButton()}<span></span><button class="bare" data-do="editplayer ${p.id}" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button></header>
  <header class="head black prof"><h1>${esc(p.name)}</h1>
    ${now.darts ? `<strong>${fix1(average(now))}</strong><p>Three-dart average over ${db.set.form && all.matches > db.set.form ? `the last ${db.set.form} matches` : plural(inPlay, 'match', 'matches')}</p>` : `<p>No matches yet. Play a leg of 501 and the stats turn up here. Until then the computer goes on your guess of ${p.guess}.</p>`}</header>
  ${now.darts ? `<section><div class="opt"><span>Average over</span>${pick('form', SPANS, db.set.form, 'How many matches to average over')}</div>
    ${rows.length > 1 ? `<figure class="chart"><figcaption><b>Average, match by match${rows.length > 60 ? ', last 60' : ''}</b><span class="legend"><span><i class="dot"></i>Each match</span><span><i class="line"></i>${db.set.form ? `Last ${db.set.form}` : 'Running average'}</span></span></figcaption><svg id="avgchart" role="img" aria-label="Three-dart average for each match. The matches are listed further down."></svg><div id="tip" hidden></div></figure>` : ''}</section>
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
  ${mpv || every.wins + every.losses > all.wins + all.losses ? `<section><h2>Other games</h2><ul class="plain">${mpv ? `<li class="row"><span><b>Cricket</b></span><strong>${mpv.toFixed(2)}<small> marks a visit</small></strong></li>` : ''}<li class="row"><span><b>Won</b></span><strong>${every.wins - all.wins} of ${every.wins + every.losses - all.wins - all.losses}</strong></li></ul></section>` : ''}
  ${drills.length ? `<section><h2>Drill bests</h2><ul class="plain">${drills.map(([d, l]) => `<li class="row"><span><b>${d.name}</b><small>${plural(l.length, 'go', 'goes')}, last ${when(l.at(-1).at).split(',')[0].replace(/^[TY]/, c => c.toLowerCase())}</small></span><strong>${showScore(d, bestOf(d, l))}</strong></li>`).join('')}</ul></section>` : ''}
  ${list.length ? `<section><h2>Matches</h2><ul class="plain">${list.slice(0, v.all ? undefined : 10).map(m => matchRow(m, p.id)).join('')}</ul>${list.length > 10 && !v.all ? `<button class="text" data-do="allmatches">Show all ${list.length}</button>` : ''}</section>` : ''}`;
};
function matchRow(m, id) {
  const s = play(m), p = m.who.findIndex(w => w.id === id), others = m.who.filter((_, i) => i !== p).map(w => w.name).join(', '), t = tally(m, id);
  const how = m.who.length === 1 ? 'On your own' : m.stopped ? `v ${esc(others)}, stopped early` : `${s.winner === p ? 'Beat' : s.winner === null ? 'Drew with' : 'Lost to'} ${esc(others)}`;
  return `<li><button class="row" data-do="showmatch ${m.id}"><span><b>${how}</b><small>${when(m.at)}. ${describe(m)}</small></span>${t.darts ? `<strong>${fix1(average(t))}</strong>` : ''}${icon('on')}</button></li>`;
}
function bandBars(t) {
  const most = Math.max(1, ...t.bands);
  return `<ol class="bars">${BANDS.map(([, name], i) => `<li><span>${name}</span><div><i style="width:${t.bands[i] / most * 100}%"></i></div><b>${t.bands[i]}</b></li>`).join('')}</ol>`;
}

/* ---------- the average chart ---------- */

VIEWS.profile.after = v => {
  const svg = $('#avgchart');
  if (!svg) return;
  const rows = averagesOver(db.matches, v.id, lastFew()).slice(-60);
  const draw = () => drawAverages(svg, rows);
  draw(); v.watch?.disconnect(); v.watch = new ResizeObserver(draw); v.watch.observe(svg);
};
VIEWS.profile.leave = v => v.watch?.disconnect();
function drawAverages(svg, rows) {
  const W = svg.clientWidth, H = 190, L = 34, R = 40, T = 12, B = 26, all = rows.flatMap(r => [r.average, r.form]);
  const step = Math.max(...all) - Math.min(...all) > 40 ? 20 : 10, low = Math.floor((Math.min(...all) - 2) / step) * step, high = Math.ceil((Math.max(...all) + 2) / step) * step;
  const x = i => L + (W - L - R) * (rows.length === 1 ? .5 : i / (rows.length - 1)), y = a => T + (H - T - B) * (1 - (a - low) / (high - low));
  const ticks = []; for (let a = low; a <= high; a += step) ticks.push(a);
  const last = rows.at(-1), day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `${ticks.map(a => `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}"/><text x="${L - 8}" y="${y(a) + 4}" text-anchor="end">${a}</text>`).join('')}
    <text x="${L}" y="${H - 6}">${day(rows[0].at)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${day(last.at) === day(rows[0].at) ? '' : day(last.at)}</text>
    <line class="cross" y1="${T}" y2="${H - B}" hidden/>
    ${rows.map((r, i) => `<circle class="each" cx="${x(i)}" cy="${y(r.average)}" r="4"/>`).join('')}
    <path class="form" d="${rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r.form).toFixed(1)}`).join('')}"/><circle class="tipdot" cx="${x(rows.length - 1)}" cy="${y(last.form)}" r="5"/>
    <text class="end" x="${x(rows.length - 1) + 9}" y="${y(last.form) + 4}">${fix1(last.form)}</text>`;
  const tip = $('#tip'), cross = $('.cross', svg);
  const show = e => {
    const box = svg.getBoundingClientRect(), i = Math.min(rows.length - 1, Math.max(0, Math.round((e.clientX - box.left - L) / Math.max(1, W - L - R) * (rows.length - 1)))), r = rows[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.removeAttribute('hidden');
    tip.hidden = false; tip.innerHTML = `<b>${fix1(r.average)}</b> in this match<br><b>${fix1(r.form)}</b> running average<br><small>${when(r.at)}</small>`;
    tip.style.left = `${Math.min(W - 150, Math.max(0, x(i) - 75))}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('hidden', ''); };
  svg.onpointerdown = svg.onpointermove = show; svg.onpointerleave = hide;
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
  savebackup() { give(new Blob([backup()], { type: 'application/json' }), `darts-hub-backup-${today()}.json`); },
  pickbackup() { $('#file').click(); },
};
