'use strict';
// Getting a match going with someone on another phone: the code to give them, and somewhere to type theirs in.

const JOIN = 'Join a match on another phone';
const spaced = code => `${code.slice(0, 3)} ${code.slice(3)}`;

VIEWS.invite = () => {
  const own = online.mine(), out = own?.code && own.until < Date.now(), ready = own?.code && !out;
  if (!own) return `<header class="bar">${backButton()}<span></span><span></span></header>`;
  return `<header class="bar">${backButton('Cancel')}<span>${esc(own.about)}</span><span></span></header>
  <header class="head code" role="status"><p>${out ? 'That code has run out' : ready ? 'Your code' : 'Getting a code'}</p><strong>${ready ? spaced(own.code) : '––– –––'}</strong></header>
  <section><p class="lead">On the other phone, open You Require, tap “${JOIN}” and type this in.</p>
    <p class="soft gap">The match starts by itself when they’re in. The code lasts 15 minutes and only works once.${online.lost ? ' <b>There’s no connection at the moment.</b>' : ''}</p>
    ${ready ? `<div class="opt"><span>Who keeps score?</span>${pick('keepwho', [['each', 'Each of you'], ['one', 'This phone']], own.one === null ? 'each' : 'one', 'Who keeps score')}</div>` : ''}</section>
  <div class="dock">${out ? '<button class="btn main wide" data-do="newcode">Get another code</button>' : `<button class="btn main wide" data-do="sendcode"${ready ? '' : ' disabled'}>Send them the code</button>`}</div>`;
};
VIEWS.invite.after = () => stayAwake(true);
VIEWS.invite.leave = () => { stayAwake(false); online.cancel(); };

const LOBBY_DO = {
  async sendcode() {
    const text = `Fancy a game of darts? Open You Require, tap “${JOIN}” and type ${spaced(online.mine().code)}`;
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* changed their mind */ } return; }
    try { await navigator.clipboard.writeText(text); toast('Copied, ready to paste into a message'); } catch { toast('Read it out to them instead'); }
  },
  newcode() { online.newCode(); },
  keepwho(who) { online.keep(who === 'one' ? online.mine().me : null); },
  keeper() {
    const own = online.mine();
    if (!own) return;
    online.keep(own.one === own.me ? null : own.me);
    sheet().querySelector('[data-do=keeper]')?.setAttribute('aria-checked', own.one === own.me);
  },
  joinsheet() {
    if (db.live.match) { askFirst('Join another match?', `You’ve got one on the go, and joining another ends it. ${endText()}`, 'End it', () => { stopLive(); render(); LOBBY_DO.joinsheet(); }); return; }
    openSheet(`${sheetTop('Join a match')}<p>Type in the six numbers on the other phone.</p>
      <div class="inline gap"><input id="joincode" class="big" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="000 000" aria-label="Code" enterkeyhint="go"><button class="btn main" data-do="joinin">Join</button></div>
      <p class="soft gap" id="joinsays" role="status"></p>
      ${db.players.length > 1 ? `<fieldset><legend>Who are you?</legend><div class="pick wrap">${db.players.map(p => `<label><input type="radio" name="joinas" value="${p.id}"${p.id === me().id ? ' checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div></fieldset>` : ''}`);
    $('#joincode').focus();
  },
  async joinin() {
    const code = $('#joincode').value.replace(/\D/g, ''), says = text => { const p = $('#joinsays'); if (p) p.textContent = text; };
    if (code.length !== 6) { says('It should be six numbers'); $('#joincode').focus(); return; }
    if (LOBBY_DO.joinin.busy) return;
    LOBBY_DO.joinin.busy = true; says('Looking for it'); wakeCaller(true);
    const problem = await online.join(code, playerOf($('[name=joinas]:checked')?.value) ?? me());
    LOBBY_DO.joinin.busy = false;
    if (problem) says(problem); else closeSheet();
  },
};
