// Opens instantly from the saved copy, with or without signal, then fetches the
// latest files in the background and tells the page if there's a newer version.
const APP = 'you-require';
const FILES = ['./', 'style.css', 'board.js', 'outs.js', 'bot.js', 'games.js', 'stats.js', 'drills.js', 'quiz.js', 'store.js',
  'ui.js', 'play.js', 'trainer.js', 'practice.js', 'profile.js', 'app.js', 'manifest.webmanifest',
  'fonts/league-gothic.woff2', 'fonts/libre-franklin.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

const NOTES = APP + '-notes';   // which saved copy is in use ("live") and which is waiting ("next")
const read = async k => { const r = await (await caches.open(NOTES)).match(k); return r ? r.text() : ''; };
const write = async (k, v) => (await caches.open(NOTES)).put(k, new Response(v));
const tag = r => r && (r.headers.get('etag') || r.headers.get('last-modified') || '').replace('W/', '');
const when = r => r && Date.parse(r.headers.get('last-modified')) || 0;

// GitHub tells browsers to hang on to files for ten minutes. Left alone, a page that has just updated could be given
// an old script out of the browser's memory, so the saved copies say to ask here every time.
async function unfussy(r) {
  const headers = new Headers(r.headers);
  headers.set('cache-control', 'no-cache');
  return new Response(await r.blob(), { status: r.status, headers });
}

// Saves a complete new copy beside the one in use. All or nothing, so a dropped
// connection can't leave half an update behind, and old and new files never mix.
async function refresh() {
  const got = await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw Error(f); return [f, r]; }));
  const now = await read('next') || await read('live');
  if (now) {
    const c = await caches.open(now), old = await Promise.all(FILES.map(f => c.match(f)));
    if (got.every(([, r], i) => tag(r) && tag(r) === tag(old[i]))) return;
    if (when(got[0][1]) < when(old[0])) return;   // GitHub's servers don't all update at once, so never go backwards
  }
  const name = APP + '-' + Date.now(), c = await caches.open(name);
  try { await Promise.all(got.map(async ([f, r]) => c.put(f, await unfussy(r)))); } catch (e) { await caches.delete(name); throw e; }
  await write('next', name);
  if (now) for (const w of await clients.matchAll()) w.postMessage('new version');
}
let busy = null;
const check = () => busy = busy || refresh().catch(() => {}).finally(() => { busy = null; });

// Swaps a waiting copy in, but only as a page opens, and only if it's really there
async function current() {
  const next = await read('next');
  if (!next || !await (await caches.open(next)).match('./')) return read('live');
  await write('live', next); await (await caches.open(NOTES)).delete('next');
  for (const k of await caches.keys()) if (k.startsWith(APP + '-') && k !== next && k !== NOTES) await caches.delete(k);   // other apps on this address have caches of their own
  return next;
}
async function answer(req, page) {
  const name = page ? await current() : await read('live');
  return name && await (await caches.open(name)).match(page ? './' : req, { ignoreSearch: true }) || fetch(req);
}
addEventListener('install', e => { skipWaiting(); e.waitUntil(refresh()); });
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('message', e => { if (e.data === 'check') e.waitUntil(check()); });
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return;
  const page = e.request.mode === 'navigate', a = answer(e.request, page);
  e.respondWith(a);
  if (page) e.waitUntil(a.then(check, () => {}));
});
