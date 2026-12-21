// Timeless / deadline-only tasks: pure section logic extracted verbatim
// from v5-app.js, plus wiring assertions for the Today sections, the
// Tasks time filters, quick actions, flag toggle and add-task sheet.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const start = source.indexOf('/* == v5 pure logic (tested) ==');
const end = source.indexOf('/* == end v5 pure logic == */');
assert.ok(start >= 0 && end > start, 'pure logic markers present');
const pure = source.slice(source.indexOf('*/', start) + 2, end);
const dowDecl = source.match(/const DOW=\[[^\]]+\];/)[0] + '\n'
  + source.match(/const dowIdx=[^\n]+/)[0];
const ctx = vm.createContext({});
vm.runInContext(dowDecl + '\n' + pure + `
  globalThis.__logic = {isoAddDays, buildNextOccurrence, timelessTasks,
    deadlineOnlyTasks, nearDeadlineTasks, ifTimeTasks, taskAgeDays,
    endOfWeekIso, deadlineCountdown, isTimelessTask, isDeadlineOnlyTask};`, ctx);
const L = ctx.__logic;

// 2026-12-21 is a Monday (Saturday-first week: Sat 19 .. Fri 25).
const TODAY = '2026-12-21';
const t = (id, extra = {}) => ({
  id, title: id, assignee: 'me', inbox: false, done: false,
  due: null, planned: null, sooner: false, createdAt: 1000, ...extra,
});

test('timeless: flagged first, then oldest; only own open undated tasks', () => {
  const list = L.timelessTasks([
    t('new-plain', {createdAt: 5000}),
    t('old-plain', {createdAt: 1000}),
    t('new-flag', {createdAt: 9000, sooner: true}),
    t('old-flag', {createdAt: 2000, sooner: true}),
    t('dated', {due: '2026-12-30'}),
    t('planned', {planned: '2026-12-30'}),
    t('done', {done: true, sooner: true}),
    t('inbox', {inbox: true}),
    t('theirs', {assignee: 'سارا'}),
  ]);
  assert.deepEqual(list.map(x => x.id),
    ['old-flag', 'new-flag', 'old-plain', 'new-plain']);
  assert.equal(L.isTimelessTask(t('x')), true);
  assert.equal(L.isTimelessTask(t('x', {due: TODAY})), false);
});

test('deadline-only: due without a private plan, nearest first', () => {
  const list = L.deadlineOnlyTasks([
    t('far', {due: '2027-01-10'}),
    t('near', {due: '2026-12-24'}),
    t('planned-too', {due: '2026-12-22', planned: '2026-12-22'}),
    t('timeless'),
    t('done', {due: '2026-12-22', done: true}),
  ]);
  assert.deepEqual(list.map(x => x.id), ['near', 'far']);
  assert.equal(L.isDeadlineOnlyTask(t('x', {due: TODAY})), true);
  assert.equal(L.isDeadlineOnlyTask(t('x', {due: TODAY, planned: TODAY})), false);
});

test('near deadline: tomorrow..+7 window, dedup vs shown, sorted', () => {
  const shown = new Set(['already']);
  const list = L.nearDeadlineTasks([
    t('plus7', {due: '2026-12-28'}),
    t('tomorrow', {due: '2026-12-22'}),
    t('today', {due: TODAY}),
    t('overdue', {due: '2026-12-20'}),
    t('plus8', {due: '2026-12-29'}),
    t('already', {due: '2026-12-23'}),
    t('planned-future', {due: '2026-12-24', planned: '2026-12-23'}),
    t('no-due', {planned: '2026-12-23'}),
  ], TODAY, shown);
  assert.deepEqual(list.map(x => x.id), ['tomorrow', 'planned-future', 'plus7']);
});

test('if-time: flagged only, nothing pulling it into today/near/overdue', () => {
  const list = L.ifTimeTasks([
    t('plain-timeless'),
    t('flag-timeless', {sooner: true, createdAt: 3000}),
    t('flag-old', {sooner: true, createdAt: 1000}),
    t('flag-planned-today', {sooner: true, planned: TODAY}),
    t('flag-planned-past', {sooner: true, planned: '2026-12-19'}),
    t('flag-planned-future', {sooner: true, planned: '2026-12-27', createdAt: 2000}),
    t('flag-due-near', {sooner: true, due: '2026-12-28'}),
    t('flag-due-far', {sooner: true, due: '2026-12-29', createdAt: 4000}),
    t('flag-overdue', {sooner: true, due: '2026-12-18'}),
    t('flag-done', {sooner: true, done: true}),
  ], TODAY);
  // UI caps this at 3; the helper returns all, oldest first.
  assert.deepEqual(list.map(x => x.id),
    ['flag-old', 'flag-planned-future', 'flag-timeless', 'flag-due-far']);
});

test('age, end-of-week and countdown tones', () => {
  const day = 86400000;
  const base = Date.parse(TODAY + 'T00:00:00Z');
  assert.equal(L.taskAgeDays(t('x', {createdAt: base}), TODAY), 0);
  assert.equal(L.taskAgeDays(t('x', {createdAt: base - 12 * day}), TODAY), 12);
  assert.equal(L.taskAgeDays(t('x', {createdAt: base + day}), TODAY), 0);
  assert.equal(L.taskAgeDays({}, TODAY), 0);
  // Saturday-first week: Mon 21 -> Fri 25; Fri itself -> same day; Sat -> +6.
  assert.equal(L.endOfWeekIso(TODAY), '2026-12-25');
  assert.equal(L.endOfWeekIso('2026-12-25'), '2026-12-25');
  assert.equal(L.endOfWeekIso('2026-12-19'), '2026-12-25');
  assert.deepEqual({...L.deadlineCountdown('2026-12-22', TODAY)}, {days: 1, tone: 'danger'});
  assert.deepEqual({...L.deadlineCountdown('2026-12-23', TODAY)}, {days: 2, tone: 'amber'});
  assert.deepEqual({...L.deadlineCountdown('2026-12-25', TODAY)}, {days: 4, tone: ''});
});

test('recurrence: next occurrence keeps the sooner flag', () => {
  const next = L.buildNextOccurrence(
    t('x', {recurrence: 'هفتگی', due: TODAY, sooner: true}), TODAY, 'n1');
  assert.equal(next.sooner, true);
});

test('wiring: Today sections, tasks filters, quick actions, flag, sheet', () => {
  for (const label of ['سررسید نزدیک', 'اگر وقت شد', 'بدون زمان', 'فقط سررسید',
    'بهتر است زودتر انجام شود', 'روز است اینجاست', 'سررسید بگذار',
    'این هفته (تا جمعه)', 'همهٔ کارها']) {
    assert.ok(source.includes(label), 'label present: ' + label);
  }
  assert.match(source, /ifTime\.slice\(0,3\)/, 'اگر وقت شد capped at 3');
  assert.match(source, /nearDeadlineTasks\(DB\.tasks,today,shownIds\)/,
    'near-deadline dedups against today/overdue');
  assert.match(source, /data-action="toggle-sooner"/);
  assert.ok(source.includes('aria-pressed="\'+!!t.sooner+\'"'), 'flag toggle exposes pressed state');
  assert.match(source, /name="sooner"/, 'add-task sheet carries the flag');
  assert.match(source, /sooner:fd\.get\('sooner'\)==='on'/, 'sheet submit reads the flag');
  assert.match(source, /case 'plan-today'/);
  assert.match(source, /case 'plan-week'/);
  assert.match(source, /case 'set-deadline'/);
  assert.match(source, /case 'go-timeless'/);
  // Quick plan actions write only the private planned date.
  assert.match(source, /t\.planned=dstr\(0\);moveTaskReminderTo\(t,t\.planned\);save\(\);render\(\);\s*\n\s*toast\('«'\+t\.title\+'» به‌صورت خصوصی برای امروز/);
  // Sync payload coerces sooner only when present (absence preserves).
  assert.match(source, /if\(t\.sooner!==undefined\)t\.sooner=!!t\.sooner;/);
  const html = fs.readFileSync('v5.html', 'utf8');
  assert.match(html, /\.sooner-tag\{/);
  assert.match(html, /\.tag\.countdown\.danger\{/);
  assert.match(html, /\.timeless-actions\{/);
});
