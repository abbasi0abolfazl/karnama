// Project archiving client logic: archived projects leave pickers,
// filters and project groups; the currently-selected one stays listed
// (marked) so editing a task/block never silently drops its label.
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
vm.runInContext(dowDecl + '\n' + pure + `
  globalThis.__logic = {visibleProjects, archivedProjects};`, ctx);
const L = ctx.__logic;
const ids = list => [...list].map(p => p.id);

const projects = [
  {id: 'p1', name: 'فعال شخصی', ws: 'personal', archived: false},
  {id: 'p2', name: 'آرشیو شخصی', ws: 'personal', archived: true},
  {id: 'p3', name: 'فعال مشترک', ws: 'shared1', archived: false},
  {id: 'p4', name: 'بدون فیلد', ws: 'personal'},
];

test('project archive: pickers/filters/groups exclude archived', () => {
  assert.deepEqual(ids(L.visibleProjects(projects, 'personal')), ['p1', 'p4']);
  assert.deepEqual(ids(L.visibleProjects(projects)), ['p1', 'p3', 'p4']);
  assert.deepEqual(ids(L.visibleProjects([], 'personal')), []);
  assert.deepEqual(ids(L.visibleProjects(null)), []);
});

test('project archive: current selection stays listed for label safety', () => {
  assert.deepEqual(
    ids(L.visibleProjects(projects, 'personal', 'p2')), ['p1', 'p2', 'p4']);
  // A current id from another workspace is not pulled in.
  assert.deepEqual(
    ids(L.visibleProjects(projects, 'shared1', 'p2')), ['p3']);
});

test('project archive: archived section source', () => {
  assert.deepEqual(ids(L.archivedProjects(projects)), ['p2']);
  assert.deepEqual(ids(L.archivedProjects(null)), []);
});

test('project archive: UI affordances are wired', () => {
  assert.match(source, /data-action="archive-project"/, 'archive button on project card');
  assert.match(source, /data-action="unarchive-project"/, 'restore button in archived section');
  assert.match(source, /آرشیوشده‌ها/, 'archived section heading');
  assert.match(source, /case 'archive-project':setProjectArchived\(id,true\)/);
  assert.match(source, /case 'unarchive-project':setProjectArchived\(id,false\)/);
  // Pickers and the filter dialog go through visibleProjects.
  assert.match(source, /function projectPickerHTML[\s\S]{0,200}visibleProjects\(DB\.projects,wsId,val\)/);
  assert.match(source, /function projectOptions[\s\S]{0,200}visibleProjects\(DB\.projects,wsId,val\)/);
  assert.match(source, /visibleProjects\(DB\.projects\)\.map\(p=>\[p\.id/);
  // Stale/archived filter is pruned on render.
  assert.match(source, /if\(!fp\|\|fp\.archived\)ui\.filters\.project=''/);
});
