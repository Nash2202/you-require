'use strict';
// Cricket: keeping score. Who's playing is in crowd.js, and the rules are in games.js.

// Runs on the left and wickets on the right, with whoever's throwing lit up
function scoreInnings(match, s) {
  const b = s.batter, up = bot ? bot.p : s.turn, bowler = up === b ? s.bowler : up, last = b === match.who.length - 1, left = s.wickets - s.lost[b];
  const side = (p, colour, does, number, of, note = '&nbsp;') => `<section class="side ${colour}${p === up && !s.over ? ' on' : ''}"${p === up ? ' aria-current="true"' : ''}>
      <p>${does}</p><h2><span>${esc(match.who[p].name)}</span></h2><strong class="${number > 999 ? 'long' : ''}">${number}</strong><p><b>${of}</b></p><p>${note}</p></section>`;
  const chase = !b || s.over ? undefined : last ? `Needs ${s.best + 1 - s.runs[b]} to win` : `${s.best} to beat`;
  const how = p => p < b ? `<b>${s.runs[p]}</b> all out` : p === b ? `<b>${s.runs[p]}</b> for ${s.lost[p]}` : p === b + 1 ? 'Bats next' : 'Still to bat';
  return `<div class="score two">${side(b, 'p1', 'Batting', s.runs[b], s.runs[b] === 1 ? 'run' : 'runs', chase)}${side(bowler, 'p0', bowler === up ? 'Bowling' : 'Bowls next', left, left === 1 ? 'wicket to get' : 'wickets to get')}</div>
    <div class="grid foes">${match.who.map((w, p) => `<div class="foe${p === b ? ' on' : ''}"><div><p><b>${esc(w.name)}</b></p>${s.taken[p] ? `<small>Took ${plural(s.taken[p], 'wicket')}</small>` : ''}</div><span class="left">${how(p)}</span></div>`).join('')}</div>
    ${up === b || s.over ? '' : aimBoard(['S25', 'D25'])}`;
}
// The batter puts a score in like any other. A bowler only taps the ones that take wickets or give runs away.
function inningsPad(match, s) {
  if (s.turn === s.batter) return db.set.pad === 'total' && !s.visit.length ? totalPad() : dartPad(s, { swap: !s.visit.length });
  return `<div class="entry">${undoButton()}${s.visit.length ? `${chips(s.visit)}<span></span>` : '<span class="soft">Tap everything you hit</span>'}</div>
    <div class="keys foot next">${key('dart S25', '<span>Outer bull<small>1 wicket</small></span>', 'trb')}${key('dart D25', '<span>Bull<small>2 wickets</small></span>', 'dbl')}</div>
    ${match.opt.wides ? `<div class="keys foot next">${key('wide', `<span>Big single or double<small>Runs to ${esc(match.who[s.batter].name)}</small></span>`, 'sand')}</div>` : ''}
    <div class="keys foot next">${nextKey(match, s)}</div>`;
}
// Which one it was. Tapping a number puts it in and goes straight back.
const widePad = () => `<div class="entry"><button class="text" data-do="unask">Go back</button><span class="soft">Which number did you hit?</span></div>
  <div class="pick times" role="group" aria-label="Big single or double">${[['S', 'Big single'], ['D', 'Double']].map(([v, t]) => `<button data-do="times ${v}" aria-pressed="${times === v}">${t}</button>`).join('')}</div>
  <div class="keys nums">${Array.from({ length: 20 }, (_, i) => key(`dart ${times}${i + 1}`, i + 1, times === 'D' ? 'dbl' : '')).join('')}</div>`;
const CRICKET_DO = {
  wide() { times = 'S'; asking = { wide: true }; refresh(); },
};

const inningsMargin = s => { const [n, what] = winBy(s); return `<p class="lead">by ${plural(n, what)}</p>`; };
// Best score first. Somebody who got there with wickets to spare is "not out", as on a proper scorecard.
const inningsTable = (match, s) => `<section class="scroll"><table class="stats"><thead><tr><th></th><th scope="col">Runs</th><th scope="col">Wickets taken</th>${match.opt.wides ? '<th scope="col">Runs given away</th>' : ''}</tr></thead><tbody>${[...match.who.keys()].sort((a, b) => s.runs[b] - s.runs[a]).map((p, i, all) => `<tr><th scope="row">${1 + all.findIndex(q => s.runs[q] === s.runs[p])}. ${esc(match.who[p].name)}</th><td>${s.runs[p]}${s.lost[p] < s.wickets ? '<small>not out</small>' : ''}</td><td>${s.taken[p]}</td>${match.opt.wides ? `<td>${s.gave[p]}</td>` : ''}</tr>`).join('')}</tbody></table></section>`;
