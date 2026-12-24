'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8');

test('everything the page needs is kept for offline use, and exists', () => {
  const kept = [...read('sw.js').match(/FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]), page = read('index.html');
  const used = [...page.matchAll(/(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)].map(m => m[1]).concat([...read('style.css').matchAll(/url\(([^)]+)\)/g)].map(m => m[1]), JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src));
  for (const f of used) assert.ok(kept.includes(f), `${f} is missing from sw.js`);
  for (const f of kept.slice(1)) assert.ok(fs.existsSync(at(f)), `${f} doesn’t exist`);
});
test('the version number is the same on every file in index.html', () => {
  const found = [...read('index.html').matchAll(/(?:src|href)="[\w-]+\.(?:js|css)(\?v=\d+)?"/g)].map(m => m[1]);
  assert.ok(found.length >= 14); assert.equal(new Set(found).size, 1); assert.ok(found[0]);
});
test('no two scripts share a name for something', () => {
  const seen = {};
  for (const [, f] of read('index.html').matchAll(/src="([\w-]+\.js)/g)) for (const [, name] of read(f).matchAll(/^(?:async )?(?:function|const|let) ([\w$]+)/gm)) { assert.ok(!seen[name], `${name} is in both ${seen[name]} and ${f}`); seen[name] = f; }
});
