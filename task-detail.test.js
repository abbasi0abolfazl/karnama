// Part A client: task detail page, subtasks, progress reports.
// Pure helpers are extracted verbatim from v5-app.js (same pattern as
// wave2-v5-logic.test.js); page wiring is asserted at code level.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('v5-app.js', 'utf8');
const html = fs.readFileSync('v5.html', 'utf8');
const start = source.indexOf('/* == v5 pure logic (tested) ==');
const end = source.indexOf('/* == end v5 pure logic == */');
assert.ok(start >= 0 && end > start, 'pure logic markers present');
const pure = source.slice(source.indexOf('*/', start) + 2, end);
const dowDecl = source.match(/const DOW=\[[^\]]+\];/)[0] + '\n'
  + source.match(/const dowIdx=[^\n]+/)[0];
const ctx = vm.createContext({});
vm.runInContext(dowDecl + '\n' + pure + `
  globalThis.__logic = {TASK_STATUS_FA, taskStatusOf, subtasksOf,
    subtaskProgressOf, reportsOf, lastReportOf, mergeActivity};`, ctx);
const L = ctx.__logic;

test('task detail: status model open/in_progress/done with done twin', () => {
  assert.equal(L.TASK_STATUS_FA.open, 'باز');
  assert.equal(L.TASK_STATUS_FA.in_progress, 'در حال انجام');
  assert.equal(L.TASK_STATUS_FA.done, 'بسته');
  assert.equal(L.taskStatusOf({status: 'in_progress', done: false}), 'in_progress');
  assert.equal(L.taskStatusOf({done: true}), 'done', 'legacy row derives from done');
  assert.equal(L.taskStatusOf({done: false}), 'open');
  assert.equal(L.taskStatusOf({status: 'bogus', done: true}), 'done');
  assert.equal(L.taskStatusOf(null), 'open');
});

test('task detail: subtask ordering and progress counts', () => {
  const subs = [
    {id: 'c', taskId: 't1', title: 'سوم', done: false, sortOrder: 2, createdAt: 3},
    {id: 'a', taskId: 't1', title: 'اول', done: true, sortOrder: 0, createdAt: 1},
    {id: 'b', taskId: 't1', title: 'دوم', done: true, sortOrder: 1, createdAt: 2},
    {id: 'x', taskId: 't2', title: 'دیگر', done: false, sortOrder: 0, createdAt: 1},
  ];
  assert.deepEqual(Array.from(L.subtasksOf(subs, 't1'), s => s.id), ['a', 'b', 'c']);
  assert.deepEqual({...L.subtaskProgressOf(subs, 't1')}, {done: 2, total: 3, open: 1});
  assert.deepEqual({...L.subtaskProgressOf(subs, 'nope')}, {done: 0, total: 0, open: 0});
  assert.deepEqual({...L.subtaskProgressOf(null, 't1')}, {done: 0, total: 0, open: 0});
});

test('task detail: reports newest first, last report, merged activity', () => {
  const reports = [
    {id: 'r1', taskId: 't1', body: 'قدیمی', authorName: 'سارا', createdAt: 100},
    {id: 'r2', taskId: 't1', body: 'تازه', authorName: 'ابوالفضل', createdAt: 300},
    {id: 'r3', taskId: 't2', body: 'دیگر', authorName: 'رضا', createdAt: 400},
  ];
  assert.deepEqual(Array.from(L.reportsOf(reports, 't1'), r => r.id), ['r2', 'r1']);
  assert.equal(L.lastReportOf(reports, 't1').body, 'تازه');
  assert.equal(L.lastReportOf(reports, 'nope'), null);
  const history = [
    {id: 'h1', taskId: 't1', event: 'created', detail: null, actorName: 'سارا', createdAt: 50},
    {id: 'h2', taskId: 't1', event: 'subtask_done', detail: 'نمودارها', actorName: 'ابوالفضل', createdAt: 200},
    {id: 'h3', taskId: 't2', event: 'created', detail: null, actorName: 'رضا', createdAt: 999},
  ];
  const merged = L.mergeActivity(history, reports, 't1');
  assert.deepEqual(Array.from(merged, m => m.id), ['r2', 'h2', 'r1', 'h1'],
    'events and reports merge chronologically, newest first');
  assert.equal(merged[0].kind, 'report');
  assert.equal(merged[1].kind, 'event');
  assert.equal(merged[1].detail, 'نمودارها');
});

test('task detail: full page replaces the slide-over panel', () => {
  assert.match(source, /function viewTaskDetail\(\)/);
  assert.match(source, /task:viewTaskDetail/);
  assert.match(source, /case 'open-task':openTaskDetail\(id\);break;/);
  assert.match(source, /case 'task-back':backFromTask\(\);break;/);
  assert.ok(!html.includes('id="scrim"'), 'scrim removed');
  assert.ok(!html.includes('class="detail"'), 'slide-over panel removed');
  // Breadcrumb, actions, status dropdown with the three Persian states.
  assert.match(source, /td-crumbs/);
  assert.match(source, /افزودن گزارش/);
  assert.match(source, /واگذاری/);
  assert.match(source, /data-task-status/);
  assert.match(source, /\['open','in_progress','done'\]/);
  // Main + side columns from the prototype.
  for (const label of ['توضیحات', 'زیرکارها', 'فعالیت', 'گزارش‌ها',
    'تاریخچه', 'مشخصات', 'برنامهٔ شخصی من']) {
    assert.ok(source.includes(label), `detail page shows «${label}»`);
  }
  assert.match(html, /\.td-layout\{display:grid;grid-template-columns:minmax\(0,1fr\) 300px/);
  assert.match(html, /@media \(max-width:860px\)\{\.td-layout\{grid-template-columns:1fr\}/,
    'mobile single column');
});

test('task detail: subtask/report CRUD wiring, voice, close warning', () => {
  for (const action of ['subtask-toggle', 'subtask-delete', 'subtask-move',
    'subtask-edit', 'report-delete', 'dictate', 'close-anyway', 'close-cancel',
    'assign-task', 'detail-tab', 'add-report-focus']) {
    assert.ok(source.includes(`case '${action}':`), `action ${action} handled`);
  }
  assert.match(source, /id="subtaskForm"/);
  assert.match(source, /id="reportForm"/);
  assert.match(source, /trackDelete\('subtasks'/);
  assert.match(source, /trackDelete\('reports'/);
  // fa-IR dictation for both quick-add and report box.
  assert.match(source, /function startDictation\(input,btn\)/);
  assert.match(source, /rec\.lang='fa-IR'/);
  assert.ok((source.match(/data-action="dictate"/g) || []).length >= 2);
  // Gentle warning before closing with open subtasks (page + checkbox).
  assert.match(source, /زیرکار هنوز باز است\. کار را با همین وضعیت ببندیم؟/);
  assert.match(source, /function confirmCloseWithOpenSubtasks\(t\)/);
  assert.match(source, /ui\.closeWarnTaskId=t\.id/);
});

test('task detail: privacy copy and card progress/report snippet', () => {
  assert.match(source, /گزارش‌ها فقط برای خودتان دیده می‌شوند/);
  assert.match(source, /یادداشت خصوصی شما جدا و محرمانه می‌ماند/);
  assert.ok(!source.includes('td-chev'), 'decorative chevrons removed');
  assert.match(source, /td-meta-line/);
  assert.match(source, /آخرین گزارش: /);
  // Sync payload: status+done pair kept, server-owned history stripped,
  // subtasks/reports ride whole-state sync with pending deletions.
  assert.match(source, /delete state\.taskHistory/);
  assert.match(source, /subtasks:\[\],reports:\[\]/);
  assert.match(source, /\['tasks','blocks','habits','projects','subtasks','reports'\]/);
});

test('task detail: quick-add clears draft before render so input empties', () => {
  for (const [fn, draft] of [['addSubtask', 'subtaskDraft'], ['addReport', 'reportDraft']]) {
    const start = source.indexOf(`function ${fn}(`);
    assert.ok(start >= 0, `${fn} present`);
    const body = source.slice(start, source.indexOf('\nfunction ', start + 1));
    const clearAt = body.indexOf(`ui.${draft}='';`);
    const renderAt = body.indexOf('render()');
    assert.ok(clearAt >= 0 && renderAt > clearAt,
      `${fn} clears ui.${draft} before render() (rebuilt input starts empty)`);
  }
  // Focus returns to the subtask input for rapid entry.
  assert.match(source, /const inp=\$\('#subtaskInput'\);if\(inp\)inp\.focus\(\);/);
});
