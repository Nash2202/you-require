'use strict';
// Killer: choosing numbers and keeping score. Who's playing is in crowd.js, and the rules are in games.js.

function scoreKiller(match, s) {
  const p = bot ? bot.p : s.turn, killer = s.killer[p] && !s.choosing, hunting = killer && !s.over && !bot && !isBot(match, p) && online.mayScore(match, p);
  const lit = s.choosing ? [] : killer ? s.numbers.flatMap((n, q) => q !== p && s.lives[q] ? ['D' + n, 'T' + n] : []) : ['D' + s.numbers[p]];
  const todo = s.choosing ? 'Throw one dart with your weaker hand' : killer ? 'Killer. Hit a double or a treble' : `Hit double ${s.numbers[p]} to become a killer`;
  const hit = (q, ring, what, takes) => key(`dart ${ring}${s.numbers[q]}`, `${ring}${s.numbers[q]}<small>${takes}</small>`, ring === 'D' ? 'dbl' : 'trb', `${what} ${s.numbers[q]}, ${esc(match.who[q].name)}`);
  const foe = (w, q) => {
    if (!s.lives[q]) return '';
    const keys = hunting && q !== p, left = `<span class="left"><b>${s.lives[q]}</b>${keys ? '' : s.lives[q] === 1 ? ' life' : ' lives'}</span>`, pips = s.most > 10 ? '' : `<span class="lives" aria-hidden="true">${Array.from({ length: s.most }, (_, i) => `<i${i < s.lives[q] ? '' : ' class="lost"'}></i>`).join('')}</span>`;
    return `<div class="foe${q === p ? ' on' : ''}"${q === p ? ' aria-current="true"' : ''}><strong>${s.numbers[q] ?? ''}</strong>
      <div><p><b>${esc(w.name)}</b>${s.killer[q] ? '<em>Killer</em>' : ''}</p>${s.choosing ? '' : pips}</div>
      ${s.choosing ? '' : left}${keys ? hit(q, 'D', 'Double', '1 life') + (match.opt.trebles ? hit(q, 'T', 'Treble', '2 lives') : '') : ''}</div>`;
  };
  return `<div class="up${killer ? ' killer' : ''}"><div><h2>${esc(match.who[p].name)}</h2><p>${todo}</p></div>${s.choosing ? `<span>${p + 1} of ${match.who.length}</span>` : ''}</div>
    <div class="grid foes">${match.who.map(foe).join('')}${s.gone.length ? `<p class="soft">Out: ${s.gone.map(q => esc(match.who[q].name)).join(', ')}</p>` : ''}</div>${lit.length && !s.over ? aimBoard(lit) : ''}`;
}
function killerPad(match, s) {
  if (s.choosing) return `<div class="entry">${undoButton()}<span class="soft">Which number did it hit?</span></div>
    <div class="keys nums">${Array.from({ length: 20 }, (_, i) => `<button class="key" data-do="mynumber ${i + 1}"${s.numbers.includes(i + 1) ? ' disabled' : ''}>${i + 1}</button>`).join('')}</div>
    <div class="acts"><span class="soft">Taken or missed? Throw again</span><button class="text" data-do="deal">Deal out the rest</button></div>`;
  const killer = s.killer[s.turn];
  return `<div class="entry">${undoButton()}${s.visit.length ? `${chips(s.visit)}<span></span>` : `<span class="soft">${killer ? 'Tap everything you hit' : 'Did you hit it?'}</span>`}</div>
    <div class="keys foot next">${killer ? '' : key(`dart D${s.numbers[s.turn]}`, `Hit double ${s.numbers[s.turn]}`, 'dbl')}${nextKey(match, s)}</div>`;
}
// Everyone in the order they finished
const killerTable = (match, s) => `<section class="scroll"><table class="stats"><thead><tr><th></th><th scope="col">Number</th><th scope="col">Lives taken</th></tr></thead><tbody>${[s.winner, ...[...s.gone].reverse()].filter(p => p !== null).map((p, i) => `<tr><th scope="row">${i + 1}. ${esc(match.who[p].name)}</th><td>${s.numbers[p]}</td><td>${s.taken[p]}</td></tr>`).join('')}</tbody></table></section>`;

const KILLER_DO = {
  mynumber(n) { const { who, opt: { numbers } } = db.live.match; if (numbers.length < who.length && !numbers.includes(+n)) { numbers.push(+n); go(); } },
  deal() { dealNumbers(db.live.match, true); go(); },
};
