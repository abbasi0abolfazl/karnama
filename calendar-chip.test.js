// Calendar chip overflow regression (owner screenshot 2026-12-21):
// week day-columns crushed task titles word-per-line and meta text
// spilled outside the chip. Guards the CSS that bounds chips.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const html = fs.readFileSync('v5.html', 'utf8');
const rule = (sel) => {
  const m = html.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}'));
  assert.ok(m, sel + ' rule present');
  return m[1];
};
test('week/month grids cannot expand past their container', () => {
  assert.match(rule('.week-grid'), /repeat\(7,minmax\(0,1fr\)\)/);
  assert.match(rule('.month-grid'), /repeat\(7,minmax\(0,1fr\)\)/);
  assert.match(rule('.day-col'), /min-width:0/);
});
test('task chip title is shrinkable and clamped to two lines', () => {
  const ct = rule('.cal-task .ct');
  assert.match(ct, /flex:1 1 auto/);
  assert.match(ct, /min-width:0/);
  assert.match(ct, /-webkit-line-clamp:2/);
  assert.match(ct, /overflow:hidden/);
});
test('task chip meta truncates instead of crushing the title', () => {
  const cm = rule('.cal-task .cm');
  assert.doesNotMatch(cm, /flex:none/);
  assert.match(cm, /white-space:nowrap/);
  assert.match(cm, /text-overflow:ellipsis/);
  assert.match(rule('.day-col .cal-task'), /flex-wrap:wrap/);
  assert.match(rule('.day-col .cal-task .cm'), /flex:1 1 100%/);
});
test('block chip title/meta are bounded too', () => {
  assert.match(rule('.cal-block .ct'), /-webkit-line-clamp:2/);
  assert.match(rule('.cal-block .cm'), /text-overflow:ellipsis/);
  assert.match(rule('.cal-block'), /overflow:hidden/);
});
