// Wave 2 client logic: the pure helpers inside v5-app.js (between the
// "v5 pure logic" markers) are extracted and exercised verbatim, plus
// code-level assertions for UI affordances that need a browser to click.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const start = source.indexOf('/* == v5 pure logic (tested) ==');
const end = source.indexOf('/* == end v5 pure logic == */');
assert.ok(start >= 0 && end > start, 'pure logic markers present in v5-app.js');
const pure = source.slice(source.indexOf('*/', start) + 2, end);
// DOW/dowIdx are defined just above the markers and used by the pure section.
const dowDecl = source.match(/const DOW=\[[^\]]+\];/)[0] + '\n'
  + source.match(/const dowIdx=[^\n]+/)[0];
const ctx = vm.createContext({});
vm.runInContext(dowDecl + '\n' + pure + `
  globalThis.__logic = {isoAddDays, isoDiffDays, isoDowIdx, canEditBlock,
    parseTaskRecurrence, nextRecurrenceDate, buildNextOccurrence,
    findExistingOccurrence, resolveRecurrenceOnSave,
    expandBlockOccurrences, blockOccursOn, tasksForDate, resolveTaskFormDates,
    reviewUnfinished, overdueTasks, habitHistoryLabels};`, ctx);
const L = ctx.__logic;

test('wave2 blocks: only the creator can edit a block (UI affordance gate)', () => {
  assert.equal(L.canEditBlock({ownerId: 'u1'}, 'u1'), true);
  assert.equal(L.canEditBlock({ownerId: 'u1'}, 'u2'), false);
  assert.equal(L.canEditBlock({ownerId: null}, 'u2'), true, 'unsynced local block is own');
  assert.equal(L.canEditBlock({}, 'u2'), true);
  assert.equal(L.canEditBlock(null, 'u2'), false);
  // Affordances are actually gated in agenda, week and room renderers,
  // and the form/delete action refuse non-creators too.
  assert.ok((source.match(/canEditBlock\(/g) || []).length >= 5);
  assert.match(source, /name="visibility"/, 'block form sends visibility');
  assert.match(source, /visibility:visibility/, 'block submit payload carries visibility');
  assert.match(source, /مشترک — همهٔ اعضای این فضا می‌بینند/);
});

test('wave2 dates: iso helpers cross month and year boundaries', () => {
  assert.equal(L.isoAddDays('2027-01-31', 1), '2027-02-01');
  assert.equal(L.isoAddDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.isoAddDays('2027-03-01', -1), '2027-02-28');
  assert.equal(L.isoDiffDays('2027-01-30', '2027-02-02'), 3);
  // 2026-12-19 is a Saturday -> index 0 in the Saturday-first DOW list.
  assert.equal(L.isoDowIdx('2026-12-19'), 0);
  assert.equal(L.isoDowIdx('2026-12-25'), 6);
});

test('wave2 recurrence: next occurrence for daily, weekly and weekday sets', () => {
  // 2026-12-19 Saturday, 2026-12-20 Sunday, 2026-12-25 Friday.
  assert.equal(L.nextRecurrenceDate('روزانه', '2026-12-19'), '2026-12-20');
  assert.equal(L.nextRecurrenceDate('هفتگی', '2026-12-19'), '2026-12-26');
  assert.equal(L.nextRecurrenceDate('روزهای انتخابی: شنبه، دوشنبه', '2026-12-19'), '2026-12-21');
  assert.equal(L.nextRecurrenceDate('روزهای انتخابی: شنبه، دوشنبه', '2026-12-21'), '2026-12-26');
  assert.equal(L.nextRecurrenceDate('روزهای انتخابی: جمعه', '2026-12-25'), '2027-01-01');
  assert.equal(L.nextRecurrenceDate('', '2026-12-19'), null);
  assert.equal(L.nextRecurrenceDate('روزهای انتخابی', '2026-12-19'), null);
  // Month boundary.
  assert.equal(L.nextRecurrenceDate('روزانه', '2027-01-31'), '2027-02-01');
  assert.equal(L.nextRecurrenceDate('هفتگی', '2027-01-30'), '2027-02-06');
});

test('wave2 recurrence: completing spawns shifted next occurrence with shared+private fields', () => {
  const task = {id: 't1', title: 'گزارش هفتگی', notes: 'n', ws: 'ws1', teamId: 'team1',
    project: 'p1', assignee: 'سارا', delegated: true, due: '2026-12-19', planned: '2026-12-18',
    reminder: '۹:۰۰', recurrence: 'هفتگی', blockId: 'blk1', privateNote: 'خصوصی', done: false};
  const next = L.buildNextOccurrence(task, '2026-12-19', 't2');
  assert.equal(next.id, 't2');
  assert.equal(next.due, '2026-12-26');
  assert.equal(next.planned, '2026-12-25', 'private plan shifts by the same interval');
  assert.equal(next.reminder, '۹:۰۰', 'time-of-day reminder keeps its time');
  assert.equal(next.privateNote, 'خصوصی');
  assert.equal(next.assignee, 'سارا');
  assert.equal(next.teamId, 'team1');
  assert.equal(next.project, 'p1');
  assert.equal(next.recurrence, 'هفتگی');
  assert.equal(next.done, false);
  assert.equal(next.blockId, null, 'dated block link does not carry over');

  // Date-carrying reminder shifts its date part.
  const dated = L.buildNextOccurrence(
    {...task, recurrence: 'روزانه', reminder: '2026-12-19T09:00:00+03:30'}, '2026-12-19', 't3');
  assert.equal(dated.reminder, '2026-12-20T09:00:00+03:30');
  assert.equal(dated.due, '2026-12-20');

  // Completing late rolls forward to the first not-yet-past occurrence
  // (today's daily occurrence is still owed), never an overdue spawn.
  const late = L.buildNextOccurrence(
    {...task, recurrence: 'روزانه', due: '2026-12-10', planned: '2026-12-10'}, '2026-12-19', 't4');
  assert.equal(late.due, '2026-12-19');
  assert.equal(late.planned, '2026-12-19');

  // No due/planned: next occurrence is planned from today.
  const undated = L.buildNextOccurrence(
    {...task, recurrence: 'روزانه', due: null, planned: null}, '2026-12-19', 't5');
  assert.equal(undated.due, null);
  assert.equal(undated.planned, '2026-12-20');

  assert.equal(L.buildNextOccurrence({...task, recurrence: ''}, '2026-12-19', 't6'), null);
});

test('wave2 recurrence: reopen + complete again does not duplicate the next occurrence', () => {
  const task = {id: 't1', title: 'مطالعه', ws: 'personal', assignee: 'me',
    due: '2026-12-19', planned: '2026-12-19', recurrence: 'روزانه', done: true};
  const spawned = L.buildNextOccurrence(task, '2026-12-19', 't2');
  const tasks = [task, spawned];
  // Reopened original completed again -> same candidate shape, deduped.
  const again = L.buildNextOccurrence({...task, done: false}, '2026-12-19', 't3');
  assert.equal(L.findExistingOccurrence(tasks, again).id, 't2');
  // A done occurrence does not block spawning the following one.
  const doneSpawn = {...spawned, done: true};
  assert.equal(L.findExistingOccurrence([task, doneSpawn], again), null);
  // Different workspace/assignee is a different series.
  assert.equal(L.findExistingOccurrence(tasks, {...again, ws: 'other'}), null);
});

test('wave2 recurrence: weekday selection survives an edit-form save', () => {
  assert.equal(L.resolveRecurrenceOnSave('روزهای انتخابی', [0, 2], ''),
    'روزهای انتخابی: شنبه، دوشنبه');
  assert.equal(L.resolveRecurrenceOnSave('روزهای انتخابی', [], 'روزهای انتخابی: شنبه، دوشنبه'),
    'روزهای انتخابی: شنبه، دوشنبه', 'untouched toggles keep stored days');
  assert.equal(L.resolveRecurrenceOnSave('روزانه', [], 'روزهای انتخابی: شنبه'), 'روزانه');
  assert.equal(L.resolveRecurrenceOnSave('', [], 'روزانه'), '');
  // Form pre-checks toggles from the stored recurrence.
  assert.match(source, /parseTaskRecurrence\(t\.recurrence\)\?\.days/);
  assert.match(source, /resolveRecurrenceOnSave\(/);
});

test('wave2 blocks: virtual occurrence expansion across a month boundary', () => {
  const daily = {id: 'b1', title: 'تمرین', date: '2027-01-30', start: 540, end: 600, recurrence: 'روزانه'};
  assert.deepEqual(
    Array.from(L.expandBlockOccurrences(daily, '2027-01-29', '2027-02-02'), o => o.date),
    ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02'],
    'daily series expands, never before its start');
  const weekly = {...daily, recurrence: 'هفتگی'};
  assert.deepEqual(
    Array.from(L.expandBlockOccurrences(weekly, '2027-01-01', '2027-02-28'), o => o.date),
    ['2027-01-30', '2027-02-06', '2027-02-13', '2027-02-20', '2027-02-27']);
  // 2026-12-19 Sat, 21 Mon, 26 Sat, 28 Mon.
  const custom = {id: 'b2', title: 'کلاس', date: '2026-12-19', start: 540, end: 600,
    recurrence: 'سفارشی', weekdays: [0, 2]};
  assert.deepEqual(
    Array.from(L.expandBlockOccurrences(custom, '2026-12-19', '2026-12-31'), o => o.date),
    ['2026-12-19', '2026-12-21', '2026-12-26', '2026-12-28']);
  assert.equal(L.blockOccursOn(custom, '2026-12-20'), false);
  assert.equal(L.blockOccursOn(custom, '2026-12-21'), true);
  assert.equal(L.blockOccursOn(custom, '2026-12-12'), false, 'no occurrence before series start');
  const oneOff = {...daily, recurrence: ''};
  assert.equal(L.expandBlockOccurrences(oneOff, '2027-02-01', '2027-02-28').length, 0);
  assert.equal(L.expandBlockOccurrences(oneOff, '2027-01-30', '2027-01-30').length, 1);
  // Occurrences keep the series id (editing one edits the series).
  const occ = L.expandBlockOccurrences(daily, '2027-02-01', '2027-02-01')[0];
  assert.equal(occ.id, 'b1');
  assert.equal(occ.seriesDate, '2027-01-30');
  assert.match(source, /ویرایش روی همهٔ تکرارها اعمال می‌شود/);
});

test('wave2 calendar: tasks for a date respect workspace toggles and done state', () => {
  const tasks = [
    {id: 'a', title: 'مهلت امروز', ws: 'personal', due: '2026-12-19', planned: null, done: false},
    {id: 'b', title: 'برنامه امروز', ws: 'shared1', due: '2026-12-25', planned: '2026-12-19', done: false},
    {id: 'c', title: 'انجام‌شده', ws: 'personal', due: '2026-12-19', planned: '2026-12-19', done: true},
    {id: 'd', title: 'روز دیگر', ws: 'personal', due: '2026-12-20', planned: null, done: false},
    {id: 'e', title: 'بدون تاریخ', ws: 'personal', due: null, planned: null, done: false},
  ];
  const all = L.tasksForDate(tasks, '2026-12-19', {});
  assert.deepEqual(Array.from(all, t => t.id).sort(), ['a', 'b', 'c']);
  assert.equal(all[all.length - 1].id, 'c', 'done tasks sort last (muted)');
  const hidden = L.tasksForDate(tasks, '2026-12-19', {shared1: false});
  assert.deepEqual(Array.from(hidden, t => t.id).sort(), ['a', 'c'],
    'hidden workspace tasks are excluded like its blocks');
  // Chips are distinct from blocks, muted when done, and open the detail.
  assert.match(source, /class="cal-task/);
  assert.match(source, /data-action="open-task" data-id="'\s*\+esc\(t\.id\)/);
});

test('wave2 calendar: title-only edit preserves due and planned separately', () => {
  // Personal task, due Friday, planned Wednesday; picker shows planned.
  const base = {isEdit: true, shared: false, initialDateVal: '2026-12-23',
    existingDue: '2026-12-25', existingPlanned: '2026-12-23'};
  assert.deepEqual({...L.resolveTaskFormDates({...base, dateVal: '2026-12-23', plannedSel: '2026-12-23'})},
    {due: '2026-12-25', planned: '2026-12-23'}, 'due is not overwritten with planned');
  // Due-only personal task: no planned date is invented.
  assert.deepEqual({...L.resolveTaskFormDates({isEdit: true, shared: false,
    initialDateVal: '2026-12-25', existingDue: '2026-12-25', existingPlanned: null,
    dateVal: '2026-12-25', plannedSel: null})},
    {due: '2026-12-25', planned: null});
  // Planned-only personal task: due stays empty.
  assert.deepEqual({...L.resolveTaskFormDates({isEdit: true, shared: false,
    initialDateVal: '2026-12-23', existingDue: null, existingPlanned: '2026-12-23',
    dateVal: '2026-12-23', plannedSel: '2026-12-23'})},
    {due: null, planned: '2026-12-23'});
  // Explicit picker change moves planned; separate due stays.
  assert.deepEqual({...L.resolveTaskFormDates({...base, dateVal: '2026-12-24', plannedSel: '2026-12-24'})},
    {due: '2026-12-25', planned: '2026-12-24'});
  // Single-date personal task (due == planned): picker moves both.
  assert.deepEqual({...L.resolveTaskFormDates({isEdit: true, shared: false,
    initialDateVal: '2026-12-23', existingDue: '2026-12-23', existingPlanned: '2026-12-23',
    dateVal: '2026-12-24', plannedSel: '2026-12-24'})},
    {due: '2026-12-24', planned: '2026-12-24'});
  // Planned-select-only change keeps due.
  assert.deepEqual({...L.resolveTaskFormDates({...base, dateVal: '2026-12-23', plannedSel: '2026-12-24'})},
    {due: '2026-12-25', planned: '2026-12-24'});
  // Shared task: picker is the due date; planned is private and separate.
  assert.deepEqual({...L.resolveTaskFormDates({isEdit: true, shared: true,
    initialDateVal: '2026-12-25', existingDue: '2026-12-25', existingPlanned: '2026-12-23',
    dateVal: '2026-12-25', plannedSel: '2026-12-23'})},
    {due: '2026-12-25', planned: '2026-12-23'});
  // New tasks keep the previous behaviour.
  assert.deepEqual({...L.resolveTaskFormDates({isEdit: false, shared: false,
    dateVal: '2026-12-20', plannedSel: null})},
    {due: '2026-12-20', planned: '2026-12-20'});
});

test('wave2 calendar: day/week navigation, today reset, midnight rollover hooks', () => {
  assert.match(source, /data-action="cal-'\+kind\+'-nav"/);
  assert.match(source, /case 'cal-day-nav'/);
  assert.match(source, /case 'cal-week-nav'/);
  assert.match(source, /case 'cal-today'/);
  assert.match(source, /function rolloverCheck\(\)/);
  assert.match(source, /setInterval\(rolloverCheck,30000\)/);
  assert.match(source, /rolloverCheck\(\);pullState\(\)/);
  // Block form: Jalali selection, retaining the same ISO form field.
  assert.match(source, /kDatePicker\('bf-date',b.date\|\|dstr\(0\),'date'\)/);
  assert.match(source, /id="bf-date-label"/);
});

test('wave2 gcal: no fake switch; settings driven by /calendar/status', () => {
  assert.ok(!source.includes('toggle-gcal'), 'fake gcal switch removed');
  assert.ok(!source.includes('!!s.gcal') && !source.includes('gcal:false'));
  assert.match(source, /تنظیمات گوگل روی سرور کامل نیست/);
  assert.match(source, /\/calendar\/status/);
  assert.match(source, /\/calendar\/google\/start/);
  assert.match(source, /\/calendar\/sync-v5/);
  assert.match(source, /data-action="gcal-connect"|btn\('gcal-connect'/);
  assert.match(source, /btn\('gcal-disconnect'/);
});

test('wave2.6 dates: weekly-review unfinished excludes undated and future tasks', () => {
  const today = '2026-12-19';
  const tasks = [
    {id: 'undated', title: 'بدون تاریخ', assignee: 'me', due: null, planned: null, done: false},
    {id: 'overdue', title: 'گذشته', assignee: 'me', due: '2026-12-15', planned: null, done: false},
    {id: 'today', title: 'امروز', assignee: 'me', due: today, planned: null, done: false},
    {id: 'planned-past', title: 'برنامه گذشته', assignee: 'me', due: null, planned: '2026-12-18', done: false},
    {id: 'future', title: 'آینده', assignee: 'me', due: '2026-12-20', planned: null, done: false},
    {id: 'done-past', title: 'انجام‌شده', assignee: 'me', due: '2026-12-15', planned: null, done: true},
    {id: 'inbox-past', title: 'دریافتی', assignee: 'me', due: '2026-12-15', planned: null, done: false, inbox: true},
    {id: 'others', title: 'دیگری', assignee: 'سارا', due: '2026-12-15', planned: null, done: false},
  ];
  assert.deepEqual(Array.from(L.reviewUnfinished(tasks, today), t => t.id),
    ['overdue', 'planned-past', 'today'], 'dated, open, own, due/planned <= today, oldest first');
  assert.match(source, /reviewUnfinished\(DB\.tasks,dstr\(0\)\)/);
});

test('wave2.6 dates: overdue open tasks surface on Today, no duplicates with today list', () => {
  const today = '2026-12-19';
  const tasks = [
    {id: 'due-past', title: 'مهلت گذشته', assignee: 'me', due: '2026-12-17', planned: null, done: false},
    {id: 'planned-past', title: 'برنامه گذشته', assignee: 'me', due: '2026-12-25', planned: '2026-12-16', done: false},
    {id: 'due-past-planned-today', title: 'امروز برنامه', assignee: 'me', due: '2026-12-17', planned: today, done: false},
    {id: 'due-today', title: 'مهلت امروز', assignee: 'me', due: today, planned: '2026-12-17', done: false},
    {id: 'undated', title: 'بدون تاریخ', assignee: 'me', due: null, planned: null, done: false},
    {id: 'done-past', title: 'انجام‌شده', assignee: 'me', due: '2026-12-17', planned: null, done: true},
    {id: 'future', title: 'آینده', assignee: 'me', due: '2026-12-20', planned: null, done: false},
    {id: 'inbox-past', title: 'دریافتی', assignee: 'me', due: '2026-12-17', planned: null, done: false, inbox: true},
  ];
  assert.deepEqual(Array.from(L.overdueTasks(tasks, today), t => t.id),
    ['planned-past', 'due-past'], 'oldest first; today-listed tasks not duplicated');
  // Distinct overdue section wired into Today.
  assert.match(source, /aria-label="کارهای عقب‌افتاده"/);
  assert.match(source, /overdueTasks\(DB\.tasks,today\)/);
});

test('wave2.6 dates: habit history labels match trailing-7-days weekdays', () => {
  // 2026-12-19 is Saturday: trailing 7 = Sun 13 .. Sat 19.
  assert.deepEqual(Array.from(L.habitHistoryLabels('2026-12-19')),
    ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']);
  // 2026-12-25 is Friday: trailing 7 = Sat 19 .. Fri 25.
  assert.deepEqual(Array.from(L.habitHistoryLabels('2026-12-25')),
    ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']);
  // Month boundary: 2027-01-01 is Friday, same rotation.
  assert.deepEqual(Array.from(L.habitHistoryLabels('2027-01-01')),
    ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']);
  // Last label is always today's weekday.
  for (const d of ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']) {
    const labels = L.habitHistoryLabels(d);
    assert.equal(labels[6], ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'][L.isoDowIdx(d)], d);
    assert.equal(new Set(labels).size, 7, 'all seven weekdays exactly once');
  }
  assert.match(source, /habitHistoryLabels\(dstr\(0\)\)/);
  assert.ok(!source.includes("const labels=['ش','ی','د','س','چ','پ','ج'];"),
    'fixed Saturday-first labels removed from habit row');
});
