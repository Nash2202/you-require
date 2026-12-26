'use strict';
// Starts everything up and passes button presses on.

const DO = {
  ...PLAY_DO, ...CROWD_DO, ...KILLER_DO, ...CRICKET_DO, ...LOBBY_DO, ...TRAINER_DO, ...TRAIN_DO, ...PROFILE_DO,
  tab, back, shut: closeSheet,
  sure() { const then = sure; sure = null; closeSheet(); then?.(); },
  update() { location.reload(); },
};
document.addEventListener('click', e => {
  const button = e.target.closest?.('[data-do]');
  if (!button || button.disabled) return;
  const [name, ...rest] = button.dataset.do.split(' ');
  if (view.name === 'match' && SCORE_KEYS.includes(name) && performance.now() < calm) return;
  DO[name]?.(...rest);
  wakeCaller();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('input')) {
    e.preventDefault();
    ({ newname: () => DO.makefirst(), seatname: () => e.target.closest('.inline').querySelector('button').click(), guestname: () => DO.guest(), pname: () => sheet().querySelector('.btn.main').click(), joincode: () => DO.joinin() })[e.target.id]?.();
    return;
  }
  // Typing scores on a real keyboard
  if (sheet().open || e.target.matches?.('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const press = s => { const b = $(`[data-do="${s}"]`); if (b) { e.preventDefault(); b.click(); } };
  const quiz = view.name === 'quiz' && view.mode === 'left';
  if (/^\d$/.test(e.key)) press(quiz ? `sum ${e.key}` : `digit ${e.key}`);
  else if (e.key === 'Backspace') press(quiz ? 'sum rub' : 'rub');
  else if (e.key === 'Enter' && !e.target.matches?.('button')) press(quiz ? 'sum ok' : view.name === 'quiz' ? 'carryon' : 'enter');
});
document.addEventListener('input', e => { if (e.target.id === 'botavg') $('#botavgout').textContent = e.target.value; });
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) closeSheet(); });   // a tap outside the sheet
$('#sheet').addEventListener('close', colourClock);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colourClock);
$('#file').addEventListener('change', async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  const got = restore(await file.text().catch(() => ''));
  if (!got) { toast('That file isn’t a You Require backup'); return; }
  toast(got.players || got.matches ? `Restored ${plural(got.players, 'player')} and ${plural(got.matches, 'match', 'matches')}` : 'Everything in that backup is already here');
  tab('players');
});
save.failed = () => toast('That didn’t save. Your phone may be low on space.', 6000);
addEventListener('pagehide', () => { if (view.name === 'match' || view.name === 'drill') save('live'); });
document.addEventListener('gesturestart', e => e.preventDefault());   // stops a pinch zooming the scoreboard

// On an iPhone, Safari and the Home Screen app keep separate storage, so say so before anything is saved
function askToInstall() {
  if (navigator.standalone !== false || navigator.maxTouchPoints < 2 || db.players.length) return;
  openSheet(`${sheetTop('Add it to your Home Screen first')}<p>On an iPhone, Safari and the Home Screen app keep separate storage. Anything you save here in Safari won’t show up in the app.</p>
    <ol class="dots"><li>Tap Share, then Add to Home Screen.</li><li>Open it from there.</li><li>Then add yourself.</li></ol><button class="btn wide" data-do="shut">Carry on in Safari anyway</button>`);
}

function start() {
  load();
  render();
  // Straight back into a match if the phone closed the app part way through one
  if (db.live.match && db.live.view === 'match' && Date.now() - db.live.seen < 6 * 36e5) begin(db.live.match);
  online.resume();
  askToInstall();
}
start();

/* ---------- updates: sw.js says when it has fetched a newer version ---------- */

if (!window.preview && navigator.serviceWorker && isSecureContext) {
  const sw = navigator.serviceWorker;
  let used = false;
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { used = true; }, { once: true, capture: true });
  sw.addEventListener('message', e => {
    if (e.data !== 'new version') return;
    // If nothing's been touched yet, switch straight over. Otherwise offer it on the Play screen, so nothing gets interrupted
    let last = Date.now();
    try { last = +sessionStorage.getItem('switched') || 0; sessionStorage.setItem('switched', Date.now()); } catch { /* storage is blocked */ }
    if (!used && Date.now() - last > 60000) { location.reload(); return; }
    newVersion = true;
    if (view.name === 'play') render();
  });
  // An app left open in the background doesn't reload, so look again whenever it comes back
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.controller?.postMessage('check'); });
  sw.register('sw.js').catch(() => {});
  fetch('./').then(r => { const at = r.headers.get('last-modified'); if (at) madeOn = new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }).catch(() => {});
}
