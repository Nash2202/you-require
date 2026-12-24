'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8');

test('everything the page needs is kept for offline use, and exists', () => {
  const kept = JSON.parse(read('files.json')), page = read('index.html');
  const used = [...page.matchAll(/(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)].map(m => m[1]).concat([...read('style.css').matchAll(/url\(([^)]+)\)/g)].map(m => m[1]), JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src));
  for (const f of used) assert.ok(kept.includes(f), `${f} is missing from files.json`);
  for (const f of kept.slice(1)) assert.ok(fs.existsSync(at(f)), `${f} doesn’t exist`);
});
test('no two scripts share a name for something', () => {
  const seen = {};
  for (const [, f] of read('index.html').matchAll(/src="([\w-]+\.js)/g)) for (const [, name] of read(f).matchAll(/^(?:async )?(?:function|const|let) ([\w$]+)/gm)) { assert.ok(!seen[name], `${name} is in both ${seen[name]} and ${f}`); seen[name] = f; }
});
