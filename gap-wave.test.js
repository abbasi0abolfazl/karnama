// Gap-wave client logic: id-based assignment pickers/disambiguation,
// export/import helpers, trash, offline cold start wiring.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');

function extractFn(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' present');
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced ' + name);
}

test('id-assign: duplicate display names are disambiguated', () => {
  const ctx = vm.createContext({});
  vm.runInContext(extractFn('memberDisplayName') +
    '\nglobalThis.__f = memberDisplayName;', ctx);
  const members = [
    {id: 'u-1111aaaa', name: 'سارا', joinedAt: Date.UTC(2026, 0, 1)},
    {id: 'u-2222bbbb', name: 'سارا', joinedAt: null},
    {id: 'u-3333cccc', name: 'علی', joinedAt: null},
  ];
  assert.match(ctx.__f(members[0], members), /^سارا \(عضو از /);
  assert.equal(ctx.__f(members[1], members), 'سارا (…bbbb)');
  assert.equal(ctx.__f(members[2], members), 'علی');
});

test('id-assign wiring: pickers carry user IDs, sync emits assigneeId', () => {
  assert.ok(source.includes("'<option value=\"'+esc(member.id)+'\"'"),
    'picker option value is the user id');
  assert.ok(source.includes('delete t.assignee;'),
    'sync payload drops the display-name short field');
  assert.ok(source.includes("t.assigneeName='team'"), 'team sentinel preserved');
  assert.ok(source.includes('value="\'+esc(m.id)+\'"'),
    'team checkboxes carry user ids');
  assert.ok(!source.includes("team.members.includes(m.name)"),
    'team membership no longer matched by name');
});

test('export/import/trash/offline wiring', () => {
  const fs = require('node:fs');
  const app = fs.readFileSync('v5-app.js', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  // Export hits the server endpoint (full habit history), import is a
  // labeled merge with a report dialog — no silent DB replacement.
  assert.match(app, /api\('\/api\/v5\/export'\)/);
  assert.match(app, /api\('\/api\/v5\/import'/);
  assert.match(app, /وارد کردن داده‌ها \(ادغام\)/);
  assert.match(app, /گزارش ادغام داده‌ها/);
  assert.doesNotMatch(app, /DB=ensureShape\(JSON\.parse\(await file\.text/);
  // Trash bin UI + endpoints + confirm on permanent delete.
  assert.match(app, /سطل بازیابی/);
  assert.match(app, /api\('\/api\/v5\/trash'\)/);
  assert.match(app, /'\/api\/v5\/trash\/'\+action/);
  assert.match(app, /برای همیشه حذف شود؟ این کار برگشت‌پذیر نیست/);
  // Offline cold start: cached session hint, banner, revalidation.
  assert.match(app, /آفلاین — نمایش آخرین نسخهٔ همگام‌شده/);
  assert.match(app, /cachedSessionHint\(\)/);
  assert.match(app, /if\(OFFLINE_BOOT\)\{loadState\(\);return;\}/);
  assert.match(app, /clearSessionHint\(\);\n    resetInMemorySession\(\);/);
  // SW precaches the v5 shell and falls back to it for navigations.
  assert.match(sw, /karnama-v146-phase2-1-task-centric/);
  for (const f of ['./v5.html', './v5-app.js', './qr.js', './core.js', './manifest.json']) {
    assert.ok(sw.includes(`'${f}'`), `precache missing ${f}`);
  }
  assert.match(sw, /caches\.match\('\.\/v5\.html'\)/);
});
