// Honesty-2 frontend: Today «همه» destinations land on exactly the
// shown set, calendar-toggle indicator on Today, project landing
// shows all counted tasks, sidebar workspace list, recovery-code
// status, task-detail quick plan + deadline year/countdown, weekly
// review consistency, Persian invite placeholder, 429 handling.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');

const start = source.indexOf('/* == v5 pure logic (tested) ==');
const end = source.indexOf('/* == end v5 pure logic == */');
assert.ok(start >= 0 && end > start, 'pure logic markers present');
const pure = source.slice(source.indexOf('*/', start) + 2, end);
const dowDecl = source.match(/const DOW=\[[^\]]+\];/)[0] + '\n'
  + source.match(/const dowIdx=[^\n]+/)[0];
const ctx = vm.createContext({});
vm.runInContext(dowDecl + '\n' + pure + `
  globalThis.__logic = {nearDeadlineTasks, ifTimeTasks, timelessTasks,
    deadlineOnlyTasks, isOwnOpenTask};`, ctx);
const L = ctx.__logic;
const TODAY = '2026-12-21';
const t = (id, extra = {}) => ({
  id, title: id, assignee: 'me', inbox: false, done: false,
  due: null, planned: null, sooner: false, createdAt: 1000, ...extra,
});

test('honesty2 pure: canceled tasks leave near/if-time/timeless/deadline sets', () => {
  const canceled = {status: 'canceled'};
  assert.deepEqual(L.nearDeadlineTasks(
    [t('a', {due: '2026-12-23'}), t('b', {due: '2026-12-23', ...canceled})],
    TODAY, new Set()).map(x => x.id), ['a']);
  assert.deepEqual(L.ifTimeTasks(
    [t('a', {sooner: true}), t('b', {sooner: true, ...canceled})],
    TODAY).map(x => x.id), ['a']);
  assert.deepEqual(L.timelessTasks([t('a'), t('b', canceled)]).map(x => x.id), ['a']);
  assert.deepEqual(L.deadlineOnlyTasks(
    [t('a', {due: '2026-12-30'}), t('b', {due: '2026-12-30', ...canceled})])
    .map(x => x.id), ['a']);
  // Privately planned near-deadline tasks stay in the near set.
  assert.deepEqual(L.nearDeadlineTasks(
    [t('p', {due: '2026-12-24', planned: '2026-12-23'})],
    TODAY, new Set()).map(x => x.id), ['p']);
});

test('honesty2 wiring: Today همه destinations use exact presets, filters reset', () => {
  assert.match(source, /function exactPresetIds\(preset\)/);
  assert.match(source, /nearDeadlineTasks\(DB\.tasks,today,shownIds\)/);
  assert.match(source, /case 'go-deadline':resetTaskFilters\(\);ui\.taskTab='mine';ui\.tasksPreset='near-deadline'/);
  assert.match(source, /case 'go-iftime':\s*\n\s*case 'go-timeless':resetTaskFilters\(\);ui\.taskTab='mine';ui\.tasksPreset='iftime'/);
  assert.match(source, /case 'go-in-progress':resetTaskFilters\(\);ui\.taskTab='all';ui\.tasksPreset='in-progress'/);
  assert.match(source, /case 'go-inbox':resetTaskFilters\(\);ui\.taskTab='inbox';ui\.tasksPreset='inbox-open'/);
  assert.match(source, /همهٔ سررسیدهای نزدیک در کارها/);
  assert.match(source, /data-action="go-iftime">همهٔ «اگر وقت شد» در کارها/);
  assert.match(source, /EXACT_PRESET_LABELS/);
  assert.match(source, /if\(k==='preset'\)ui\.tasksPreset='';/);
});

test('honesty2 wiring: hidden calendar workspace is visible on Today with reset', () => {
  assert.match(source, /const hiddenWs=DB\.workspaces\.filter\(w=>ui\.calVisible\[w\.id\]===false\)/);
  assert.match(source, /فیلتر تقویم/);
  assert.match(source, /data-action="cal-show-all">نمایش همهٔ فضاها/);
  assert.match(source, /case 'cal-show-all':DB\.workspaces\.forEach\(w=>\{ui\.calVisible\[w\.id\]=true;\}\);render\(\);break;/);
});

test('honesty2 wiring: project landing resets filters and shows all counted tasks', () => {
  assert.match(source, /data-tab="all">همه/);
  for (const action of ['open-project', 'proj-go-tasks', 'td-go-proj']) {
    const idx = source.indexOf(`case '${action}'`);
    assert.ok(idx >= 0, action);
    const slice = source.slice(idx, idx + 320);
    assert.match(slice, /resetTaskFilters\(\)/, action);
    assert.match(slice, /ui\.taskTab='all'/, action);
    assert.match(slice, /ui\.filters\.project=id/, action);
  }
});

test('honesty2 wiring: sidebar workspace list, one highlight, open counts', () => {
  assert.match(source, /class="nav-sec-row"/);
  assert.match(source, /nav-item side-ws/);
  assert.match(source, /data-action="room-go" data-id="'\+\esc\(w\.id\)/);
  assert.match(source, /const roomActive=current==='workspace'&&DB\.workspaces\.some/);
  assert.match(source, /aria-label="'\+faNum\(open\)\+' کار باز"/);
  // Mobile bottom nav keeps the previous active mapping.
  assert.match(source, /const bottomActive=current==='workspace'\?'workspaces':current;/);
});

test('honesty2 wiring: recovery status, placeholder, detail, review, 429, cache', () => {
  assert.match(source, /hasRecoveryCode===true\?'کد بازیابی دارد':CURRENT_USER\?\.hasRecoveryCode===false\?'کد بازیابی ندارد'/);
  assert.match(source, /CURRENT_USER\.hasRecoveryCode=true/);
  assert.match(source, /placeholder="کد دعوت را اینجا بچسبانید"/);
  assert.doesNotMatch(source, /Paste the invite code/);
  assert.match(source, /dateLabelWithYear\(t\.due\)/);
  assert.match(source, /روز مانده/);
  const planIdx = source.indexOf('const inlinePlanHTML');
  const planSlice = source.slice(planIdx, planIdx + 900);
  assert.match(planSlice, /data-action="plan-today"/);
  assert.match(planSlice, /data-action="plan-week"/);
  assert.match(source, /const upcoming=filteredAll\.filter\(t=>!isTaskClosed\(t\)&&!t\.inbox&&t\.assignee==='me'/);
  assert.match(source, /هنوز عادت فعالی ثبت نشده است/);
  assert.match(source, /status===429/);
  assert.match(source, /درخواست‌های همگام‌سازی زیاد شده است/);
  assert.match(sw, /karnama-v154-honesty2/);
});
