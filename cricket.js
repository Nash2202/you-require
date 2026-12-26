'use strict';
// Cricket: keeping score. Who's playing is in crowd.js, and the rules are in games.js.

// Runs on the left and wickets on the right, with whoever's throwing lit up
function scoreInnings(match, s) {
  const b = s.batter, up = bot ? bot.p : s.turn, bowler = up === b ? s.bowler : up, last = b === match.who.length - 1, left = s.wickets - s.lost[b];
  const side = (p, colour, does, number, of, note = '&nbsp;') => `<section class="side ${colour}${p === up && !s.over ? ' on' : ''}"${p === up ? ' aria-current="true"' : ''}>
      <p>${does}</p><h2><span>${esc(match.who[p].name)}</span></h2><strong class="${number > 999 ? 'long' : ''}">${number}</strong><p><b>${of}</b></p><p>${note}</p></section>`;
  const how = p => p < b ? `<b>${s.runs[p]}</b> all out` : p === b ? `<b>${s.runs[p]}</b> for ${s.lost[p]}` : p === b + 1 ? 'Bats next' : 'Still to bat';
  return `<div class="score two">${side(b, 'p1', 'Batting', s.runs[b], s.runs[b] === 1 ? 'run' : 'runs', b ? last ? `Needs ${s.best + 1 - s.runs[b]} to win` : `${s.best} to beat` : undefined)}${side(bowler, 'p0', bowler === up ? 'Bowling' : 'Bowls next', left, left === 1 ? 'wicket to get' : 'wickets to get')}</div>
    <div class="grid foes">${match.who.map((w, p) => `<div class="foe${p === b ? ' on' : ''}"><div><p><b>${esc(w.name)}</b></p>${s.taken[p] ? `<small>Took ${plural(s.taken[p], 'wicket')}</small>` : ''}</div><span class="left">${how(p)}</span></div>`).join('')}</div>
    ${up === b || s.over ? '' : aimBoard(['S25', 'D25'])}`;
}
// The batter puts a score in like any other. A bowler only taps the ones that take wickets.
function inningsPad(match, s) {
  if (s.turn === s.batter) return db.set.pad === 'total' && !s.visit.length ? totalPad() : dartPad(s, { swap: !s.visit.length });
  return `<div class="entry">${undoButton()}${s.visit.length ? `${chips(s.visit)}<span></span>` : '<span class="soft">Tap everything you hit</span>'}</div>
    <div class="keys foot next">${key('dart S25', '<span>Outer bull<small>1 wicket</small></span>', 'trb')}${key('dart D25', '<span>Bull<small>2 wickets</small></span>', 'dbl')}</div>
    <div class="keys foot next">${nextKey(match, s)}</div>`;
}

const inningsMargin = s => { const [n, what] = winBy(s); return `<p class="lead">by ${plural(n, what)}</p>`; };
// Best score first. Somebody who got there with wickets to spare is "not out", as on a proper scorecard.
const inningsTable = (match, s) => `<section class="scroll"><table class="stats"><thead><tr><th></th><th scope="col">Runs</th><th scope="col">Wickets taken</th></tr></thead><tbody>${[...match.who.keys()].sort((a, b) => s.runs[b] - s.runs[a]).map((p, i, all) => `<tr><th scope="row">${1 + all.findIndex(q => s.runs[q] === s.runs[p])}. ${esc(match.who[p].name)}</th><td>${s.runs[p]}${s.lost[p] < s.wickets ? '<small>not out</small>' : ''}</td><td>${s.taken[p]}</td></tr>`).join('')}</tbody></table></section>`;
