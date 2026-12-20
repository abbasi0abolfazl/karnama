// Habit completeness client logic: weekday selection (Saturday-first),
// archive filtering, manual order, weekly progress on selected days only.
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
  globalThis.__logic = {habitWeekdays, habitDueOn, activeHabits,
    archivedHabits, sortHabits, habitWeeklyProgress, isoDowIdx};`, ctx);
const L = ctx.__logic;

// 2026-12-19 is a Saturday (شنبه = index 0).
test('habit weekdays: null means every day, selection respected', () => {
  assert.deepEqual([...L.habitWeekdays({})], [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...L.habitWeekdays({weekdays: []})], [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...L.habitWeekdays({weekdays: [2, 0, 0, 9]})], [0, 2]);
  assert.equal(L.isoDowIdx('2026-12-19'), 0);
  assert.equal(L.habitDueOn({weekdays: [0, 1, 2, 3, 4]}, '2026-12-19'), true);
  assert.equal(L.habitDueOn({weekdays: [0, 1, 2, 3, 4]}, '2026-12-25'), false); // Friday
});

test('habit archive: active/archived split and manual order', () => {
  const habits = [
    {id: 'a', sortOrder: 2}, {id: 'b', sortOrder: 0, archived: true},
    {id: 'c', sortOrder: 1}, {id: 'd'},
  ];
  assert.deepEqual([...L.activeHabits(habits)].map(h => h.id), ['a', 'c', 'd']);
  assert.deepEqual([...L.archivedHabits(habits)].map(h => h.id), ['b']);
  assert.deepEqual([...L.sortHabits(L.activeHabits(habits))].map(h => h.id),
    ['c', 'a', 'd']);
});

test('habit weekly progress counts selected days only', () => {
  // Trailing 7 ending Sat 2026-12-19; Sat..Wed selected (0..4).
  // History oldest-first: Sat 12-13 .. Sat 12-19.
  const h = {type: 'bool', target: 1, weeklyTarget: 7, weekdays: [0, 1, 2, 3, 4],
    history: [1, 1, 0, 1, 1, 1, 1]}; // Thu/Fri done but not selected
  const pr = L.habitWeeklyProgress(h, '2026-12-19');
  assert.equal(pr.done, 4); // Sat,Sun,Tue,Wed (Mon missed); Fri excluded
  assert.equal(pr.target, 5); // capped at selected-day count
  const q = {type: 'qty', target: 10, weeklyTarget: 3, weekdays: null,
    history: [10, 5, 10, 0, 10, 10, 10]};
  assert.deepEqual({...L.habitWeeklyProgress(q, '2026-12-19')}, {done: 5, target: 3});
});

test('habit UI wiring: edit/archive/move/day actions exist', () => {
  for (const a of ['edit-habit', 'archive-habit', 'unarchive-habit',
    'habit-move', 'habit-day']) {
    assert.ok(source.includes(`data-action="${a}"`), a + ' rendered');
    assert.ok(source.includes(`case '${a}':`), a + ' handled');
  }
  assert.ok(source.includes('آرشیوشده‌ها'));
  assert.ok(source.includes('id="hf-days"'), 'weekday toggles in form');
});
