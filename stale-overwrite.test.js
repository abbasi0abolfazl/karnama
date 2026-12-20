// Stale-overwrite client handling: the pure message builder inside
// v5-app.js is extracted and exercised verbatim, plus code-level
// assertions that syncNow shows it once without double-reporting the
// warnings copy older clients rely on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const start = source.indexOf('/* == v5 pure logic (tested) ==');
const end = source.indexOf('/* == end v5 pure logic == */');
assert.ok(start >= 0 && end > start, 'pure logic markers present in v5-app.js');
const pure = source.slice(source.indexOf('*/', start) + 2, end);
const dowDecl = source.match(/const DOW=\[[^\]]+\];/)[0] + '\n'
  + source.match(/const dowIdx=[^\n]+/)[0];
const ctx = vm.createContext({});
vm.runInContext(dowDecl + '\n' + pure + '\nglobalThis.__logic = {staleOverwriteMessage};', ctx);
const {staleOverwriteMessage} = ctx.__logic;

test('stale overwrite: message names count and overwritten titles in Persian', () => {
  const msg = staleOverwriteMessage({
    staleWarning: {
      type: 'stale_overwrite',
      overwrittenCount: 2,
      overwritten: [
        {type: 'task', id: 't1', title: 'جلسهٔ بودجه'},
        {type: 'project', id: 'p1', title: 'دانشگاه'},
      ],
    },
  });
  assert.match(msg, /^نسخهٔ کهنهٔ این دستگاه روی تغییرات تازه‌تر بازنویسی شد/);
  assert.match(msg, /۲ مورد/);
  assert.match(msg, /«جلسهٔ بودجه»/);
  assert.match(msg, /«دانشگاه»/);
});

test('stale overwrite: no warning, empty summary, or malformed data stays silent', () => {
  assert.equal(staleOverwriteMessage(null), null);
  assert.equal(staleOverwriteMessage({}), null);
  assert.equal(staleOverwriteMessage({staleWarning: null}), null);
  assert.equal(staleOverwriteMessage({staleWarning: {overwrittenCount: 0, overwritten: []}}), null);
  // Count without titles still warns with the count.
  assert.match(
    staleOverwriteMessage({staleWarning: {overwrittenCount: 3}}),
    /۳ مورد/);
});

test('stale overwrite: syncNow toasts once and drops the duplicate warnings copy', () => {
  assert.match(source, /const staleMsg=staleOverwriteMessage\(data\);/);
  assert.match(source, /if\(staleMsg\)toast\(staleMsg\);/);
  assert.match(source, /data\.warnings\.filter\(w=>!w\|\|w\.type!=='stale_overwrite'\)/);
});
